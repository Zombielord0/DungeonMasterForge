// Monster artwork storage (site-wide Netlify Blobs stores "monster-artwork-v1", the full-size originals,
// and "monster-artwork-v2", the small copies the site shows, made by tools/monster-art-shrink.py).
// Design notes: docs/features/monster-artwork.md
//
// Public:  GET|HEAD /monster-art/v1/status, GET /monster-art/v1/key?name=…, GET /monster-art/v1/index, GET|HEAD /monster-art/v1/art/:slug
// Worker:  PUT /monster-art/v1/art/:slug, POST /monster-art/v1/init, PUT|GET|DELETE /monster-art/v1/test/:uuid
// Worker routes need `Authorization: Bearer <MONSTER_ART_WORKER_SECRET>` and refuse to run (fail closed)
// when the secret is missing or too short, or when the deploy context is production.
import { createHash, timingSafeEqual } from "node:crypto";

export const STORE_NAME = "monster-artwork-v1";
export const SMALL_STORE_NAME = "monster-artwork-v2";   // 768 px copies shown on the site (owner, 2026-12-21)
export const STORE_REGION = "us-east-2";
export const MARKER_KEY = "__meta/store-marker.json";
export const KEY_SALT = "monster-artwork-v1\u0000";
export const MAX_BYTES = 2 * 1024 * 1024;   // 2 MiB per illustration
export const MIN_BYTES = 26;
export const MIN_SIDE = 16;
export const MAX_SIDE = 4096;
export const MIN_SECRET = 32;
const WRITE_CONTEXTS = new Set(["deploy-preview"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{12}$/;
const HEX64 = /^[0-9a-f]{64}$/;

/** Unicode-normalised, whitespace-collapsed, lower-case name: the identity a key is derived from. */
export function normalizeMonsterName(name) {
  return String(name ?? "").normalize("NFKC").replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
}

/** Deterministic key: readable ASCII slug + 48 bits of SHA-256 of the normalised name. Each kind of artwork has its own salt. */
function artSlug(name, salt, noun) {
  const norm = normalizeMonsterName(name);
  if (!norm) throw new Error(`empty ${noun} name`);
  const base = norm.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64).replace(/-+$/, "") || noun;
  return `${base}-${sha256(salt + norm).slice(0, 12)}`;
}
export const artBlobKey = slug => `art/${slug}.webp`;
export const testBlobKey = id => `__test/${id}.webp`;

export function sha256(data) { return createHash("sha256").update(data).digest("hex"); }

/** Builds { slug: name } from prompt shards, refusing duplicate names or key collisions. */
function artRegistry(entries, salt, noun) {
  const out = {}, seen = new Map();
  for (const e of entries) {
    const norm = normalizeMonsterName(e.name), slug = artSlug(e.name, salt, noun);
    if (seen.has(norm)) throw new Error(`duplicate ${noun} name: ${e.name}`);
    if (out[slug]) throw new Error(`key collision: ${slug}`);
    seen.set(norm, slug); out[slug] = e.name;
  }
  return Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
}

/** Structural WebP check (no decoding): RIFF framing, every chunk in bounds, one still image, sane size. */
export function inspectWebp(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  const bad = why => ({ ok: false, why });
  if (b.length < MIN_BYTES || b.length > MAX_BYTES) return bad("size out of range");
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return bad("not a WebP file");
  if (b.readUInt32LE(4) !== b.length - 8) return bad("RIFF size does not match the file");
  let off = 12, width = 0, height = 0, image = 0, first = true;
  while (off < b.length) {
    if (off + 8 > b.length) return bad("truncated chunk header");
    const id = b.toString("latin1", off, off + 4), size = b.readUInt32LE(off + 4), data = off + 8;
    if (!/^[\x20-\x7e]{4}$/.test(id)) return bad("bad chunk id");
    if (size > b.length - data) return bad("chunk overruns the file");
    if (id === "VP8X") {
      if (!first || size < 10) return bad("bad VP8X chunk");
      if (b[data] & 0x02) return bad("animated WebP is not accepted");
      width = 1 + b.readUIntLE(data + 4, 3); height = 1 + b.readUIntLE(data + 7, 3);
    } else if (id === "VP8 ") {
      if (size < 10 || b[data + 3] !== 0x9d || b[data + 4] !== 0x01 || b[data + 5] !== 0x2a) return bad("bad VP8 frame");
      const w = b.readUInt16LE(data + 6) & 0x3fff, h = b.readUInt16LE(data + 8) & 0x3fff;
      if (!width) { width = w; height = h; }
      image++;
    } else if (id === "VP8L") {
      if (size < 5 || b[data] !== 0x2f) return bad("bad VP8L frame");
      const bits = b.readUInt32LE(data + 1);
      const w = (bits & 0x3fff) + 1, h = ((bits >>> 14) & 0x3fff) + 1;
      if (!width) { width = w; height = h; }
      image++;
    } else if (id === "ANIM" || id === "ANMF") return bad("animated WebP is not accepted");
    first = false;
    off = data + size + (size & 1);
  }
  if (off !== b.length) return bad("trailing bytes");
  if (image !== 1) return bad("expected exactly one image frame");
  if (width < MIN_SIDE || height < MIN_SIDE || width > MAX_SIDE || height > MAX_SIDE) return bad("dimensions out of range");
  return { ok: true, width, height };
}

const headers = extra => ({ "x-content-type-options": "nosniff", "cache-control": "no-store", ...extra });
const json = (body, status = 200) => Response.json(body, { status, headers: headers() });
const fail = (status, error) => json({ error }, status);
/* Uploaded art is write-once (onlyIfNew; a different image is refused with 409), so the CDN keeps it until the next deploy.
   The index of uploaded pictures changes while the worker runs, so it is kept only briefly. */
export const ART_CACHE = { browser: "public, max-age=86400", cdn: "public, durable, max-age=31536000" };
export const INDEX_CACHE = { browser: "public, max-age=300", cdn: "public, durable, max-age=600, stale-while-revalidate=3600" };

/** { "<normalized name>": "<slug>" } for every registered monster whose picture is in the store. */
async function artIndex(store, registry) {
  const names = {};
  const { blobs = [] } = await store.list({ prefix: "art/" });
  for (const { key } of blobs) {
    const slug = /^art\/(.+)\.webp$/.exec(key)?.[1];
    if (slug && SLUG.test(slug) && Object.hasOwn(registry, slug)) names[normalizeMonsterName(registry[slug])] = slug;
  }
  return names;
}

function secretState(secret) {
  return typeof secret === "string" && secret.length >= MIN_SECRET ? "ok" : "missing";
}
function authorized(req, secret) {
  const m = /^Bearer ([\x21-\x7e]{1,512})$/.exec(req.headers.get("authorization") || "");
  if (!m) return false;
  return timingSafeEqual(createHash("sha256").update(m[1]).digest(), createHash("sha256").update(secret).digest());
}
/** null when the caller may write; otherwise the refusal. Order: config before credentials, so nothing leaks either way. */
function writeGate(req, env) {
  if (!WRITE_CONTEXTS.has(env.context)) return fail(403, "Artwork writes are disabled in this deploy context.");
  if (secretState(env.secret) !== "ok") return fail(503, "Artwork writes are not configured.");
  if (!authorized(req, env.secret)) return fail(401, "Unauthorized");
  return null;
}

async function readBody(req) {
  const len = req.headers.get("content-length");
  if (len !== null && (!/^\d+$/.test(len) || Number(len) > MAX_BYTES)) return { error: fail(413, "Image too large (max 2 MiB).") };
  if (!req.body) return { error: fail(400, "Empty body") };
  const reader = req.body.getReader(), chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel().catch(() => {}); return { error: fail(413, "Image too large (max 2 MiB).") }; }
    chunks.push(value);
  }
  return { bytes: Buffer.concat(chunks) };
}

/** Validate, write once (onlyIfNew), then read back with strong consistency and compare checksums. */
async function writeImage(req, store, key, extraMeta) {
  if ((req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() !== "image/webp") return fail(415, "Content-Type must be image/webp");
  const claimed = (req.headers.get("x-content-sha256") || "").toLowerCase();
  if (!HEX64.test(claimed)) return fail(400, "X-Content-SHA256 (hex SHA-256 of the body) is required");
  const { bytes, error } = await readBody(req);
  if (error) return error;
  const digest = sha256(bytes);
  if (digest !== claimed) return fail(400, "Checksum does not match the body");
  const info = inspectWebp(bytes);
  if (!info.ok) return fail(422, `Invalid WebP: ${info.why}`);
  const metadata = { sha256: digest, bytes: String(bytes.length), width: String(info.width), height: String(info.height),
    contentType: "image/webp", uploadedAt: new Date().toISOString(), ...extraMeta };
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const result = await store.set(key, ab, { onlyIfNew: true, metadata });
  if (!result?.modified) {
    const existing = await store.getWithMetadata(key, { type: "arrayBuffer" });
    if (existing?.metadata?.sha256 === digest && existing.data && sha256(Buffer.from(existing.data)) === digest)
      return json({ status: "already-present", key, sha256: digest, etag: existing.etag ?? null });
    return fail(409, "An image already exists for this key; artwork is write-once.");
  }
  const back = await store.getWithMetadata(key, { type: "arrayBuffer" });
  const backSum = back?.data ? sha256(Buffer.from(back.data)) : null;
  if (backSum !== digest || back.metadata?.sha256 !== digest) return fail(502, "Readback verification failed; the object was left in place for inspection.");
  return json({ status: "created", key, sha256: digest, bytes: bytes.length, width: info.width, height: info.height, etag: back.etag ?? result.etag ?? null, verified: true }, 201);
}

async function readImage(req, store, key, cache, noun = "monster") {
  const cdn = cache.cdn ? { "netlify-cdn-cache-control": cache.cdn } : {};
  cache = cache.browser ?? cache;
  if (req.method === "HEAD") {
    const m = await store.getMetadata(key);
    if (!m) return new Response(null, { status: 404, headers: headers() });
    return new Response(null, { status: 200, headers: headers({ "content-type": "image/webp", "x-content-sha256": m.metadata?.sha256 || "", "cache-control": cache, ...cdn }) });
  }
  const r = await store.getWithMetadata(key, { type: "arrayBuffer" });
  if (!r) return fail(404, `No artwork stored for this ${noun} yet`);
  const data = Buffer.from(r.data);
  const sum = sha256(data);
  if (r.metadata?.sha256 && r.metadata.sha256 !== sum) return fail(502, "Stored object failed its checksum");
  return new Response(data, { status: 200, headers: headers({ "content-type": "image/webp", "content-length": String(data.length),
    "x-content-sha256": sum, etag: `"${sum}"`, "cache-control": cache, ...cdn, "content-security-policy": "default-src 'none'; sandbox" }) });
}

/**
 * One kind of artwork (monsters here, items in item-art.mjs): its address, store, key salt and the word used in messages.
 * `handle(req, deps)`:
 * `store` holds the originals (uploads, the marker); `small` the copies shown (index, art reads). Without `small`, `store` is shown.
 * @param {{ store: object|null, small?: object|null, testStore?: object, registry: Record<string,string>, env: { context?: string, secret?: string } }} deps
 */
export function artService({ path, storeName, salt, noun }) {
  const Noun = noun[0].toUpperCase() + noun.slice(1);
  const slugOf = name => artSlug(name, salt, noun);
  return { slugOf, registryOf: entries => artRegistry(entries, salt, noun), handle };
async function handle(req, { store, small, testStore, registry, env }) {
  const shown = small === undefined ? store : small;
  const url = new URL(req.url);
  const parts = url.pathname.replace(/\/+$/, "").split("/").slice(1); // [path,"v1",route,arg?]
  if (parts[0] !== path || parts[1] !== "v1" || parts.length > 4) return fail(404, "Not found");
  const [, , route, arg] = parts;
  const m = req.method;
  if (route === "key" && !arg) {
    if (m !== "GET") return fail(405, "Method not allowed");
    const name = url.searchParams.get("name") || "";
    if (name.length > 200 || !normalizeMonsterName(name)) return fail(400, "name is required");
    const slug = slugOf(name);
    if (!registry[slug]) return fail(404, `${Noun} is not in the artwork registry`);
    return json({ slug, key: artBlobKey(slug), name: registry[slug] });
  }
  if (!store) return fail(503, "Artwork storage is unavailable.");
  try {
    if (route === "status" && !arg) {
      if (m !== "GET" && m !== "HEAD") return fail(405, "Method not allowed");
      const r = await store.get(MARKER_KEY, { type: "json" });
      const ok = !!(r && r.store === storeName && r.reserved === true);
      return json({ store: storeName, region: STORE_REGION, marker: ok ? { schema: r.schema, createdAt: r.createdAt } : null,
        markerPresent: ok, registryCount: Object.keys(registry).length,
        writes: WRITE_CONTEXTS.has(env.context) && secretState(env.secret) === "ok" ? "configured" : "disabled" });
    }
    if (route === "index" && !arg) {
      if (m !== "GET") return fail(405, "Method not allowed");
      if (!shown) return fail(503, "Artwork storage is unavailable.");
      const names = await artIndex(shown, registry);
      return Response.json({ count: Object.keys(names).length, names }, { headers: headers({ "cache-control": INDEX_CACHE.browser, "netlify-cdn-cache-control": INDEX_CACHE.cdn }) });
    }
    if (route === "init" && !arg) {
      if (m !== "POST") return fail(405, "Method not allowed");
      const gate = writeGate(req, env); if (gate) return gate;
      const marker = { store: storeName, reserved: true, schema: 1, purpose: `Reserved metadata marker for Realms Unbound ${noun} artwork. Holds no artwork.`,
        keyScheme: "art/<slug>-<12 hex of sha256(salt + normalized name)>.webp", createdAt: new Date().toISOString() };
      const res = await store.setJSON(MARKER_KEY, marker, { onlyIfNew: true });
      const back = await store.get(MARKER_KEY, { type: "json" });
      if (!back || back.store !== storeName || back.reserved !== true) return fail(502, "Marker readback failed");
      return json({ status: res?.modified ? "created" : "already-present", marker: back }, res?.modified ? 201 : 200);
    }
    if (route === "art" && arg) {
      if (!SLUG.test(arg) || !Object.hasOwn(registry, arg)) return fail(404, `${Noun} is not in the artwork registry`);
      const key = artBlobKey(arg);
      if (m === "GET" || m === "HEAD") { if (!shown) return fail(503, "Artwork storage is unavailable."); return await readImage(req, shown, key, ART_CACHE, noun); }
      if (m === "PUT") { const gate = writeGate(req, env); if (gate) return gate; return await writeImage(req, store, key, { name: registry[arg].slice(0, 200), slug: arg }); }
      return fail(405, "Method not allowed");
    }
    if (route === "test" && arg) {
      if (!UUID.test(arg)) return fail(400, "Test id must be a random UUID v4");
      const gate = writeGate(req, env); if (gate) return gate;
      if (!testStore) return fail(503, "Isolated test storage is unavailable.");
      const key = testBlobKey(arg);
      if (m === "PUT") return await writeImage(req, testStore, key, { test: "true" });
      if (m === "GET" || m === "HEAD") return await readImage(req, testStore, key, "no-store");
      if (m === "DELETE") { await testStore.delete(key); const gone = !(await testStore.getMetadata(key)); return json({ status: gone ? "deleted" : "delete-unconfirmed", key }, gone ? 200 : 502); }
      return fail(405, "Method not allowed");
    }
    return fail(404, "Not found");
  } catch (error) {
    console.error(path, route, error?.message || error);
    return fail(503, "Artwork storage request failed.");
  }
}
}

const monsters = artService({ path: "monster-art", storeName: STORE_NAME, salt: KEY_SALT, noun: "monster" });
export const monsterArtSlug = monsters.slugOf, buildRegistry = monsters.registryOf, monsterArt = monsters.handle;

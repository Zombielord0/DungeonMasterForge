import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { monsterArt, monsterArtSlug, normalizeMonsterName, inspectWebp, buildRegistry, sha256, MARKER_KEY, MAX_BYTES } from "../netlify/lib/monster-art.mjs";
import reg from "../netlify/lib/monster-art-registry.mjs";

const lossy = readFileSync(new URL("./fixtures/monster-art-lossy.webp", import.meta.url));
const lossless = readFileSync(new URL("./fixtures/monster-art-lossless.webp", import.meta.url));
const SECRET = "s".repeat(40);

function memStore() {
  const m = new Map(); let n = 0;
  return {
    m,
    async set(k, v, o = {}) { if (o.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, { data: Buffer.from(v), metadata: o.metadata || {}, etag: `e${++n}` }); return { modified: true, etag: `e${n}` }; },
    async setJSON(k, v, o) { return this.set(k, Buffer.from(JSON.stringify(v)), o); },
    async get(k, o) { const e = m.get(k); if (!e) return null; return o?.type === "json" ? JSON.parse(e.data.toString()) : e.data.toString(); },
    async getMetadata(k) { const e = m.get(k); return e ? { etag: e.etag, metadata: e.metadata } : null; },
    async getWithMetadata(k) { const e = m.get(k); return e ? { data: e.data.buffer.slice(e.data.byteOffset, e.data.byteOffset + e.data.length), etag: e.etag, metadata: e.metadata } : null; },
    async delete(k) { m.delete(k); },
  };
}
const slug = Object.keys(reg.entries)[0];
const call = (store, method, path, { body, auth = SECRET, sum, testStore, type = "image/webp", env = { context: "deploy-preview", secret: SECRET } } = {}) => {
  const h = {};
  if (auth) h.authorization = `Bearer ${auth}`;
  if (body) { h["content-type"] = type; h["x-content-sha256"] = sum ?? sha256(body); }
  return monsterArt(new Request(`https://x.test${path}`, { method, headers: h, body }), { store, testStore, registry: reg.entries, env });
};

test("registry matches the 14 prompt shards and every key is unique", () => {
  const dir = new URL("../data/monster-artwork/", import.meta.url);
  const files = readdirSync(dir).filter(f => /^prompts-\d+\.json$/.test(f));
  const entries = files.flatMap(f => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
  assert.equal(files.length, 14);
  assert.equal(entries.length, 3254);
  assert.deepEqual(buildRegistry(entries), reg.entries);
  assert.equal(reg.count, 3254);
  for (const s of Object.keys(reg.entries)) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*-[0-9a-f]{12}$/);
});

test("keys are deterministic, normalised, and distinguish near-identical names", () => {
  assert.equal(monsterArtSlug("Aberrant Death's Head"), monsterArtSlug("  aberrant   DEATH’S head "));
  assert.equal(normalizeMonsterName("Ｆｏｏ  Bar"), "foo bar");
  assert.notEqual(monsterArtSlug("Death's Head"), monsterArtSlug("Deaths Head"));
  assert.match(monsterArtSlug("Ünïcode Wyrm"), /^unicode-wyrm-[0-9a-f]{12}$/);
  assert.ok(monsterArtSlug("x".repeat(500)).length <= 77);
  assert.throws(() => buildRegistry([{ name: "A" }, { name: " a " }]), /duplicate/);
});

test("WebP validation accepts real files and rejects malformed ones", () => {
  assert.deepEqual(inspectWebp(lossy), { ok: true, width: 96, height: 54 });
  assert.deepEqual(inspectWebp(lossless), { ok: true, width: 96, height: 54 });
  const bad = Buffer.from(lossy); bad.write("WEBQ", 8); assert.equal(inspectWebp(bad).ok, false);
  const short = Buffer.from(lossy.subarray(0, lossy.length - 4)); assert.equal(inspectWebp(short).ok, false);
  const over = Buffer.from(lossy); over.writeUInt32LE(over.readUInt32LE(16) + 100, 16); assert.equal(inspectWebp(over).ok, false);
  assert.equal(inspectWebp(Buffer.from("<svg onload=alert(1)>")).ok, false);
  assert.equal(inspectWebp(Buffer.alloc(MAX_BYTES + 1)).ok, false);
});

test("writes fail closed without a proper secret, outside preview, or with a wrong token", async () => {
  const s = memStore();
  for (const secret of [undefined, "", "short"]) {
    const r = await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, env: { context: "deploy-preview", secret } });
    assert.equal(r.status, 503);
  }
  for (const context of ["production", "branch-deploy", "dev", undefined]) {
    assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, env: { context, secret: SECRET } })).status, 403);
  }
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, auth: "t".repeat(40) })).status, 401);
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, auth: null })).status, 401);
  assert.equal((await call(s, "POST", "/monster-art/v1/init", { auth: null })).status, 401);
  assert.equal(s.m.size, 0);
  const body = await (await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, env: { context: "deploy-preview" } })).text();
  assert.ok(!body.includes(SECRET));
});

test("only allowlisted monsters, valid WebP and matching checksums are stored", async () => {
  const s = memStore();
  assert.equal((await call(s, "PUT", "/monster-art/v1/art/not-a-monster-000000000000", { body: lossy })).status, 404);
  assert.equal((await call(s, "PUT", "/monster-art/v1/art/..%2F__meta%2Fstore-marker.json", { body: lossy })).status, 404);
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, sum: "0".repeat(64) })).status, 400);
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy, type: "image/png" })).status, 415);
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: Buffer.from("RIFF0000WEBPjunkjunkjunkjunk") })).status, 422);
  assert.equal(s.m.size, 0);
});

test("upload is write-once, verified by readback, and readable by anyone", async () => {
  const s = memStore();
  const r = await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy });
  assert.equal(r.status, 201);
  const j = await r.json();
  assert.equal(j.verified, true); assert.equal(j.sha256, sha256(lossy)); assert.equal(j.key, `art/${slug}.webp`);
  assert.equal((await (await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).json()).status, "already-present");
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossless })).status, 409);
  const stored = s.m.get(`art/${slug}.webp`), saved = Buffer.from(stored.data);
  stored.data[40] ^= 0xff; /* bytes corrupted, metadata unchanged: a re-upload must not report success */
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).status, 409);
  stored.data = saved;
  const g = await call(s, "GET", `/monster-art/v1/art/${slug}`, { auth: null });
  assert.equal(g.status, 200); assert.equal(g.headers.get("content-type"), "image/webp");
  assert.equal(g.headers.get("x-content-sha256"), sha256(lossy));
  assert.ok(Buffer.from(await g.arrayBuffer()).equals(lossy));
  assert.equal((await call(s, "DELETE", `/monster-art/v1/art/${slug}`)).status, 405);
  assert.ok(s.m.has(`art/${slug}.webp`));
});

test("a corrupted readback is reported, not accepted", async () => {
  const s = memStore();
  const real = s.getWithMetadata.bind(s);
  s.getWithMetadata = async k => { const r = await real(k); const d = Buffer.from(r.data); d[30] ^= 0xff; return { ...r, data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length) }; };
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).status, 502);
});

test("marker init is idempotent and status reports it without secrets", async () => {
  const s = memStore();
  assert.equal((await (await call(s, "GET", "/monster-art/v1/status", { auth: null })).json()).markerPresent, false);
  assert.equal((await call(s, "POST", "/monster-art/v1/init")).status, 201);
  const first = s.m.get(MARKER_KEY).data.toString();
  assert.equal((await call(s, "POST", "/monster-art/v1/init")).status, 200);
  assert.equal(s.m.get(MARKER_KEY).data.toString(), first);
  const st = await (await call(s, "GET", "/monster-art/v1/status", { auth: null })).json();
  assert.equal(st.markerPresent, true); assert.equal(st.registryCount, 3254); assert.equal(st.writes, "configured");
  assert.ok(!JSON.stringify(st).includes(SECRET));
});

test("test keys are isolated, need the worker secret, and only they can be deleted", async () => {
  const s = memStore(), isolated = memStore(), id = randomUUID();
  await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy });
  assert.equal((await call(s, "PUT", "/monster-art/v1/test/not-a-uuid", { body: lossy })).status, 400);
  assert.equal((await call(s, "GET", `/monster-art/v1/test/${id}`, { auth: null })).status, 401);
  assert.equal((await call(s, "PUT", `/monster-art/v1/test/${id}`, { body: lossless })).status, 503);
  assert.equal((await call(s, "PUT", `/monster-art/v1/test/${id}`, { body: lossless, testStore: isolated })).status, 201);
  assert.ok(isolated.m.has(`__test/${id}.webp`));
  assert.ok(!s.m.has(`__test/${id}.webp`));
  const g = await call(s, "GET", `/monster-art/v1/test/${id}`, { testStore: isolated });
  assert.ok(Buffer.from(await g.arrayBuffer()).equals(lossless));
  assert.equal((await (await call(s, "DELETE", `/monster-art/v1/test/${id}`, { testStore: isolated })).json()).status, "deleted");
  assert.deepEqual([...s.m.keys()], [`art/${slug}.webp`]);
  assert.equal(isolated.m.size, 0);
});

test("key lookup by name", async () => {
  const r = await call(null, "GET", `/monster-art/v1/key?name=${encodeURIComponent("  AARAKOCRA ")}`, { auth: null });
  assert.equal((await r.json()).slug, monsterArtSlug("Aarakocra"));
  assert.equal((await call(null, "GET", "/monster-art/v1/key?name=Nonexistent%20Thing", { auth: null })).status, 404);
  assert.equal((await call(null, "GET", "/monster-art/v1/status", { auth: null })).status, 503);
  assert.equal((await call(null, "GET", "/monster-art/v1/key?name=%20%20%20", { auth: null })).status, 400);
});

test("the index lists only stored, registered pictures by normalized name, with short caching", async () => {
  const s = memStore();
  s.list = async ({ prefix }) => ({ blobs: [...s.m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key, etag: "e" })) });
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).status, 201);
  await s.set("art/not-a-monster-000000000000.webp", lossy);
  await s.set(MARKER_KEY, Buffer.from("{}"));
  const r = await call(s, "GET", "/monster-art/v1/index", { auth: null });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { count: 1, names: { [normalizeMonsterName(reg.entries[slug])]: slug } });
  assert.match(r.headers.get("cache-control"), /max-age=300/);
  assert.match(r.headers.get("netlify-cdn-cache-control"), /max-age=600/);
  assert.equal((await call(s, "POST", "/monster-art/v1/index")).status, 405);
});

test("stored pictures are cached by the CDN; a storage failure is a 503 that is logged", async () => {
  const s = memStore();
  await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy });
  const g = await call(s, "GET", `/monster-art/v1/art/${slug}`, { auth: null });
  assert.match(g.headers.get("cache-control"), /public, max-age=86400/);
  assert.match(g.headers.get("netlify-cdn-cache-control"), /durable/);
  s.getWithMetadata = async () => { throw new Error("edge said no"); };
  const logged = [], real = console.error; console.error = (...a) => logged.push(a.join(" "));
  try { assert.equal((await call(s, "GET", `/monster-art/v1/art/${slug}`, { auth: null })).status, 503); }
  finally { console.error = real; }
  assert.ok(logged.some(l => l.includes("edge said no")));
});

test("the function opens the site-wide store without a region (a region broke every read)", () => {
  const src = readFileSync(new URL("../netlify/functions/monster-art.mjs", import.meta.url), "utf8");
  const site = /const siteStoreOptions = (\{[^}]*\})/.exec(src);
  assert.ok(site, "site store options are declared");
  assert.doesNotMatch(site[1], /region/);
  assert.match(src, /getStore\(siteStoreOptions\)/);
});

test("the function opens the store on every request (a kept store's Blobs token expires)", () => {
  const src = readFileSync(new URL("../netlify/functions/monster-art.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\?\?=\s*getStore/, "no store kept between requests");
  const handler = src.slice(src.indexOf("export default"));
  assert.match(handler, /let store;[\s\S]*store = getStore\(siteStoreOptions\)/, "the store is made inside the request handler");
});

test("pictures are shown from the small store; uploads still go to the originals (2026-12-21)", async () => {
  const originals = memStore(), small = memStore();
  for (const s of [originals, small]) s.list = async ({ prefix }) => ({ blobs: [...s.m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key, etag: "e" })) });
  const call2 = (method, path, opts = {}) => {
    const h = {}; if (opts.body) { h.authorization = `Bearer ${SECRET}`; h["content-type"] = "image/webp"; h["x-content-sha256"] = sha256(opts.body); }
    return monsterArt(new Request(`https://x.test${path}`, { method, headers: h, body: opts.body }), { store: originals, small, registry: reg.entries, env: { context: "deploy-preview", secret: SECRET } });
  };
  assert.equal((await call2("PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).status, 201);
  assert.ok(originals.m.has(`art/${slug}.webp`) && !small.m.has(`art/${slug}.webp`), "the upload is an original");
  assert.equal((await (await call2("GET", "/monster-art/v1/index")).json()).count, 0, "not shown until its small copy exists");
  assert.equal((await call2("GET", `/monster-art/v1/art/${slug}`)).status, 404);
  await small.set(`art/${slug}.webp`, lossy, { metadata: { sha256: sha256(lossy) } });
  assert.equal((await (await call2("GET", "/monster-art/v1/index")).json()).count, 1);
  assert.equal((await call2("GET", `/monster-art/v1/art/${slug}`)).status, 200);
  assert.equal((await call2("HEAD", `/monster-art/v1/art/${slug}`)).status, 200);
});

test("the function opens the small store for showing pictures, on every request", () => {
  const src = readFileSync(new URL("../netlify/functions/monster-art.mjs", import.meta.url), "utf8");
  const handler = src.slice(src.indexOf("export default"));
  assert.match(handler, /small = getStore\(smallStoreOptions\)/);
  assert.match(src, /const smallStoreOptions = \{ name: SMALL_STORE_NAME, consistency: "strong" \}/);
});

test("if the small store can't be opened, pictures are a 503 but status still works", async () => {
  const originals = memStore();
  await originals.setJSON(MARKER_KEY, { store: "monster-artwork-v1", reserved: true, schema: 1 });
  const go = (method, path) => monsterArt(new Request(`https://x.test${path}`, { method }), { store: originals, small: null, registry: reg.entries, env: {} });
  assert.equal((await go("GET", "/monster-art/v1/index")).status, 503);
  assert.equal((await go("GET", `/monster-art/v1/art/${slug}`)).status, 503);
  assert.equal((await go("HEAD", `/monster-art/v1/art/${slug}`)).status, 503);
  assert.equal((await go("GET", "/monster-art/v1/status")).status, 200);
});

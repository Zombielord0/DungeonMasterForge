// The item artwork endpoints (/item-art/v1/*): the monster artwork's code with its own address, stores and key salt.
// test/monster-art.test.mjs covers the shared upload checks in full; this covers what is the items' own.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { itemArt, itemArtSlug, buildItemRegistry, normalizeItemName, ITEM_STORE_NAME } from "../netlify/lib/item-art.mjs";
import { monsterArt, monsterArtSlug, sha256, MARKER_KEY } from "../netlify/lib/monster-art.mjs";
import reg from "../netlify/lib/item-art-registry.mjs";
import monsterReg from "../netlify/lib/monster-art-registry.mjs";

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
    async list({ prefix }) { return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; },
  };
}
const slug = itemArtSlug("Bag of Holding");
const call = (store, method, path, { body, auth = SECRET, small, testStore, env = { context: "deploy-preview", secret: SECRET } } = {}) => {
  const h = {};
  if (auth) h.authorization = `Bearer ${auth}`;
  if (body) { h["content-type"] = "image/webp"; h["x-content-sha256"] = sha256(body); }
  return itemArt(new Request(`https://x.test${path}`, { method, headers: h, body }), { store, small, testStore, registry: reg.entries, env });
};

test("the registry matches the item list, and every key is unique and well formed", () => {
  const dir = new URL("../data/item-artwork/", import.meta.url);
  const files = readdirSync(dir).filter(f => /^prompts-\d+\.json$/.test(f));
  const entries = files.flatMap(f => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
  assert.deepEqual(buildItemRegistry(entries), reg.entries);
  assert.equal(reg.count, entries.length);
  assert.equal(reg.shards, files.length);
  assert.equal(reg.store, ITEM_STORE_NAME);
  assert.equal(new Set(entries.map(e => e.key)).size, entries.length, "every key is different, so it can name a file");
  const listed = new Set(entries.map(e => normalizeItemName(e.name))), data = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
  const names = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(x => x && typeof x === "object" && (typeof x.n === "string" ? names.push(x.n) : walk(x))); else if (o && typeof o === "object") Object.values(o).forEach(walk); };
  walk(data("items.json")); walk(data("extra-items.json")); data("archive-item-index.json").forEach(f => walk(data(f)));
  data("book-references.json").forEach(r => r.kind === "Item" && names.push(r.name));
  assert.ok(names.length > 3000);
  assert.deepEqual(names.filter(n => !listed.has(normalizeItemName(n))), [], "every item in the site's data is listed (run npm run art:items:list)");
  for (const e of entries) { assert.ok(e.name && e.prompt.includes(e.name)); assert.equal(e.status, "pending"); }
  for (const s of Object.keys(reg.entries)) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*-[0-9a-f]{12}$/);
  for (const name of ["Bag of Holding", "Club", "Potion of Healing", "Vorpal Sword"]) assert.ok(reg.entries[itemArtSlug(name)], name);
});

test("item keys are the items' own: never the key a monster of the same name has", () => {
  assert.equal(itemArtSlug("Bag of Holding"), itemArtSlug("  bag   of HOLDING "));
  assert.equal(normalizeItemName("Ｂａｇ  of Holding"), "bag of holding");
  assert.notEqual(itemArtSlug("Mimic"), monsterArtSlug("Mimic"));
  assert.match(itemArtSlug("+1 Fate Dealer's Deck"), /^1-fate-dealers-deck-[0-9a-f]{12}$/);
  assert.match(itemArtSlug("+++"), /^item-[0-9a-f]{12}$/);
  assert.throws(() => itemArtSlug("  "), /empty item name/);
  assert.throws(() => buildItemRegistry([{ name: "Rope" }, { name: " rope " }]), /duplicate item name/);
  assert.equal(Object.keys(reg.entries).filter(s => Object.hasOwn(monsterReg.entries, s)).length, 0);
});

test("each kind answers only at its own address", async () => {
  const s = memStore();
  assert.equal((await call(s, "GET", "/monster-art/v1/status", { auth: null })).status, 404);
  assert.equal((await call(s, "PUT", `/monster-art/v1/art/${slug}`, { body: lossy })).status, 404);
  const asMonster = await monsterArt(new Request(`https://x.test/monster-art/v1/art/${slug}`, { method: "PUT", body: lossy,
    headers: { authorization: `Bearer ${SECRET}`, "content-type": "image/webp", "x-content-sha256": sha256(lossy) } }),
    { store: s, registry: monsterReg.entries, env: { context: "deploy-preview", secret: SECRET } });
  assert.equal(asMonster.status, 404, "an item's key is not in the monster registry");
  assert.equal(s.m.size, 0);
});

test("an item picture is uploaded once by the worker, then read by anyone and listed", async () => {
  const s = memStore();
  const key = await (await call(s, "GET", "/item-art/v1/key?name=bag%20of%20holding", { auth: null })).json();
  assert.deepEqual(key, { slug, key: `art/${slug}.webp`, name: "Bag of Holding" });
  const unknown = await call(s, "GET", "/item-art/v1/key?name=Definitely%20Not%20An%20Item", { auth: null });
  assert.equal(unknown.status, 404); assert.equal((await unknown.json()).error, "Item is not in the artwork registry");
  const none = await call(s, "GET", `/item-art/v1/art/${slug}`, { auth: null });
  assert.equal(none.status, 404); assert.equal((await none.json()).error, "No artwork stored for this item yet");

  assert.equal((await call(s, "PUT", "/item-art/v1/art/not-an-item-000000000000", { body: lossy })).status, 404);
  assert.equal((await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossy, auth: null })).status, 401);
  assert.equal((await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossy, env: { context: "production", secret: SECRET } })).status, 403);
  assert.equal((await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossy, env: { context: "deploy-preview" } })).status, 503);
  assert.equal(s.m.size, 0);
  const put = await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossy });
  assert.equal(put.status, 201); assert.equal((await put.json()).verified, true);
  assert.equal(s.m.get(`art/${slug}.webp`).metadata.name, "Bag of Holding");
  assert.equal((await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossless })).status, 409);
  assert.equal((await call(s, "DELETE", `/item-art/v1/art/${slug}`)).status, 405);

  const got = await call(s, "GET", `/item-art/v1/art/${slug}`, { auth: null });
  assert.equal(got.status, 200); assert.equal(got.headers.get("content-type"), "image/webp");
  assert.ok(Buffer.from(await got.arrayBuffer()).equals(lossy));
  const index = await (await call(s, "GET", "/item-art/v1/index", { auth: null })).json();
  assert.deepEqual(index, { count: 1, names: { "bag of holding": slug } });
});

test("the site shows the small copies: a picture only counts once its small copy exists", async () => {
  const s = memStore(), small = memStore();
  await call(s, "PUT", `/item-art/v1/art/${slug}`, { body: lossy, small });
  assert.equal(small.m.size, 0, "uploads go to the originals");
  assert.equal((await call(s, "GET", `/item-art/v1/art/${slug}`, { auth: null, small })).status, 404);
  assert.equal((await (await call(s, "GET", "/item-art/v1/index", { auth: null, small })).json()).count, 0);
  await small.set(`art/${slug}.webp`, lossless, { metadata: { sha256: sha256(lossless) } });
  const got = await call(s, "GET", `/item-art/v1/art/${slug}`, { auth: null, small });
  assert.ok(Buffer.from(await got.arrayBuffer()).equals(lossless));
  assert.equal((await (await call(s, "GET", "/item-art/v1/index", { auth: null, small })).json()).count, 1);
});

test("the marker and status name the item store, and test pictures stay in their own store", async () => {
  const s = memStore(), isolated = memStore(), id = randomUUID();
  assert.equal((await call(s, "POST", "/item-art/v1/init")).status, 201);
  const marker = JSON.parse(s.m.get(MARKER_KEY).data.toString());
  assert.equal(marker.store, "item-artwork-v1"); assert.match(marker.purpose, /item artwork/);
  const st = await (await call(s, "GET", "/item-art/v1/status", { auth: null })).json();
  assert.equal(st.store, "item-artwork-v1"); assert.equal(st.markerPresent, true); assert.equal(st.registryCount, reg.count); assert.equal(st.writes, "configured");
  assert.ok(!JSON.stringify(st).includes(SECRET));
  assert.equal((await call(s, "PUT", `/item-art/v1/test/${id}`, { body: lossy, testStore: isolated })).status, 201);
  assert.equal(s.m.size, 1, "only the marker is in the site-wide store");
  assert.equal((await call(s, "DELETE", `/item-art/v1/test/${id}`, { testStore: isolated })).status, 200);
  assert.equal(isolated.m.size, 0);
});

test("the item function opens its stores on every request, without a region, and is served at /item-art/v1", () => {
  const src = readFileSync(new URL("../netlify/functions/item-art.mjs", import.meta.url), "utf8");
  const site = /const siteStoreOptions = (\{[^}]*\})/.exec(src);
  assert.ok(site); assert.doesNotMatch(site[1], /region/);
  assert.doesNotMatch(src, /\?\?=\s*getStore/, "no store kept between requests");
  const handler = src.slice(src.indexOf("export default"));
  assert.match(handler, /let store;[\s\S]*store = getStore\(siteStoreOptions\)/);
  assert.match(handler, /small = getStore\(smallStoreOptions\)/);
  assert.match(src, /const smallStoreOptions = \{ name: ITEM_SMALL_STORE_NAME, consistency: "strong" \}/);
  assert.match(src, /export const config = \{ path: "\/item-art\/v1\/\*" \}/);
  assert.match(readFileSync(new URL("../src/sw.js", import.meta.url), "utf8"), /startsWith\("\/item-art\/"\)/, "the offline helper leaves item pictures alone");
});

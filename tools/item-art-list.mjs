// Writes data/item-artwork/prompts-*.json: one entry for every item name the site shows (gear and magic items, both
// rules editions, the extra books, the archive, and the Compendium's item references from data/book-references.json),
// for the job that paints the item pictures. Same shape as data/monster-artwork/prompts-*.json. Same-named items from
// different books share one entry, as monsters do. Every entry's key is different, so it can be used as a file name.
//   npm run art:items:list     build the site, then write the list. Names already listed keep their entry, key and
//                              status, and a name that has left the site stays listed, so its stored picture still shows.
// Then run npm run art:items:registry.
import { readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { normalizeItemName } from "../netlify/lib/item-art.mjs";

const PER_SHARD = 250;
const assets = new URL("../public/assets/", import.meta.url), dir = new URL("../data/item-artwork/", import.meta.url);
const DMDATA = {};
for (const f of readdirSync(assets).filter(f => /^(items|extra-items)\.[0-9a-f]+\.js$/.test(f))) new Function("window", readFileSync(new URL(f, assets), "utf8"))({ DMDATA });
if (!DMDATA.itemData || !DMDATA.itemExtra) throw new Error("Run npm run build:app first: the built item lists are missing");
const found = [];
const walk = o => { if (Array.isArray(o)) o.forEach(x => x && typeof x === "object" && (typeof x.n === "string" ? found.push(x) : walk(x))); else if (o && typeof o === "object") Object.values(o).forEach(walk); };
Object.values(DMDATA).forEach(text => walk(JSON.parse(text)));
for (const r of JSON.parse(readFileSync(new URL("../data/book-references.json", import.meta.url), "utf8"))) {
  if (r.kind === "Item" && typeof r.name === "string") found.push({ n: r.name, type: (r.details || []).find(d => d[0] === "Type")?.[1] });
}

const old = new Map(readdirSync(dir).filter(f => /^prompts-\d+\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(new URL(f, dir), "utf8"))).map(e => [normalizeItemName(e.name), e]));
const key = name => normalizeItemName(name).normalize("NFKD").replace(/\p{M}+/gu, "").replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
const kind = x => String(x.type || x.cat || x.g || "item").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 80);
const byName = new Map(old), keys = new Set([...old.values()].map(e => e.key));
const freeKey = name => { const base = key(name); let k = base; for (let i = 2; keys.has(k); i++) k = `${base}-${i}`; keys.add(k); return k; };
for (const x of [...found].sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : 0))) {
  const norm = normalizeItemName(x.n);
  if (!norm || byName.has(norm)) continue;
  byName.set(norm, { key: freeKey(x.n), name: x.n.replace(/\s+/g, " ").trim(),
    prompt: `Original realistic hand-painted dark fantasy illustration of ${x.n.replace(/\s+/g, " ").trim()}, ${kind(x)}. Depict the object itself with recognizable details appropriate to its name; do not copy published artwork. Single item as focal subject on a simple dark backdrop, cinematic lighting, muted antiqued palette, detailed textures, readable silhouette, centered composition, no hands or people, no lettering, borders or logos.`,
    status: "pending" });
}
const entries = [...byName.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.name < b.name ? -1 : 1));
readdirSync(dir).filter(f => /^prompts-\d+\.json$/.test(f)).forEach(f => rmSync(new URL(f, dir)));
let n = 0;
for (let i = 0; i < entries.length; i += PER_SHARD) writeFileSync(new URL(`prompts-${String(++n).padStart(2, "0")}.json`, dir), JSON.stringify(entries.slice(i, i + PER_SHARD), null, 1) + "\n");
console.log(`wrote ${entries.length} items in ${n} files (${entries.length - old.size} new)`);

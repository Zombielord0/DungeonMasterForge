// The extra books' page join (tools/extra-pages.mjs, 2026-12-07).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { joinOptionPages, joinSpellPages } from "../tools/extra-pages.mjs";

const options = [
  { id: "a", kind: "feat", name: "Diehard", src: "toh" },
  { id: "b", kind: "subclass", cls: "Monk", name: "Way of the Wildcat", src: "toh" },
  { id: "c", kind: "subclass", cls: "Druid", name: "Way of the Wildcat", src: "toh" },
  { id: "d", kind: "feat", name: "Diehard", src: "other" }
];

test("a page joins by kind and name, and a subclass by its class too", () => {
  const out = joinOptionPages(options, { options: { toh: { "feat|Diehard": 183, "subclass|Monk|Way of the Wildcat": 97 } } });
  assert.deepEqual(out.map(row => row.page), [183, 97, undefined, undefined]);
  assert.equal(options[0].page, undefined, "the input is not changed");
});

test("a key that matches no entry stops the build", () => {
  assert.throws(() => joinOptionPages(options, { options: { toh: { "feat|Die Hard": 183 } } }), /no option toh "feat\|Die Hard"/);
  assert.throws(() => joinSpellPages([{ n: "Ambush", src: "toh" }], { spells: { toh: { Ambush: 273, Ambsh: 273 } } }), /no spell toh "Ambsh"/);
});

test("a page can't replace a different one, and must be a page number", () => {
  assert.throws(() => joinOptionPages([{ ...options[0], page: 12 }], { options: { toh: { "feat|Diehard": 183 } } }), /p\. 12 already/);
  assert.deepEqual(joinOptionPages([{ ...options[0], page: 183 }], { options: { toh: { "feat|Diehard": 183 } } })[0].page, 183);
  assert.throws(() => joinOptionPages(options, { options: { toh: { "feat|Diehard": "183" } } }), /whole page number/);
});

test("every Tome of Heroes and Tal'Dorei option and Tome of Heroes spell in the data has its page", () => {
  const pages = JSON.parse(readFileSync(new URL("../data/extra-pages.json", import.meta.url)));
  const opts = joinOptionPages(JSON.parse(readFileSync(new URL("../data/extra-options.json", import.meta.url))), pages);
  const spells = joinSpellPages(JSON.parse(readFileSync(new URL("../data/extra-spells.json", import.meta.url))), pages);
  assert.deepEqual(opts.filter(row => ["toh", "tdcs"].includes(row.src) && !row.page).map(row => row.name), []);
  assert.deepEqual(spells.filter(row => row.src === "toh" && !row.page).map(row => row.n), []);
  assert.equal(opts.find(row => row.id === "book-toh_alseid").page, 11);
});

// Pages for the Forge's own book rows (data/spells.json, items.json, monsters.json) that had none (2026-12-17).
import { joinCorePages } from "../tools/extra-pages.mjs";

test("a core page joins by book and name in either edition, and items by their magic-item list", () => {
  const spells = { "2014": [{ n: "Mind Sliver", src: "phb-2014" }], "2024": [{ n: "Mind Sliver", src: "phb-2024" }, { n: "Fireball" }] };
  const out = joinCorePages(spells, { core: { spells: { "phb-2024": { "Mind Sliver": 298 } } } }, "spells");
  assert.deepEqual(out["2024"].map(row => row.page), [298, undefined]);
  assert.equal(out["2014"][0].page, undefined, "another book's row of the same name is left alone");
  assert.equal(spells["2024"][0].page, undefined, "the input is not changed");
  const items = { "2014": { eq: [], mi: [] }, "2024": { eq: [{ n: "Club" }], mi: [{ n: "Hag Eye", src: "dmg-2024" }] } };
  const joined = joinCorePages(items, { core: { items: { "dmg-2024": { "Hag Eye": 265 } } } }, "items");
  assert.equal(joined["2024"].mi[0].page, 265);
  assert.deepEqual(joined["2024"].eq, items["2024"].eq);
});

test("a core key that matches no row, or a different page, stops the build", () => {
  const monsters = { "2014": [], "2024": [{ n: "Felhound", src: "wow", page: 228 }] };
  assert.throws(() => joinCorePages(monsters, { core: { monsters: { wow: { "Fel Hound": 228 } } } }, "monsters"), /no monster wow "Fel Hound"/);
  assert.throws(() => joinCorePages(monsters, { core: { monsters: { wow: { Felhound: 229 } } } }, "monsters"), /p\. 228 already/);
  assert.equal(joinCorePages(monsters, { core: { monsters: { wow: { Felhound: 228 } } } }, "monsters")["2024"][0].page, 228);
});

test("every book spell, magic item and monster in the Forge's own data has its page, except the online-only books", () => {
  const pages = JSON.parse(readFileSync(new URL("../data/extra-pages.json", import.meta.url)));
  const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
  const online = new Set(["lfl", "wthc"]);
  const missing = [];
  const spells = joinCorePages(read("spells"), pages, "spells"), items = joinCorePages(read("items"), pages, "items"), monsters = joinCorePages(read("monsters"), pages, "monsters");
  for (const ed of ["2014", "2024"]) {
    for (const row of [...spells[ed], ...items[ed].mi, ...monsters[ed]]) if (row.src && !online.has(row.src) && !row.page) missing.push(`${ed} ${row.src} ${row.n}`);
  }
  assert.deepEqual(missing, []);
  assert.equal(spells["2024"].find(row => row.n === "Mind Sliver").page, 298);
  assert.equal(items["2024"].mi.find(row => row.n === "Enspelled Armor").page, 258);
  assert.equal(monsters["2024"].find(row => row.n === "Mind Flayer" && row.src === "mm-2025").page, 214);
});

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

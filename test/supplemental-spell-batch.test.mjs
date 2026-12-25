import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { appendSupplementalSpellBatch } from "../tools/supplemental-spell-batch.mjs";

const json = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const batch = json("supplemental-spell-batch");
const books = json("extra-books").books;
const emptyCore = { "2014": [], "2024": [] };

test("twenty complete, source-tagged legacy spells append without rewriting existing slots", () => {
  const extra = [{ n: "Existing" }];
  const out = appendSupplementalSpellBatch(extra, json("spells"), batch, books);
  assert.equal(out[0], extra[0]);
  assert.equal(extra.length, 1);
  assert.equal(out.length, 21);
  for (const row of out.slice(1)) {
    assert.equal(row.ed, "2014");
    assert.ok(row.full && row.manualEffects && books[row.src] && row.page > 0);
    assert.ok(!row.ref && !row.referenceOnly && !row.rulesSummary);
  }
});

test("same-edition and previous cross-edition supplements cannot introduce ambiguous names", () => {
  const sample = batch.find(row => row.n === "Jim's Magic Missile");
  const equivalent = { ...sample, n: "  JIM’S MAGIC MISSILE  " };
  assert.throws(() => appendSupplementalSpellBatch([], { ...emptyCore, 2014: [equivalent] }, [sample], books), /already present/);
  assert.throws(() => appendSupplementalSpellBatch([{ ...equivalent, ed: undefined }], emptyCore, [sample], books), /already present/);
  assert.throws(() => appendSupplementalSpellBatch([], emptyCore, [sample, equivalent], books), /already present/);
  assert.throws(() => appendSupplementalSpellBatch([{ n: "Other Canonical Spell", aliases: ["Jim’s Magic Missile (2014)"] }], emptyCore, [sample], books), /already present/);
  assert.equal(appendSupplementalSpellBatch([], { ...emptyCore, 2024: [equivalent] }, [sample], books).length, 1);
});

test("incomplete provenance or resolution metadata fails closed", () => {
  for (const patch of [{ page: 0 }, { ed: "2025" }, { src: "unknown-source" }, { d: "" }, { manualEffects: false }]) {
    assert.throws(() => appendSupplementalSpellBatch([], emptyCore, [{ ...batch[0], ...patch }], books), /invalid printing/);
  }
});


test("dependent spells include complete, explicitly manual source appendices", () => {
  const spell = name => batch.find(row => row.n === name);
  assert.match(spell("Create Spelljamming Helm").d, /manual magic-item reference.*p\. 23/s);
  assert.match(spell("Spirit of Death").d, /Reaper Spirit .*Hit Points 40 \+ 10.*Bonus Actions.*Haunt Creature/s);
  assert.match(spell("Create Magen").d, /Demos Magen.*Galvan Magen.*Hypnos Magen.*Psychic Lash/s);
  assert.doesNotMatch(spell("Spirit of Death").d, /summonSpellLevel/);
  for (const [name, gp] of [["Gift of Gab", 2], ["Jim's Glowing Coin", 2], ["Jim's Magic Missile", 1]]) {
    assert.match(spell(name).d, new RegExp(`Royalty component:.*${gp} gp.*manually`));
  }
});

test("royalty costs are shown in the components and the text", () => {
  const cost = { "Gift of Gab": "2 gp", "Jim's Glowing Coin": "2 gp", "Jim's Magic Missile": "1 gp" };
  for (const [n, gp] of Object.entries(cost)) {
    const row = batch.find(r => r.n === n);
    assert.ok(row.m.includes("royalty " + gp), n + " components");
    assert.ok(row.d.includes("Royalty component (R): casting this spell costs " + gp), n + " text");
  }
});

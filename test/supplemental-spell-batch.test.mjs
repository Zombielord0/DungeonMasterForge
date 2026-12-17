import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { appendSupplementalSpellBatch } from "../tools/supplemental-spell-batch.mjs";

const json = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const batch = json("supplemental-spell-batch");
const books = json("extra-books").books;
const emptyCore = { "2014": [], "2024": [] };

test("ten complete, source-tagged legacy spells append without rewriting existing slots", () => {
  const extra = [{ n: "Existing" }];
  const out = appendSupplementalSpellBatch(extra, json("spells"), batch, books);
  assert.equal(out[0], extra[0]);
  assert.equal(extra.length, 1);
  assert.equal(out.length, 11);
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
  assert.equal(appendSupplementalSpellBatch([], { ...emptyCore, 2024: [equivalent] }, [sample], books).length, 1);
});

test("incomplete provenance or resolution metadata fails closed", () => {
  for (const patch of [{ page: 0 }, { ed: "2025" }, { src: "unknown-source" }, { d: "" }, { manualEffects: false }]) {
    assert.throws(() => appendSupplementalSpellBatch([], emptyCore, [{ ...batch[0], ...patch }], books), /invalid printing/);
  }
});

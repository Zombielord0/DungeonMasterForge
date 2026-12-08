// C5 rules (2026-12-08): every condition has its full rules in both rule sets (SRD 5.1 for 2014, the SRD 5.2.1 glossary for 2024).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CONDITION_KEYS, buildLegacyConditions, conditionRules } from "../tools/srd-conditions.mjs";
import { buildRevisedGlossary } from "../tools/ref-srd-2024-glossary.mjs";
const read = f => JSON.parse(fs.readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const legacyData = read("srd-5.1-conditions.json");

test("the 15 SRD 5.1 conditions become 2014 rules-glossary rows", () => {
  const rows = buildLegacyConditions(legacyData);
  assert.equal(rows.length, 15);
  for (const r of rows) {
    assert.equal(r.ed, "2014"); assert.equal(r.kind, "Other rules"); assert.equal(r.srdGlossary.source, "SRD 5.1");
    assert.match(r.name, / \[Condition\]$/);
  }
  assert.match(rows.find(r => r.name === "Exhaustion [Condition]").srdGlossary.text, /\| 6 +\| Death/);
});

test("both rule sets have every condition, each with its own text", () => {
  const rules = conditionRules(buildLegacyConditions(legacyData), buildRevisedGlossary(read("srd-2024-glossary.json")));
  for (const ed of ["2014", "2024"]) assert.deepEqual(Object.keys(rules[ed]).sort(), [...CONDITION_KEYS].sort(), ed);
  assert.match(rules["2014"].grappled.text, /can't benefit from any bonus to its speed/);
  assert.match(rules["2024"].grappled.text, /Disadvantage on attack rolls against any target other than the grappler/);
  assert.notEqual(rules["2014"].invisible.text, rules["2024"].invisible.text);
});

test("a missing, duplicate or placeholder condition stops the build", () => {
  assert.throws(() => buildLegacyConditions({ ...legacyData, entries: legacyData.entries.slice(1) }));
  assert.throws(() => buildLegacyConditions({ ...legacyData, entries: [legacyData.entries[0], ...legacyData.entries.slice(0, 14)] }));
  assert.throws(() => buildLegacyConditions({ ...legacyData, entries: legacyData.entries.map((e, i) => i ? e : { ...e, text: "Reference only: see the book for complete rules." }) }));
  assert.throws(() => conditionRules(buildLegacyConditions(legacyData), []));
});

// C5 rules (2026-12-08): every condition has its full rules in both rule sets (SRD 5.1 for 2014, the SRD 5.2.1 glossary for 2024).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CONDITION_KEYS, buildLegacyConditions, buildLegacyRules, conditionRules } from "../tools/srd-conditions.mjs";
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

// The rest of the 2014 glossary: one row per rules heading of SRD 5.1's Using Ability Scores, Adventuring, Combat and Spellcasting chapters.
const rulesData = read("srd-5.1-rules.json");
test("the SRD 5.1 rules chapters become 2014 glossary rows with their section and pages", () => {
  const rows = buildLegacyRules(rulesData, buildLegacyConditions(legacyData));
  assert.equal(rows.length, 98);
  const oa = rows.find(r => r.name === "Opportunity Attacks");
  assert.equal(oa.ed, "2014"); assert.equal(oa.srdGlossary.section, "Combat: Making an Attack"); assert.deepEqual([oa.page, oa.pageEnd], [94, 96]);
  assert.match(oa.srdGlossary.text, /use your reaction to make one melee attack against the provoking creature/);
  for (const n of ["Dash [Action]", "Concentration", "Death Saving Throws", "Cone [Area of Effect]", "Short Rest", "Advantage and Disadvantage"]) assert.ok(rows.some(r => r.name === n), n);
  assert.ok(rows.every(r => !/[*#]|srd:/.test(r.srdGlossary.text)), "plain text, no Markdown marks");
  assert.ok(rows.every(r => !/\w- \w/.test(r.srdGlossary.text)), "no PDF line-break hyphens (life- threatening)");
  const pace = rows.find(r => r.name === "Travel Pace").srdGlossary.text, day = p => +new RegExp(`\\| ${p} +\\|[^|]+\\|[^|]+\\| (\\d+) miles`).exec(pace)[1];
  assert.ok(day("Fast") > day("Normal") && day("Normal") > day("Slow"), "travel pace day distances: fast 30, normal 24, slow 18");
});

test("a duplicate, placeholder or condition-named rules row stops the build", () => {
  const conds = buildLegacyConditions(legacyData), e = rulesData.entries;
  assert.throws(() => buildLegacyRules({ ...rulesData, entries: [e[0], ...e] }, conds));
  assert.throws(() => buildLegacyRules({ ...rulesData, entries: e.map((x, i) => i ? x : { ...x, text: "Reference only: see the book for complete rules." }) }, conds));
  assert.throws(() => buildLegacyRules({ ...rulesData, entries: e.map((x, i) => i ? x : { ...x, name: "Prone [Condition]" }) }, conds));
  assert.throws(() => buildLegacyRules({ ...rulesData, entries: e.map((x, i) => i ? x : { ...x, page: 200, pageEnd: 201 }) }, conds));
});

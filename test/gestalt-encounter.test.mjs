// Gestalt Phase 11: encounter budgets for Gestalt and mixed parties (11.2–11.10).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GESTALT_ENCOUNTER_WEIGHTS, encounterWeightKey, normalizeEncounterWeights, encounterThresholds, encounterRating, encounterSuggestions } from "../src/character-progression.mjs";

/* the 2014 DMG thresholds, as in src/app/01-core.js */
const THR = {
  easy: [25, 50, 75, 125, 250, 300, 350, 450, 550, 600, 800, 1000, 1100, 1250, 1400, 1600, 2000, 2100, 2400, 2800],
  medium: [50, 100, 150, 250, 500, 600, 750, 900, 1100, 1200, 1600, 2000, 2200, 2500, 2800, 3200, 3900, 4200, 4900, 5700],
  hard: [75, 150, 225, 375, 750, 900, 1100, 1400, 1600, 1900, 2400, 3000, 3400, 3800, 4300, 4800, 5900, 6300, 7300, 8500],
  deadly: [100, 200, 400, 500, 1100, 1400, 1700, 2100, 2400, 2800, 3600, 4500, 5100, 5700, 6400, 7200, 8800, 9500, 10900, 12700],
};
const mult = n => n <= 1 ? 1 : n === 2 ? 1.5 : n <= 6 ? 2 : n <= 10 ? 2.5 : n <= 14 ? 3 : 4;
const std = level => ({ level, gestalt: false }), gst = (level, variant = "balanced") => ({ level, gestalt: true, variant });

test("starting weights by character level, PDF §12 (owner, 2026-12-02)", () => {
  assert.deepEqual({ ...GESTALT_ENCOUNTER_WEIGHTS }, { t1: 1.25, t2: 1.5, t3: 1.75, t4: 2 });
  assert.deepEqual(normalizeEncounterWeights(null), { t1: 1.25, t2: 1.5, t3: 1.75, t4: 2 });
  assert.deepEqual([1, 4, 5, 10, 11, 16, 17, 20].map(encounterWeightKey), ["t1", "t1", "t2", "t2", "t3", "t3", "t4", "t4"]);
});
test("the DM's weights: 1 to 3 in steps of 0.05, else the starting value (11.6)", () => {
  assert.deepEqual(normalizeEncounterWeights({ t1: 1.1, t2: "1.73", t3: 9, t4: 2.5 }), { t1: 1.1, t2: 1.75, t3: 1.75, t4: 2.5 });
  assert.deepEqual(normalizeEncounterWeights({ t1: 0.5, t2: "x", t3: -1 }), { t1: 1.25, t2: 1.5, t3: 1.75, t4: 2 });
  /* weights saved by variant before 2026-12-02 are ignored: the PDF's starting values apply */
  assert.deepEqual(normalizeEncounterWeights({ restrained: 1.1, balanced: 3, heroic: 1 }), { t1: 1.25, t2: 1.5, t3: 1.75, t4: 2 });
});
test("a Standard party matches the DMG thresholds (11.2)", () => {
  assert.deepEqual(encounterThresholds([std(5), std(5), std(5), std(5)], THR), { easy: 1000, medium: 2000, hard: 3000, deadly: 4400 });
});
test("Gestalt characters count by their level, whatever the variant (11.3, PDF §12)", () => {
  const t = encounterThresholds([gst(5), gst(5), gst(5), gst(5)], THR);
  assert.equal(t.medium, 3000); /* 4 × 500 × 1.5 */
  assert.equal(encounterThresholds([gst(5, "heroic")], THR).hard, 1125); /* 750 × 1.5, not × 2 */
  assert.equal(encounterThresholds([gst(3, "restrained")], THR).easy, 94); /* 75 × 1.25 = 93.75, rounded once */
  assert.equal(encounterThresholds([gst(12)], THR).medium, 3500); /* 2000 × 1.75 */
  assert.equal(encounterThresholds([gst(17)], THR).deadly, 17600); /* 8800 × 2 */
});
test("a mixed party with different levels (11.4, 11.5)", () => {
  const t = encounterThresholds([std(3), gst(5), std(4)], THR, { t2: 2 });
  assert.equal(t.medium, 150 + 1000 + 250);
});
test("rating against adjusted thresholds (11.7)", () => {
  const t = encounterThresholds([gst(5), gst(5), gst(5), gst(5)], THR);
  assert.equal(encounterRating(3000, encounterThresholds([std(5), std(5), std(5), std(5)], THR)), "Hard");
  assert.equal(encounterRating(3000, t), "Medium");
  assert.equal(encounterRating(10, t), "Trivial");
});
test("suggestions bring the encounter back to its Standard difficulty (11.8–11.10)", () => {
  /* 4 ogres (450 XP each) vs four Balanced level 5s: 3600 adjusted, Hard for Standard; Gestalt hard is 4500 */
  const thr = encounterThresholds([gst(5), gst(5), gst(5), gst(5)], THR);
  const s = encounterSuggestions({ target: "Hard", thr, raw: 1800, count: 4, each: 450, mult });
  assert.equal(s.needed, 4500); assert.equal(s.adj, 3600);
  assert.equal(s.hpPct, 25); /* 1.25 → +25% */
  assert.equal(s.dmgPct, 15); /* cautious: half, to the next 5% */
  assert.equal(s.extra, 1); /* 5 ogres: 2250 × 2 = 4500 */
});
test("suggestions are capped and skip what's already enough", () => {
  const thr = encounterThresholds([gst(10, "heroic"), gst(10, "heroic"), gst(10, "heroic"), gst(10, "heroic")], THR);
  const s = encounterSuggestions({ target: "Deadly", thr, raw: 200, count: 1, each: 200, mult });
  assert.equal(s.hpPct, 50); assert.equal(s.dmgPct, 20); /* PDF §12.2: damage up to 10–20% */
  assert.equal(encounterSuggestions({ target: "Easy", thr, raw: 50000, count: 1, each: 0, mult }), null);
  assert.equal(encounterSuggestions({ target: "Trivial", thr, raw: 10, count: 1, each: 10, mult }), null);
  assert.equal(encounterSuggestions({ target: "Hard", thr, raw: 0, count: 0, each: 0, mult }), null);
});
test("an unknown variant counts as Balanced, never NaN", () => {
  assert.equal(encounterThresholds([gst(5, "__proto__")], THR).hard, 1125);
  assert.equal(encounterThresholds([gst(5, "toString")], THR).hard, 1125);
});

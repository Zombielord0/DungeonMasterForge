// Gestalt Phase 12: feature classifications (12.6–12.8, 12.16).
import { test } from "node:test";
import assert from "node:assert/strict";
import { featureActivation, featureStacking, featureRecovery, featureHasUses, STACKING_TEXT, GESTALT_FEATURE_STACKING } from "../src/character-progression.mjs";

test("12.6 how a feature is used, from its 2024 text", () => {
  assert.equal(featureActivation("You can imbue yourself with a primal power called Rage. As a Bonus Action, you enter it."), "bonus");
  assert.equal(featureActivation("When an attacker you can see hits you, you can take a Reaction to halve the damage."), "reaction");
  assert.equal(featureActivation("As a Magic action, you present your Holy Symbol."), "magic");
  assert.equal(featureActivation("You can take the Dash action."), "action");
  assert.equal(featureActivation("Your Speed increases by 10 feet."), "passive");
  assert.equal(featureActivation(""), "passive");
});
test("12.7 the Gestalt rules' named stacking cases", () => {
  assert.equal(featureStacking("Extra Attack"), "best");
  assert.equal(featureStacking("Channel Divinity"), "shared");
  assert.equal(featureStacking("Rage"), "separate");
  assert.equal(featureStacking("__proto__"), "separate");
  assert.equal(featureStacking("constructor"), "separate");
  for (const k of Object.values(GESTALT_FEATURE_STACKING)) assert.ok(STACKING_TEXT[k], k);
});
test("12.8 when uses come back", () => {
  assert.equal(featureRecovery("You regain one expended use when you finish a Short Rest, and all of them on a Long Rest."), "short");
  assert.equal(featureRecovery("Once you use this feature, you can't do so again until you finish a Long Rest."), "long");
  assert.equal(featureRecovery("It regains 1d6 charges daily at dawn."), "dawn");
  assert.equal(featureRecovery("Once per turn, you can deal an extra 1d6 damage."), "turn");
  assert.equal(featureRecovery("Your Speed increases."), "");
});
test("12.16 limited uses the sheet should count", () => {
  assert.equal(featureHasUses("Once you use this feature, you can't do so again until you finish a Long Rest."), true);
  assert.equal(featureHasUses("Once per turn, you can deal an extra 1d6 damage."), false);
  assert.equal(featureHasUses("When you finish a Long Rest, you can change your prepared spells."), false);
});

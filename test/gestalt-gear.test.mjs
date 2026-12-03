// Gestalt Phase 9: one inventory, attunement limits and requirements (§§12, 16).
import { test } from "node:test";
import assert from "node:assert/strict";
import { gestaltRecordError, gestaltAttunementLimit, attunementRequirementError } from "../src/character-progression.mjs";

const base = () => ({
  id: "pc-gear", name: "Test", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5,
  classTracks: [{ id: "A", classes: [{ classId: "Wizard", level: 5, subclassId: "2024|phb-2024|Wizard|Evoker" }] }, { id: "B", classes: [{ classId: "Fighter", level: 5, subclassId: "2024|phb-2024|Fighter|Champion" }] }],
});

test("9.4 one inventory and one purse, checked for shape", () => {
  assert.equal(gestaltRecordError({ ...base(), inv: [{ id: "i1", n: "Longsword", qty: 1, eq: true, attuned: false, w: 3, ref: "2024-eq-longsword" }], coins: { gp: 15, sp: 3 } }), "");
  assert.match(gestaltRecordError({ ...base(), inv: { n: "x" } }), /list/);
  assert.match(gestaltRecordError({ ...base(), inv: [{ n: 5 }] }), /name/);
  assert.match(gestaltRecordError({ ...base(), inv: [{ n: "Rope", qty: -2 }] }), /quantities/);
  assert.match(gestaltRecordError({ ...base(), inv: [{ n: "Rope", eq: "yes" }] }), /true or false/);
  assert.match(gestaltRecordError({ ...base(), inv: [{ n: "Rope", note: { x: 1 } }] }), /text/);
  assert.match(gestaltRecordError({ ...base(), coins: { gems: 4 } }), /Coins/);
  assert.match(gestaltRecordError({ ...base(), coins: { gp: -1 } }), /Coins/);
});

test("9.6 attunement by variant, 9.7 features that raise it", () => {
  assert.equal(gestaltAttunementLimit("restrained"), 3);
  assert.equal(gestaltAttunementLimit("balanced"), 3);
  assert.equal(gestaltAttunementLimit("heroic"), 4);
  assert.equal(gestaltAttunementLimit("balanced", { artificer: 10 }), 4);
  /* the larger of the variant's limit and the feature's (owner, 2026-12-01): they don't add */
  assert.equal(gestaltAttunementLimit("heroic", { artificer: 10 }), 4);
  assert.equal(gestaltAttunementLimit("heroic", { artificer: 14 }), 5);
  assert.equal(gestaltAttunementLimit("heroic", { artificer: 18 }), 6);
  assert.equal(gestaltAttunementLimit("balanced", { thief: 13 }), 4);
  assert.equal(gestaltAttunementLimit("balanced", { artificer: 14, thief: 13 }), 5, "the larger increase counts");
});

test("9.3 attunement requirements: either class, any spellcaster; others left to the DM", () => {
  assert.equal(attunementRequirementError("Required by a Wizard", ["Fighter", "Wizard"], true), "");
  assert.match(attunementRequirementError("Required by a Wizard", ["Fighter", "Rogue"], false), /needs a Wizard/);
  assert.equal(attunementRequirementError("Required by a Sorcerer, Warlock, or Wizard", ["Barbarian", "Warlock"], true), "");
  assert.equal(attunementRequirementError("Required by a druid or ranger", ["Ranger", "Monk"], true), "");
  assert.equal(attunementRequirementError("Required by a Spellcaster", ["Fighter", "Cleric"], true), "");
  assert.match(attunementRequirementError("Required by a spellcaster", ["Fighter", "Barbarian"], false), /a spellcaster/);
  assert.equal(attunementRequirementError("Required by a Humanoid", ["Fighter", "Barbarian"], false), "");
  assert.equal(attunementRequirementError("Required", ["Fighter", "Barbarian"], false), "");
});

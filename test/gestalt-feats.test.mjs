// Gestalt Phase 4: feat opportunities by variant (§6, §16) and the checks on feat picks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { featOpportunities, gestaltRecordError } from "../src/character-progression.mjs";

const levels = opps => opps.map(o => `${o.level}${o.slots > 1 ? "x" + o.slots : ""}`).join(" ");

test("§6 PDF table: a Fighter/Rogue has eight feat opportunities by level 20", () => {
  // Standard 4 8 12 16 19; Fighter adds 6 and 14; Rogue adds 10 (PDF §6 table).
  assert.equal(levels(featOpportunities("balanced", "Fighter", "Rogue", 20)), "4 6 8 10 12 14 16 19");
  assert.equal(levels(featOpportunities("restrained", "Rogue", "Fighter", 20)), "4 6 8 10 12 14 16 19");
  assert.equal(featOpportunities("balanced", "Fighter", "Rogue", 20).length, 8);
});

test("§16 Heroic takes both feats where the classes overlap", () => {
  assert.equal(levels(featOpportunities("heroic", "Fighter", "Rogue", 20)), "4x2 6 8x2 10 12x2 14 16x2 19x2");
  assert.equal(featOpportunities("heroic", "Fighter", "Rogue", 20).reduce((n, o) => n + o.slots, 0), 13);
  assert.equal(levels(featOpportunities("heroic", "Wizard", "Cleric", 20)), "4x2 8x2 12x2 16x2 19x2");
});

test("opportunities stop at the character level; the first is level 4", () => {
  assert.equal(levels(featOpportunities("balanced", "Wizard", "Cleric", 3)), "");
  assert.equal(levels(featOpportunities("balanced", "Fighter", "Wizard", 6)), "4 6");
  assert.deepEqual(featOpportunities("balanced", "Fighter", "Wizard", 6)[1].classes, ["Fighter"]);
});

const fixture = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
const at = (level, feats, variant = "balanced") => {
  const c = structuredClone(fixture);
  c.characterLevel = level; c.gestaltVariant = variant;
  for (const t of c.classTracks) t.classes[0].level = level;
  c.gestaltOptions = { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" };
  c.gestaltBuild = {
    abilities: { method: "point-buy-32", base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { str: 0, dex: 0, con: 1, int: 2, wis: 0, cha: 0 } },
    saves: variant === "heroic" ? ["str", "con", "int", "wis"] : ["con", "int"], skills: ["Athletics", "Arcana", "History"], feats,
  };
  return c;
};

test("feat picks: only at feat levels, one per slot, +1/+2 increases", () => {
  const asi = { level: 4, slot: 0, feat: "Ability Score Improvement", abilities: { str: 2 } };
  assert.equal(gestaltRecordError(at(6, [asi, { level: 6, slot: 0, feat: "Tough" }])), "");
  assert.equal(gestaltRecordError(at(6, [{ ...asi, abilities: { str: 1, con: 1 } }])), "");
  const bad = [
    [at(6, [{ ...asi, level: 5 }]), "not a feat level"],
    [at(4, [{ ...asi, level: 6 }]), "above the character level"],
    [at(4, [asi, { ...asi }]), "the same slot twice"],
    [at(4, [{ ...asi, slot: 1 }]), "a second slot outside Heroic"],
    [at(4, [{ ...asi, abilities: { str: 1 } }]), "an ASI of +1"],
    [at(4, [{ ...asi, abilities: { str: 3 } }]), "+3"],
    [at(4, [{ ...asi, feat: "Athlete", abilities: { str: 2, dex: 1 } }]), "+3 in total"],
    [at(4, [{ ...asi, feat: "" }]), "no name"],
    [at(4, [{ ...asi, abilities: { luck: 2 } }]), "not an ability"],
  ];
  for (const [c, why] of bad) assert.notEqual(gestaltRecordError(c), "", why);
  // Heroic: Fighter and Wizard both grant a feat at 4, so slot 1 exists
  assert.equal(gestaltRecordError(at(4, [asi, { ...asi, slot: 1, feat: "Tough", abilities: undefined }], "heroic")), "");
});

test("a feat other than an Ability Score Improvement gives at most +1 (code review)", () => {
  const p = { level: 4, slot: 0 };
  assert.notEqual(gestaltRecordError(at(4, [{ ...p, feat: "Tough", abilities: { str: 2 } }])), "");
  assert.notEqual(gestaltRecordError(at(4, [{ ...p, feat: "Athlete", abilities: { str: 1, dex: 1 } }])), "");
  assert.equal(gestaltRecordError(at(4, [{ ...p, feat: "Athlete", abilities: { dex: 1 } }])), "");
});

// ---- Phase 4, part 2: what doesn't stack (§4) ----
import { attacksFromFeature, channelDivinityUses, masteryCount, sharedChannelDivinity } from "../src/character-progression.mjs";

test("§4.4 Weapon Mastery: the greater count, a level 1 Fighter/Rogue has 3, not 5", () => {
  assert.equal(Math.max(masteryCount("Fighter", 1), masteryCount("Rogue", 1)), 3);
  assert.deepEqual([1, 4, 10, 16].map(l => masteryCount("Fighter", l)), [3, 4, 5, 6]);
  assert.deepEqual([1, 4, 10].map(l => masteryCount("Barbarian", l)), [2, 3, 4]);
  assert.equal(masteryCount("Wizard", 20), 0);
});

test("§4.2 Extra Attack: the named feature's attacks, never added", () => {
  assert.deepEqual(["Extra Attack", "Extra Attack (2)", "Extra Attack (3)", "Evasion"].map(attacksFromFeature), [2, 3, 4, 1]);
});

test("§4.6 Channel Divinity: one pool of the greater count; a tie lets the player choose", () => {
  assert.deepEqual(sharedChannelDivinity([{ classId: "Cleric", level: 2 }, { classId: "Paladin", level: 2 }]), { uses: 2, suppliers: ["Cleric"] });
  assert.deepEqual(sharedChannelDivinity([{ classId: "Cleric", level: 3 }, { classId: "Paladin", level: 3 }]), { uses: 2, suppliers: ["Cleric", "Paladin"] });
  assert.deepEqual(sharedChannelDivinity([{ classId: "Cleric", level: 6 }, { classId: "Paladin", level: 6 }]), { uses: 3, suppliers: ["Cleric"] });
  assert.deepEqual(sharedChannelDivinity([{ classId: "Cleric", level: 11 }, { classId: "Paladin", level: 11 }]), { uses: 3, suppliers: ["Cleric", "Paladin"] });
  assert.equal(channelDivinityUses("Cleric", 18), 4);
  assert.deepEqual(sharedChannelDivinity([{ classId: "Fighter", level: 20 }, { classId: "Wizard", level: 20 }]), { uses: 0, suppliers: [] });
  // the stored choice must name a class that gives Channel Divinity
  const c = at(6, undefined);
  c.gestaltBuild.channelDivinity = "Fighter";
  assert.notEqual(gestaltRecordError(c), "");
});

// ---- branch review, 2026-11-30 ----
import { classLevel, characterLevel } from "../src/character-progression.mjs";

test("class levels come from the tracks alone, without re-checking the whole build each time", () => {
  const c = at(6, [{ level: 4, slot: 0, feat: "Ability Score Improvement", abilities: { str: 1 } }]); // an unfinished ASI
  assert.notEqual(gestaltRecordError(c), "");
  assert.equal(classLevel(c, "Fighter"), 6);
  assert.equal(characterLevel(c), 6);
  const broken = at(6, []); broken.classTracks[1].classes[0].classId = "Fighter";
  assert.equal(classLevel(broken, "Fighter"), 0, "invalid tracks still count as no levels");
});

test("a non-Gestalt record with a stray gestaltBuild is still not checked as Gestalt (code review)", () => {
  assert.equal(gestaltRecordError({ ed: "2024", cls: "Fighter", level: 3, gestaltBuild: {} }), "");
});

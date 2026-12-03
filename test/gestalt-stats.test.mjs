// Gestalt Phase 3: hit points, proficiency, training, Expertise and feature saves (shared rules).
// Expected values are worked out by hand from the Gestalt Campaign Rules 2024 PDF and the 2024 class tables.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  baseHitPoints, combinedTraining, expertiseCount, featureSaves, fixedHitPoints, gestaltHitDie,
  gestaltRecordError, proficiencyBonus,
} from "../src/character-progression.mjs";

test("§1.2 proficiency follows the one character level, at every boundary", () => {
  const expected = { 1: 2, 4: 2, 5: 3, 8: 3, 9: 4, 12: 4, 13: 5, 16: 5, 17: 6, 20: 6 };
  for (const [level, bonus] of Object.entries(expected)) assert.equal(proficiencyBonus(+level), bonus, `level ${level}`);
});

test("§2 the larger Hit Die, CON once per level", () => {
  assert.equal(gestaltHitDie("Barbarian", "Wizard"), 12);
  assert.equal(gestaltHitDie("Wizard", "Barbarian"), 12, "track order doesn't matter");
  assert.equal(gestaltHitDie("Fighter", "Rogue"), 10);
  assert.equal(gestaltHitDie("Sorcerer", "Wizard"), 6);
  assert.deepEqual([12, 10, 8, 6].map(fixedHitPoints), [7, 6, 5, 4]); // §2 table
  // PDF example: level 5 Barbarian/Wizard, CON 16 (+3): 15 + 4 × 10 = 55
  assert.equal(baseHitPoints(12, 5, 3), 55);
  // rolled: 12 + 3, then (1 + 3) + (12 + 3) + (6 + 3) + (3 + 3) = 49
  assert.equal(baseHitPoints(12, 5, 3, [1, 12, 6, 3]), 49);
  // each level gives at least 1: d6 with CON 1 (−5)
  assert.equal(baseHitPoints(6, 3, -5), 3);
});

test("§3.1 training combines, duplicates count once", () => {
  const fw = combinedTraining("Fighter", "Wizard");
  assert.deepEqual(fw.armor.map(([k]) => k), ["Light", "Medium", "Heavy", "Shields"]);
  assert.deepEqual(fw.weapons, [["Simple", ["Fighter", "Wizard"]], ["Martial", ["Fighter"]]]);
  // Full Martial training covers the Rogue's narrower grant; Rogue still brings Thieves' tools.
  const fr = combinedTraining("Fighter", "Rogue");
  assert.deepEqual(fr.weapons.map(([k]) => k), ["Simple", "Martial"]);
  assert.deepEqual(fr.tools.map(([k]) => k), ["Thieves' tools"]);
  // Monk + Rogue keep both narrower martial grants.
  assert.equal(combinedTraining("Monk", "Rogue").weapons.length, 3);
  assert.deepEqual(combinedTraining("Monk", "Sorcerer").armor, []);
});

test("§3.4 Expertise counts by class level; later saves from class features", () => {
  assert.equal(expertiseCount("Rogue", 1), 2);
  assert.equal(expertiseCount("Rogue", 6), 4);
  assert.equal(expertiseCount("Bard", 1), 0);
  assert.equal(expertiseCount("Bard", 9), 4);
  assert.equal(expertiseCount("Ranger", 2), 1);
  assert.equal(expertiseCount("Fighter", 20), 0);
  assert.deepEqual(featureSaves("Monk", 13), []);
  assert.deepEqual(featureSaves("Monk", 14), ["str", "dex", "con", "int", "wis", "cha"]);
  assert.deepEqual(featureSaves("Rogue", 15), ["wis", "cha"]);
});

const fixture = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
const build = change => {
  const c = {
    ...structuredClone(fixture),
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: {
      abilities: { method: "point-buy-32", base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { str: 0, dex: 0, con: 1, int: 2, wis: 0, cha: 0 } },
      saves: ["con", "int"], skills: ["Athletics", "Arcana", "History"],
    },
  };
  change(c);
  return c;
};

test("hit point, Expertise and AC choices are checked", () => {
  // level 5 Fighter/Wizard: d10, four rolls
  assert.equal(gestaltRecordError(build(c => { c.gestaltBuild.hp = { method: "fixed" }; })), "");
  assert.equal(gestaltRecordError(build(c => { c.gestaltBuild.hp = { method: "rolled", rolls: [1, 10, 5, 7] }; })), "");
  for (const hp of [{ method: "rolled", rolls: [1, 10, 5] }, { method: "rolled", rolls: [1, 11, 5, 7] }, { method: "rolled", rolls: [1, 2.5, 5, 7] }, { method: "fixed", rolls: [1, 1, 1, 1] }, { method: "max" }]) {
    assert.notEqual(gestaltRecordError(build(c => { c.gestaltBuild.hp = hp; })), "", JSON.stringify(hp));
  }
  // Fighter grants no Expertise; Wizard 5 has one Scholar pick from its six skills.
  assert.notEqual(gestaltRecordError(build(c => { c.gestaltBuild.expertise = [{ skill: "Athletics", classId: "Fighter" }]; })), "");
  assert.equal(gestaltRecordError(build(c => { c.gestaltBuild.expertise = [{ skill: "Arcana", classId: "Wizard" }]; })), "");
  assert.notEqual(gestaltRecordError(build(c => { c.gestaltBuild.expertise = [{ skill: "Arcana", classId: "Wizard" }, { skill: "History", classId: "Wizard" }]; })), "");
  assert.equal(gestaltRecordError(build(c => { c.gestaltBuild.expertise = []; })), "");
  assert.equal(gestaltRecordError(build(c => { c.gestaltBuild.acBase = "barbarian"; })), "");
  assert.notEqual(gestaltRecordError(build(c => { c.gestaltBuild.acBase = "barbarian+monk"; })), "");
});

test("Rogue Expertise: two at level 1, different skills, not from a class without it", () => {
  const rogue = change => build(c => {
    c.characterLevel = 1;
    c.classTracks = [
      { id: "A", classes: [{ classId: "Fighter", level: 1 }] },
      { id: "B", classes: [{ classId: "Rogue", level: 1 }] },
    ];
    c.gestaltBuild.abilities.base = { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 };
    c.gestaltBuild.abilities.bonus = { str: 0, dex: 2, con: 1, int: 0, wis: 0, cha: 0 };
    c.gestaltBuild.saves = ["dex", "str"];
    c.gestaltBuild.skills = ["Athletics", "Stealth", "Perception", "Acrobatics", "Insight"];
    change(c);
  });
  assert.equal(gestaltRecordError(rogue(c => { c.gestaltBuild.expertise = [{ skill: "Stealth", classId: "Rogue" }, { skill: "Athletics", classId: "Rogue" }]; })), "");
  assert.notEqual(gestaltRecordError(rogue(c => { c.gestaltBuild.expertise = [{ skill: "Stealth", classId: "Rogue" }, { skill: "Stealth", classId: "Rogue" }]; })), "");
  assert.notEqual(gestaltRecordError(rogue(c => { c.gestaltBuild.expertise = ["Stealth", "Athletics", "Insight"].map(skill => ({ skill, classId: "Rogue" })); })), "");
  assert.notEqual(gestaltRecordError(rogue(c => { c.gestaltBuild.expertise = [{ skill: "Stealth", classId: "Fighter" }]; })), "");
});

test("Wizard Scholar (level 2): one Expertise in Arcana, History, Investigation, Medicine, Nature or Religion (code review)", () => {
  assert.equal(expertiseCount("Wizard", 1), 0);
  assert.equal(expertiseCount("Wizard", 2), 1);
  const wiz = (skill, level = 2) => build(c => {
    c.characterLevel = level;
    for (const t of c.classTracks) { t.classes[0].level = level; if (level < 3) delete t.classes[0].subclassId; }
    c.gestaltBuild.expertise = [{ skill, classId: "Wizard" }];
  });
  assert.equal(gestaltRecordError(wiz("History")), "");
  assert.notEqual(gestaltRecordError(wiz("Athletics")), "", "Scholar's list only");
  assert.notEqual(gestaltRecordError(wiz("History", 1)), "", "not before Wizard 2");
});

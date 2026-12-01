// Gestalt Phase 2: the build rules shared by Forge Character and the campaign API.
// Expected values come from the Gestalt Campaign Rules 2024 PDF, not from the code under test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ABILITY_METHODS, classSkillCount, finalScores, gestaltBuildError, gestaltRecordError,
  meetsPrerequisites, pointBuyCost, saveOptions,
} from "../src/character-progression.mjs";

const fixture = JSON.parse(readFileSync(new URL("./e2e/fixtures/gestalt-fighter-wizard.json", import.meta.url)));
// A legal Balanced Fighter/Wizard: 32-point buy, Sage (+2 INT, +1 CON), CON and INT saves, 3 class skills.
const built = () => ({
  ...structuredClone(fixture),
  gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
  gestaltBuild: {
    abilities: {
      method: "point-buy-32",
      base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 },
      bonus: { str: 0, dex: 0, con: 1, int: 2, wis: 0, cha: 0 },
    },
    saves: ["con", "int"], skills: ["Athletics", "Arcana", "History"],
  },
});
const withBuild = change => { const c = built(); change(c); return c; };

test("§1.3 ability score methods: both arrays and both point-buy budgets", () => {
  assert.deepEqual(ABILITY_METHODS["standard-array"].array, [15, 14, 13, 12, 10, 8]);
  assert.deepEqual(ABILITY_METHODS["enhanced-array"].array, [16, 15, 14, 13, 10, 8]);
  assert.equal(ABILITY_METHODS["point-buy-27"].budget, 27);
  assert.equal(ABILITY_METHODS["point-buy-32"].budget, 32);
  // Standard 2024 point-buy costs: 8 is free, 13 costs 5, 14 costs 7, 15 costs 9; nothing above 15.
  assert.equal(pointBuyCost({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }), 27);
  assert.equal(pointBuyCost({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }), 27);
  assert.equal(pointBuyCost({ str: 16, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }), Infinity);
});

test("§1.1 both classes need their multiclass prerequisites", () => {
  assert.equal(meetsPrerequisites("Fighter", { str: 8, dex: 13 }), true);
  assert.equal(meetsPrerequisites("Fighter", { str: 12, dex: 12 }), false);
  assert.equal(meetsPrerequisites("Monk", { dex: 13, wis: 12 }), false);
  assert.equal(meetsPrerequisites("Paladin", { str: 13, cha: 13 }), true);
  // The background increase counts (owner's decision, 2026-11-30): INT 12 + 1 = 13 qualifies for Wizard.
  assert.equal(gestaltRecordError(withBuild(c => {
    c.gestaltBuild.abilities.base = { str: 15, dex: 13, con: 14, int: 12, wis: 12, cha: 8 };
    c.gestaltBuild.abilities.bonus = { str: 2, dex: 0, con: 0, int: 1, wis: 0, cha: 0 };
  })), "");
  assert.match(gestaltRecordError(withBuild(c => {
    c.gestaltBuild.abilities.base = { str: 15, dex: 13, con: 14, int: 12, wis: 12, cha: 8 };
    c.gestaltBuild.abilities.bonus = { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 };
  })), /Wizard needs INT 13/);
});

test("§3.2 and §16 saving throws by variant", () => {
  // Fighter (STR, CON) / Wizard (INT, WIS). Restrained and Balanced: one from each group, from the classes' own saves.
  /* only saves the two classes give (owner, 2026-12-01): Fighter STR CON, Wizard INT WIS */
  assert.deepEqual(saveOptions("balanced", "Fighter", "Wizard"), { groups: [["con", "wis"], ["str", "int"]] });
  assert.deepEqual(saveOptions("restrained", "Wizard", "Fighter"), { groups: [["con", "wis"], ["str", "int"]] });
  assert.deepEqual(saveOptions("balanced", "Cleric", "Paladin"), { groups: [["wis"], ["cha"]] });
  assert.deepEqual(saveOptions("heroic", "Fighter", "Wizard"), { combined: ["str", "con", "int", "wis"] });
  assert.equal(gestaltRecordError(withBuild(c => { c.gestaltBuild.saves = ["con", "wis"]; })).length > 0, true, "two from one group");
  assert.match(gestaltRecordError(withBuild(c => { c.gestaltBuild.saves = ["dex", "cha"]; })), /saves your classes give/, "Dexterity and Charisma: neither class has them");
  assert.equal(gestaltRecordError(withBuild(c => { c.gestaltBuild.saves = ["wis", "str"]; })), "", "Wizard's Wisdom and Fighter's Strength");
  assert.equal(gestaltRecordError(withBuild(c => { c.gestaltVariant = "heroic"; c.gestaltBuild.saves = ["str", "con", "int", "wis"]; })), "");
  assert.match(gestaltRecordError(withBuild(c => { c.gestaltVariant = "heroic"; })), /Heroic/);
});

test("§3.3 class skill counts match the PDF's table, and §16 by variant", () => {
  // Class counts: Fighter, Wizard, Cleric, Paladin, Sorcerer, Druid, Monk 2; Bard, Ranger 3; Rogue 4.
  for (const [a, b, expected] of [[2, 2, 3], [3, 2, 4], [4, 2, 5], [4, 3, 5]]) assert.equal(classSkillCount("balanced", a, b), expected);
  assert.equal(classSkillCount("restrained", 4, 3), 4);
  assert.equal(classSkillCount("heroic", 4, 3), 7); // owner's decision: Heroic adds both counts
  assert.match(gestaltRecordError(withBuild(c => { c.gestaltBuild.skills = ["Arcana", "Arcana"]; })), /skills/);
});

test("a legal build passes; tampered builds are rejected", () => {
  assert.equal(gestaltBuildError(built()), "");
  assert.equal(gestaltRecordError(built()), "");
  assert.deepEqual(finalScores(built().gestaltBuild.abilities), { str: 15, dex: 12, con: 15, int: 17, wis: 10, cha: 8 });
  const bad = [
    c => { c.gestaltBuild.abilities.base.dex = 15; },                       // 36 points
    c => { c.gestaltBuild.abilities.base.str = 16; },                       // above 15 in point buy
    c => { c.gestaltOptions.abilityScoreMethod = "standard-array"; },       // method mismatch
    c => { c.gestaltBuild.abilities.method = "standard-array"; c.gestaltOptions.abilityScoreMethod = "standard-array"; }, // not the array
    c => { c.gestaltBuild.abilities.bonus = { str: 2, dex: 0, con: 2, int: 0, wis: 0, cha: 0 }; },   // +2/+2
    c => { c.gestaltBuild.abilities.bonus = { str: 3, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }; },   // +3
    c => { c.gestaltOptions.startingEquipmentTrack = "both"; },             // §1.5: one class's equipment
    c => { c.gestaltBuild.skills = ["Basket Weaving"]; },
    c => { delete c.gestaltBuild.abilities; },
  ];
  for (const change of bad) assert.notEqual(gestaltRecordError(withBuild(change)), "", change.toString());
  // The enhanced array, each score once.
  assert.equal(gestaltRecordError(withBuild(c => {
    c.gestaltOptions.abilityScoreMethod = c.gestaltBuild.abilities.method = "enhanced-array";
    c.gestaltBuild.abilities.base = { str: 16, dex: 13, con: 14, int: 15, wis: 10, cha: 8 };
  })), "");
});

test("rolled dice and method names can't be smuggled in (security review, 2026-11-30)", () => {
  const rolled = c => {
    c.gestaltOptions.abilityScoreMethod = c.gestaltBuild.abilities.method = "rolled";
    c.gestaltBuild.abilities.base = { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 };
  };
  const dice = [[6, 5, 4, 1], [4, 4, 4, 2], [5, 5, 4, 3], [6, 6, 3, 1], [4, 3, 3, 3], [3, 3, 2, 1]]; // 15, 12, 14, 15, 10, 8
  assert.equal(gestaltRecordError(withBuild(c => { rolled(c); c.gestaltBuild.abilities.rolls = dice; })), "");
  assert.equal(gestaltRecordError(withBuild(rolled)), "");
  for (const rolls of [[["<img src=x onerror=alert(1)>"]], dice.slice(0, 5), [...dice.slice(0, 5), [7, 6, 6, 6]], [...dice.slice(0, 5), [6, 6, 6, 6]], "4d6"]) {
    assert.notEqual(gestaltRecordError(withBuild(c => { rolled(c); c.gestaltBuild.abilities.rolls = rolls; })), "", JSON.stringify(rolls));
  }
  assert.notEqual(gestaltRecordError(withBuild(c => { c.gestaltBuild.abilities.rolls = dice; })), "", "dice only belong to rolled scores");
  assert.notEqual(gestaltRecordError(withBuild(c => {
    c.gestaltOptions.abilityScoreMethod = c.gestaltBuild.abilities.method = "constructor";
    c.gestaltBuild.abilities.base = { str: 30, dex: 30, con: 30, int: 30, wis: 30, cha: 30 };
  })), "");
});

test("Phase 1 records without a build stay valid", () => {
  assert.equal(gestaltRecordError(fixture), "");
});

test("owner's requests (2026-12-01): the Artificer, and scores entered by hand", async () => {
  const { GESTALT_CORE_CLASSES, GESTALT_HIT_DIE, GESTALT_PREREQUISITES, casterKind, classSpellLevel, ABILITY_METHODS } = await import("../src/character-progression.mjs");
  assert.ok(GESTALT_CORE_CLASSES.includes("Artificer"));
  assert.equal(GESTALT_HIT_DIE.Artificer, 8);
  assert.deepEqual(GESTALT_PREREQUISITES.Artificer, [["int"]]);
  assert.equal(casterKind("Artificer"), "half");
  assert.equal(classSpellLevel("half", 5), 2, "an Artificer 5 casts up to 2nd level");
  assert.ok(ABILITY_METHODS.manual);
  const manual = withBuild(c => { c.gestaltOptions.abilityScoreMethod = "manual"; c.gestaltBuild.abilities.method = "manual"; c.gestaltBuild.abilities.base = { str: 18, dex: 16, con: 14, int: 13, wis: 12, cha: 3 }; });
  assert.equal(gestaltRecordError(manual), "");
  assert.match(gestaltRecordError(withBuild(c => { c.gestaltOptions.abilityScoreMethod = "manual"; c.gestaltBuild.abilities.method = "manual"; c.gestaltBuild.abilities.base = { str: 21, dex: 16, con: 14, int: 13, wis: 12, cha: 8 }; })), /3 to 20/);
});

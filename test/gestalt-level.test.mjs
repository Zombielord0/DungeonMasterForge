// Gestalt Phase 6: one level up or down, both tracks together (§1.2), keeping choices and dropping what no longer fits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gestaltLevelTo, gestaltRecordError, characterLevel, classLevel } from "../src/character-progression.mjs";

const AT = "2026-11-30T12:00:00.000Z";
function record(level, { A = "Fighter", B = "Rogue", subA = "Champion", subB = "Thief", hp = { method: "fixed" }, ...build } = {}) {
  const t = (id, cls, sub) => ({ id, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${sub}` } : {}) }] });
  return {
    id: "pc-level", name: "Test", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: level,
    race: "Dwarf", bg: "Soldier", classTracks: [t("A", A, subA), t("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 15, con: 14, int: 13, wis: 10, cha: 8 }, bonus: { str: 0, dex: 2, con: 1, int: 0, wis: 0, cha: 0 } },
      saves: ["dex", "str"], skills: ["Acrobatics", "Stealth", "Perception", "Insight", "Investigation"], hp, ...build },
    inv: [{ id: "i1", n: "Longsword", qty: 1, eq: true }], notes: "kept", hpCur: 20, used: { secondWind: 1 },
  };
}

test("§1.2 a level up moves both tracks together and keeps everything else", () => {
  const r = gestaltLevelTo(record(4), 5, { at: AT });
  assert.equal(r.error, undefined);
  const c = r.character;
  assert.equal(gestaltRecordError(c), "");
  assert.deepEqual([characterLevel(c), classLevel(c, "Fighter"), classLevel(c, "Rogue")], [5, 5, 5]);
  assert.deepEqual([c.inv, c.notes, c.hpCur, c.used], [record(4).inv, "kept", 20, { secondWind: 1 }]);
  assert.deepEqual(c.gestaltBuild.abilities, record(4).gestaltBuild.abilities);
  assert.deepEqual(c.gestaltHistory, [{ kind: "level-up", from: 4, to: 5, at: AT }]);
});

test("level 20 is the maximum; one level at a time", () => {
  assert.match(gestaltLevelTo(record(20), 21).error, /1 to 20/);
  assert.match(gestaltLevelTo(record(1), 0).error, /1 to 20/);
  assert.match(gestaltLevelTo(record(4), 6).error, /one level at a time/);
});

test("§5 both subclasses are chosen on reaching 3, and removed below it", () => {
  assert.match(gestaltLevelTo(record(2), 3).error, /Choose a Fighter subclass/);
  const ids = { A: "2024|phb-2024|Fighter|Battle Master", B: "2024|phb-2024|Rogue|Thief" };
  const up = gestaltLevelTo(record(2), 3, { subclassIds: ids, at: AT }).character;
  assert.deepEqual(up.classTracks.map(t => t.classes[0].subclassId), [ids.A, ids.B]);
  const down = gestaltLevelTo(record(3), 2, { at: AT }).character;
  assert.ok(down.classTracks.every(t => !t.classes[0].subclassId));
  assert.equal(gestaltRecordError(down), "");
});

test("§2 rolled hit points: one roll of the larger die per level gained, dropped on the way down", () => {
  const rolled = { method: "rolled", rolls: [6, 3, 10] };
  assert.match(gestaltLevelTo(record(4, { hp: rolled }), 5).error, /Roll a d10 for level 5/);
  assert.match(gestaltLevelTo(record(4, { hp: rolled }), 5, { hpRoll: 11 }).error, /d10/);
  assert.deepEqual(gestaltLevelTo(record(4, { hp: rolled }), 5, { hpRoll: 7 }).character.gestaltBuild.hp.rolls, [6, 3, 10, 7]);
  assert.deepEqual(gestaltLevelTo(record(4, { hp: rolled }), 3).character.gestaltBuild.hp.rolls, [6, 3]);
  assert.equal(gestaltLevelTo(record(4), 5).character.gestaltBuild.hp.method, "fixed");
});

test("§6 a level down drops feat picks and Expertise the lower level doesn't allow", () => {
  const feats = [{ level: 4, slot: 0, feat: "Ability Score Improvement", abilities: { dex: 2 } }, { level: 6, slot: 0, feat: "Tough" }];
  const expertise = ["Stealth", "Acrobatics", "Perception", "Insight"].map(skill => ({ skill, classId: "Rogue" }));
  const down = gestaltLevelTo(record(6, { feats, expertise }), 5, { at: AT }).character;
  assert.deepEqual(down.gestaltBuild.feats.map(p => p.level), [4]);
  assert.deepEqual(down.gestaltBuild.expertise.map(e => e.skill), ["Stealth", "Acrobatics"]); // Rogue 5: two
  assert.equal(gestaltRecordError(down), "");
});

test("§7.2 prepared spells above a class's new highest level are dropped; other classes' spells are kept", () => {
  const c = record(5, { A: "Paladin", B: "Wizard", subA: "Oath of Devotion", subB: "Evoker" });
  c.gestaltBuild.abilities.base = { str: 15, dex: 8, con: 13, int: 13, wis: 8, cha: 13 };
  c.gestaltBuild.abilities.bonus = { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 };
  c.gestaltBuild.saves = ["wis", "int"]; c.gestaltBuild.skills = ["Arcana", "Insight", "Religion"];
  c.prepared = [{ n: "Fireball", ed: "2024", l: 3, cls: "Wizard" }, { n: "Aid", ed: "2024", l: 2, cls: "Paladin" }, { n: "Bless", ed: "2024", l: 1, cls: "Paladin" }];
  assert.equal(gestaltRecordError(c), "");
  // Wizard 4 reaches 2nd level spells, Paladin 4 (half: caster level 2) only 1st
  const down = gestaltLevelTo(c, 4, { at: AT }).character;
  assert.deepEqual(down.prepared.map(p => p.n), ["Bless"]);
});

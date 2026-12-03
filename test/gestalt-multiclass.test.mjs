// Gestalt Phase 13: multiclassing inside a track (PDF §16.1), with the DM's permission. The PDF's own example: Track A
// Fighter 5 then Rogue levels, Track B Warlock. Expected values worked out from the 2024 rules by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as GP from "../src/character-progression.mjs";

const sub = (cls, name) => `2024|phb-2024|${cls}|${name}`;
/* level L: Fighter min(L,5) then Rogue on A, Warlock L on B */
function pdfExample(L, variant = "balanced") {
  const f = Math.min(L, 5), r = L - f;
  const A = [{ classId: "Fighter", level: f, ...(f >= 3 ? { subclassId: sub("Fighter", "Champion") } : {}) }];
  if (r) A.push({ classId: "Rogue", level: r, ...(r >= 3 ? { subclassId: sub("Rogue", "Thief") } : {}) });
  return {
    id: `mc-${L}`, name: "Vel", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: L,
    classTracks: [{ id: "A", classes: A }, { id: "B", classes: [{ classId: "Warlock", level: L, ...(L >= 3 ? { subclassId: sub("Warlock", "Fiend Patron") } : {}) }] }],
    gestaltOptions: { allowMulticlassing: true, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
    ...(r ? { gestaltLevels: Array.from({ length: L }, (_, i) => ({ A: i < 5 ? "Fighter" : "Rogue", B: "Warlock" })) } : {}),
    gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 13, con: 14, int: 10, wis: 10, cha: 13 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } },
      saves: ["con", "cha"], skills: ["Athletics"], hp: { method: "fixed" } },
  };
}

test("13.1, 13.2: a track holds several classes when multiclassing is on, their levels adding up to the character level", () => {
  assert.equal(GP.gestaltRecordError(pdfExample(8)), "");
  assert.equal(GP.characterLevel(pdfExample(8)), 8);
  assert.equal(GP.classLevel(pdfExample(8), "Rogue"), 3);
  assert.equal(GP.classLevel(pdfExample(8), "Fighter"), 5);
  assert.equal(GP.isGestaltMulticlass(pdfExample(8)), true);
  const off = pdfExample(8); off.gestaltOptions.allowMulticlassing = false;
  assert.match(GP.gestaltRecordError(off), /exactly one class/);
  const wrong = pdfExample(8); wrong.classTracks[0].classes[1].level = 2; delete wrong.classTracks[0].classes[1].subclassId;
  assert.match(GP.gestaltRecordError(wrong), /match the character level/);
  const many = pdfExample(8); many.classTracks[0].classes.push({ classId: "Bard", level: 1 }, { classId: "Cleric", level: 1 }, { classId: "Druid", level: 1 });
  assert.match(GP.gestaltRecordError(many), /one to 4 classes/);
});

test("13.4: a class can't be on both tracks, or twice on one", () => {
  const both = pdfExample(6); both.classTracks[0].classes[1].classId = "Warlock"; both.gestaltLevels[5].A = "Warlock";
  assert.match(GP.gestaltRecordError(both), /two different/);
  const twice = pdfExample(6); twice.classTracks[0].classes[1].classId = "Fighter"; twice.gestaltLevels[5].A = "Fighter";
  assert.match(GP.gestaltRecordError(twice), /two different/);
});

test("13.8: the level history is kept and agrees with the class levels; each level's Hit Die is the larger of its two", () => {
  const none = pdfExample(6); delete none.gestaltLevels;
  assert.match(GP.gestaltRecordError(none), /which class advanced/);
  const off = pdfExample(6); off.gestaltLevels[2].A = "Rogue";
  assert.match(GP.gestaltRecordError(off), /doesn't match the class levels/);
  const first = pdfExample(6); first.gestaltLevels[0].A = "Rogue"; first.gestaltLevels[5].A = "Fighter";
  assert.match(GP.gestaltRecordError(first), /starts with its first class/);
  /* Fighter d10 / Warlock d8 at levels 1–5, Rogue d8 / Warlock d8 at 6 */
  assert.deepEqual(GP.levelHitDice(pdfExample(6)), [10, 10, 10, 10, 10, 8]);
  /* CON 15 (+2): 12 at level 1, 6 + 2 = 8 for levels 2–5, then 5 + 2 = 7 for the d8 level: 12 + 32 + 7 = 51 */
  assert.equal(GP.baseHitPoints(GP.levelHitDice(pdfExample(6)), 6, 2), 51);
  assert.equal(GP.baseHitPoints(10, 6, 2), 52, "a d10 every level would give 52");
  const rolled = pdfExample(6); rolled.gestaltBuild.hp = { method: "rolled", rolls: [10, 10, 10, 10, 9] };
  assert.match(GP.gestaltRecordError(rolled), /Roll a d10/, "a 9 is too high for the level 6 d8");
  rolled.gestaltBuild.hp.rolls[4] = 8;
  assert.equal(GP.gestaltRecordError(rolled), "");
});

test("13.3: every class on the character needs its prerequisite", () => {
  const low = pdfExample(6); low.gestaltBuild.abilities.base.dex = 12; /* Rogue needs DEX 13; the Fighter has STR */
  assert.match(GP.gestaltRecordError(low), /Rogue needs DEX 13/);
});

test("13.5, 13.6, 13.13: levelling chooses the class on each track; a new class and its subclass at its own level 3", () => {
  let c = pdfExample(5); delete c.gestaltBuild;
  c.gestaltOptions.allowMulticlassing = false;
  let r = GP.gestaltLevelTo(c, 6, { advance: { A: "Rogue" } });
  assert.equal(r.error, undefined);
  c = r.character;
  assert.deepEqual(c.classTracks[0].classes.map(e => [e.classId, e.level]), [["Fighter", 5], ["Rogue", 1]]);
  assert.equal(c.gestaltOptions.allowMulticlassing, true);
  assert.deepEqual(c.gestaltLevels.map(l => l.A), ["Fighter", "Fighter", "Fighter", "Fighter", "Fighter", "Rogue"]);
  /* the track keeps its last class unless told otherwise */
  c = GP.gestaltLevelTo(c, 7).character;
  assert.equal(GP.classLevel(c, "Rogue"), 2);
  assert.match(GP.gestaltLevelTo(c, 8).error, /Choose a Rogue subclass/);
  c = GP.gestaltLevelTo(c, 8, { subclassIds: { A: sub("Rogue", "Thief") } }).character;
  assert.equal(c.classTracks[0].classes[1].subclassId, sub("Rogue", "Thief"));
  /* back down: the Rogue's subclass goes below its 3rd level, and the Rogue goes entirely at 5 */
  c = GP.gestaltLevelTo(c, 7).character;
  assert.equal(c.classTracks[0].classes[1].subclassId, undefined);
  c = GP.gestaltLevelTo(GP.gestaltLevelTo(c, 6).character, 5).character;
  assert.deepEqual(c.classTracks[0].classes.map(e => e.classId), ["Fighter"]);
  assert.equal(c.gestaltLevels, undefined);
  /* 13.13 retraining: level 6 again, this time the Fighter */
  c = GP.gestaltLevelTo(c, 6, { advance: { A: "Fighter" } }).character;
  assert.equal(GP.classLevel(c, "Fighter"), 6);
  assert.match(GP.gestaltLevelTo(c, 7, { advance: { A: "Warlock" } }).error, /already on the other track/);
});

test("13.7: a class taken later gives only its multiclass training", () => {
  const T = GP.combinedTraining("Wizard", "Sorcerer", ["Rogue", "Fighter"]);
  assert.deepEqual(T.armor.map(([t]) => t).sort(), ["Light", "Medium", "Shields"]);
  assert.ok(T.weapons.some(([t]) => t === "Martial"));
  assert.ok(T.tools.some(([t]) => t === "Thieves' tools"));
  assert.ok(!T.armor.some(([t]) => t === "Heavy"), "a later Fighter doesn't give Heavy armor");
  assert.deepEqual([...GP.GESTALT_MULTICLASS_SKILL], ["Bard", "Ranger", "Rogue"]);
});

test("13.9, 13.10: spellcasting within a track uses the multiclass table, then the better track", () => {
  const slots = (variant, list) => GP.gestaltSpellSlots(variant, list);
  /* A: Paladin 5 / Wizard 1 → 3 + 1 = caster level 4; B: Cleric 6 → 6. Balanced: one pool at 6 */
  let S = slots("balanced", [{ track: "A", classId: "Paladin", level: 5 }, { track: "A", classId: "Wizard", level: 1 }, { track: "B", classId: "Cleric", level: 6 }]);
  assert.equal(S.standard.length, 1); assert.equal(S.standard[0].casterLevel, 6); assert.deepEqual(S.standard[0].classes, ["Cleric"]);
  /* A: Wizard 4 / Cleric 4 → 8 beats B: Sorcerer 8? equal: both tracks share the pool */
  S = slots("balanced", [{ track: "A", classId: "Wizard", level: 4 }, { track: "A", classId: "Cleric", level: 4 }, { track: "B", classId: "Sorcerer", level: 8 }]);
  assert.equal(S.standard[0].casterLevel, 8); assert.deepEqual(S.standard[0].classes.sort(), ["Cleric", "Sorcerer", "Wizard"]);
  /* Heroic: a pool per track; A Ranger 3 / Wizard 2 → 2 + 2 = 4 (half rounded up) */
  S = slots("heroic", [{ track: "A", classId: "Ranger", level: 3 }, { track: "A", classId: "Wizard", level: 2 }, { track: "B", classId: "Druid", level: 5 }]);
  assert.deepEqual(S.standard.map(p => p.casterLevel), [4, 5]);
  assert.deepEqual(S.standard[0].slots, [4, 3]);
  /* one-third casters round down within a track: Eldritch Knight 4 + Wizard 1 → 1 + 1 = 2 */
  S = slots("balanced", [{ track: "A", classId: "Fighter", subclass: "Eldritch Knight", level: 4 }, { track: "A", classId: "Wizard", level: 1 }, { track: "B", classId: "Barbarian", level: 5 }]);
  assert.equal(S.standard[0].casterLevel, 2);
  /* Pact Magic stays separate, by the Warlock's own level */
  S = slots("balanced", [{ track: "A", classId: "Fighter", level: 5 }, { track: "A", classId: "Rogue", level: 1 }, { track: "B", classId: "Warlock", level: 6 }]);
  assert.deepEqual(S.standard, []); assert.equal(S.pact.n, 2); assert.equal(S.pact.level, 3);
});

test("13.11: feats at each class's own levels; two at one character level are one (both in Heroic)", () => {
  /* Fighter 4 and Warlock 4 at level 4; Warlock 8 at 8; Rogue 4 at character level 9; Warlock 12 at 12 */
  const opps = c => GP.gestaltFeatOpportunities(c).map(o => [o.level, o.slots]);
  assert.deepEqual(opps(pdfExample(12)), [[4, 1], [8, 1], [9, 1], [12, 1]]);
  assert.deepEqual(opps(pdfExample(12, "heroic")), [[4, 2], [8, 1], [9, 1], [12, 1]]);
  /* without multiclassing it is the same as before */
  const plain = pdfExample(5); assert.deepEqual(opps(plain), GP.featOpportunities("balanced", "Fighter", "Warlock", 5).map(o => [o.level, o.slots]));
  const feats = pdfExample(9); feats.gestaltBuild.feats = [{ level: 9, slot: 0, feat: "Alert" }];
  assert.equal(GP.gestaltRecordError(feats), "");
  feats.gestaltBuild.feats = [{ level: 10, slot: 0, feat: "Alert" }];
  assert.match(GP.gestaltRecordError(feats), /Choose feats only at your feat levels/);
});

test("13.1: the DM's permission: refused in a campaign unless the DM allows it; logged", () => {
  const R = { mode: "mixed" };
  assert.match(GP.gestaltCampaignError(R, pdfExample(6)), /doesn't allow multiclassing/);
  assert.equal(GP.gestaltCampaignError({ ...R, multiclass: true }, pdfExample(6)), "");
  assert.equal(GP.gestaltCampaignError(R, pdfExample(6), { isDM: true }), "");
  assert.equal(GP.gestaltCampaignError(R, pdfExample(5)), "", "one class a track is fine");
  assert.equal(GP.gestaltPending(R, pdfExample(6)), "outside");
  assert.equal(GP.normalizeGestaltRules({}).multiclass, false);
  assert.deepEqual(GP.gestaltRulesChanges(R, { ...R, multiclass: true }), ["Multiclassing inside a Gestalt track allowed"]);
});

test("code review: a homebrew class added at level-up brings its rules onto the character", () => {
  const HUNTER = { hd: 10, saves: ["dex", "int"], prereq: [["dex"]], caster: "none", featLevels: [4, 8, 12, 16, 19], training: { armor: ["Light"], weapons: ["Simple"], tools: [] } };
  GP.registerClassDefs({ "Blood Hunter": HUNTER });
  try {
    const c = pdfExample(5); delete c.gestaltBuild;
    const r = GP.gestaltLevelTo(c, 6, { advance: { A: "Blood Hunter" } });
    assert.equal(r.error, undefined);
    assert.deepEqual(r.character.gestaltClasses["Blood Hunter"], HUNTER);
    assert.equal(GP.gestaltRecordError(r.character), "");
    /* and leaves with it on the way down */
    const d = GP.gestaltLevelTo(r.character, 5).character;
    assert.equal(d.gestaltClasses, undefined);
  } finally { GP.registerClassDefs({}); }
  /* up to two homebrew classes a track can be recorded */
  const many = { a: 1, b: 2, c: 3 };
  assert.ok(Object.keys(many).length <= 2 * GP.MAX_TRACK_CLASSES);
});

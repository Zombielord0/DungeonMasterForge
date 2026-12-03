// Gestalt Phase 16: the test matrix for the shared rules. Every pair of the 13 Gestalt classes (78 pairs), every level
// 1–20 and all three variants, with values worked out from the rules (not from the code under test where possible).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as GP from "../src/character-progression.mjs";

const K = GP.GESTALT_CORE_CLASSES, V = Object.keys(GP.GESTALT_VARIANTS);
const PAIRS = K.flatMap((a, i) => K.slice(i + 1).map(b => [a, b]));
const HD = { Barbarian: 12, Fighter: 10, Paladin: 10, Ranger: 10, Artificer: 8, Bard: 8, Cleric: 8, Druid: 8, Monk: 8, Rogue: 8, Warlock: 8, Sorcerer: 6, Wizard: 6 };
const KIND = { Artificer: "half", Bard: "full", Cleric: "full", Druid: "full", Sorcerer: "full", Wizard: "full", Paladin: "half", Ranger: "half", Warlock: "pact" };
const CL = (cls, L) => KIND[cls] === "full" ? L : KIND[cls] === "half" ? Math.ceil(L / 2) : 0; /* 2024: half casters from level 1, rounded up */
const FEATS = cls => cls === "Fighter" ? [4, 6, 8, 12, 14, 16, 19] : cls === "Rogue" ? [4, 8, 10, 12, 16, 19] : [4, 8, 12, 16, 19];
const sub = (cls, L) => L >= 3 ? { subclassId: `2024|phb-2024|${cls}|Test Path` } : {};
function record(A, B, L, variant = "balanced") {
  const o = GP.saveOptions(variant, A, B);
  return {
    id: `m-${A}-${B}-${L}`, name: "Matrix", ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: variant, characterLevel: L,
    classTracks: [{ id: "A", classes: [{ classId: A, level: L, ...sub(A, L) }] }, { id: "B", classes: [{ classId: B, level: L, ...sub(B, L) }] }],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "manual", base: { str: 13, dex: 13, con: 14, int: 13, wis: 13, cha: 13 }, bonus: { str: 0, dex: 0, con: 2, int: 1, wis: 0, cha: 0 } },
      saves: o.combined || o.groups.map(g => g[0]), skills: ["Perception"], hp: { method: "fixed" } },
  };
}

test("16.1–16.3: all 78 class pairs, levels 1–20, all three variants make valid Gestalt characters at one level", () => {
  let n = 0;
  for (const [A, B] of PAIRS) for (let L = 1; L <= 20; L++) for (const v of V) {
    for (const r of [record(A, B, L, v), record(B, A, L, v)]) {
      assert.equal(GP.gestaltRecordError(r), "", `${A}/${B} ${L} ${v}`);
      assert.equal(GP.characterLevel(r), L);
      assert.equal(GP.classLevel(r, A), L); assert.equal(GP.classLevel(r, B), L);
      n++;
    }
  }
  assert.equal(n, 78 * 20 * 3 * 2);
  /* never the sum of class levels; a class can't be on both tracks */
  const same = record("Fighter", "Wizard", 5); same.classTracks[1].classes[0].classId = "Fighter"; same.classTracks[1].classes[0].subclassId = "2024|phb-2024|Fighter|Test Path";
  assert.match(GP.gestaltRecordError(same), /two different/);
  const uneven = record("Fighter", "Wizard", 5); uneven.classTracks[1].classes[0].level = 4;
  assert.match(GP.gestaltRecordError(uneven), /match the character level/);
});

test("16.4: subclasses start at level 3 on both tracks, and level changes add or remove them", () => {
  for (const [A, B] of PAIRS) {
    const two = record(A, B, 2); two.classTracks[0].classes[0].subclassId = `2024|phb-2024|${A}|Early`;
    assert.match(GP.gestaltRecordError(two), /subclass starting at level 3/);
    const three = record(A, B, 3); delete three.classTracks[1].classes[0].subclassId;
    assert.match(GP.gestaltRecordError(three), /subclass starting at level 3/);
    const r2 = record(A, B, 2); delete r2.gestaltBuild;
    assert.match(GP.gestaltLevelTo(r2, 3).error, /Choose a .* subclass/);
    const up = GP.gestaltLevelTo(r2, 3, { subclassIds: { A: `2024|phb-2024|${A}|X`, B: `2024|phb-2024|${B}|Y` } });
    assert.equal(up.error, undefined, `${A}/${B}`);
    const down = GP.gestaltLevelTo(up.character, 2);
    assert.ok(down.character.classTracks.every(t => t.classes[0].subclassId === undefined));
  }
});

test("16.5: each class needs its multiclass prerequisite (13), with or-groups", () => {
  /* the 2024 multiclass prerequisites, written out: only the Fighter's is "or" (STR or DEX) */
  const RULES = { Artificer: "int", Barbarian: "str", Bard: "cha", Cleric: "wis", Druid: "wis", Fighter: "str|dex", Monk: "dex wis", Paladin: "str cha", Ranger: "dex wis", Rogue: "dex", Sorcerer: "cha", Warlock: "cha", Wizard: "int" };
  for (const k of K) assert.equal(GP.GESTALT_PREREQUISITES[k].map(g => g.join("|")).join(" "), RULES[k], k);
  const base = Object.fromEntries(GP.ABILITIES.map(a => [a, 13]));
  for (const cls of K) {
    assert.equal(GP.meetsPrerequisites(cls, base), true, cls);
    for (const group of GP.GESTALT_PREREQUISITES[cls]) {
      const low = { ...base }; group.forEach(a => low[a] = 12);
      assert.equal(GP.meetsPrerequisites(cls, low), false, `${cls} with ${group} at 12`);
      if (group.length > 1) { const one = { ...base }; one[group[0]] = 12; assert.equal(GP.meetsPrerequisites(cls, one), true, `${cls}: either ${group}`); }
    }
  }
  const r = record("Monk", "Wizard", 1); r.gestaltBuild.abilities.base.wis = 12;
  assert.match(GP.gestaltRecordError(r), /Monk needs/);
});

test("16.6: hit points use the larger Hit Die once per level, fixed or rolled", () => {
  for (const [A, B] of PAIRS) {
    const die = Math.max(HD[A], HD[B]);
    assert.equal(GP.gestaltHitDie(A, B), die, `${A}/${B}`);
    for (const con of [-1, 0, 3]) for (let L = 1; L <= 20; L++) {
      const expect = die + con + (L - 1) * (die / 2 + 1 + con);
      assert.equal(GP.baseHitPoints(die, L, con), Math.max(L, expect), `${A}/${B} ${L} CON ${con}`);
    }
    const r = record(A, B, 4); r.gestaltBuild.hp = { method: "rolled", rolls: [1, die, 2] };
    assert.equal(GP.gestaltRecordError(r), "");
    r.gestaltBuild.hp.rolls = [1, die + 1, 2];
    assert.match(GP.gestaltRecordError(r), new RegExp(`d${die}`));
  }
  assert.equal(GP.baseHitPoints(6, 3, -5), 3, "at least 1 a level");
});

test("16.7: saves by variant, class skill counts and Expertise", () => {
  for (const [A, B] of PAIRS) {
    const own = [...new Set([...GP.GESTALT_CLASS_SAVES[A], ...GP.GESTALT_CLASS_SAVES[B]])];
    const h = GP.saveOptions("heroic", A, B).combined;
    assert.deepEqual([...h].sort(), [...own].sort());
    for (const v of ["restrained", "balanced"]) {
      const g = GP.saveOptions(v, A, B).groups;
      assert.equal(g.length, 2);
      g.forEach((grp, i) => { assert.ok(grp.length >= 1); assert.ok(grp.every(a => own.includes(a) && GP.SAVE_GROUPS[i].includes(a)), `${A}/${B} ${v}`); });
      const r = record(A, B, 1, v); r.gestaltBuild.saves = [g[0][0], g[0][0]];
      assert.match(GP.gestaltRecordError(r), /Choose the saving throws|one save from/);
    }
    const hr = record(A, B, 1, "heroic"); hr.gestaltBuild.saves = own.slice(0, 2);
    if (own.length > 2) assert.match(GP.gestaltRecordError(hr), /keep both classes' saves/);
  }
  for (const [a, b] of [[2, 4], [4, 2], [3, 3], [2, 2]]) {
    assert.equal(GP.classSkillCount("restrained", a, b), Math.max(a, b));
    assert.equal(GP.classSkillCount("balanced", a, b), Math.max(a, b) + 1);
    assert.equal(GP.classSkillCount("heroic", a, b), a + b);
  }
  assert.equal(GP.classSkillCount("restrained", 2, 4), 4);
  assert.equal(GP.classSkillCount("balanced", 2, 4), 5);
  assert.equal(GP.classSkillCount("heroic", 2, 4), 6);
  const ex = record("Bard", "Rogue", 9); ex.gestaltBuild.expertise = [{ skill: "Stealth", classId: "Rogue" }, { skill: "Stealth", classId: "Bard" }];
  assert.match(GP.gestaltRecordError(ex), /different skills/);
  assert.equal(GP.expertiseCount("Bard", 9) + GP.expertiseCount("Rogue", 9), 4 + 4);
});

test("16.8: proficiency bonus from the character level, never the class levels added together", () => {
  for (let L = 1; L <= 20; L++) assert.equal(GP.proficiencyBonus(L), [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6][L - 1]);
  assert.equal(GP.proficiencyBonus(GP.characterLevel(record("Fighter", "Wizard", 10))), 4, "a Fighter/Wizard 10 is +4, not +6");
});

test("16.10, 16.11: Extra Attack and Weapon Mastery use the better class, never the sum", () => {
  assert.equal(GP.attacksFromFeature("Extra Attack"), 2);
  assert.equal(GP.attacksFromFeature("Extra Attack (2)"), 3);
  assert.equal(GP.attacksFromFeature("Extra Attack (3)"), 4);
  for (const [A, B] of PAIRS) for (let L = 1; L <= 20; L++) {
    const m = Math.max(GP.masteryCount(A, L), GP.masteryCount(B, L));
    assert.ok(m <= 6 && m >= 0);
    if (["Fighter", "Barbarian"].includes(A) || ["Fighter", "Barbarian"].includes(B)) assert.ok(m >= 2);
  }
  /* the 2024 class tables */
  const M = { Fighter: { 1: 3, 4: 4, 10: 5, 16: 6 }, Barbarian: { 1: 2, 4: 3, 10: 4 }, Rogue: { 1: 2, 20: 2 }, Paladin: { 1: 2, 20: 2 }, Ranger: { 1: 2, 20: 2 }, Wizard: { 20: 0 }, Monk: { 20: 0 } };
  for (const [k, t] of Object.entries(M)) for (const [L, n] of Object.entries(t)) assert.equal(GP.masteryCount(k, +L), n, `${k} ${L}`);
  assert.equal(Math.max(GP.masteryCount("Fighter", 10), GP.masteryCount("Barbarian", 10)), 5, "Fighter/Barbarian 10: 5, not 9");
});

test("16.12: feat levels by variant: one feat when both classes give one at the same level (two in Heroic)", () => {
  for (const [A, B] of PAIRS) for (const v of V) {
    const opps = GP.featOpportunities(v, A, B, 20), levels = [...new Set([...FEATS(A), ...FEATS(B)])].sort((x, y) => x - y);
    assert.deepEqual(opps.map(o => o.level), levels, `${A}/${B}`);
    for (const o of opps) {
      const both = FEATS(A).includes(o.level) && FEATS(B).includes(o.level);
      assert.equal(o.slots, v === "heroic" && both ? 2 : 1, `${A}/${B} ${v} ${o.level}`);
    }
    assert.deepEqual(GP.featOpportunities(v, A, B, 3), []);
  }
});

test("16.13, 16.17: the slot tables are the 2024 rules' own", () => {
  assert.deepEqual(GP.FULL_CASTER_SLOTS[1], [2]); assert.deepEqual(GP.FULL_CASTER_SLOTS[5], [4, 3, 2]);
  assert.deepEqual(GP.FULL_CASTER_SLOTS[20], [4, 3, 3, 3, 3, 2, 2, 1, 1]);
  for (const [L, n, lv] of [[1, 1, 1], [2, 2, 1], [5, 2, 3], [10, 2, 5], [11, 3, 5], [16, 3, 5], [17, 4, 5], [20, 4, 5]]) assert.deepEqual(GP.pactSlots(L), { n, level: lv }, `Pact ${L}`);
  /* hand-worked: Paladin/Wizard 5 Balanced: one pool at caster level 5 (4/3/2); Paladin/Ranger 5: caster level 3 (4/2) */
  assert.deepEqual(GP.gestaltSpellSlots("balanced", [{ classId: "Paladin", level: 5 }, { classId: "Wizard", level: 5 }]).standard[0].slots, [4, 3, 2]);
  assert.deepEqual(GP.gestaltSpellSlots("balanced", [{ classId: "Paladin", level: 5 }, { classId: "Ranger", level: 5 }]).standard[0].slots, [4, 2]);
  /* Warlock/Wizard 5 Restrained: Pact halved to 1 of 3rd level; Heroic Cleric/Wizard 5: two 4/3/2 pools */
  assert.deepEqual(GP.gestaltSpellSlots("restrained", [{ classId: "Warlock", level: 5 }, { classId: "Wizard", level: 5 }]).pact, { classes: ["Warlock"], n: 1, level: 3, halved: true });
  assert.equal(GP.gestaltSpellSlots("heroic", [{ classId: "Cleric", level: 5 }, { classId: "Wizard", level: 5 }]).standard.length, 2);
});

test("16.13, 16.17: spell slots for every pair: the better progression, Heroic pools, Pact Magic apart", () => {
  for (const [A, B] of PAIRS) for (let L = 1; L <= 20; L++) for (const v of V) {
    const S = GP.gestaltSpellSlots(v, [{ classId: A, level: L }, { classId: B, level: L }]);
    const std = [A, B].filter(k => KIND[k] && KIND[k] !== "pact" && CL(k, L) > 0);
    if (v === "heroic") {
      assert.deepEqual(S.standard.map(p => p.classes[0]), std, `${A}/${B} ${L}`);
      S.standard.forEach(p => assert.deepEqual(p.slots, [...GP.FULL_CASTER_SLOTS[CL(p.classes[0], L)]]));
    } else if (std.length) {
      const best = Math.max(...std.map(k => CL(k, L)));
      assert.equal(S.standard.length, 1); assert.equal(S.standard[0].casterLevel, best);
      assert.deepEqual(S.standard[0].slots, [...GP.FULL_CASTER_SLOTS[best]]);
    } else assert.deepEqual(S.standard, []);
    const lock = [A, B].includes("Warlock");
    assert.equal(!!S.pact, lock);
    if (lock) {
      const P = GP.pactSlots(L), halve = v === "restrained" && S.standard.length > 0;
      assert.equal(S.pact.n, halve ? Math.ceil(P.n / 2) : P.n, `${A}/${B} ${L} ${v} pact`);
      assert.equal(S.pact.level, Math.min(5, Math.ceil(L / 2)));
    }
  }
});

test("16.18–16.20: one action economy, one Concentration, rests restore the right pools", () => {
  let t = GP.newTurn();
  t = GP.turnUse(t, "action").turn;
  assert.match(GP.turnUse(t, "action").error, /action/);
  t = GP.turnUse(t, "bonus").turn; assert.match(GP.turnUse(t, "bonus").error, /Bonus Action/i);
  const cast = GP.castTurnError(GP.newTurn({}), { time: "action", slot: true });
  assert.equal(cast.error, undefined); assert.equal(cast.turn.slot, true);
  assert.match(GP.castTurnError(cast.turn, { time: "bonus", slot: true }).error, /one spell slot per turn/i);
  assert.match(GP.castTurnError(GP.newTurn({}), { time: "action", raging: true }).error, /raging/);
  const r = record("Cleric", "Wizard", 5); r.conc = { spell: "Bless" };
  assert.equal(GP.gestaltRecordError(r), "");
  r.conc = { spell: "Bless", cls: "Cleric" }; assert.equal(GP.gestaltRecordError(r), "");
  r.conc = [{ spell: "Bless" }, { spell: "Haste" }]; assert.match(GP.gestaltRecordError(r), /Concentration/);
  const pools = [{ id: "a", max: 2, recharge: "short" }, { id: "b", max: 3, recharge: "long" }, { id: "c", max: 4, recharge: "short1" }];
  const spent = u => Object.fromEntries(Object.entries(u).filter(([, n]) => n > 0)); /* a pool with nothing spent may be left out */
  assert.deepEqual(spent(GP.restRecovery(pools, { a: 2, b: 3, c: 4 }, "short").used), { b: 3, c: 3 });
  assert.deepEqual(spent(GP.restRecovery(pools, { a: 2, b: 3, c: 4, gone: 1 }, "long").used), {});
  assert.deepEqual(GP.sharedChannelDivinity([{ classId: "Cleric", level: 6 }, { classId: "Paladin", level: 6 }]), { uses: 3, suppliers: ["Cleric"] });
});

test("16.21: level up and down through 1–20 for every pair keeps one level and valid tracks", () => {
  for (const [A, B] of PAIRS) {
    let r = record(A, B, 1); delete r.gestaltBuild;
    for (let L = 2; L <= 20; L++) { const x = GP.gestaltLevelTo(r, L, { subclassIds: { A: `2024|phb-2024|${A}|P`, B: `2024|phb-2024|${B}|Q` } }); assert.equal(x.error, undefined, `${A}/${B} → ${L}`); r = x.character; }
    assert.equal(GP.characterLevel(r), 20);
    for (let L = 19; L >= 1; L--) { const x = GP.gestaltLevelTo(r, L); assert.equal(x.error, undefined); r = x.character; }
    assert.equal(GP.characterLevel(r), 1);
    assert.match(GP.gestaltLevelTo(r, 3).error, /one level at a time/);
  }
});

test("16.28–16.30: Standard 2014, 2024 and ordinary multiclass records are untouched by the Gestalt rules", () => {
  const cases = [[{ cls: "Paladin", level: 5 }, 5], [{ ruleset: "standard", ed: "2024", cls: "Monk", level: 12 }, 12], [{ ed: "2024", cls: "Fighter", level: 2, multi: [{ cls: "Wizard", lv: 3 }] }, 5], [{ ed: "2014", cls: "Rogue", level: 3, multi: [{ cls: "Fighter", lv: 1 }, { cls: "Cleric", lv: 2 }] }, 6]];
  for (const [rec, L] of cases) {
    const before = JSON.stringify(rec);
    assert.equal(GP.isGestalt(rec), false); assert.equal(GP.gestaltRecordError(rec), ""); assert.equal(GP.characterLevel(rec), L);
    assert.equal(GP.gestaltCampaignError({ mode: "mixed" }, rec), ""); assert.equal(GP.gestaltPending({ mode: "gestalt" }, rec), "");
    assert.equal(JSON.stringify(rec), before);
  }
});

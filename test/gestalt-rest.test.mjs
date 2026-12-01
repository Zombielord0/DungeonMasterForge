// Gestalt Phase 8, part 1: play state, rests and recovery features (§§2, 4.6, 7.4, 8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { gestaltRecordError, restRecovery, slotRecoveryError, slotRecoveryCap, magicalCunningSlots, sorcerousRestorationPoints } from "../src/character-progression.mjs";

const base = () => ({
  id: "pc-rest", name: "Test", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5,
  classTracks: [{ id: "A", classes: [{ classId: "Wizard", level: 5, subclassId: "2024|phb-2024|Wizard|Evoker" }] }, { id: "B", classes: [{ classId: "Fighter", level: 5, subclassId: "2024|phb-2024|Fighter|Champion" }] }],
});

test("play state: counts, one Concentration and hit points are checked", () => {
  assert.equal(gestaltRecordError({ ...base(), gestaltUsed: { hd: 2, "slot:std:1": 1, "Fighter:wind": 1 }, conc: { spell: "Bless", cls: "Wizard" }, hpCur: 12, hpTemp: "" }), "");
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: { hd: -1 } }), /whole numbers/);
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: { hd: 1.5 } }), /whole numbers/);
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: { "<img>": 1 } }), /whole numbers/);
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: [1] }), /list of counts/);
  assert.match(gestaltRecordError({ ...base(), conc: { spell: "" } }), /one spell/);
  assert.match(gestaltRecordError({ ...base(), conc: { spell: "Bless", cls: "<b>" } }), /one spell/);
  assert.match(gestaltRecordError({ ...base(), hpCur: "12" }), /whole numbers/);
  assert.match(gestaltRecordError({ ...base(), gestaltAfterShort: "yes" }), /true or false/);
});

test("§§4.6, 8 rests: short refills short pools and one short1 use; long refills everything but 'never'", () => {
  const pools = [{ id: "channel", max: 3, recharge: "short1" }, { id: "pact", max: 2, recharge: "short" }, { id: "slot:std:1", max: 4, recharge: "long" }, { id: "hd", max: 5, recharge: "hd" }, { id: "other:x", max: 1, recharge: "never" }];
  const used = { channel: 3, pact: 2, "slot:std:1": 2, hd: 3, "other:x": 1 };
  const s = restRecovery(pools, used, "short");
  assert.deepEqual(s.used, { channel: 2, "slot:std:1": 2, hd: 3, "other:x": 1 });
  assert.deepEqual(s.back.sort(), ["channel", "pact"]);
  const l = restRecovery(pools, used, "long");
  assert.deepEqual(l.used, { "other:x": 1 });
  assert.deepEqual(used.channel, 3, "the input isn't changed");
});

test("§7.4 Arcane and Natural Recovery: half the class level, rounded up, none of 6th level, only what was spent", () => {
  assert.equal(slotRecoveryCap(5), 3);
  assert.equal(slotRecoveryError({ 1: 2, 2: 1 }, { 1: 1, 2: 1 }, 3), "");
  assert.match(slotRecoveryError({ 1: 2, 2: 1 }, { 2: 1, 1: 2 }, 3), /Up to 3/);
  assert.match(slotRecoveryError({ 6: 1 }, { 6: 1 }, 10), /6th level/);
  assert.match(slotRecoveryError({ 1: 1 }, { 1: 2 }, 3), /Only 1/);
  assert.match(slotRecoveryError({ 1: 1 }, {}, 3), /at least one/);
  assert.equal(magicalCunningSlots(3), 2);
  assert.equal(sorcerousRestorationPoints(7), 3);
});

test("play state: species and feat spell pools keep their encoded ids (%, parentheses, long names)", () => {
  const used = { "other:speciesSpell:Tiefling%7CInfernal%7CDarkness": 1, "other:featSpell:Magic%20Initiate%20(Cleric)%7CCure%20Wounds%2C%20and%20a%20very%20long%20name%20indeed%20to%20pass%2080": 1 };
  assert.equal(gestaltRecordError({ ...base(), gestaltUsed: used }), "");
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: JSON.parse('{"__proto__": 1}') }), /whole numbers/);
  assert.match(gestaltRecordError({ ...base(), gestaltUsed: { ["x".repeat(201)]: 1 } }), /whole numbers/);
});

test("§11 a Long Rest drops uses of pools the character no longer has, but keeps 'never' pools", () => {
  const r = restRecovery([{ id: "slot:Wizard:1", max: 4, recharge: "long" }, { id: "other:stored", max: 1, recharge: "never" }], { "slot:std:1": 2, "slot:Wizard:1": 1, "other:stored": 1 }, "long");
  assert.deepEqual(r.used, { "other:stored": 1 });
  assert.deepEqual(restRecovery([], { "slot:std:1": 2 }, "short").used, { "slot:std:1": 2 }, "a Short Rest leaves them alone");
});

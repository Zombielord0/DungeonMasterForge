// Gestalt Phase 8, part 2: one turn's action economy (§9), casting limits (§§9–10), Sneak Attack, Font of Magic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { newTurn, turnUse, castTurnError, castingTime, moveError, sneakAttackError, sneakAttackDice, fontCreateError, metamagicCost, gestaltRecordError } from "../src/character-progression.mjs";

const use = (t, ...whats) => whats.reduce((r, w) => r.error ? r : turnUse(r.turn, w), { turn: t });

test("§9 one Action, one Bonus Action, one Reaction a turn; a new turn brings them back", () => {
  let r = use(newTurn(), "action", "bonus", "reaction");
  assert.ok(!r.error);
  assert.match(turnUse(r.turn, "action").error, /used your action/);
  assert.match(turnUse(r.turn, "bonus").error, /Bonus Action/);
  assert.match(turnUse(r.turn, "reaction").error, /start of your next turn/);
  const next = newTurn(r.turn);
  assert.equal(next.round, 2);
  assert.ok(!next.action && !next.bonus && !next.reaction);
});

test("§9 Action Surge: one extra action, not the Magic action, once a turn", () => {
  let r = use(newTurn(), "action", "surge");
  assert.match(turnUse(r.turn, "magic").error, /can't be used for the Magic action/);
  assert.ok(!turnUse(r.turn, "action").error, "the extra action can Attack");
  assert.match(turnUse(r.turn, "surge").error, /only once/);
  assert.ok(!use(newTurn(), "surge", "magic").error, "the normal action can still be Magic");
});

test("§9 one spell slot per turn, from any pool; §10 no casting while raging", () => {
  let r = castTurnError(newTurn(), { time: "action", slot: true });
  assert.ok(!r.error);
  assert.match(castTurnError(r.turn, { time: "bonus", slot: true }).error, /Only one spell slot per turn/);
  assert.ok(!castTurnError(r.turn, { time: "bonus", slot: false }).error, "a cantrip as a Bonus Action is fine");
  assert.match(castTurnError(newTurn(), { time: "action", slot: false, raging: true }).error, /while raging/);
  assert.match(castTurnError(undefined, { time: "action", raging: true }).error, /while raging/);
  assert.deepEqual(castTurnError(undefined, { time: "action", slot: true }), { turn: undefined }, "no tracked turn: no economy checks");
  assert.equal(castingTime("Bonus Action, which you take immediately after hitting"), "bonus");
  assert.equal(castingTime("Reaction, which you take when…"), "reaction");
  assert.equal(castingTime("1 minute"), "long");
  assert.equal(castingTime("Action"), "action");
});

test("§9 one movement allowance: Dash adds your speed", () => {
  assert.equal(moveError(newTurn(), 30, 30), "");
  assert.match(moveError({ ...newTurn(), moved: 20 }, 15, 30), /Only 10 ft/);
  assert.equal(moveError({ ...newTurn(), moved: 30, dash: 1 }, 30, 30), "");
});

test("§10 Sneak Attack: Finesse or Ranged, with Advantage or an adjacent ally, never with Disadvantage alone", () => {
  assert.equal(sneakAttackError({ finesseOrRanged: true, advantage: true }), "");
  assert.equal(sneakAttackError({ finesseOrRanged: true, allyAdjacent: true }), "");
  assert.match(sneakAttackError({ finesseOrRanged: false, advantage: true }), /Finesse or Ranged/);
  assert.match(sneakAttackError({ finesseOrRanged: true, allyAdjacent: true, disadvantage: true }), /Disadvantage/);
  assert.match(sneakAttackError({ finesseOrRanged: true }), /Advantage, or another enemy/);
  assert.equal(sneakAttackDice(5), 3);
  assert.match(turnUse({ ...newTurn(), sneak: true }, "sneak").error, /once per turn/);
});

test("§8 Font of Magic slot costs and levels; Metamagic costs", () => {
  assert.equal(fontCreateError(3, 5, 5), "");
  assert.match(fontCreateError(4, 6, 10), /Sorcerer level 7/);
  assert.match(fontCreateError(2, 5, 2), /costs 3/);
  assert.match(fontCreateError(6, 20, 20), /1st to 5th/);
  assert.equal(metamagicCost("quickened"), 2);
  assert.equal(metamagicCost("careful"), 1);
});

test("play state: the turn, Rage and created slots are checked", () => {
  const base = { id: "t", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5,
    classTracks: [{ id: "A", classes: [{ classId: "Barbarian", level: 5, subclassId: "2024|phb-2024|Barbarian|Path of the Berserker" }] }, { id: "B", classes: [{ classId: "Sorcerer", level: 5, subclassId: "2024|phb-2024|Sorcerer|Draconic Sorcery" }] }] };
  assert.equal(gestaltRecordError({ ...base, gestaltTurn: newTurn(), gestaltRage: true, gestaltCreated: { 2: 1 } }), "");
  assert.match(gestaltRecordError({ ...base, gestaltTurn: { action: "yes" } }), /turn tracker/);
  assert.match(gestaltRecordError({ ...base, gestaltTurn: { moved: -5 } }), /turn tracker/);
  assert.match(gestaltRecordError({ ...base, gestaltRage: 1 }), /Rage/);
  assert.match(gestaltRecordError({ ...base, gestaltCreated: { 6: 1 } }), /1st to 5th/);
});

test("review fixes: an Attack uses Action Surge's extra action first; a partial turn; Advantage and Disadvantage cancel", () => {
  const r = use(newTurn(), "surge", "action", "magic");
  assert.ok(!r.error, "Attack with the extra action, then the Magic action");
  assert.ok(!sneakAttackError({ finesseOrRanged: true, advantage: true, disadvantage: true, allyAdjacent: true }), "both cancel: an ally is enough");
  assert.match(sneakAttackError({ finesseOrRanged: true, advantage: true, disadvantage: true }), /Advantage, or another enemy/);
  assert.equal(newTurn().leveled, false);
});

test("play state: conditions, exhaustion and death saves are checked", () => {
  const base = { id: "t", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5,
    classTracks: [{ id: "A", classes: [{ classId: "Rogue", level: 5, subclassId: "2024|phb-2024|Rogue|Thief" }] }, { id: "B", classes: [{ classId: "Fighter", level: 5, subclassId: "2024|phb-2024|Fighter|Champion" }] }] };
  assert.equal(gestaltRecordError({ ...base, conds: { prone: true, poisoned: false }, exh: 2, death: { s: 1, f: 2, stable: false } }), "");
  assert.match(gestaltRecordError({ ...base, conds: { "<b>": true } }), /Conditions/);
  assert.match(gestaltRecordError({ ...base, exh: 7 }), /Exhaustion/);
  assert.match(gestaltRecordError({ ...base, death: { s: 4 } }), /Death saves/);
  assert.match(gestaltRecordError({ ...base, gestaltTurn: { quickened: "x" } }), /turn tracker/);
});

test("play state: the Concentration save reminder is a DC number", () => {
  const base = { id: "t", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5,
    classTracks: [{ id: "A", classes: [{ classId: "Rogue", level: 5, subclassId: "2024|phb-2024|Rogue|Thief" }] }, { id: "B", classes: [{ classId: "Fighter", level: 5, subclassId: "2024|phb-2024|Fighter|Champion" }] }] };
  assert.equal(gestaltRecordError({ ...base, conc: { spell: "Bless" }, concCheck: 12 }), "");
  assert.match(gestaltRecordError({ ...base, conc: { spell: "Bless" }, concCheck: "<img src=x>" }), /save reminder/);
  assert.match(gestaltRecordError({ ...base, concCheck: 0 }), /save reminder/);
});

// Gestalt Phase 9–10 follow-up: 4.8, attack replacements. One Attack action allows one class feature that replaces an attack (§4.2).
test("4.8 an Attack action can be replaced by one feature only; each Attack action allows one", () => {
  // replacing without an Attack action is refused
  assert.match(use(newTurn(), "replace").error, /Attack action/);
  // an Attack action, then one replacement
  const a = use(newTurn(), "attack", "replace");
  assert.equal(a.error, undefined);
  assert.equal(a.turn.replaced, 1);
  // a second replacement in the same Attack action is refused
  assert.match(use(a.turn, "replace").error ?? "", /one attack-replacing feature/i);
  // a generic action is not an Attack action
  assert.match(use(newTurn(), "action", "replace").error ?? "", /Attack action/);
  // Action Surge's extra action is another Attack action, so a second replacement is allowed then
  const s = use(newTurn({ extra: 1 }), "surge", "attack", "replace", "attack", "replace");
  assert.equal(s.error, undefined);
  assert.equal(s.turn.replaced, 2);
  // a new turn starts with no Attack action and no replacement
  const n = newTurn(a.turn);
  assert.equal(n.attacks, 0);
  assert.equal(n.replaced, 0);
});

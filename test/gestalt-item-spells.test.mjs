// Gestalt Phase 9–5, 5.14: spells a magic item grants, cast with its charges (§12).
import { test } from "node:test";
import assert from "node:assert/strict";
import { itemChargesMax, itemSpellCharge } from "../src/character-progression.mjs";

test("5.14 a charged item's maximum, from its text", () => {
  assert.equal(itemChargesMax("This wand has 7 charges. While holding it, you can expend no more than 3 charges"), 7);
  assert.equal(itemChargesMax("Spells. The staff has 10 charges. While holding"), 10);
  assert.equal(itemChargesMax("You have Resistance to Fire damage."), null);
  assert.equal(itemChargesMax(""), null);
});
test("5.14 casting spends the spell's charge cost; it's refused when the item has too few", () => {
  assert.deepEqual(itemSpellCharge(7, 0, 3), { error: "", spent: 3 });
  assert.deepEqual(itemSpellCharge(7, 5, 3), { error: "Not enough charges: 2 left.", spent: 5 });
  assert.deepEqual(itemSpellCharge(7, 4, 3), { error: "", spent: 7 });
});
test("5.14 a free cast (no charge cost) spends nothing; a cost not recorded spends nothing", () => {
  assert.deepEqual(itemSpellCharge(7, 2, 0), { error: "", spent: 2 });
  assert.deepEqual(itemSpellCharge(7, 2, undefined), { error: "", spent: 2 });
});
test("5.14 an item with no recorded charges can still cast; nothing is tracked", () => {
  assert.deepEqual(itemSpellCharge(null, 0, 2), { error: "", spent: 0 });
});
import { gestaltPlayError } from "../src/character-progression.mjs";

test("5.14 the maximum is the one an item says it has, not a cost before it", () => {
  assert.equal(itemChargesMax("This wand has 7 charges. While holding it, you can expend 1 charge to cast Web"), 7);
  assert.equal(itemChargesMax("You can expend 2 charges each day. The staff has 10 charges."), 10);
});
test("5.14 a single charge is still a maximum", () => {
  assert.equal(itemChargesMax("This wand has 1 charge."), 1);
});
test("5.14 the record keeps item charges as whole numbers (a shared record can't inject text)", () => {
  assert.equal(gestaltPlayError({ gbItemSpent: { wm1: 3 } }), "");
  assert.notEqual(gestaltPlayError({ gbItemSpent: { wm1: "3" } }), "");
  assert.notEqual(gestaltPlayError({ gbItemSpent: { wm1: -1 } }), "");
  assert.notEqual(gestaltPlayError({ gbItemSpent: { "a<b": 1 } }), "");
  assert.notEqual(gestaltPlayError({ gbItemSpent: "3" }), "");
});
test("5.14 a Concentration effect from an item names only the spell, not the item", () => {
  assert.equal(gestaltPlayError({ conc: { spell: "Web" } }), "");
  assert.notEqual(gestaltPlayError({ conc: { spell: "Web", cls: "Wand of Web" } }), "");
});
test("4.8 the replacement counters are whole numbers", () => {
  assert.equal(gestaltPlayError({ gestaltTurn: { attacks: 1, replaced: 1 } }), "");
  assert.notEqual(gestaltPlayError({ gestaltTurn: { attacks: "1", replaced: 0 } }), "");
  assert.notEqual(gestaltPlayError({ gestaltTurn: { attacks: 1, replaced: "0" } }), "");
});

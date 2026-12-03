// Gestalt Phase 5, 5.19: a spellcasting focus and a spell's components, by the casting class (§7.4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spellComponentCheck, focusMatches, GESTALT_FOCUS_KEYWORDS } from "../src/character-progression.mjs";

const inv = names => names.map((n, i) => ({ id: `i${i}`, n, qty: 1 }));
const fireball = { n: "Fireball", cp: "VS" };
const identify = { n: "Identify", cp: "VSM", m: "a pearl worth at least 100 gp" };
const detect = { n: "Detect Magic", cp: "VS" };
const ritualMaterial = { n: "Speak with Dead", cp: "VSM", m: "burning incense" };

test("5.19 a spell with no material component needs no focus", () => {
  assert.deepEqual(spellComponentCheck(fireball, "Wizard", inv([])), { error: "", note: "" });
});
test("5.19 a material component without a cost: the class's focus replaces it", () => {
  assert.equal(spellComponentCheck(ritualMaterial, "Cleric", inv(["Amulet"])).error, "");
  assert.match(spellComponentCheck(ritualMaterial, "Cleric", inv([])).error, /Holy Symbol/);
  assert.match(spellComponentCheck(ritualMaterial, "Cleric", inv([])).error, /material component/);
});
test("5.19 a focus must be the casting class's kind", () => {
  // a Holy Symbol (amulet) doesn't serve a Wizard; a Wizard's Arcane Focus (wand) doesn't serve a Cleric
  assert.match(spellComponentCheck(ritualMaterial, "Wizard", inv(["Amulet"])).error, /Arcane Focus/);
  assert.equal(spellComponentCheck(ritualMaterial, "Wizard", inv(["+1 Wand of the War Mage"])).error, "");
  assert.match(spellComponentCheck(ritualMaterial, "Cleric", inv(["Wand"])).error, /Holy Symbol/);
});
test("5.19 a costed material component can't be replaced by a focus; the DM is told", () => {
  const r = spellComponentCheck(identify, "Wizard", inv(["Staff"]));
  assert.equal(r.error, "");
  assert.match(r.note, /has a cost/);
  assert.match(r.note, /can't stand in/);
});
test("5.19 class focus keywords; a Crystal Ball isn't an arcane focus", () => {
  assert.equal(focusMatches("Bard", "Lute"), true);
  assert.equal(focusMatches("Bard", "Bagpipes"), true);
  assert.equal(focusMatches("Druid", "Sprig of Mistletoe"), true);
  assert.equal(focusMatches("Artificer", "Thieves' Tools"), true);
  assert.equal(focusMatches("Wizard", "Crystal Ball"), false);
  assert.equal(focusMatches("Wizard", "Crystal"), true);
  assert.equal(focusMatches("Sorcerer", "Dulcimer"), false);
  assert.equal(focusMatches("Warlock", "__proto__"), false);
  assert.equal(focusMatches("Ogre", "Staff"), false);
  assert.ok(Object.keys(GESTALT_FOCUS_KEYWORDS).includes("Cleric"));
});
test("5.19 a spell with no components listed can't be refused for its focus", () => {
  assert.deepEqual(spellComponentCheck({ n: "Light", cp: "" }, "Wizard", inv([])), { error: "", note: "" });
  assert.equal(spellComponentCheck(detect, "Cleric", inv([])).error, "");
});

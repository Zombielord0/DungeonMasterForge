// Gestalt Phase 5: spell slots by variant (§§7–8, 16). Expected values from the PDF and the handoff's fixtures.
import { test } from "node:test";
import assert from "node:assert/strict";
import { casterKind, casterLevel, classSpellLevel, gestaltSpellSlots, pactSlots } from "../src/character-progression.mjs";

const tracks = (a, b, level, sa, sb) => [{ classId: a, subclass: sa, level }, { classId: b, subclass: sb, level }];
const pools = r => r.standard.map(p => `${p.classes.join("+")}:${p.slots.join("/")}`).join(" ");

test("§7.1 caster categories", () => {
  for (const k of ["Bard", "Cleric", "Druid", "Sorcerer", "Wizard"]) assert.equal(casterKind(k), "full");
  for (const k of ["Paladin", "Ranger"]) assert.equal(casterKind(k), "half");
  assert.equal(casterKind("Warlock"), "pact");
  assert.equal(casterKind("Fighter", "Eldritch Knight"), "third");
  assert.equal(casterKind("Rogue", "Arcane Trickster"), "third");
  assert.equal(casterKind("Fighter", "Champion"), "");
  assert.equal(casterKind("Barbarian"), "");
});

test("§7.1 one pool from the better progression, not the sum (Balanced, Restrained)", () => {
  // Fighter/Wizard 5: 4/3/2 (handoff fixture)
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Fighter", "Wizard", 5))), "Wizard:4/3/2");
  // two full casters share one full progression: Wizard/Cleric 5, 4/3/2 (PDF §7.2 example)
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Wizard", "Cleric", 5))), "Wizard+Cleric:4/3/2");
  // full + half uses full: Paladin/Wizard 5, 4/3/2
  assert.equal(pools(gestaltSpellSlots("restrained", tracks("Paladin", "Wizard", 5))), "Wizard:4/3/2");
  // Ranger/Druid 5: the Druid's 4/3/2
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Ranger", "Druid", 5))), "Druid:4/3/2");
  // half + one-third uses half: Paladin/Arcane Trickster 6 (half: caster level 3 → 4/2)
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Paladin", "Rogue", 6, undefined, "Arcane Trickster"))), "Paladin:4/2");
  // two one-third casters use one-third: EK/AT 5 → 3 first-level slots; none before level 3
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Fighter", "Rogue", 5, "Eldritch Knight", "Arcane Trickster"))), "Fighter+Rogue:3");
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Fighter", "Rogue", 2, "Eldritch Knight", "Arcane Trickster"))), "");
  // 2024 half casters have Spellcasting at level 1
  assert.equal(pools(gestaltSpellSlots("balanced", tracks("Paladin", "Fighter", 1))), "Paladin:2");
});

test("§16 Heroic keeps a separate standard pool for each class", () => {
  // Wizard/Cleric 5 Heroic: two independent 4/3/2 pools (handoff fixture)
  assert.equal(pools(gestaltSpellSlots("heroic", tracks("Wizard", "Cleric", 5))), "Wizard:4/3/2 Cleric:4/3/2");
  assert.equal(pools(gestaltSpellSlots("heroic", tracks("Paladin", "Wizard", 5))), "Paladin:4/2 Wizard:4/3/2");
});

test("§8 and §16 Pact Magic: a separate pool; Restrained halves it alongside Spellcasting", () => {
  // Warlock/Sorcerer 5: standard 4/3/2 and two third-level Pact slots (PDF §8 example)
  let r = gestaltSpellSlots("balanced", tracks("Warlock", "Sorcerer", 5));
  assert.equal(pools(r), "Sorcerer:4/3/2");
  assert.deepEqual([r.pact.n, r.pact.level, r.pact.halved], [2, 3, false]);
  // Restrained: one third-level Pact slot, standard 4/3/2 (handoff fixture)
  r = gestaltSpellSlots("restrained", tracks("Warlock", "Sorcerer", 5));
  assert.deepEqual([r.pact.n, r.pact.level, r.pact.halved], [1, 3, true]);
  // a Warlock with a non-caster keeps the normal Pact count, even Restrained
  r = gestaltSpellSlots("restrained", tracks("Warlock", "Fighter", 5));
  assert.deepEqual([pools(r), r.pact.n], ["", 2]);
  // 17th level: 4 slots, halved to 2 under Restrained with Spellcasting
  assert.equal(gestaltSpellSlots("restrained", tracks("Warlock", "Wizard", 17)).pact.n, 2);
  assert.deepEqual(pactSlots(1), { n: 1, level: 1 });
});

test("§7.2 each class prepares only up to its own spell level", () => {
  // Paladin/Wizard 5: the Paladin can't prepare 3rd-level spells though the shared slots go to 3rd
  assert.equal(classSpellLevel("half", 5), 2);
  assert.equal(classSpellLevel("full", 5), 3);
  assert.equal(classSpellLevel("third", 7), 2);
  assert.equal(classSpellLevel("third", 2), 0);
  assert.equal(classSpellLevel("pact", 5), 3);
  assert.deepEqual([1, 2, 3, 20].map(l => casterLevel("half", l)), [1, 1, 2, 10]);
});

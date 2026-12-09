import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const src = readFileSync(new URL("src/app/05b-fight.js", root), "utf8");
const calc = vm.runInNewContext(src.slice(src.indexOf("const FIGHT_DAMAGE_TYPES ="), src.indexOf("\nfunction fightOnFoeDamage(")) + "\nfightTypedFoeDamage");
const all = Object.values(JSON.parse(readFileSync(new URL("data/monsters.json", root)))).flat()
  .concat(JSON.parse(readFileSync(new URL("data/extra-monsters.json", root))));
const mon = n => all.find(m => m.n === n);
const dmg = (n, type, context, material = "") => calc(mon(n), 10, type, { context, material });

test("Nightgarm: vulnerable to nonmagical weapons that ARE silvered (silvered hit doubles)", () => {
  assert.equal(dmg("Nightgarm", "slashing", "nonmagicalAttack", "silvered"), 20);
});
test("Nightgarm: a plain nonmagical, unsilvered hit is not doubled", () => {
  assert.equal(dmg("Nightgarm", "slashing", "nonmagicalAttack"), 10);
});
test("Mummy, Peat: resists nonmagical piercing (stat block says 'bludgeoning & piercing from nonmagical attacks')", () => {
  assert.equal(dmg("Mummy, Peat", "piercing", "nonmagicalAttack"), 5);
});
test("Nautiloid: resists nonmagical slashing", () => {
  assert.equal(dmg("Nautiloid", "slashing", "nonmagicalAttack"), 5);
});
test("Devil, Infernal Tutor: silvered nonmagical slashing gets through, plain nonmagical halved", () => {
  assert.equal(dmg("Devil, Infernal Tutor", "slashing", "nonmagicalAttack"), 5);
  assert.equal(dmg("Devil, Infernal Tutor", "piercing", "nonmagicalAttack"), 5);
});
test("No monster's defense text holds a raw HTML entity", () => {
  const bad = all.filter(m => ["imm", "res", "vul", "ci"].some(k => /&amp|\[\+\+/.test(JSON.stringify(m[k] ?? ""))));
  assert.deepEqual(bad.map(m => m.n), []);
});

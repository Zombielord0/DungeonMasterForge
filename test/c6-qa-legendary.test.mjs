import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const fight = readFileSync(new URL("src/app/05b-fight.js", root), "utf8");
const mons = JSON.parse(readFileSync(new URL("data/monsters.json", root)))["2024"];
const code = fight.slice(fight.indexOf("function fightLegendaryResistance("), fight.indexOf("function fightSpendLegendaryResistance("));
for (const name of ["Strahd von Zarovich", "Lord Soth of Sithicus", "Valindra Shadowmantle", "Aboleth"]) {
  test(`${name}: Legendary Resistance pool is found`, () => {
    const mon = mons.find(m => m.n === name);
    const ctx = vm.createContext({ fightMonster: () => ({ mon }), monsterReferenceOnly: () => false });
    vm.runInContext(code, ctx);
    const pool = vm.runInContext("fightLegendaryResistance", ctx)({}, {}, { t: "foe", m: { hp: 100 } });
    assert.ok(pool && pool.max >= 2, `no pool for ${name}; trait is "${mon.traits.find(t => /^Legendary Res/.test(t[0]))[0]}"`);
  });
}

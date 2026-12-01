import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const fight = readFileSync(new URL("../src/app/05b-fight.js", import.meta.url), "utf8");
const sheet = readFileSync(new URL("../src/app/13c-dice-conditions-casting.js", import.meta.url), "utf8");
function extract(source, name) {
  const start = source.indexOf("function " + name + "(");
  const end = source.indexOf("\n}", start);
  assert.ok(start >= 0 && end > start, name);
  return source.slice(start, end + 2);
}
test("foe concentration uses the campaign rules edition and independent damage events", () => {
  const ended = [];
  let id = 0;
  const context = vm.createContext({
    normalizeSourceRules: rules => rules,
    uid: () => "fp" + (++id),
    fightEndCast: (c, e, castId) => ended.push(castId)
  });
  const damage = vm.runInContext(extract(sheet, "concentrationDamageDC") + "\n" + extract(fight, "fightOnFoeDamage") + "\nfightOnFoeDamage", context);
  const m = { id:"m1", name:"Mage", hp:100, statEdition:"2014", conc:{spell:"Bless",castId:"cast1"} };
  const e = {};
  const revised = {sourceRules:{edition:"2024"}}, legacy = {sourceRules:{edition:"2014"}};
  damage(revised,e,m,81);
  damage(revised,e,m,23);
  damage(revised,e,m,1);
  damage(legacy,e,m,81);
  damage({},e,m,81);
  assert.deepEqual(Array.from(e.prompts,p=>p.dc),[30,11,10,40,30]);
  assert.equal(new Set(Array.from(e.prompts,p=>p.id)).size,5);
  assert.ok(e.prompts.every(p=>p.castId==="cast1"&&p.who==="foe:m1"));
  for (const n of [0,-1,NaN,Infinity]) damage(revised,e,m,n);
  damage(revised,e,{...m,conc:null},50);
  assert.equal(e.prompts.length,5);
  damage(revised,e,{...m,hp:0},50);
  assert.deepEqual(ended,["cast1"]);
  assert.equal(e.prompts.length,5);
});

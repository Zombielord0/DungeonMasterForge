import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const src=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const start=src.indexOf("const FIGHT_DAMAGE_TYPES =");
const end=src.indexOf("\nfunction fightOnFoeDamage(",start);
assert.ok(start>=0&&end>start);
test("unqualified monster defenses and manual fallback",()=>{
  const calc=vm.runInNewContext(src.slice(start,end)+"\nfightTypedFoeDamage");
  assert.equal(calc({res:"Fire, Cold"},9,"fire"),4);
  assert.equal(calc({imm:"poison",res:"poison",vul:"poison"},9,"poison"),0);
  assert.equal(calc({vul:"bludgeoning"},9,"bludgeoning"),18);
  assert.equal(calc({res:"fire",vul:"fire"},9,"fire"),8);
  assert.equal(calc({res:"bludgeoning, piercing, and slashing from nonmagical attacks"},9,"slashing"),null);
  assert.equal(calc(null,9,"fire"),null);
  assert.equal(calc(null,9,""),9);
  assert.equal(calc({},-1,"fire"),null);
  assert.equal(calc({},9,"fake"),null);
});
test("shared damage applies full adjusted damage to concentration even beyond remaining HP",()=>{
  const calls=[];
  const apply=vm.runInNewContext(src.slice(start,end)+"\nfightApplyFoeDamage",{
    bossPhase:e=>calls.push(["phase",e.id]),
    fightOnFoeDamage:(c,e,m,n)=>calls.push(["damage",m.hp,n])
  });
  const m={hp:6};const e={id:"e"};
  assert.equal(apply({},e,m,11),true);
  assert.equal(m.hp,0);
  assert.deepEqual(calls,[["phase","e"],["damage",0,11]]);
  assert.equal(apply({},e,m,0),false);
  assert.equal(apply({},e,m,-1),false);
  assert.equal(calls.length,2);
});

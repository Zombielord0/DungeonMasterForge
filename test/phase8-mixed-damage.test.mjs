import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const fight=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const sheet=readFileSync(new URL("../src/app/13b-abilities-rests.js",import.meta.url),"utf8");
const ctx=vm.createContext({pcFx:c=>({res:new Set(),form:c.form}),itemResistanceTypes:c=>c.itemRes||[],itemDamageImmunities:c=>c.itemImm||[],itemDamageVulnerabilities:c=>c.itemVul||[],edOf:c=>c.ed,condOn:()=>false});
vm.runInContext(fight.slice(fight.indexOf("const FIGHT_DAMAGE_TYPES ="),fight.indexOf("// All encounter foe damage"))+"\n"+sheet.slice(sheet.indexOf("function pcTypedDamageDefenses("),sheet.indexOf("\nfunction actApply(")),ctx);
const parse=vm.runInContext("fightParseDamageParts",ctx), foe=vm.runInContext("fightMixedFoeDamage",ctx), plan=vm.runInContext("pcMixedDamagePlan",ctx), ward=vm.runInContext("pcMixedDamageThroughWard",ctx);
test("mixed damage validates, combines repeated types and resolves defenses",()=>{
 const p=parse("3 fire + 3 FIRE + 4 slashing + 2 poison");
 assert.equal(foe({res:"fire",vul:"slashing",imm:"poison"},p),11);
 assert.equal(p.length,3);assert.equal(p[0].amount,6);
 for(const input of ["","-1 fire","1.5 fire","0 fire","4 unknown","3 fire +","Infinity fire"])assert.equal(parse(input),null);
 assert.equal(foe({res:"nonmagical slashing"},p),null);
});
test("PC mixed ward consumes one shared pool and rejects uncertain forms before applying",()=>{
 const parts=parse("8 fire + 6 cold"),c={ed:"2024",res:["fire"],vul:["cold"]};
 const p=plan(c,parts);let hp=5;
 const result=ward(p,"2024",n=>{const absorbed=Math.min(hp,n);hp-=absorbed;return {absorbed,left:n-absorbed};});
 assert.equal(result.absorbed,5);assert.equal(result.left,11);assert.equal(hp,0);
 assert.equal(plan({...c,form:{}},parts),null);
});

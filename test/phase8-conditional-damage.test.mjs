import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const fight=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const sheet=readFileSync(new URL("../src/app/13b-abilities-rests.js",import.meta.url),"utf8");
const ham=sheet.slice(sheet.indexOf("function heavyArmorMasterDamage("),sheet.indexOf("\nfunction heavyArmorMasterDialog("));
const ctx=vm.createContext({pcFx:()=>({res:new Set()}),itemResistanceTypes:c=>c.itemRes||[],itemDamageImmunities:c=>c.itemImm||[],itemDamageVulnerabilities:c=>c.itemVul||[],edOf:c=>c.ed,condOn:()=>false,featTaken:c=>c.ham,generalFeatHeavyArmorHeld:c=>c.heavy,arcaneWardHP:c=>c.ward||0});
vm.runInContext(fight.slice(fight.indexOf("const FIGHT_DAMAGE_TYPES ="),fight.indexOf("// All encounter foe damage"))+"\n"+ham+"\n"+sheet.slice(sheet.indexOf("function pcTypedDamageDefenses("),sheet.indexOf("\nfunction actApply(")),ctx);
const parse=vm.runInContext("fightParseDamageParts",ctx),foe=vm.runInContext("fightMixedFoeDamage",ctx),plan=vm.runInContext("pcMixedDamagePlan",ctx),ward=vm.runInContext("pcMixedDamageThroughWard",ctx);
test("confirmed bypass affects only the matching resistance, never immunity",()=>{
 const parts=parse("10 fire + 10 cold + 10 poison");
 const m={res:"fire,cold",imm:"poison"};
 assert.equal(foe(m,parts,{bypassType:"fire"}),15);
 assert.equal(foe(m,parts,{bypassType:"poison"}),10);
 assert.equal(foe({...m,vul:"fire"},parts,{bypassType:"fire"}),25);
});
test("Heavy Armor Master respects edition, armor, context and ward ambiguity",()=>{
 const parts=parse("9 slashing + 4 fire"),c={ed:"2024",ham:true,heavy:true,prof:4,res:["slashing"]};
 const total=(pc,opts)=>ward(plan(pc,parts,opts),pc.ed,n=>({absorbed:0,left:n})).left;
 assert.equal(total(c,{context:"attack"}),6);
 assert.equal(total(c,{context:"other"}),8);
 assert.equal(total({...c,ed:"2014"},{context:"attack"}),8);
 assert.equal(total({...c,ed:"2014"},{context:"nonmagicalAttack"}),7);
 assert.equal(total({...c,heavy:false},{context:"attack"}),8);
 assert.equal(total(c,{context:"attack",bypassType:"slashing"}),9);
 assert.equal(plan({...c,ward:4},parts,{context:"attack"}),null);
});

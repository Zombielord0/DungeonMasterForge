import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const fight=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const abilities=readFileSync(new URL("../src/app/13b-abilities-rests.js",import.meta.url),"utf8");
const ctx=vm.createContext({allyStatic:m=>!!m?.summoned&&!m.summoned.creature,FIGHT_ABS:[["str"],["dex"],["con"]],fightMonster:m=>({mon:m.stat,ed:m.ed}),monsterReferenceOnly:m=>!!m.ref,normalizeSourceRules:r=>r,pcSaveBonus:p=>p.bonus,rollState:p=>p.state,hasHalflingLuck:()=>false,tomeLineage:()=>false,starryForm:()=>null,edOf:p=>p.ed,classFeatureLevel:()=>0});
vm.runInContext(fight.slice(fight.indexOf("function fightSaveSpec("),fight.indexOf("// Save roll results live on the prompt"))+"\n"+abilities.slice(abilities.indexOf("function aoeSavePreview("),abilities.indexOf("function aoeRoll()")),ctx);
const roll=vm.runInContext("aoeSavePreview",ctx),amt=vm.runInContext("aoeSaveDamage",ctx);
test("area saves respect character bonuses, conditions and exact monster printing",()=>{
 const pc={bonus:4,state:{adv:[],dis:[],pen:-2,fail:""}};
 assert.equal(roll({pc},"dex",12,()=>10).ok,true);
 pc.state.fail="stunned";assert.equal(roll({pc},"dex",12,()=>{throw Error("automatic failure must not roll")}).ok,false);
 const foe={ed:"2024",stat:{scores:[10,12,16],saves:["Con +7"]},conds:[{k:"exhaustion"}]};
 assert.equal(roll({foe},"con",15,()=>10).ok,true);
 foe.conds=[{k:"restrained"}];let i=0;assert.equal(roll({foe},"dex",10,()=>[20,1][i++]).ok,false);
 foe.stat.ref=true;assert.equal(roll({foe},"con",10,()=>20),null);
 assert.equal(roll({pc},"invalid",10,()=>20),null);
});
test("unresolved save is not failed damage; half damage rounds down",()=>{
 assert.equal(amt({dmg:{total:9},save:{},saveOk:null},false),null);
 assert.equal(amt({dmg:{total:9},save:{},saveOk:true},false),4);
 assert.equal(amt({dmg:{total:9},save:{},saveOk:true},true),0);
 assert.equal(amt({dmg:{total:9},save:{},saveOk:false},false),9);
 assert.equal(amt({dmg:{total:9}},false),9);
});

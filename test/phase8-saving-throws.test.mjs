import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const s=readFileSync(new URL("../src/app/05b-fight.js",import.meta.url),"utf8");
const code=s.slice(s.indexOf("function fightSaveSpec("),s.indexOf("\nfunction fightOnTurn("));
const ctx=vm.createContext({allyStatic:m=>!!m?.summoned&&!m.summoned.creature,FIGHT_ABS:[["str"],["dex"],["con"]],fightWho:(c,e,k)=>e.w,fightCondList:(e,w)=>w.m?.conds||[],fightMonster:m=>({mon:m.stat}),monsterReferenceOnly:m=>!!m.ref,normalizeSourceRules:r=>r,pcSaveBonus:p=>p.bonus,rollState:p=>p.state,hasHalflingLuck:()=>false,tomeLineage:()=>false,starryForm:p=>p.form,edOf:p=>p.ed,classFeatureLevel:()=>0});
vm.runInContext(code,ctx);
const spec=vm.runInContext("fightSaveSpec",ctx),preview=vm.runInContext("fightSavePreview",ctx);
test("foe saves use exact printing, listed bonus, condition rules and exhaustion",()=>{
 const w={t:"foe",m:{stat:{scores:[10,14,16],saves:["Con +7"]},conds:[{k:"exhaustion"}]}};
 const c={sourceRules:{edition:"2024"}},e={w},p={type:"conc",dc:15,who:"foe:m"};
 const s=spec(c,e,p);assert.equal(s.bonus,7);assert.equal(s.state.pen,-2);
 assert.equal(preview(s,"normal",()=>10).ok,true);
 w.m.stat.ref=true;assert.equal(spec(c,e,p),null);
});
test("PC saves combine modifiers, advantage/disadvantage and automatic failure",()=>{
 const w={t:"pc",pc:{bonus:5,state:{adv:["War Caster"],dis:[],pen:-2,fail:""},form:"dragon"}},e={w};
 const s=spec({},e,{type:"pcconc",dc:13,who:"pc:p"});
 assert.equal(preview(s,"normal",()=>1).ok,true);
 let rolls=0;preview(s,"dis",()=>{rolls++;return 10});assert.equal(rolls,1);
 s.state.fail="paralyzed";assert.equal(preview(s,"adv",()=>{throw Error("no roll")}).ok,false);
});

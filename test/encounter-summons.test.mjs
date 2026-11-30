import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const pc={id:"pc",conc:{spell:"Fixture Summon",since:123}};
const owner={id:"hero",pcId:"pc"},campaign={party:[owner]};
const ctx=vm.createContext({PCS:{roster:[pc]},uid:()=> "ally-id",fungalZombiePresent:()=>true});
vm.runInContext(readFileSync(new URL("../src/app/10c-encounter-summons.js",import.meta.url),"utf8"),ctx);
const {summonTrackRecord:record,encounterCreaturePresent:present,encounterAlly,encounterAllyOwner}=ctx;
const cast={id:"cast",pcId:pc.id,spell:"Fixture Summon",source:"",edition:"2024",slot:4,concentration:123,added:false};
const inputs={name:"Fixture Spirit",ac:15,hp:40,rounds:10,confirm:true};
const enc=()=>({status:"Active",round:2,enemies:[]});
test("confirmed cast creates an encounter-owned ally without consuming resources",()=>{
 const e=enc(),m=record(campaign,e,owner,cast,inputs);
 assert.equal(m.hp,40);assert.equal(m.max,40);assert.equal(m.ac,15);assert.equal(m.xp,0);
 assert.equal(m.summoned.endRound,12);assert.equal(encounterAlly(m),true);assert.equal(encounterAllyOwner(m),owner.id);
 assert.equal(present(m,e,campaign),true);assert.equal(e.enemies.length,0);
 e.enemies.push(m);assert.equal(record(campaign,e,owner,cast,inputs),null);
});
test("invalid stats, unconfirmed initiative, wrong owner and duplicate cast reject",()=>{
 for(const changes of [{hp:0},{ac:null},{rounds:0},{confirm:false},{name:" "},{hp:1.5}])assert.equal(record(campaign,enc(),owner,cast,{...inputs,...changes}),null);
 assert.equal(record(campaign,enc(),{id:"other",pcId:"other"},cast,inputs),null);
 assert.equal(record(campaign,{...enc(),status:"Planned"},owner,cast,inputs),null);
 assert.equal(record(campaign,enc(),owner,{...cast,added:true},inputs),null);
});
test("summons stop appearing after concentration loss, expiry, zero HP, dismissal or owner death",()=>{
 const e=enc(),m=record(campaign,e,owner,cast,inputs);
 assert.equal(present(m,{...e,round:12},campaign),false);
 assert.equal(present({...m,hp:0},e,campaign),false);
 assert.equal(present({...m,summoned:{...m.summoned,ended:true}},e,campaign),false);
 assert.equal(present(m,{...e,status:"Done"},campaign),false);
 assert.equal(present(m,e,{party:[]}),false);
 pc.conc={spell:cast.spell,since:124};assert.equal(present(m,e,campaign),false);
 const nonConc=record(campaign,e,owner,{...cast,concentration:null},{...inputs,rounds:null});
 assert.equal(present(nonConc,e,campaign),true);
 pc.death={dead:true};assert.equal(present(nonConc,e,campaign),false);delete pc.death;pc.conc={spell:cast.spell,since:123};
});


test("actual structured spell previews transfer exact form and casting statistics",()=>{
 vm.runInContext(readFileSync(new URL("../src/app/08a-summons.js",import.meta.url),"utf8"),ctx);
 const forms=ctx.summonTrackingForms({n:"Summon Beast",src:"phb-2024",l:2},"2024",4,{atk:7,dc:15});
 const air=forms.find(f=>f.form==="Air"),land=forms.find(f=>f.form==="Land");
 assert.equal(air.ac,15);assert.equal(air.hp,30);assert.equal(land.hp,40);
 assert.equal(air.attacks,2);assert.equal(air.attackBonus,7);assert.equal(air.dc,15);
 const m=record(campaign,enc(),owner,{...cast,forms},{...inputs,form:"Air",ac:99,hp:999});
 assert.equal(m.ac,15);assert.equal(m.hp,30);assert.equal(m.summoned.stats.form,"Air");
 assert.equal(record(campaign,enc(),owner,{...cast,forms},{...inputs,form:"Invalid"}),null);
 assert.equal(ctx.summonTrackingForms({n:"Summon Beast",src:"phb-2024",l:2,referenceOnly:true},"2024",4,{atk:7,dc:15}).length,0);
 const dragon=ctx.summonTrackingForms({n:"Summon Dragon",l:5},"2024",7,{atk:9,dc:17})[0];
 assert.equal(dragon.ac,21);assert.equal(dragon.hp,70);assert.equal(dragon.rendDamage,"1d6+11");assert.equal(dragon.breathDamage,"2d6");
 ctx.sgn=n=>n>=0?"+"+n:String(n);ctx.rollDice=expr=>({expr,total:1});
 const d=record(campaign,enc(),owner,{...cast,forms:[dragon]},{...inputs,form:"Dragon"});
 assert.equal(ctx.summonEncounterRoll(d,"attack").expr,"1d20+9");
 assert.equal(ctx.summonEncounterRoll(d,"rend").expr,"1d6+11");
 assert.equal(ctx.summonEncounterRoll(d,"breath").expr,"2d6");
 assert.equal(ctx.summonEncounterRoll({...d,hp:0},"attack"),null);
 assert.equal(ctx.summonEncounterRoll(m,"rend"),null);
});

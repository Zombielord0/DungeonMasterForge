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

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


test("class companion links use sheet HP, preserve instance identity and do not spend resources",()=>{
 const hero={id:"companion-pc",used:{wild:1},subCompanions:{wildfire:{form:"fire",hp:12}}};
 const party={id:"owner",pcId:hero.id},camp={party:[party]},e=enc();
 ctx.PCS.roster.push(hero);
 ctx.edOf=()=>"2014";
 ctx.companionState=(c,key)=>c.subCompanions[key]?{name:"Wildfire Spirit",current:c.subCompanions[key].hp,hp:20,ac:13,pending:false}:null;
 ctx.companionSetHP=(c,key,hp)=>{const s=c.subCompanions[key];if(!s)return false;s.hp=Math.max(0,Math.min(20,hp));if(!s.hp)delete c.subCompanions[key];return true;};
 ctx.pcPersist=()=>{};
 try{
  const m=ctx.encounterCompanionRecord(camp,e,party,hero,"wildfire");
  assert.equal(m.hp,12);assert.equal(m.max,20);assert.equal(m.ac,13);assert.equal(m.summoned.duringOwner,false);
  assert.equal(hero.used.wild,1);assert.ok(hero.subCompanions.wildfire.encounterInstance);
  e.enemies.push(m);assert.equal(ctx.encounterCompanionRecord(camp,e,party,hero,"wildfire"),null);
  assert.equal(present(m,e,camp),true);
  hero.subCompanions.wildfire.hp=9;assert.equal(present(m,e,camp),true);assert.equal(m.hp,9);
  assert.equal(ctx.encounterCompanionHP(m,camp,4),true);assert.equal(hero.subCompanions.wildfire.hp,4);assert.equal(m.hp,4);
  assert.equal(ctx.encounterCompanionHP(m,camp,0),true);assert.equal(present(m,e,camp),false);
  hero.subCompanions.wildfire={form:"fire",hp:20};assert.equal(present(m,e,camp),false);
  assert.equal(ctx.encounterCompanionHP(m,camp,10),false);
  hero.subCompanions.primal={form:"land",hp:12};
  const primal=ctx.encounterCompanionRecord(camp,enc(),party,hero,"primal");
  assert.equal(primal.summoned.duringOwner,true);
  assert.equal(present(primal,enc(),{party:[]}),false);
 }finally{ctx.PCS.roster.pop();}
});


test("companion link conflict excludes the same record and ignores inactive or ended links",()=>{
 const link={companion:"wildfire",instance:"instance-a",pcId:"pc"};
 const m={id:"m",summoned:{...link}},e={id:"e",status:"Active",enemies:[m]},c={id:"c",encounters:[e]};
 const conflict=(camps,record=m)=>ctx.encounterCompanionLinkConflict(camps,c,e,record,link);
 assert.equal(conflict([c]),false);
 assert.equal(conflict([c],null),true);
 const other={id:"other",status:"Active",enemies:[{id:"m",summoned:{...link}}]},remote={id:"remote",encounters:[other]};
 assert.equal(conflict([c,remote]),true);
 other.status="Done";assert.equal(conflict([c,remote]),false);
 other.status="Active";other.enemies[0].summoned.ended=true;assert.equal(conflict([c,remote]),false);
 other.enemies[0].summoned={...link,instance:"new-instance"};assert.equal(conflict([c,remote]),false);
 const stale={id:"c",encounters:[{id:"stale",status:"Active",enemies:[{id:"different",summoned:{...link}}]}]};
 assert.equal(conflict([stale]),false);
});
test("initiative reroll preserves remaining summon rounds and cannot revive expired summons",()=>{
 const e={round:8,enemies:[
  {summoned:{endRound:11,ended:false}},
  {summoned:{endRound:8,ended:false}},
  {summoned:{endRound:null,ended:false}},
  {summoned:{companion:"wildfire",endRound:11,ended:false}},
  {summoned:{endRound:12,ended:true}},
  {name:"Ordinary monster"}
 ]};
 ctx.rebaseSummonExpiry(e,1);
 assert.equal(e.enemies[0].summoned.endRound,4);
 assert.equal(e.enemies[1].summoned.ended,true);
 assert.equal(e.enemies[2].summoned.endRound,null);
 assert.equal(e.enemies[3].summoned.endRound,11);
 assert.equal(e.enemies[4].summoned.endRound,12);
});


test("SRD dragon saves and defenses are edition- and source-specific",()=>{
 const m={hp:50,summoned:{edition:"2024",source:"",spell:"Summon Dragon",slot:5,stats:{form:"Dragon"}}};
 assert.equal(ctx.encounterAllySaveBonus(m,null,"str"),4);
 assert.equal(ctx.encounterAllySaveBonus(m,null,"con"),3);
 assert.equal(ctx.encounterAllySaveBonus(m,null,"int"),0);
 assert.equal(ctx.encounterAllySaveBonus(m,null,"invalid"),null);
 const profile=ctx.encounterAllyDamageProfile(m,null);
 assert.deepEqual(Array.from(profile.res),["acid","cold","fire","lightning","poison"]);
 assert.deepEqual(Array.from(profile.conditionImm),["charmed","frightened","poisoned"]);
 for(const change of [{edition:"2014"},{source:"phb-2024"},{slot:4},{spell:"Summon Beast"},{ended:true},{stats:null}]){
  const bad={...m,summoned:{...m.summoned,...change}};
  assert.equal(ctx.encounterAllyDamageProfile(bad,null),null);
  assert.equal(ctx.encounterAllySaveBonus(bad,null,"str"),null);
 }
});
test("sheet-linked companion saves use owner proficiency only where the contract grants it",()=>{
 const original=ctx.encounterCompanionState;
 const m={summoned:{companion:"primal",edition:"2024"}};
 const mock=(key,form="land")=>ctx.encounterCompanionState=()=>({key,pc:{prof:3},stats:{scores:[14,14,15,8,14,11],form}});
 try{
  mock("primal");assert.equal(ctx.encounterAllySaveBonus(m,null,"str"),5);assert.equal(ctx.encounterAllySaveBonus(m,null,"int"),2);
  mock("steel");assert.equal(ctx.encounterAllySaveBonus(m,null,"str"),2);assert.equal(ctx.encounterAllySaveBonus(m,null,"dex"),5);
  mock("steel24");assert.equal(ctx.encounterAllySaveBonus(m,null,"cha"),3);
  assert.deepEqual(Array.from(ctx.encounterAllyDamageProfile(m,null).imm),["poison"]);
  mock("homunculus");assert.equal(ctx.encounterAllySaveBonus(m,null,"dex"),5);assert.equal(ctx.encounterAllySaveBonus(m,null,"con"),2);
  mock("wildfire");assert.equal(ctx.encounterAllySaveBonus(m,null,"dex"),null);assert.deepEqual(Array.from(ctx.encounterAllyDamageProfile(m,null).imm),["fire"]);
  mock("drake","cold");assert.deepEqual(Array.from(ctx.encounterAllyDamageProfile(m,null).knownImmunity),["cold"]);
  mock("beast14");assert.equal(ctx.encounterAllyDamageProfile(m,null),null);assert.equal(ctx.encounterAllySaveBonus(m,null,"str"),null);
  ctx.encounterCompanionState=()=>null;assert.equal(ctx.encounterAllyRules(m,null),null);
 }finally{ctx.encounterCompanionState=original;}
});

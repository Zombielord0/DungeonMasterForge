import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {addSrdStaffRodChargeContracts} from "../tools/ref-srd-item-charges.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/items.json",import.meta.url),"utf8")),data=addSrdStaffRodChargeContracts(raw);
const get=(ed,n)=>data[ed].mi.find(x=>x.n===n&&!x.src);
test("staff and rod charge contracts retain identity and edition",()=>{
 for(const ed of ["2014","2024"]){
  assert.equal(data[ed].mi.length,raw[ed].mi.length);
  raw[ed].mi.forEach((x,i)=>{const y=data[ed].mi[i];assert.equal(y.n,x.n);assert.equal(y.k,x.k);assert.equal(y.src,x.src);if(ed==="2014"||!["Staff of Fire","Staff of Frost","Staff of Healing","Staff of Swarming Insects","Staff of Power","Staff of the Magi"].includes(x.n))assert.equal(y.d,x.d);});
  assert.equal(data[ed].mi.filter(x=>x.chargeRecharge).length,12);
  assert.equal(get(ed,"Staff of Withering").maxCharges,3);
  assert.equal(get(ed,"Rod of Alertness").cat,"Rod");
  assert.deepEqual(get(ed,"Rod of Alertness").chargeRecharge,{at:"dawn",dice:0,add:1});
  assert.equal(get(ed,"Rod of Alertness").spellChargeCosts["Detect Magic"],0);
 }
 assert.equal(get("2014","Staff of Healing").spellChargeCosts["Cure Wounds (level 4)"],4);
 assert.equal(get("2014","Staff of Healing").spellChargeCosts["Mass Cure Wounds"],5);
 assert.equal(get("2014","Staff of Fire").lastChargeVanish,true);
 assert.equal(get("2024","Staff of Fire").maxCharges,10);
 assert.equal(get("2024","Staff of Frost").spellChargeCosts["Cone of Cold"],5);
 assert.equal(get("2024","Staff of Healing").spellChargeCosts["Mass Cure Wounds"],5);
 assert.equal(get("2024","Staff of Swarming Insects").spellChargeCosts["Giant Insect"],4);
 assert.equal(get("2024","Staff of Swarming Insects").spellChargeCosts["Lightning Bolt (level 7 version)"],undefined);
 assert.equal(get("2024","Staff of Healing").att,"Required by a Bard, Cleric, or Druid");
 assert.equal(get("2024","Staff of Fire").rulesSourcePage,245);
 assert.ok(!get("2024","Staff of Fire").d.includes("Intelligence modifier"));
 assert.ok(!get("2024","Staff of Frost").d.includes("Hold Monster"));
 const bad=structuredClone(raw);bad["2014"].mi.find(x=>x.n==="Staff of Healing"&&!x.src).d="10 charges";
 assert.throws(()=>addSrdStaffRodChargeContracts(bad),/staff\/rod charge source mismatch/);
});
test("actual inventory use: free spells, daily reset, attunement, depletion",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn});",ctx);
 const rod={...get("2024","Rod of Alertness"),id:"2024-rod",ed:"2024"},i={qty:1,eq:true,attuned:true};
 const noRoll=()=>{throw Error("No die expected");};
 assert.equal(ctx.itemChargeInitialize(i,rod,1),true);
 assert.equal(ctx.itemChargeUse(i,rod,0,noRoll).left,0);
 assert.equal(ctx.itemChargeUse(i,rod,0,noRoll),null);
 assert.equal(ctx.itemChargeUse(i,rod,2,noRoll).left,0);
 assert.equal(ctx.itemChargeDawn(i,rod,noRoll).left,1);
 i.attuned=false;assert.equal(ctx.itemChargeUse(i,rod,2,noRoll),null);
 const staff={...get("2014","Staff of Fire"),id:"2014-staff",ed:"2014"},j={qty:1,eq:true,attuned:true};
 ctx.itemChargeInitialize(j,staff,3);assert.equal(ctx.itemChargeUse(j,staff,1,()=>1).vanished,true);
 assert.equal(j.qty,0);assert.equal(j.eq,false);assert.equal(j.attuned,false);
 const k={qty:1,eq:true,attuned:true};ctx.itemChargeInitialize(k,staff,1);
 assert.equal(ctx.itemChargeDawn(k,staff,()=>6).left,10);
});


test("staff edition differences, daily protection and physical depletion",()=>{
 const legacy=get("2014","Staff of the Woodlands"),revised=get("2024","Staff of the Woodlands");
 assert.equal(legacy.maxCharges,10);assert.equal(revised.maxCharges,6);
 assert.equal(legacy.spellChargeCosts["Pass without Trace"],0);assert.equal(revised.spellChargeCosts["Pass without Trace"],2);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,eqGear:(ed,n)=>({id:ed+"-g-test",kind:"gear",n,w:4,c:"2 gp"}),console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeContract});",ctx);
 const ref={...get("2014","Staff of Charming"),id:"2014-staff",ed:"2014"};
 const i={id:"row",ref:ref.id,n:ref.n,qty:1,eq:true,att:true,attuned:true,note:"Old +3 note"};
 ctx.itemChargeInitialize(i,ref,10);
 const daily=ctx.itemChargeContract(ref).actions.findIndex(x=>x.kind==="daily"),noRoll=()=>{throw Error("No dice");};
 assert.equal(ctx.itemChargeUse(i,ref,daily,noRoll).left,10);
 assert.equal(ctx.itemChargeUse(i,ref,daily,noRoll),null);
 assert.equal(ctx.itemChargeDawn(i,ref,noRoll).dailyReset,true);
 assert.equal(ctx.itemChargeUse(i,ref,daily,noRoll).left,10);
 assert.equal(ctx.itemChargeUse(i,ref,0,noRoll).left,9);
 assert.equal(ctx.itemChargeDawn(i,ref,d=>{assert.equal(d,8);return 1;}).left,10);
 const j={...i,itemCharge:undefined};ctx.itemChargeInitialize(j,ref,1);
 assert.equal(ctx.itemChargeUse(j,ref,0,()=>1).converted,true);
 assert.equal(j.id,"row");assert.equal(j.qty,1);assert.equal(j.eq,true);assert.equal(j.attuned,false);
 assert.equal(j.ref,"2014-g-test");assert.equal(j.n,"Quarterstaff");assert.equal(j.itemCharge,undefined);
 assert.equal(j.note,"");assert.equal(j.depletedFrom.note,"Old +3 note");
 const k={qty:1,eq:true,attuned:true},newer={...get("2024","Staff of Charming"),id:"2024-staff",ed:"2024"};
 ctx.itemChargeInitialize(k,newer,1);assert.equal(ctx.itemChargeUse(k,newer,0,()=>1).vanished,true);assert.equal(k.qty,0);
});


test("legacy high-charge staff contracts, multi-dice recharge and final-charge outcomes",()=>{
 const power=get("2014","Staff of Power"),magi=get("2014","Staff of the Magi");
 assert.deepEqual(power.chargeRecharge,{at:"dawn",dice:8,add:4,count:2});
 assert.deepEqual(magi.chargeRecharge,{at:"dawn",dice:6,add:2,count:4});
 assert.equal(magi.spellChargeCosts.Light,0);
 assert.equal(get("2024","Staff of the Magi").maxCharges,50);
 assert.deepEqual(get("2024","Staff of Power").spellChargeCosts,power.spellChargeCosts);
 assert.equal(get("2024","Staff of Power").chargeActions,undefined);
 assert.ok(get("2024","Staff of Power").d.includes("4 times that count"));
 assert.ok(get("2024","Staff of the Magi").d.includes("6 times that count"));
 assert.ok(!get("2024","Staff of Power").d.includes("Power Strike"));
 assert.equal(get("2024","Staff of the Magi").spellChargeCosts["Arcane Lock"],0);
 assert.equal(get("2024","Staff of Power").att,"Required by a Sorcerer, Warlock, or Wizard");
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,eqGear:(ed,n)=>({id:ed+"-g-test",kind:"gear",n,w:4}),itLoad:()=>{},IT:{data:{"2014":[{id:"2014-plus2",kind:"magic",n:"Weapon, +2",c:"rare"}]}},console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeContract});",ctx);
 const p={...power,id:"2014-power",ed:"2014"},m={...magi,id:"2014-magi",ed:"2014"};
 const item=ref=>({id:"row",ref:ref.id,n:ref.n,qty:1,eq:true,attuned:true,note:"Former notes"});
 const i=item(p);ctx.itemChargeInitialize(i,p,1);
 const rolls=[2,7];assert.equal(ctx.itemChargeDawn(i,p,d=>{assert.equal(d,8);return rolls.shift();}).left,14);assert.equal(rolls.length,0);
 const invalid=item(p);ctx.itemChargeInitialize(invalid,p,1);
 assert.equal(ctx.itemChargeDawn(invalid,p,()=>9),null);assert.equal(invalid.itemCharge.left,1);
 const j=item(p);ctx.itemChargeInitialize(j,p,1);
 const critical=[20,8];assert.equal(ctx.itemChargeUse(j,p,0,()=>critical.shift()).left,10);
 const k=item(p);ctx.itemChargeInitialize(k,p,1);
 assert.equal(ctx.itemChargeUse(k,p,0,()=>1).retainedPlusTwo,true);assert.equal(k.ref,"2014-plus2");assert.equal(k.baseWeapon,"Quarterstaff");assert.equal(k.attuned,false);assert.equal(k.qty,1);
 const z=item(m);ctx.itemChargeInitialize(z,m,2);
 const web=ctx.itemChargeContract(m).actions.findIndex(x=>x.name==="Web");
 const rr=[20,12];assert.equal(ctx.itemChargeUse(z,m,web,()=>rr.shift()).left,13);
 let calls=0;assert.equal(ctx.itemChargeDawn(z,m,d=>{assert.equal(d,6);calls++;return 6;}).left,39);assert.equal(calls,4);
});


test("staff absorption and strike respect physical inventory, source and charge limits",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeAbsorb,itemChargeStrike,itemChargeState});",ctx);
 for(const ed of ["2014","2024"]){
  const magi={...get(ed,"Staff of the Magi"),id:ed+"-magi",ed},power={...get(ed,"Staff of Power"),id:ed+"-power",ed};
  const make=(ref,left)=>{const i={qty:1,eq:true,attuned:true};ctx.itemChargeInitialize(i,ref,left);return i;};
  const i=make(magi,44);
  assert.equal(ctx.itemChargeAbsorb(i,magi,0).left,44);
  assert.equal(ctx.itemChargeAbsorb(i,magi,6).left,50);
  assert.equal(ctx.itemChargeAbsorb(i,magi,10),null);
  assert.equal(ctx.itemChargeAbsorb(i,magi,1).destroyed,true);
  assert.equal(i.qty,0);assert.equal(i.eq,false);assert.equal(i.attuned,false);
  assert.equal(ctx.itemChargeAbsorb(i,magi,1),null);
  const p=make(power,5);assert.equal(ctx.itemChargeAbsorb(p,power,1),null);
  p.attuned=false;assert.equal(ctx.itemChargeStrike(p,power),null);p.attuned=true;
  assert.equal(ctx.itemChargeStrike(p,power).charges,5);assert.equal(p.qty,0);
  const zero=make(magi,0);assert.equal(ctx.itemChargeStrike(zero,magi).charges,0);
  const other=make(magi,12);assert.equal(ctx.itemChargeAbsorb(other,{...magi,id:"other"},1),null);
  other.qty=2;assert.equal(ctx.itemChargeStrike(other,magi),null);
 }
});


test("Rod of Absorption tracks lifetime energy independently in both editions",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,eqGear:(ed,n)=>({id:ed+"-rod-gear",kind:"gear",n,w:2}),pcResources:c=>c.resources,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{rodEnergyState,rodEnergyInitialize,rodEnergyAbsorb,rodEnergySpend,rodEnergySlotLimit});",ctx);
 const caster={resources:[{key:"slot3",max:2},{key:"slot7",max:1}]},warlock={resources:[{key:"pact",name:"Pact slots (level 2)",max:2}]};
 assert.equal(ctx.rodEnergySlotLimit(caster),5);assert.equal(ctx.rodEnergySlotLimit(warlock),2);
 for(const ed of ["2014","2024"]){
  const ref={...get(ed,"Rod of Absorption"),id:ed+"-rod",ed};
  assert.equal(ref.cat,"Rod");assert.equal(ref.lifetimeAbsorption,true);
  const i={id:"row",ref:ref.id,n:ref.n,qty:1,eq:true,attuned:true,note:"DM notes"};
  assert.equal(ctx.rodEnergyInitialize(i,ref,4,5),false);
  assert.equal(ctx.rodEnergyInitialize(i,ref,44,4),true);
  assert.equal(ctx.rodEnergyInitialize(i,ref,0,0),false);
  assert.equal(ctx.rodEnergyAbsorb(i,ref,7),null);
  assert.equal(ctx.rodEnergyAbsorb(i,ref,6).stored,10);
  assert.equal(ctx.rodEnergyAbsorb(i,ref,0),null);
  assert.equal(ctx.rodEnergySpend(warlock,i,ref,3),null);
  assert.equal(ctx.rodEnergySpend(caster,i,ref,6),null);
  assert.equal(ctx.rodEnergySpend(caster,i,ref,5).stored,5);
  assert.equal(ctx.rodEnergyState(i,ref).absorbed,50);
  assert.equal(ctx.rodEnergySpend(caster,i,ref,5).converted,true);
  assert.equal(i.qty,1);assert.equal(i.id,"row");assert.equal(i.ref,ed+"-rod-gear");assert.equal(i.attuned,false);
  assert.equal(i.rodEnergy,undefined);assert.equal(i.depletedFrom.note,"DM notes");
 }
});


test("independent daily properties preserve edition differences and never consume sibling pools",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemDailyContract,itemDailyState,itemDailyInitialize,itemDailyUse,itemDailyDawn});",ctx);
 for(const ed of ["2014","2024"]){
  const staff={...get(ed,"Staff of Thunder and Lightning"),id:ed+"-thunder",ed};
  const rod={...get(ed,"Rod of Lordly Might"),id:ed+"-lordly",ed};
  assert.equal(rod.cat,"Rod");assert.equal(Object.keys(staff.dailyAbilities).length,5);
  assert.ok(staff.dailyAbilities.combined.includes(ed==="2014"?"Lightning Strike and Thunderclap":"Bonus Action after melee hit"));
  assert.ok(rod.dailyAbilities.paralyze.includes(ed==="2014"?"Strength":"Constitution"));
  const i={qty:1,eq:true,attuned:true};
  assert.equal(ctx.itemDailyInitialize(i,staff,["fake"]),false);
  assert.equal(ctx.itemDailyInitialize(i,staff,["lightning"]),true);
  assert.equal(ctx.itemDailyUse(i,staff,"lightning"),false);
  assert.equal(ctx.itemDailyUse(i,staff,"combined"),true);
  assert.equal(ctx.itemDailyUse(i,staff,"thunder"),true);
  assert.equal(ctx.itemDailyUse(i,staff,"strike"),true);
  assert.equal(ctx.itemDailyUse(i,staff,"clap"),true);
  assert.equal(ctx.itemDailyState(i,rod),null);
  assert.equal(ctx.itemDailyDawn(i,staff),true);
  assert.equal(ctx.itemDailyState(i,staff).used.length,0);
  i.attuned=false;assert.equal(ctx.itemDailyUse(i,staff,"lightning"),false);
  i.attuned=true;assert.equal(ctx.itemDailyUse(i,staff,"combined"),true);
  i.qty=2;assert.equal(ctx.itemDailyUse(i,staff,"thunder"),false);
  const j={qty:1,eq:true,attuned:true};
  assert.equal(ctx.itemDailyInitialize(j,rod,[]),true);
  assert.equal(ctx.itemDailyUse(j,rod,"drain"),true);
  assert.equal(ctx.itemDailyUse(j,rod,"paralyze"),true);
  assert.equal(ctx.itemDailyUse(j,rod,"terrify"),true);
 }
});

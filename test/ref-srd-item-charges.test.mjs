import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {addSrdWandChargeContracts,addSrdWandFearChargeContracts,addSrdAccessoryChargeContracts,addSrdLuckBladeChargeContracts,addSrdWearableChargeContracts,addSrdSimpleChargeContracts,addSrdBindingWandContracts,addSrdFiniteChargeContracts,addSrdCubicGateChargeContracts,addSrdCubeForceChargeContracts,addSrdScarabProtectionChargeContracts,addSrdRingOfShootingStarsChargeContracts,addSrdGemOfBrightnessChargeContracts} from "../tools/ref-srd-item-charges.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/items.json",import.meta.url),"utf8"));
const data=addSrdWandChargeContracts(raw);
const get=(ed,n)=>data[ed].mi.find(x=>x.n===n&&!x.src);
test("exact canonical wand contracts preserve both editions, source and inventory positions",()=>{
 for(const ed of ["2014","2024"]){
  assert.equal(data[ed].mi.length,raw[ed].mi.length);
  assert.equal(data[ed].eq,raw[ed].eq);
  assert.equal(data[ed].mi.filter(x=>x.chargeRecharge).length,10);
  for(let i=0;i<data[ed].mi.length;i++){const a=data[ed].mi[i],b=raw[ed].mi[i];assert.equal(a.n,b.n);assert.equal(a.k,b.k);assert.equal(a.src,b.src);assert.equal(a.d,b.d);}
 }
 assert.equal(get("2014","Wand of Web").spellSaveDC,15);
 assert.equal(get("2024","Wand of Web").spellSaveDC,13);
 assert.equal(get("2024","Wand of Web").att,"Required by a Spellcaster");
 assert.equal(get("2014","Wand of Fireballs").spellChargeCosts["Fireball (level 9)"],7);
 assert.equal(get("2024","Wand of Fireballs").spellChargeCosts["Fireball (level 6)"],undefined);
 assert.equal(get("2024","Wand of Secrets").lastChargeVanish,false);
 assert.equal(get("2024","Wand of Magic Detection").chargeRecharge.dice,3);
 assert.equal(get("2024","Wand of Magic Missiles").chargeRecharge.dice,6);
 assert.equal(get("2014","Wand of Wonder").spellSaveDC,15);
 assert.equal(get("2014","Wand of Wonder").rulesSourcePage,212);
 assert.equal(get("2024","Wand of Wonder").rulesSource,"SRD 5.2.1");
 assert.equal(get("2024","Wand of Wonder").rulesSourcePage,251);
 assert.equal(get("2024","Wand of Wonder").chargeActions["Roll on the Wand of Wonder Effects table (d100; resolve the effect manually)"],1);
 assert.equal(get("2014","Wand of Wonder").chargeRecharge.add,1);
 assert.equal(get("2024","Wand of Wonder").chargeRecharge.add,1);
 assert.equal(raw["2024"].mi.find(x=>x.n==="Wand of Magic Missiles").maxCharges,undefined);
 const broken=structuredClone(raw);broken["2024"].mi.find(x=>x.n==="Wand of Magic Missiles").d="Reference only";
 assert.throws(()=>addSrdWandChargeContracts(broken),/source mismatch/);
});
test("Wand of Wonder uses its printed random table, dawn recovery and last-charge destruction",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeContract});",ctx);
 for(const ed of ["2014","2024"]){
  const wand={...get(ed,"Wand of Wonder"),id:ed+"-wonder",ed};
  const inventory={qty:1,eq:true,att:true,attuned:true};
  assert.equal(ctx.itemChargeInitialize(inventory,wand,1),true);
  const result=ctx.itemChargeUse(inventory,wand,0,()=>1);
  assert.equal(result.vanished,true);
  assert.equal(inventory.qty,0);
  assert.equal(inventory.eq,false);
  assert.equal(inventory.attuned,false);
 }
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Wand of Wonder"&&!x.src).d=broken["2024"].mi.find(x=>x.n==="Wand of Wonder"&&!x.src).d.replace("regains 1d6 + 1 expended charges daily at dawn","regains 1d6 expended charges daily at dawn");
 assert.throws(()=>addSrdWandChargeContracts(broken),/source mismatch/);
});
test("Wand of Fear restores the revised spell table and shares the edition-specific charge contract",()=>{
 const corrected=addSrdWandFearChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn});",ctx);
 const old={...corrected["2014"].mi.find(x=>x.n==="Wand of Fear"&&!x.src),id:"2014-fear",ed:"2014"};
 const revised={...corrected["2024"].mi.find(x=>x.n==="Wand of Fear"&&!x.src),id:"2024-fear",ed:"2024"};
 assert.deepEqual(Object.values(old.chargeActions),[1,2]);
 assert.deepEqual(JSON.parse(JSON.stringify(revised.spellChargeCosts)),{Command:1,Fear:3});
 assert.equal(revised.rulesSource,"SRD 5.2.1");
 assert.equal(revised.rulesSourcePage,250);
 assert.equal(revised.spellSaveDC,15);
 assert.match(revised.d,/Command \(1 charge\).*Fear \(3 charges\)/);
 for(const [item,destroyRoll,expectedDestroy] of [[old,1,true],[revised,20,false]]){
  const inventory={qty:1,eq:true,att:true,attuned:true};
  assert.equal(ctx.itemChargeInitialize(inventory,item,1),true);
  const result=ctx.itemChargeUse(inventory,item,0,()=>destroyRoll);
  assert.equal(result.vanished,expectedDestroy);
  if(expectedDestroy)assert.equal(inventory.qty,0);
  else{assert.equal(inventory.qty,1);assert.equal(ctx.itemChargeDawn(inventory,item,()=>6).left,7);}
 }
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Wand of Fear"&&!x.src).d="This wand has 7 charges (save DC 15).";
 assert.throws(()=>addSrdWandFearChargeContracts(broken),/source mismatch/);
});
test("Gem of Brightness tracks the finite pool and converts the last spend to a 50 gp jewel",()=>{
 const gems=addSrdGemOfBrightnessChargeContracts(raw),source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeAdjust,itemChargeContract});",ctx);
 for(const ed of ["2014","2024"]){
  const ref={...gems[ed].mi.find(x=>x.n==="Gem of Brightness"&&!x.src),id:ed+"-gem",ed};
  assert.equal(ref.maxCharges,50);assert.deepEqual(JSON.parse(JSON.stringify(ref.chargeRecharge)),{at:"none",dice:0,add:0});
  assert.deepEqual(Object.values(ref.chargeActions),[0,0,1,5]);assert.equal(ref.lastChargeNonmagical,true);
  assert.equal(ref.lastChargeNonmagicalValue,"50 gp");assert.equal(ref.rulesSource,ed==="2014"?"SRD 5.1":"SRD 5.2.1");assert.equal(ref.rulesSourcePage,223);
  const inv={ref:ref.id,n:ref.n,qty:1,eq:true,att:false,attuned:false,note:"family jewel"};
  assert.equal(ctx.itemChargeInitialize(inv,ref,5),true);
  assert.equal(ctx.itemChargeUse(inv,ref,0,()=>1).left,5);
  assert.equal(ctx.itemChargeUse(inv,ref,1,()=>1).left,5);
  const result=ctx.itemChargeUse(inv,ref,3,()=>1);
  assert.equal(result.becameNonmagical,true);assert.equal(inv.qty,1);assert.equal(inv.eq,true);
  assert.equal(inv.n,"Gem of Brightness (nonmagical)");assert.equal(inv.value,"50 gp");
  assert.equal(inv.ref,"");assert.equal(inv.attuned,false);assert.equal(inv.itemCharge,undefined);
  assert.equal(inv.depletedFrom.ref,ref.id);assert.equal(inv.depletedFrom.note,"family jewel");
  const exhausted={ref:ref.id,n:ref.n,qty:1,eq:true};
  assert.equal(ctx.itemChargeInitialize(exhausted,ref,0),true);
  assert.equal(exhausted.n,"Gem of Brightness (nonmagical)");assert.equal(exhausted.value,"50 gp");
  const manual={ref:ref.id,n:ref.n,qty:1,eq:true};
  assert.equal(ctx.itemChargeInitialize(manual,ref,1),true);
  assert.equal(ctx.itemChargeAdjust(manual,ref,0).becameNonmagical,true);
  assert.equal(manual.n,"Gem of Brightness (nonmagical)");assert.equal(manual.itemCharge,undefined);
 }
 const broken=structuredClone(raw);broken["2024"].mi.find(x=>x.n==="Gem of Brightness").d="50 charges";
 assert.throws(()=>addSrdGemOfBrightnessChargeContracts(broken),/source mismatch/);
 const invalid={id:"bad",ed:"2014",n:"Gem of Brightness",kind:"magic",maxCharges:50,chargeRecharge:{at:"none",dice:0,add:0},chargeActions:{Light:0},lastChargeNonmagical:true,lastChargeNonmagicalValue:"not currency"};
 assert.equal(ctx.itemChargeContract(invalid),null);
});
test("actual inventory charge functions enforce initialization, attunement, consumption and edition binding",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const code=source.slice(0,source.indexOf('$("#rosterMain").addEventListener'));
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(code+"\nObject.assign(globalThis,{itemChargeContract,itemChargeState,itemChargeInitialize,itemChargeUse,itemChargeDawn,itemConsume,itemConsumableReady});",ctx);
 const wand={...get("2024","Wand of Web"),id:"2024-test",ed:"2024"},i={qty:1,eq:true,attuned:false};
 assert.equal(ctx.itemChargeInitialize(i,wand,2),true);
 assert.equal(ctx.itemChargeInitialize(i,wand,7),false);
 assert.equal(ctx.itemChargeUse(i,wand,0,()=>20),null);
 i.attuned=true;assert.equal(ctx.itemChargeUse(i,wand,0,()=>20).left,1);
 assert.equal(ctx.itemChargeDawn(i,wand,()=>6).left,7);
 assert.equal(ctx.itemChargeState(i,{...wand,id:"2014-test",ed:"2014"}),null);
 const last={qty:1,eq:true,attuned:true};ctx.itemChargeInitialize(last,wand,1);
 assert.equal(ctx.itemChargeUse(last,wand,0,()=>1).vanished,true);assert.equal(last.qty,0);assert.equal(last.eq,false);assert.equal(last.attuned,false);
 assert.equal(ctx.itemChargeInitialize({qty:2},wand,1),false);
 assert.equal(ctx.itemChargeContract({...wand,referenceOnly:true}),null);
 const potion={cat:"Potion",cons:true},p={qty:1,eq:true};assert.equal(ctx.itemConsume(p,potion),true);assert.equal(p.qty,0);
 assert.equal(ctx.itemConsumableReady({qty:1},{cat:"Scroll",cons:true,n:"Spell Scroll (Level 1) (unknown)"}),false);
});


test("Phase 7 accessory contracts preserve inventory identity and edition-specific choices",()=>{
 const corrected=addSrdAccessoryChargeContracts(raw);
 const get=(ed,name)=>corrected[ed].mi.find(x=>x.n===name&&!x.src);
 for(const ed of ["2014","2024"]){
  assert.equal(corrected[ed].mi.length,raw[ed].mi.length);
  assert.equal(corrected[ed].eq,raw[ed].eq);
  assert.equal(corrected[ed].mi.filter(x=>x.chargeRecharge).length,9);
  raw[ed].mi.forEach((x,i)=>{const y=corrected[ed].mi[i];assert.equal(y.n,x.n);assert.equal(y.k,x.k);assert.equal(y.src,x.src);assert.equal(y.d,x.d);});
  assert.deepEqual(get(ed,"Eyes of Charming").chargeRecharge,{at:"dawn",dice:0,add:3});
  assert.deepEqual(get(ed,"Ring of the Ram").chargeRecharge,{at:"dawn",dice:3,add:0});
  assert.deepEqual(Object.values(get(ed,"Ring of the Ram").chargeActions),[1,1,2,2,3,3]);
  assert.equal(get(ed,"Ring of the Ram").lastChargeVanish,false);
  assert.equal(get(ed,"Helm of Teleportation").spellChargeCosts.Teleport,1);
  const robe=get(ed,"Robe of Scintillating Colors");
  assert.equal(robe.maxCharges,3);assert.deepEqual(robe.chargeRecharge,{at:"dawn",dice:3,add:0});
  assert.equal(Object.values(robe.chargeActions)[0],1);assert.equal(robe.rulesSource,ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1");
  assert.equal(robe.rulesSourcePage,ed==="2014"?194:undefined);
  assert.match(Object.keys(robe.chargeActions)[0],ed==="2014"?/Action/:/Magic action/);
 }
 assert.deepEqual(get("2014","Eyes of Charming").spellChargeCosts,{"Charm Person":1});
 assert.equal(get("2024","Eyes of Charming").spellChargeCosts["Charm Person (level 3)"],3);
 assert.ok(Object.keys(get("2014","Pipes of Haunting").chargeActions)[0].includes("proficiency"));
 for(const ed of ["2014","2024"]){
  const pipes=get(ed,"Pipes of the Sewers");
  assert.equal(pipes.maxCharges,3);assert.deepEqual(Object.values(pipes.chargeActions),[1,2,3]);
  assert.equal(pipes.rulesSource,ed==="2014"?"SRD 5.1":"SRD 5.2.1");
  assert.equal(pipes.rulesSourcePage,ed==="2014"?232:234);assert.equal(pipes.att,"Required");
 }
 assert.match(Object.keys(get("2014","Pipes of the Sewers").chargeActions)[0],/wind-instrument proficiency/);
 assert.match(Object.keys(get("2024","Pipes of the Sewers").chargeActions)[0],/Magic action/);
 assert.equal(get("2014","Ring of Animal Influence").spellChargeCosts["Fear (Beasts with Intelligence 3 or lower)"],1);
 assert.equal(get("2024","Ring of Animal Influence").spellChargeCosts["Fear (Beasts only)"],1);
 const broken=structuredClone(raw);broken["2024"].mi.find(x=>x.n==="Gem of Seeing"&&!x.src).d="3 charges";
 assert.throws(()=>addSrdAccessoryChargeContracts(broken),/accessory charge source mismatch/);
});
test("Phase 7 accessory spending and dawn recovery use real inventory functions",()=>{
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
 "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn});",ctx);
 const items=addSrdAccessoryChargeContracts(raw)["2024"].mi;
 const eyes={...items.find(x=>x.n==="Eyes of Charming"&&!x.src),id:"2024-eyes",ed:"2024"};
 const i={qty:1,eq:true,attuned:true};
 assert.equal(ctx.itemChargeInitialize(i,eyes,3),true);
 assert.equal(ctx.itemChargeUse(i,eyes,2,()=>{throw Error("No destruction roll");}).left,0);
 assert.equal(ctx.itemChargeUse(i,eyes,0,()=>1),null);
 assert.equal(i.qty,1);
 assert.equal(ctx.itemChargeDawn(i,eyes,()=>{throw Error("No recharge die");}).left,3);
 i.eq=false;assert.equal(ctx.itemChargeUse(i,eyes,0,()=>1),null);
 const pipes={...items.find(x=>x.n==="Pipes of the Sewers"&&!x.src),id:"2024-sewers",ed:"2024"},p={qty:1,eq:true,attuned:true};
 assert.equal(ctx.itemChargeInitialize(p,pipes,3),true);
 assert.equal(ctx.itemChargeUse(p,pipes,2,()=>{throw Error("No destruction roll");}).left,0);
 assert.equal(ctx.itemChargeDawn(p,pipes,()=>1).left,1);
 const robe={...items.find(x=>x.n==="Robe of Scintillating Colors"&&!x.src),id:"2024-scintillating-robe",ed:"2024"},r={qty:1,eq:true,attuned:true};
 assert.equal(ctx.itemChargeInitialize(r,robe,2),true);
 assert.equal(ctx.itemChargeUse(r,robe,0,()=>{throw Error("No destruction roll");}).left,1);
 assert.equal(ctx.itemChargeDawn(r,robe,()=>2).left,3);
 const ring={...items.find(x=>x.n==="Ring of the Ram"&&!x.src),id:"2024-ram",ed:"2024"};
 const j={qty:1,eq:true,attuned:true};ctx.itemChargeInitialize(j,ring,2);
 assert.equal(ctx.itemChargeUse(j,ring,4,()=>1),null);
 assert.equal(ctx.itemChargeUse(j,ring,2,()=>1).left,0);
 assert.equal(ctx.itemChargeDawn(j,ring,()=>2).left,2);
});

test("Luck Blade edition charge rules track its once-per-dawn Wish separately from charges",()=>{
 const corrected=addSrdLuckBladeChargeContracts(raw),source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+"\nObject.assign(globalThis,{itemChargeContract,itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeAvailable});",ctx);
 for(const ed of ["2014","2024"]){
  const sword={...corrected[ed].mi.find(x=>x.n==="Luck Blade"&&!x.src),id:ed+"-luck-blade",ed},inv={qty:1,eq:true,attuned:true};
  assert.equal(sword.maxCharges,3);assert.deepEqual(sword.chargeRecharge,{at:"none",dice:0,add:0});
  assert.equal(sword.rulesSource,ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1");assert.equal(sword.rulesSourcePage,ed==="2014"?179:228);
  assert.equal(ctx.itemChargeInitialize(inv,sword,2),true);
  const wish=ctx.itemChargeContract(sword).actions[0];assert.equal(wish.kind,"dailyCharge");
  assert.equal(ctx.itemChargeAvailable(inv,sword,inv.itemCharge,wish),true);
  assert.equal(ctx.itemChargeUse(inv,sword,0,()=>{throw Error("No die roll");}).left,1);
  assert.equal(ctx.itemChargeAvailable(inv,sword,inv.itemCharge,wish),false);
  assert.equal(ctx.itemChargeDawn(inv,sword,()=>{throw Error("No recharge on this item");}).dailyChargeReset,true);
  assert.equal(inv.itemCharge.left,1);assert.equal(ctx.itemChargeAvailable(inv,sword,inv.itemCharge,wish),true);
 }
 const broken=structuredClone(raw);broken["2024"].mi.find(x=>x.n==="Luck Blade"&&!x.src).d="3 charges";
 assert.throws(()=>addSrdLuckBladeChargeContracts(broken),/Luck Blade charge source mismatch/);
});

test("2024 Winged Boots use the shared charge lifecycle without granting perpetual flight",()=>{
 const corrected=addSrdWearableChargeContracts(raw);
 const boots={...corrected["2024"].mi.find(x=>x.n==="Winged Boots"&&!x.src),id:"2024-winged-boots",ed:"2024"};
 assert.equal(corrected["2014"],raw["2014"]);
 assert.equal(boots.maxCharges,4);
 assert.deepEqual(boots.chargeRecharge,{at:"dawn",dice:4,add:0});
 assert.equal(Object.values(boots.chargeActions)[0],1);
 assert.equal(boots.speed,undefined);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeAdjust});",ctx);
 const worn={qty:1,eq:true,attuned:false};
 assert.equal(ctx.itemChargeInitialize(worn,boots,2),true);
 assert.equal(ctx.itemChargeUse(worn,boots,0,()=>1),null);
 worn.attuned=true;
 assert.equal(ctx.itemChargeUse(worn,boots,0,()=>1).left,1);
 worn.eq=false;
 assert.equal(ctx.itemChargeUse(worn,boots,0,()=>1),null);
 assert.equal(ctx.itemChargeDawn(worn,boots,()=>3).left,4);
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Winged Boots"&&!x.src).d="4 charges";
 assert.throws(()=>addSrdWearableChargeContracts(broken),/wearable charge source mismatch/);
});

test("medallion and evasion ring use source-specific shared charge pools",()=>{
 const corrected=addSrdSimpleChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn});",ctx);
 for(const ed of ["2014","2024"]){
  const medallion={...corrected[ed].mi.find(x=>x.n==="Medallion of Thoughts"&&!x.src),id:ed+"-medallion",ed};
  const ring={...corrected[ed].mi.find(x=>x.n==="Ring of Evasion"&&!x.src),id:ed+"-evasion",ed};
  const trident={...corrected[ed].mi.find(x=>x.n==="Trident of Fish Command"&&!x.src),id:ed+"-trident",ed};
  assert.equal(medallion.maxCharges,ed==="2014"?3:5);
  assert.equal(medallion.chargeRecharge.dice,ed==="2014"?3:4);
  assert.equal(medallion.spellChargeCosts["Detect Thoughts"],1);
  assert.equal(medallion.spellSaveDC,13);
  assert.equal(ring.maxCharges,3);
  const worn={qty:1,eq:true,attuned:true};
  assert.equal(ctx.itemChargeInitialize(worn,medallion,1),true);
  assert.equal(ctx.itemChargeUse(worn,medallion,0,()=>1).left,0);
  assert.equal(ctx.itemChargeDawn(worn,medallion,()=>2).left,2);
  const unworn={qty:1,eq:false,attuned:true};
  assert.equal(ctx.itemChargeInitialize(unworn,ring,1),true);
  assert.equal(ctx.itemChargeUse(unworn,ring,0,()=>1),null);
  unworn.eq=true;
  assert.equal(ctx.itemChargeUse(unworn,ring,0,()=>1).left,0);
  assert.equal(trident.chargeUseWhileCarried,true);
  assert.equal(trident.spellChargeCosts["Dominate Beast"],1);
  const carried={qty:1,eq:false,attuned:false};
  assert.equal(ctx.itemChargeInitialize(carried,trident,2),true);
  assert.equal(ctx.itemChargeUse(carried,trident,0,()=>1),null);
  carried.attuned=true;
  assert.equal(ctx.itemChargeUse(carried,trident,0,()=>1).left,1);
  carried.qty=0;
  assert.equal(ctx.itemChargeUse(carried,trident,0,()=>1),null);
 }
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Ring of Evasion"&&!x.src).d="3 charges";
 assert.throws(()=>addSrdSimpleChargeContracts(broken),/simple charge source mismatch/);
});

test("Binding Wand restores only the missing revised SRD spell and keeps legacy escape",()=>{
 const corrected=addSrdBindingWandContracts(raw);
 const legacy=corrected["2014"].mi.find(x=>x.n==="Wand of Binding"&&!x.src);
 const revised=corrected["2024"].mi.find(x=>x.n==="Wand of Binding"&&!x.src);
 assert.equal(legacy.d,raw["2014"].mi.find(x=>x.n==="Wand of Binding"&&!x.src).d);
 assert.equal(legacy.chargeActions["Assisted Escape (confirm eligible save or grapple check)"],1);
 assert.equal(revised.chargeActions,undefined);
 assert.equal(revised.spellChargeCosts["Hold Monster"],5);
 assert.equal(revised.spellChargeCosts["Hold Person"],2);
 assert.match(revised.d,/Hold Monster.*5 charges/);
 assert.equal(revised.rulesSourcePage,250);
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Wand of Binding"&&!x.src).d="7 charges";
 assert.throws(()=>addSrdBindingWandContracts(broken),/binding wand source mismatch/);
});

test("finite wish charges never recharge and leave the physical ring nonmagical",()=>{
 const corrected=addSrdFiniteChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeState});",ctx);
 for(const ed of ["2014","2024"]){
  const ring={...corrected[ed].mi.find(x=>x.n==="Ring of Three Wishes"&&!x.src),id:ed+"-wishes",ed};
  assert.equal(ring.chargeRecharge.at,"none");
  assert.equal(ring.spellChargeCosts.Wish,1);
  const worn={ref:ring.id,n:ring.n,note:"family heirloom",qty:1,eq:true,attuned:true};
  assert.equal(ctx.itemChargeInitialize(worn,ring,1),true);
  assert.equal(ctx.itemChargeDawn(worn,ring,()=>{throw Error("No recharge roll");}),null);
  const spent=ctx.itemChargeUse(worn,ring,0,()=>{throw Error("No destruction roll");});
  assert.equal(spent.becameNonmagical,true);
  assert.equal(worn.qty,1);
  assert.equal(worn.eq,true);
  assert.equal(worn.attuned,false);
  assert.equal(worn.ref,"");
  assert.match(worn.n,/nonmagical/);
  assert.equal(worn.depletedFrom.note,"family heirloom");
  assert.equal(ctx.itemChargeState(worn,ring),null);
 }
 const broken=structuredClone(raw);
 broken["2014"].mi.find(x=>x.n==="Ring of Three Wishes"&&!x.src).d="3 charges";
 assert.throws(()=>addSrdFiniteChargeContracts(broken),/finite charge source mismatch/);
});

test("Cubic Gate uses one carried charge pool for both plane spells in each edition",()=>{
 const corrected=addSrdCubicGateChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn});",ctx);
 for(const ed of ["2014","2024"]){
  const gate={...corrected[ed].mi.find(x=>x.n==="Cubic Gate"&&!x.src),id:ed+"-cubic-gate",ed};
  assert.equal(gate.maxCharges,3);
  assert.equal(gate.spellChargeCosts.Gate,1);
  assert.equal(gate.spellChargeCosts["Plane Shift"],1);
  assert.equal(gate.spellSaveDC,ed==="2014"?17:undefined);
  assert.equal(gate.chargeUseWhileCarried,true);
  const carried={qty:1,eq:false,attuned:false};
  assert.equal(ctx.itemChargeInitialize(carried,gate,1),true);
  assert.equal(ctx.itemChargeUse(carried,gate,0,()=>{throw Error("No destruction roll");}).left,0);
  assert.equal(ctx.itemChargeDawn(carried,gate,()=>2).left,2);
  assert.equal(ctx.itemChargeUse(carried,gate,1,()=>{throw Error("No destruction roll");}).left,1);
 }
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Cubic Gate"&&!x.src).d="3 charges";
 assert.throws(()=>addSrdCubicGateChargeContracts(broken),/Cubic Gate source mismatch/);
});

test("Cube of Force keeps edition-specific pools and activation choices",()=>{
 const corrected=addSrdCubeForceChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeAdjust});",ctx);
 const legacy={...corrected["2014"].mi.find(x=>x.n==="Cube of Force"&&!x.src),id:"2014-cube",ed:"2014"};
 const legacyInventory={qty:1,eq:true,attuned:false};
 assert.equal(legacy.maxCharges,36);
 assert.deepEqual(Object.values(legacy.chargeActions),[1,2,3,4,5,0]);
 assert.equal(ctx.itemChargeInitialize(legacyInventory,legacy,6),true);
 assert.equal(ctx.itemChargeUse(legacyInventory,legacy,4,()=>{throw Error("No destruction roll");}),null);
 legacyInventory.attuned=true;
 assert.equal(ctx.itemChargeUse(legacyInventory,legacy,4,()=>{throw Error("No destruction roll");}).left,1);
 assert.equal(ctx.itemChargeUse(legacyInventory,legacy,5,()=>{throw Error("No destruction roll");}).left,1);
 assert.equal(ctx.itemChargeDawn(legacyInventory,legacy,()=>20).left,21);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.itemChargeAdjust(legacyInventory,legacy,8))),{before:21,left:8,delta:-13});
 assert.equal(ctx.itemChargeAdjust(legacyInventory,legacy,37),null);
 assert.equal(ctx.itemChargeAdjust({...legacyInventory,qty:2},legacy,7),null);
 const revised={...corrected["2024"].mi.find(x=>x.n==="Cube of Force"&&!x.src),id:"2024-cube",ed:"2024"};
 const revisedInventory={qty:1,eq:true,attuned:true};
 assert.equal(revised.maxCharges,10);
 assert.equal(revised.spellSaveDC,17);
 assert.equal(revised.spellChargeCosts["Wall of Force"],5);
 assert.equal(ctx.itemChargeInitialize(revisedInventory,revised,6),true);
 assert.equal(ctx.itemChargeUse(revisedInventory,revised,5,()=>{throw Error("No destruction roll");}).left,1);
 assert.equal(ctx.itemChargeDawn(revisedInventory,revised,()=>6).left,7);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.itemChargeAdjust(revisedInventory,revised,2))),{before:7,left:2,delta:-5});
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Cube of Force"&&!x.src).d=broken["2024"].mi.find(x=>x.n==="Cube of Force"&&!x.src).d.replace("Wall of Force5","Wall of Force3");
 assert.throws(()=>addSrdCubeForceChargeContracts(broken),/Cube of Force spell table mismatch/);
});

test("Scarab of Protection tracks reaction charges and guaranteed last-charge destruction",()=>{
 const corrected=addSrdScarabProtectionChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeContract});",ctx);
 for(const ed of ["2014","2024"]){
  const scarab={...corrected[ed].mi.find(x=>x.n==="Scarab of Protection"&&!x.src),id:ed+"-scarab",ed};
  assert.equal(scarab.maxCharges,12);
  assert.equal(scarab.rulesSource,ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1");
  assert.equal(scarab.rulesSourcePage,ed==="2014"?198:243);
  assert.deepEqual(JSON.parse(JSON.stringify(scarab.chargeRecharge)),{at:"none",dice:0,add:0});
  assert.equal(scarab.lastChargeDestroy,true);
  assert.equal(ctx.itemChargeContract(scarab).actions[0].kind,"reaction");
  const inventory={qty:1,eq:false,att:true,attuned:false};
  assert.equal(ctx.itemChargeInitialize(inventory,scarab,1),true);
  assert.equal(ctx.itemChargeUse(inventory,scarab,0,()=>{throw Error("No destruction roll");}),null);
  inventory.attuned=true;
  const result=ctx.itemChargeUse(inventory,scarab,0,()=>{throw Error("No destruction roll");});
  assert.equal(result.destroyed,true);
  assert.equal(result.left,0);
  assert.equal(inventory.qty,0);
  assert.equal(inventory.eq,false);
  assert.equal(inventory.attuned,false);
 }
 const broken=structuredClone(raw);
 broken["2024"].mi.find(x=>x.n==="Scarab of Protection"&&!x.src).d=broken["2024"].mi.find(x=>x.n==="Scarab of Protection"&&!x.src).d.replace("12 charges","11 charges");
 assert.throws(()=>addSrdScarabProtectionChargeContracts(broken),/Scarab of Protection source mismatch/);
});

test("Ring of Shooting Stars shares charge recovery and variable-cost choices across editions",()=>{
 const corrected=addSrdRingOfShootingStarsChargeContracts(raw);
 const source=readFileSync(new URL("../src/app/13f-item-details.js",import.meta.url),"utf8");
 const ctx={itemRulesIncomplete:x=>!!x?.referenceOnly,console};
 runInNewContext(source.slice(0,source.indexOf('$("#rosterMain").addEventListener'))+
  "\nObject.assign(globalThis,{itemChargeInitialize,itemChargeUse,itemChargeDawn,itemChargeContract});",ctx);
 for(const ed of ["2014","2024"]){
  const ring={...corrected[ed].mi.find(x=>x.n==="Ring of Shooting Stars"&&!x.src),id:ed+"-stars",ed};
  assert.equal(ring.maxCharges,6);
  assert.equal(ring.rulesSource,ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1");
  assert.equal(ring.rulesSourcePage,ed==="2014"?192:238);
  assert.equal(ring.spellSaveDC,15);
  assert.deepEqual(Object.values(ring.chargeActions),[1,2,1,2,3]);
  const inventory={qty:1,eq:true,att:true,attuned:true};
  assert.equal(ctx.itemChargeInitialize(inventory,ring,3),true);
  const pool=ctx.itemChargeContract(ring);
  const shootingStars=pool.actions.findIndex(x=>x.name==="Shooting Stars (3 charges)");
  assert.equal(ctx.itemChargeUse(inventory,ring,shootingStars,()=>{throw Error("No final-charge roll");}).left,0);
  assert.equal(ctx.itemChargeDawn(inventory,ring,()=>4).left,4);
 }
 const broken=structuredClone(raw);
 const revised=broken["2024"].mi.find(x=>x.n==="Ring of Shooting Stars"&&!x.src);
 revised.d=revised.d.replace("1 to 3 charges","1 to 4 charges");
 assert.throws(()=>addSrdRingOfShootingStarsChargeContracts(broken),/Ring of Shooting Stars source mismatch/);
});

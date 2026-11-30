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
  raw[ed].mi.forEach((x,i)=>{const y=data[ed].mi[i];assert.equal(y.n,x.n);assert.equal(y.k,x.k);assert.equal(y.src,x.src);if(ed==="2014"||!["Staff of Fire","Staff of Frost","Staff of Healing","Staff of Swarming Insects"].includes(x.n))assert.equal(y.d,x.d);});
  assert.equal(data[ed].mi.filter(x=>x.chargeRecharge).length,7);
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

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {addRevisedSrdMonsterGear as add} from "../tools/srd-monster-gear.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const after=add(raw);
const get=n=>after["2024"].find(m=>m.n===n&&!m.src);
test("all 45 printed revised SRD gear lists extend the block without overwriting rules",()=>{
  assert.equal(after["2014"],raw["2014"]);
  assert.equal(after["2024"].filter(r=>r.srdGear).length,45);
  for(const [i,r] of after["2024"].entries()) {
    if(!r.srdGear) assert.equal(r,raw["2024"][i]);
    else {
      assert.equal(r.src,undefined);
      const {srdGear,srdRulesPage,...base}=r;
      assert.deepEqual(base,raw["2024"][i],r.n);
    }
  }
  assert.deepEqual(get("Guard Captain").srdGear,["Breastplate","Javelins (6)","Longsword","Shield"]);
  assert.deepEqual(get("Warrior Veteran").srdGear,["Greatsword","Heavy Crossbow","Splint Armor"]);
  assert.deepEqual(get("Lich").srdGear,["Component Pouch"]);
  assert.equal(get("Lich").srdRulesPage,"304");
  assert.equal(get("Tarrasque").srdGear,undefined);
  assert.deepEqual(add(after),after);
});
test("same-name books and unapproved or changed-SRD records never inherit gear",()=>{
  const original=raw["2024"].find(m=>m.n==="Lich"&&!m.src);
  const no=[{...original,src:"mm-2025"},{...original,hb:true},{...original,ref:true},{...original,cr:19},
    {...original,recoveryId:"approved"},{...original,srdGear:["Custom gear"]}];
  assert.deepEqual(add({"2024":no})["2024"],no);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {restoreRevisedSrdResourceHeadings as restore} from "../tools/srd-resource-headings.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const out=restore(raw);
const get=n=>out["2024"].find(m=>m.n===n&&!m.src);
test("fourteen revised SRD headings retain their published resource requirements",()=>{
  assert.equal(out["2014"],raw["2014"]);
  const rows=out["2024"].filter((r,i)=>r!==raw["2024"][i]);
  assert.equal(rows.length,14);
  for(const r of rows) {
    const before=raw["2024"].find(x=>x.n===r.n&&!x.src);
    assert.deepEqual(r.actions?.map(a=>a[1]),before.actions?.map(a=>a[1]));
    assert.deepEqual(r.bonus?.map(a=>a[1]),before.bonus?.map(a=>a[1]));
  }
  const has=(m,field,heading)=>assert.ok(get(m)[field].some(a=>a[0]===heading),m+" "+heading);
  for(const [m,mv] of [["Centaur Trooper","Trampling Charge"],["Clay Golem","Hasten"],["Drider","Magic of the Spider Queen"],
    ["Frost Giant","War Cry"],["Marilith","Teleport"],["Medusa","Petrifying Gaze"],["Nalfeshnee","Horror Nimbus"],
    ["Roc","Swoop"],["Stone Golem","Slow"]]) has(m,"bonus",mv+" (Recharge 5–6)");
  has("Basilisk","bonus","Petrifying Gaze (Recharge 4–6)");
  has("Blink Dog","bonus","Teleport (Recharge 4–6)");
  has("Cloaker","bonus","Phantasms (Recharge after a Short or Long Rest)");
  has("Incubus","bonus","Nightmare (Recharge 6)");
  has("Night Hag","actions","Nightmare Haunting (1/Day; Requires Soul Bag)");
  assert.deepEqual(restore(out),out);
});
test("a different edition, exact source, or user recovery cannot inherit these headings",()=>{
  const row=raw["2024"].find(m=>m.n==="Incubus"&&!m.src);
  const excluded=[{...row,src:"mm-2025"},{...row,ref:true},{...row,hb:true},{...row,recoveryId:"reviewed"}];
  assert.deepEqual(restore({"2024":excluded})["2024"],excluded);
});

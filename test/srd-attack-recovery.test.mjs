import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {enrichSrdMonsters} from "../tools/srd-monster-descriptions.mjs";
import {restoreRevisedSrdAttacks as restore} from "../tools/srd-attack-recovery.mjs";
const catalog=enrichSrdMonsters(JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8")));
const after=restore(catalog);
const fields=["actions","bonus","reacts","legend","traits"];
const view=(ed,monster)=>after[ed].find(x=>x.n===monster&&!x.src);
const acts=name=>Object.fromEntries(view("2024",name).actions);

test("every revised SRD attack roll has its printed hit boundary",()=>{
  let attacks=0, monsters=0;
  for(const [i,row] of after["2024"].entries()) {
    const before=catalog["2024"][i];
    if(row!==before) monsters++;
    for(const key of fields) {
      if(!Array.isArray(before[key])) continue;
      assert.equal(row[key].length,before[key].length,row.n);
      for(const [j,[name,text]] of row[key].entries()) {
        if(row[key][j]!==before[key][j]) attacks++;
        if(!row.src && /^\s*(?:Melee|Ranged).*?Attack Roll:/.test(text)) assert.match(text,/\bHit: /,`${row.n}: ${name}`);
      }
    }
    assert.deepEqual(Object.fromEntries(Object.entries(row).filter(([k])=>!fields.includes(k))),
      Object.fromEntries(Object.entries(before).filter(([k])=>!fields.includes(k))),row.n);
    if (row.src) assert.equal(row,before);
  }
  assert.equal(attacks,380);
  assert.equal(monsters,285);
  assert.equal(after["2014"],catalog["2014"]);
  assert.deepEqual(restore(after),after);
});

test("verified source corrections restore damage, form restrictions, and return timing",()=>{
  assert.match(acts("Awakened Tree").Slam,/reach 10 ft\. Hit: 14 \(3d6 \+ 4\) Bludgeoning/);
  assert.match(acts("Axe Beak").Beak,/reach 5 ft\. Hit: 6 \(1d8 \+ 2\) Slashing/);
  assert.match(acts("Werewolf")["Bite (Wolf or Hybrid Form Only)"],/Hit: 12/);
  assert.match(acts("Werewolf")["Longbow (Humanoid or Hybrid Form Only)"],/Hit: 11/);
  assert.match(acts("Vampire")["Grave Strike (Vampire Form Only)"],/Hit: 8/);
  assert.match(acts("Roper").Tentacle,/Hit: The target has the Grappled condition/);
  for(const [m,n] of [["Ice Devil","Ice Spear"],["Merfolk Skirmisher","Ocean Spear"],
      ["Salamander","Flame Spear"],["Solar","Flying Sword"]]) {
    assert.match(acts(m)[n],/Hit or Miss: The .* magically returns/);
  }
});

test("source variants and mismatched or reviewed action openings are not silently overwritten",()=>{
  const wolf=catalog["2024"].find(x=>!x.src&&x.n==="Wolf");
  const fixtures=[{...wolf,src:"mm-2025"},{...wolf,hb:true},{...wolf,recoveryId:"reviewed"},
    {...wolf,ref:true},{...wolf,actions:wolf.actions.map(([n,t])=>[n,t.replace("5 (1d6 + 2)","6 (1d8 + 2)")])}];
  assert.deepEqual(restore({"2024":fixtures})["2024"],fixtures);
});

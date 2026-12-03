import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {enrichSrdMonsters} from "../tools/srd-monster-descriptions.mjs";
import {restoreRevisedSrdCastingQualifiers as restore} from "../tools/srd-spellcasting-qualifiers.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const before=enrichSrdMonsters(raw), after=restore(before);
const m=n=>after["2024"].find(x=>x.n===n&&!x.src);
const cast=n=>m(n).actions.find(([a])=>a==="Spellcasting")[1];
test("all ten publisher spell lists retain their exact level, frequency and conditions",()=>{
  const labels=[["Ancient Black Dragon",/1\/Day Each:.*Vitriolic Sphere \(level 5 version\)/],
    ["Ancient Blue Dragon",/At Will:.*Shatter \(level 3 version\)/],["Efreeti",/1\/Day Each:.*Wall of Fire \(level 7 version\)/],
    ["Green Hag",/At Will:.*Ray of Sickness \(level 3 version\)/],["Guardian Naga",/Cure Wounds \(level 6 version\), Flame Strike \(level 6 version\)/],
    ["Mage",/2\/Day Each:.*Fireball \(level 4 version\)/],["Archmage",/2\/Day Each:.*Lightning Bolt \(level 7 version\)/],
    ["Night Hag",/At Will:.*Magic Missile \(level 4 version\)/],["Oni",/1\/Day Each:.*Charm Person \(level 2 version\)/],
    ["Spirit Naga",/Hold Person \(level 3 version\), Lightning Bolt \(level 4 version\)/]];
  for(const [name,pattern] of labels) assert.match(cast(name),pattern,name);
  assert.match(cast("Archmage"),/Cone of Cold \(level 9 version\), Mind Blank \(cast before combat\)/);
  for(const n of ["Mage","Archmage"]) assert.match(cast(n),/Mage Armor \(included in AC\)/);
  assert.doesNotMatch(cast("Oni"),/At Will/);
  assert.ok(m("Oni").bonus.some(([name])=>name==="Invisibility"));
  assert.equal(after["2014"],before["2014"]);
  assert.equal(after["2024"].filter((r,i)=>r!==before["2024"][i]).length,10);
  assert.deepEqual(restore(after),after);
});
test("same-name printings and prequalified versions are not overwritten",()=>{
  const mage=before["2024"].find(x=>x.n==="Mage"&&!x.src);
  const protectedRows=[{...mage,src:"mm-2025"},{...mage,ref:true},{...mage,recoveryId:"valid"},{...mage,hb:true},m("Mage")];
  assert.deepEqual(restore({"2024":protectedRows})["2024"],protectedRows);
});

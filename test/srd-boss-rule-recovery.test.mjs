import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {enrichSrdMonsters} from "../tools/srd-monster-descriptions.mjs";
import {restoreRevisedSrdAttacks} from "../tools/srd-attack-recovery.mjs";
import {restoreRevisedSrdBossRules as restore} from "../tools/srd-boss-rule-recovery.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const before=restoreRevisedSrdAttacks(enrichSrdMonsters(raw));
const after=restore(before);
const m=(name)=>after["2024"].find(row=>row.n===name&&!row.src);
const action=(name,heading,field="actions")=>m(name)[field].find(([n])=>n===heading)?.[1];
test("all 30 revised SRD legendary action budgets and 27 printed lair budgets are explicit",()=>{
  const legendary=after["2024"].filter(row=>!row.src&&row.legend?.length);
  assert.equal(legendary.length,30);
  assert.ok(legendary.every(row=>row.legN===3));
  assert.equal(legendary.filter(row=>row.legLair===4).length,27);
  const actual=Object.fromEntries(["Kraken","Lich","Mummy Lord","Sphinx of Lore","Sphinx of Valor","Vampire"].map(n=>[n,m(n).xpLair]));
  assert.deepEqual(actual,{Kraken:62000,Lich:41000,"Mummy Lord":15000,"Sphinx of Lore":8400,"Sphinx of Valor":20000,Vampire:11500});
  for(const n of ["Solar","Tarrasque","Unicorn"]) assert.equal(m(n).xpLair,undefined);
  assert.equal(after["2014"],before["2014"]);
  assert.equal(after["2024"].filter((row,i)=>row!==before["2024"][i]).length,9);
  assert.deepEqual(restore(after),after);
});
test("verified casting levels and vampire recharge/form restrictions preserve rule details",()=>{
  assert.match(action("Lich","Spellcasting"),/Fireball \(level 5 version\).*Lightning Bolt \(level 5 version\)/);
  assert.match(action("Mummy Lord","Spellcasting"),/Insect Plague \(level 7 version\)/);
  assert.match(action("Vampire","Bite (Bat or Vampire Form Only)"),/DC 17.*Vampire Spawn/);
  assert.match(action("Vampire","Multiattack (Vampire Form Only)"),/two Grave Strike attacks and uses Bite/);
  assert.match(action("Vampire","Charm (Recharge 5–6)","bonus"),/duration is 24 hours/);
  assert.equal(action("Vampire","Charm (Recharge after a Short or Long Rest)","bonus"),undefined);
  assert.deepEqual(m("Lich").reacts,before["2024"].find(row=>row.n==="Lich"&&!row.src).reacts);
});
test("same-name book, recovered, conflicting and unapproved rows are untouched",()=>{
  const lich=before["2024"].find(row=>row.n==="Lich"&&!row.src);
  const excluded=[{...lich,src:"mm-2025"},{...lich,ref:true},{...lich,recoveryId:"reviewed"},
    {...lich,hb:true},{...lich,legN:5},{...lich,cr:20},{...lich,legend:[]}];
  assert.deepEqual(restore({"2024":excluded})["2024"],excluded);
});

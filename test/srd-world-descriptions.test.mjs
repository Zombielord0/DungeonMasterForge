import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { enrichSrdMonsters } from "../tools/srd-monster-descriptions.mjs";
import { describeSrdWorldCreatures } from "../tools/srd-world-descriptions.mjs";

const raw = JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const data=enrichSrdMonsters(raw);
const described=describeSrdWorldCreatures(data);
const types=["elemental","construct","plant","celestial","ooze","aberration"];

test("all SRD rows in six target families have descriptions and preserve mechanics",()=>{
  for(const [ed,totals] of [["2014",[15,9,6,6,3,0]],["2024",[16,10,6,13,3,2]]]) {
    assert.deepEqual(types.map(t=>described[ed].filter((row,i)=>row.type===t&&row!==data[ed][i]).length),totals);
    for(const [i,x] of described[ed].entries()) {
      if (!x.src && !x.ref && types.includes(x.type))
        assert.ok(x.desc,`${ed}: ${x.n}`);
      const {desc,...rest}=x;
      const {desc:old,...base}=data[ed][i];
      assert.deepEqual(rest,base,x.n);
    }
  }
  assert.deepEqual(describeSrdWorldCreatures(described),described);
});

test("edition type changes and exact book references are not overwritten",()=>{
  const canonical=(ed,n)=>described[ed].find(x=>!x.src&&x.n===n);
  assert.equal(canonical("2014","Giant Eagle").type,"beast");
  assert.equal(canonical("2014","Giant Eagle").desc,undefined);
  assert.match(canonical("2024","Giant Eagle").desc,/rising current/);
  assert.equal(canonical("2014","Gorgon").desc,undefined);
  assert.match(canonical("2024","Gorgon").desc,/metal-plated construct/);
  const g=raw["2024"].find(x=>!x.src&&x.n==="Gorgon");
  const blocked=[{...g,src:"mm-2025"},{...g,ref:true},{...g,hb:true},{...g,recoveryId:"reviewed"},
    {...g,desc:"Already authored"},{...g,n:"Flying Sword"}];
  assert.deepEqual(describeSrdWorldCreatures({"2024":blocked})["2024"],blocked);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeSupplementalMonsters} from "../tools/supplemental-monster-descriptions.mjs";
import {applySupplementalMonsterErrata as apply} from "../tools/supplemental-monster-errata.mjs";
const load=n=>JSON.parse(readFileSync(new URL("../data/"+n+".json",import.meta.url),"utf8"));
const base=describeSupplementalMonsters(load("extra-monsters"));
const receipts=load("supplemental-monster-errata");

test("publisher errata changes 41 Creature Codex six Tome 2 and nine Tome 3 printings, only evidenced fields",()=>{
  const corrected=apply(base);
  const count={ccdx:0,tob2:0,tob3:0};
  for(const [i,row] of corrected.entries()){
    const old=base[i], proof=receipts[row.src]?.[row.n];
    if(!proof){assert.equal(row,old); continue;}
    count[row.src]++;
    const keys=[...new Set([...Object.keys(row),...Object.keys(old)])];
    assert.deepEqual(keys.filter(k=>JSON.stringify(row[k])!==JSON.stringify(old[k])).sort(),Object.keys(proof.edits).sort(),row.n);
    for(const [key,[before,after]] of Object.entries(proof.edits)){
      assert.deepEqual(old[key]??null,before,row.n);
      assert.deepEqual(row[key],after,row.n);
    }
    assert.ok(proof.pages.every(Number.isInteger),row.n);
    assert.equal(row.desc,old.desc,row.n);
    if(row.src!=="tob3"||row.n==="Chaos Creeper")assert.ok(row.desc?.length>100,row.n);
  }
  assert.deepEqual(count,{ccdx:41,tob2:6,tob3:9});
  assert.deepEqual(apply(corrected),corrected);
  const by=(src,n)=>corrected.find(r=>r.src===src&&r.n===n);
  const adult=by("ccdx","Adult Wasteland Dragon");
  const actions=Object.fromEntries(adult.actions);
  for(const key of ["Bite","Claw","Tail"])assert.match(actions[key],/\+14 to hit/);
  for(const key of ["Frightful Presence","Warped Energy Breath (Recharge 5–6)"])assert.match(actions[key],/DC 19/);
  assert.match(adult.legend.find(a=>a[0].startsWith("Wing Attack"))[1],/DC 18/);
  assert.equal(by("ccdx","Manastorm Golem").hd,"14d8+28");
  assert.equal(by("ccdx","Manastorm Golem").hp,91);
  assert.deepEqual(by("tob2","Arachnocrat").saves,["Dex +6","Int +5","Cha +7"]);
  assert.match(by("tob2","Shadow Boxer").traits.find(x=>x[0]==="Project Silhouette")[1],/until this turn ends/);
  assert.match(by("ccdx","Ancient Mandriano").actions.find(x=>x[0].startsWith("Call the Dead"))[1],/always obey/);
  assert.match(by("ccdx","Vampire Priestess").traits.find(x=>x[0]==="Spellcasting")[1],/protection from evil and good/);
  const nullicorn=by("tob3","Nullicorn");
  assert.ok(!nullicorn.actions.some(a=>a[0]==="Ripple of darkness"));
  assert.ok(nullicorn.actions.some(a=>a[0]==="Spread Blight (Recharge 5–6)"&&a[1].includes("DC 13 Constitution saving throw")));
  const ghost=by("tob3","Kobold, Ghost Hunter");
  assert.ok(!ghost.traits.some(a=>a[0]==="Flame Jet"));
  assert.ok(ghost.actions.some(a=>a[0]==="Flame Jet"&&a[1].includes("19 (4d6 + 5) fire damage")));
  assert.ok(ghost.actions.some(a=>a[0]==="Shortsword"&&a[1].includes("13 (3d8) radiant damage")));
  const fruit=by("tob3","Chaos Creeper").traits.find(a=>a[0]==="Wondrous Cornucopia")[1];
  assert.deepEqual([...fruit.matchAll(/^([1-8])\./gm)].map(m=>Number(m[1])),[1,2,3,4,5,6,7,8]);
});

test("do not patch edition-specific, homebrew, reference or changed source records",()=>{
  const original=base.find(r=>r.src==="ccdx"&&r.n==="Manastorm Golem");
  const guarded=[{...original,src:"tob2"},{...original,ed:"2014"},{...original,page:203},
    {...original,hb:true},{...original,ref:true},{...original,referenceSummary:"Reference"},
    {...original,recoveryId:"other"},{...original,ac:20},{...original,hd:"14d10+20"}];
  assert.deepEqual(apply(guarded),guarded);
});

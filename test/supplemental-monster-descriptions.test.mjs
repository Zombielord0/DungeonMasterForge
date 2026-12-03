import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeSupplementalMonsters as describe} from "../tools/supplemental-monster-descriptions.mjs";
const rows=JSON.parse(readFileSync(new URL("../data/extra-monsters.json",import.meta.url),"utf8"));
const source=JSON.parse(readFileSync(new URL("../data/black-flag-monster-descriptions.json",import.meta.url),"utf8"));

test("all 97 source-matched Black Flag shared printings gain only original descriptions",()=>{
  const output=describe(rows);
  const available=rows.filter(r=>r.src==="bfrd");
  const changed=output.filter((r,i)=>r.src==="bfrd"&&r!==rows[i]);
  assert.equal(available.length,97);
  assert.equal(changed.length,available.length);
  assert.deepEqual(changed.map(x=>x.n).sort(),available.map(x=>x.n).sort());
  assert.deepEqual(Object.keys(source).sort(),available.map(x=>x.n).sort());
  for(const [i,row] of output.entries()) if(row.src==="bfrd"&&row!==rows[i]) {
    const {desc,...statblock}=row;
    assert.ok(desc.length>75,row.n);
    assert.deepEqual(statblock,rows[i]);
    const version=source[row.n][4], printedPage=source[row.n][5];
    assert.equal(version,row.n==="Insatiable Brood"?"2024":"1.2");
    assert.ok(Number.isInteger(printedPage)&&printedPage>200,row.n);
  }
  assert.deepEqual(describe(output),output);
});
test("different source, edition, page, stat block or review status is untouched",()=>{
  const hag=rows.find(r=>r.src==="bfrd"&&r.n==="Ambush Hag");
  const excluded=[{...hag,src:"tob"},{...hag,ed:"2014"},{...hag,page:21},{...hag,hp:5},{...hag,traits:[]},
    {...hag,ref:true},{...hag,recoveryId:"trusted"},{...hag,hb:true},{...hag,desc:"Original description"}];
  assert.deepEqual(describe(excluded),excluded);
});


test("all 55 retained Tome of Beasts 2016 printings gain descriptions, and 2023 versions do not",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2016-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const eligible=rows.filter(row=>row.src==="tob");
  const changed=output.filter((row,i)=>row.src==="tob"&&row!==rows[i]);
  assert.equal(eligible.length,55);
  assert.equal(changed.length,55);
  assert.deepEqual(Object.keys(manifest).sort(),eligible.map(x=>x.n).sort());
  for(const [i,row] of output.entries()) {
    if(row.src==="tob-2023") assert.equal(row,rows[i]);
    if(row.src!=="tob") continue;
    const {desc,...statblock}=row;
    assert.ok(desc.length>120,row.n);
    assert.deepEqual(statblock,rows[i],row.n);
    assert.match(manifest[row.n][5],/^tob_/);
  }
  const worm=eligible.find(row=>row.n==="Adult Rime Worm");
  const excluded=[{...worm,src:"tob-2023"},{...worm,src:"bfrd"},{...worm,ed:"2014"},
    {...worm,recoveryId:"approved"},{...worm,ref:true},{...worm,cr:5},{...worm,type:"beast"}];
  assert.deepEqual(describe(excluded),excluded);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeSupplementalMonsters as describe} from "../tools/supplemental-monster-descriptions.mjs";
const rows=JSON.parse(readFileSync(new URL("../data/extra-monsters.json",import.meta.url),"utf8"));
test("seven source-matched Black Flag shared printings gain only original descriptions",()=>{
  const output=describe(rows);
  const changed=output.filter((r,i)=>r!==rows[i]);
  assert.deepEqual(changed.map(x=>x.n).sort(),
    ["Ambush Hag","Bloatblossom","Crimson Jelly","Hivebound","Lantern Hagfish","Scorch Drake","Wood Herald"]);
  for(const [i,row] of output.entries()) if(row!==rows[i]) {
    const {desc,...statblock}=row;
    assert.ok(desc.length>70,row.n);
    assert.deepEqual(statblock,rows[i]);
  }
  assert.deepEqual(describe(output),output);
});
test("different source, edition, page, stat block or review status is untouched",()=>{
  const hag=rows.find(r=>r.src==="bfrd"&&r.n==="Ambush Hag");
  const excluded=[{...hag,src:"tob"},{...hag,ed:"2014"},{...hag,page:21},{...hag,hp:5},{...hag,traits:[]},
    {...hag,ref:true},{...hag,recoveryId:"trusted"},{...hag,hb:true},{...hag,desc:"Original description"}];
  assert.deepEqual(describe(excluded),excluded);
});

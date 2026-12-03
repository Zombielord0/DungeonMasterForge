import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeSrdHumanoids as describe} from "../tools/srd-humanoid-descriptions.mjs";
const data=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const output=describe(data);
test("all canonical SRD humanoids have original lore without affecting stats or other sources",()=>{
  for(const [ed,total] of [["2014",42],["2024",26]]) {
    assert.equal(output[ed].filter((r,i)=>r!==data[ed][i]).length,total);
    for(const [i,r] of output[ed].entries()) {
      if (!r.src && !r.ref && r.type==="humanoid") assert.ok(r.desc?.trim(),r.n);
      const {desc,...rest}=r;
      const {desc:old,...source}=data[ed][i];
      assert.deepEqual(rest,source,r.n);
    }
  }
  assert.deepEqual(describe(output),output);
});
test("legacy humanoid and revised monstrosity are distinct printings",()=>{
  const pick=(ed,name)=>output[ed].find(x=>x.n===name&&!x.src);
  assert.match(pick("2014","Werewolf").desc,/humanoid shapeshifter/);
  assert.equal(pick("2024","Werewolf").desc,undefined);
  const guard=data["2014"].find(x=>x.n==="Guard"&&!x.src);
  const protectedRows=[{...guard,src:"mm-2025"},{...guard,hb:true},{...guard,ref:true},
    {...guard,recoveryId:"approved"},{...guard,desc:"Original description"}];
  assert.deepEqual(describe({"2014":protectedRows})["2014"],protectedRows);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {anchorLegacySrdMonsters as anchor} from "../tools/srd-legacy-monster-anchors.mjs";
const raw=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const out=anchor(raw);
const get=(d,n)=>out[d].find(x=>x.n===n&&!x.src);
test("317 exact legacy references receive source pages and only two known values change",()=>{
  assert.equal(out["2024"],raw["2024"]);
  const touched=out["2014"].filter((x,i)=>x!==raw["2014"][i]);
  assert.equal(touched.length,317);
  for(const [i,x] of out["2014"].entries()) if(x!==raw["2014"][i]) {
    const prev=raw["2014"][i],{srdRulesPage,...stats}=x;
    assert.match(srdRulesPage,/^\d+$/);
    if(x.n==="Chain Devil")assert.deepEqual(stats,{...prev,cr:8});
    else if(x.n==="Giant Elk")assert.deepEqual(stats,{...prev,ac:14});
    else assert.deepEqual(stats,prev);
  }
  assert.equal(get("2014","Chain Devil").srdRulesPage,"275");
  assert.equal(get("2014","Giant Elk").srdRulesPage,"375");
  assert.equal(get("2014","Giant Rat (Diseased)").srdRulesPage,undefined);
  assert.deepEqual(anchor(out),out);
});
test("only expected imported discrepancies are fixed; mismatched records fail closed",()=>{
  const chain=raw["2014"].find(x=>x.n==="Chain Devil"&&!x.src);
  const blocked=[{...chain,cr:16},{...chain,hp:12},{...chain,src:"mm-2014"},
    {...chain,ref:true},{...chain,recoveryId:"other"},{...chain,hb:true},{...chain,srdRulesPage:"999"}];
  assert.deepEqual(anchor({"2014":blocked})["2014"],blocked);
});

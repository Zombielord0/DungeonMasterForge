import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {enrichSrdMonsters} from "../tools/srd-monster-descriptions.mjs";
import {describeSrdFeyGiantDragonMonstrosities as describe} from "../tools/srd-fey-giant-dragon-descriptions.mjs";

const base=enrichSrdMonsters(JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8")));
const output=describe(base);
const types=["fey","giant","dragon","monstrosity"];

test("four remaining non-humanoid families gain descriptions without rule changes",()=>{
  for(const [ed,totals] of [["2014",[6,10,3,31]],["2024",[15,10,5,31]]]) {
    assert.deepEqual(types.map(t=>output[ed].filter((x,i)=>x.type===t&&x!==base[ed][i]).length),totals);
    for(const [i,x] of output[ed].entries()) {
      if (!x.src && !x.ref && types.includes(x.type))
        assert.ok(x.desc?.trim(), x.n);
      const {desc,...after}=x;
      const {desc:old,...before}=base[ed][i];
      assert.deepEqual(after,before,`${ed} ${x.n}`);
    }
  }
  assert.deepEqual(describe(output),output);
});

test("split printings and book and recovery rows retain independent descriptions",()=>{
  const p=(ed,n)=>output[ed].find(x=>x.n===n&&!x.src);
  assert.match(p("2014","Worg").desc,/wolf-like monster/);
  assert.match(p("2024","Worg").desc,/fey wolf/);
  assert.equal(p("2024","Gorgon").desc,undefined);
  assert.match(p("2014","Gorgon").desc,/bull-like monstrosity/);
  const w=base["2024"].find(x=>x.n==="Worg"&&!x.src);
  const excluded=[{...w,src:"mm-2025"},{...w,ref:true},{...w,hb:true},{...w,recoveryId:"approved"},
    {...w,desc:"Original user description"}];
  assert.deepEqual(describe({"2024":excluded})["2024"],excluded);
});

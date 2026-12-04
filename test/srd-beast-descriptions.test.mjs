import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeSrdBeasts } from "../tools/srd-beast-descriptions.mjs";

const catalog = JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const output = describeSrdBeasts(catalog);

test("all canonical SRD beast printings receive original descriptions, with their rules unchanged",()=>{
  for (const [edition,total] of [["2014",98],["2024",91]]) {
    const before = catalog[edition];
    const after = output[edition];
    assert.equal(after.filter((row,i)=>row!==before[i]).length,total);
    for(const [i,row] of after.entries()) {
      if(row===before[i]) continue;
      assert.ok(row.desc.trim().length>70,row.n);
      const {desc,...rest}=row;
      const {desc:ignored,...previous}=before[i];
      assert.deepEqual(rest,previous,row.n);
    }
  }
  assert.deepEqual(describeSrdBeasts(output),output);
});
test("same-name books, homebrew, already authored and recovery rows are untouched",()=>{
  const wolf = catalog["2024"].find(row=>row.n==="Wolf" && !row.src);
  const fixtures=[{...wolf,src:"mm-2025"},{...wolf,hb:true},{...wolf,desc:"A prior author's lore."},
    {...wolf,recoveryId:"verified"} ,{...wolf,monsterContentStatus:"reference_only"}];
  assert.deepEqual(describeSrdBeasts({"2024":fixtures})["2024"],fixtures);
});
test("renamed creatures and distinct legacy variants keep independent record identities",()=>{
  const block=(ed,name)=>output[ed].find(row=>row.n===name&&!row.src);
  for(const [legacy,revised] of [["Sea Horse","Seahorse"],["Giant Sea Horse","Giant Seahorse"],
        ["Poisonous Snake","Venomous Snake"],["Swarm of Quippers","Swarm of Piranhas"]]) {
    assert.ok(block("2014",legacy).desc);
    assert.ok(block("2024",revised).desc);
    assert.notEqual(block("2014",legacy).desc,block("2024",revised).desc);
  }
  assert.match(block("2014","Giant Rat (Diseased)").desc,/disease/);
  assert.doesNotMatch(block("2014","Giant Rat").desc,/disease/);
});

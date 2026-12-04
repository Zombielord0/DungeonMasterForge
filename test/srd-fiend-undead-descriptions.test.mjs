import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { enrichSrdMonsters } from "../tools/srd-monster-descriptions.mjs";
import { describeSrdFiendsAndUndead } from "../tools/srd-fiend-undead-descriptions.mjs";

const raw = JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const catalog=enrichSrdMonsters(raw);
const output=describeSrdFiendsAndUndead(catalog);

test("all emitted canonical SRD fiends and undead have descriptions without mechanical changes",()=>{
  for(const [edition,fiends,undead] of [["2014",22,18],["2024",28,19]]) {
    const before=catalog[edition], after=output[edition];
    assert.equal(after.filter((row,i)=>row!==before[i] && row.type==="fiend").length,fiends);
    assert.equal(after.filter((row,i)=>row!==before[i] && row.type==="undead").length,undead);
    for(const [i,row] of after.entries()) {
      if (row!==before[i]) {
        const {desc,...rest}=row;
        const {desc:old,...previous}=before[i];
        assert.ok(desc.length>75, row.n);
        assert.deepEqual(rest,previous,row.n);
      }
      if (!row.src && !row.ref && ["fiend","undead"].includes(row.type))
        assert.ok(row.desc?.trim(),`${edition} ${row.n}`);
    }
  }
  assert.deepEqual(describeSrdFiendsAndUndead(output),output);
});

test("source-specific, unpublished and wrong-edition rows are not filled",()=>{
  const vampire=raw["2024"].find(row=>row.n==="Vampire" && !row.src);
  const fixtures=[
    {...vampire,src:"mm-2025"}, {...vampire,hb:true}, {...vampire,pending:true,pend:true},
    {...vampire,desc:"Prior original lore"}, {...vampire,recoveryId:"reviewed"},
    {...vampire,referenceSummary:true}, {...vampire,monsterContentStatus:"reference_only"},
    {...vampire,n:"Succubus/Incubus",type:"fiend"}, {...vampire,type:"humanoid"},
  ];
  assert.deepEqual(describeSrdFiendsAndUndead({"2024":fixtures})["2024"],fixtures);
});

test("legacy and revised printings keep their own identity and role",()=>{
  const get=(edition,name)=>output[edition].find(row=>!row.src && row.n===name);
  assert.match(get("2014","Succubus/Incubus").desc,/bond at a distance/);
  assert.match(get("2024","Incubus").desc,/sleep/);
  assert.match(get("2024","Succubus").desc,/embrace/);
  assert.equal(get("2014","Sahuagin").desc,undefined);
  assert.match(get("2024","Sahuagin Warrior").desc,/sharks/);
  for (const edition of ["2014","2024"]) {
    assert.match(get(edition,"Lich").desc,/vessel/);
    assert.match(get(edition,"Ghost").desc,/pass through/);
  }
});

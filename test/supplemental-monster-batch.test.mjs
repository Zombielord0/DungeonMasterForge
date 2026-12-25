import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {appendSupplementalMonsterBatch,readSupplementalMonsterBatch,screenSupplementalMonsters} from "../tools/supplemental-monster-batch.mjs";
import {standInPool} from "../tools/ref-standins.mjs";
const core = {"2014": [], "2024": []};
const books = {demo:{name:"Book of Samples"}, other:{name:"Another Book"}, "mm-2014":{name:"Monster Manual (2014)"}};
const details = Object.entries({
  Size:"Medium", "Creature type":"beast", "Challenge rating":"1",
  "Armor class":"12", "Hit points":"18", "Hit dice":"4d8", Speed:"walk 30 ft.",
  "Ability scores":"STR 12 · DEX 14 · CON 10 · INT 5 · WIS 9 · CHA 7",
  "Passive Perception":"9", Actions:"Bite, Charge 5", "Bonus actions":"Sneak"
});
const ref = (src="demo",name="Sample beast",page=42,ed="2014")=>({kind:"Monster",name,src,page,ed,details});
const raw = (name="Sample beast",code="DEMO",source=books.demo.name,page=42,rules="2014")=>({
  kind:"monster", name:`${name} (${code})`, source_code: code, source, page, rules,
  stat_block:`Medium beast, unaligned
Armor Class 12
Hit Points 18 (4d8)
Speed 30 ft.
STR 12 (+1) DEX 14 (+2) CON 10 (+0) INT 5 (-3) WIS 9 (-1) CHA 7 (-2)
Senses passive Perception 9
Languages —
Challenge 1
Source. ${source}, page ${page}.
Actions
Bite. Melee Weapon Attack: +4 to hit. Hit: 5 (1d6 + 2) piercing damage.
Charge (Recharge 5–6). The beast moves 10 feet.
Bonus Actions
Sneak. The beast takes the Hide action.`
});
test("the whole supported printing is retained, with precise source identity",()=>{
  const sourceRefs=[ref(),ref("other",undefined,64)];
  const batch=screenSupplementalMonsters([raw(),raw(undefined,"OTHER",books.other.name,64)],core,[],sourceRefs,books);
  const out=appendSupplementalMonsterBatch([],core,batch.accepted,books,sourceRefs,{demo:{"Sample beast":"An independently recorded overview."}});
  assert.deepEqual(out.map(x=>[x.n,x.src,x.page]),[["Sample beast","demo",42],["Sample beast","other",64]]);
  assert.deepEqual(out[0].scores,[12,14,10,5,9,7]); assert.equal(out[0].init,2);
  assert.equal(out[0].actions[1][0],"Charge (Recharge 5–6)");
  assert.deepEqual(out[0].bonus,[["Sneak","The beast takes the Hide action."]]);
  assert.equal(out[0].desc,"An independently recorded overview.");
  assert.equal(out[0].archiveMonster,true);
  assert.deepEqual(standInPool([],out),[],"archive books are not free stand-ins");
});
test("holds malformed mechanics, exact page conflicts and private rules exclusions",()=>{
  const r=raw();
  const rows=[{...r,stat_block:r.stat_block.replace("Challenge 1","Challenge ")},raw("Page clash",undefined,undefined,43),
    raw(undefined,"MM",books["mm-2014"].name),raw("No locator",undefined,undefined,null),
    {...raw("Caster"),stat_block:r.stat_block.replace("Sneak. The beast takes the Hide action.","Spellcasting. The beast casts a spell.")}];
  const result=screenSupplementalMonsters(rows,core,[],[ref(),ref("demo","Page clash"),ref("mm-2014"),ref("demo","Caster")],books);
  assert.equal(result.accepted.length,0);
  assert.deepEqual(result.held,{"challenge-or-initiative":1,"catalog-page-conflict":1,"source-reference-only":1,
    "missing-page":1,"external-dependency-or-dynamic":1});
});
test("refuses same-printing playable replacement, numerical conflict and digest tampering",()=>{
  const r=raw();
  const good=screenSupplementalMonsters([r],core,[],[ref()],books).accepted;
  assert.equal(good.length,1);
  assert.throws(()=>appendSupplementalMonsterBatch([],core,[{...good[0],page:43}],books,[ref()]),/catalog-page-conflict/);
  assert.throws(()=>appendSupplementalMonsterBatch([],core,[{...good[0],statBlock:r.stat_block+" changed"}],books,[ref()]),/invalid provenance/);
  const n=ref(); n.details=details.map(x=>x[0]==="Hit points"?["Hit points","22"]:x);
  assert.throws(()=>appendSupplementalMonsterBatch([],core,good,books,[n]),/catalog-conflict-hit-points/);
  const existing={ n:r.name.slice(0,-7), ed:"2014", src:"demo", page:42};
  assert.throws(()=>appendSupplementalMonsterBatch([existing],core,good,books,[ref()]),/existing-playable/);
  assert.equal(screenSupplementalMonsters([r,r],core,[],[ref()],books).held["duplicate-archive-printing"],2);
});
test("all checked-in archive printings bind unambiguously to legacy book and page",()=>{
  const data=x=>JSON.parse(readFileSync(new URL("../data/"+x+".json",import.meta.url)));
  const existingCore=data("monsters"), refs=data("book-references"), existing=data("extra-monsters"), sources=data("extra-books").books;
  const batch=readSupplementalMonsterBatch(file=>readFileSync(new URL("../"+file,import.meta.url),"utf8"));
  const out=appendSupplementalMonsterBatch(existing,existingCore,batch,sources,refs,data("reference-monster-notes"));
  assert.deepEqual(out.slice(0,existing.length),existing);
  assert.equal(out.length,existing.length+batch.length);
  assert.equal(batch.length,441);
  assert.ok(out.slice(existing.length).every(m=>m.ed==="2014" && m.src!=="mm-2014" && m.full && m.manualEffects && m.actions.length));
  assert.deepEqual(out.filter(m=>m.archiveMonster && m.n==="Aurochs").map(m=>m.page),[71,207]);
});

test("shard inventory cannot escape its archive folder or drop records silently",()=>{
  for (const [index,shard,match] of [
    [{version:1,count:1,shards:["../private.json"]},[],/invalid shard index/],
    [{version:1,count:2,shards:["01.json"]},[{n:"One"}],/count mismatch/],
    [{version:1,count:1,shards:["01.json"]},{n:"Not an array"},/invalid shard/]
  ]) assert.throws(()=>readSupplementalMonsterBatch(file=>JSON.stringify(file.endsWith("index.json")?index:shard)),match);
});

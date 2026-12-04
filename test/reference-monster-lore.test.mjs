import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeExactReferenceMonsters as describe} from "../tools/reference-monster-lore.mjs";
import {annotateMonsterContent} from "../tools/monster-content-metadata.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../data/"+n+".json",import.meta.url),"utf8"));
const rows=read("monsters");
const manifest=read("reference-monster-lore");
const books=read("extra-books").books;

test("all 417 exact private-book matches get original descriptions only; every row stays reference-only",()=>{
  const output=describe(rows);
  assert.equal(output["2014"],rows["2014"]);
  const got={};
  for(const [i,row] of output["2024"].entries()){
    const prior=rows["2024"][i];
    if(row===prior) continue;
    const {desc,...unchanged}=row;
    assert.deepEqual(unchanged,prior,row.n);
    assert.ok(desc.length>95,row.n);
    const after=annotateMonsterContent([row],"2024",books)[0];
    assert.equal(after.monsterContentStatus,"reference_only",row.n);
    assert.equal(books[row.src].lic,"reference");
    const receipt=manifest[row.src][row.n];
    assert.deepEqual(receipt.slice(0,5),[row.page??null,row.type,row.cr,row.ac,row.hp],row.n);
    assert.equal(receipt[6],desc);
    got[row.src]=(got[row.src]||0)+1;
  }
  assert.deepEqual(got,{au:19,deadfall:6,aif:40,lfl:8,rthw:66,wthc:13,wow:84,"mm-2025":158,efota:23});
  assert.equal(Object.values(got).reduce((n,v)=>n+v,0),417);
  assert.deepEqual(describe(output),output);
});

test("source or edition mismatch and stat, feature, page, duplicate, or homebrew mismatch preserves prior text",()=>{
  const base=rows["2024"].find(r=>r.src==="deadfall"&&r.n==="Abveku");
  const guards=[{...base,src:"rthw"},{...base,page:1},{...base,ed:"2014"},
    {...base,cr:0},{...base,ac:11},{...base,hp:2},{...base,type:"undead"},
    {...base,recoveryId:"approved"},{...base,desc:"Existing lore"},{...base,hb:true},
    {...base,traits:[],actions:[],legend:[],bonus:[],reacts:[]}];
  assert.deepEqual(describe({"2024":guards})["2024"],guards);
  assert.deepEqual(describe({"2014":[base]})["2014"],[base]);
  assert.deepEqual(describe({"2024":[base,{...base}]})["2024"],[base,base]);
  const rat=rows["2024"].find(r=>r.src==="wthc"&&r.n==="Corrupted Rat");
  assert.match(describe({"2024":[rat]})["2024"][0].desc,/successful strike/);
  assert.deepEqual(describe({"2024":[{...rat,page:3}]})["2024"],[{...rat,page:3}]);
  const stirges=rows["2024"].find(r=>r.src==="mm-2025"&&r.n==="Swarm of Stirges");
  assert.match(describe({"2024":[stirges]})["2024"][0].desc,/crowd on the wing/);
  const stillUnverified=rows["2024"].filter(r=>[
    "Psychic Gray Ooze","Sivis Scribe","Vulkoori Stingblade","Domestic Wonder","Flying Wonder","Swarm of Gremishkas"
  ].includes(r.n)||r.src==="hotb");
  assert.equal(stillUnverified.length,17);
  assert.deepEqual(describe({"2024":stillUnverified})["2024"],stillUnverified);
});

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


test("all 55 retained Tome of Beasts 2016 printings gain descriptions and exclude 2023 homonyms",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2016-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const eligible=rows.filter(row=>row.src==="tob");
  const changed=output.filter((row,i)=>row.src==="tob"&&row!==rows[i]);
  assert.equal(eligible.length,55);
  assert.equal(changed.length,55);
  assert.deepEqual(Object.keys(manifest).sort(),eligible.map(x=>x.n).sort());
  for(const [i,row] of output.entries()) {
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


test("all 408 Tome of Beasts 2023 printings gain source-matched original descriptions",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2023-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const changed=output.filter((row,i)=>row.src==="tob-2023"&&row!==rows[i]);
  const kinds={beast:32,elemental:13,ooze:6,construct:34,dragon:42,giant:11,plant:15,celestial:13,aberration:20,monstrosity:38,fey:52,fiend:33,humanoid:51,undead:48};
  assert.equal(changed.length,408);
  assert.equal(new Set(changed.map(row=>row.desc)).size,408);
  assert.equal(new Set(Object.values(manifest).map(row=>row[5])).size,408);
  assert.deepEqual(changed.map(x=>x.n).sort(),Object.keys(manifest).sort());
  for(const [type,total] of Object.entries(kinds)) assert.equal(changed.filter(row=>row.type===type).length,total);
  for(const [i,row] of output.entries()) {
    if(row.src!=="tob-2023"||row===rows[i])continue;
    const {desc,...fields}=row;
    assert.deepEqual(fields,rows[i]);
    assert.match(manifest[row.n][5],/^tob-2023_/);
    assert.ok(desc.length>100,row.n);
  }
  const rime=rows.find(x=>x.src==="tob-2023"&&x.n==="Rime Worm");
  const protectedRows=[{...rime,src:"tob"},{...rime,ed:"2014"},{...rime,src:"bfrd"},{...rime,recoveryId:"approved"},{...rime,ref:true},{...rime,hp:0}];
  assert.deepEqual(describe(protectedRows),protectedRows);
});

test("Tome of Beasts 2 descriptions cover all 383 retained shared printings without changing rules",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const eligible=rows.filter(r=>r.src==="tob2");
  const changed=output.filter((r,i)=>r.src==="tob2"&&r!==rows[i]);
  assert.equal(eligible.length,383);
  assert.equal(changed.length,383);
  assert.deepEqual(changed.map(r=>r.n).sort(),eligible.map(r=>r.n).sort());
  assert.deepEqual(changed.map(x=>x.n).sort(),Object.keys(manifest).sort());
  const families={construct:29,dragon:20,plant:19,elemental:13,celestial:13,ooze:12,giant:10,beast:40,humanoid:22,fiend:22,aberration:43,fey:37,undead:47,monstrosity:56};
  for(const [kind,count] of Object.entries(families)) assert.equal(changed.filter(x=>x.type===kind).length,count);
  assert.equal(new Set(changed.map(r=>r.desc)).size,changed.length);
  assert.equal(new Set(changed.map(r=>manifest[r.n][5])).size,changed.length);
  for(const [i,row] of output.entries()) {
    if(row.src!=="tob2"||row===rows[i])continue;
    const {desc,...other}=row;
    assert.deepEqual(other,rows[i],row.n);
    assert.match(manifest[row.n][5],/^tob2_/);
    assert.ok(desc.length>100,row.n);
  }
  const tar=eligible.find(x=>x.n==="Tar Ooze");
  const protectedRows=[{...tar,src:"tob"},{...tar,src:"tob-2023"},{...tar,ed:"2014"},
    {...tar,page:21},{...tar,ref:true},{...tar,hb:true},{...tar,hp:0},
    {...tar,desc:"Existing description"}, {...tar,traits:[],actions:[],bonus:[],reacts:[],legend:[]}];
  assert.deepEqual(describe(protectedRows),protectedRows);
});

test("Creature Codex descriptions cover all 356 retained printings in source-matched shared printings",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/creature-codex-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const eligible=rows.filter(row=>row.src==="ccdx");
  const changed=output.filter((row,i)=>row.src==="ccdx"&&row!==rows[i]);
  assert.equal(eligible.length,356);
  assert.equal(changed.length,356);
  assert.deepEqual(changed.map(x=>x.n).sort(),eligible.map(x=>x.n).sort());
  assert.deepEqual(changed.map(x=>x.n).sort(),Object.keys(manifest).sort());
  for(const [kind,count] of Object.entries({beast:21,dragon:23,giant:11,ooze:11,celestial:20,elemental:11,fey:17,plant:13,construct:35,aberration:24,humanoid:56,monstrosity:46,undead:44,fiend:24})) {
    assert.equal(changed.filter(x=>x.type===kind).length,count);
  }
  assert.equal(new Set(changed.map(r=>r.desc)).size,changed.length);
  assert.equal(new Set(changed.map(r=>manifest[r.n][5])).size,changed.length);
  for(const [i,row] of output.entries()) {
    if(row.src!=="ccdx"||row===rows[i])continue;
    const {desc,...other}=row;
    assert.deepEqual(other,rows[i],row.n);
    assert.match(manifest[row.n][5],/^ccdx_/);
    assert.ok(desc.length>100,row.n);
  }
  const spider=eligible.find(x=>x.n==="Crypt Spider");
  const protectedRows=[{...spider,src:"tob2"},{...spider,ed:"2014"},
    {...spider,page:2},{...spider,ref:true},{...spider,hb:true},{...spider,hp:0},
    {...spider,desc:"Existing description"}, {...spider,traits:[],actions:[],bonus:[],reacts:[],legend:[]}];
  assert.deepEqual(describe(protectedRows),protectedRows);
});

test("Tome of Beasts 3 matches all 396 exact printings, with explicit receipts for v1 action fallbacks",()=>{
  const manifest=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-3-descriptions.json",import.meta.url),"utf8"));
  const output=describe(rows);
  const eligible=rows.filter(r=>r.src==="tob3");
  const changed=output.filter((r,i)=>r.src==="tob3"&&r!==rows[i]);
  assert.equal(eligible.length,396);
  assert.equal(changed.length,396);
  assert.deepEqual(changed.map(x=>x.n).sort(),Object.keys(manifest).sort());
  for(const [kind,count] of Object.entries({plant:26,giant:23,celestial:19,ooze:17,beast:42,dragon:21,construct:29,elemental:27,humanoid:43,monstrosity:42,fey:31,fiend:28,aberration:26,undead:22}))assert.equal(changed.filter(x=>x.type===kind).length,count);
  assert.deepEqual(Object.entries(manifest).filter(([,m])=>m[7]).map(([n,m])=>[n,m[7]]),[
    ["Doom Creeper","doom-creeper"],["Dragon, Prismatic Wyrmling","dragon-prismatic-wyrmling"],["Dragon, Prismatic Young","dragon-prismatic-young"],["Giant, Firestorm","giant-firestorm"],["Giant, Shire","giant-shire"],["Npc: Merchant Captain","npc:-merchant-captain"]
  ]);
  assert.equal(new Set(changed.map(row=>row.desc)).size,changed.length);
  for(const [i,row] of output.entries()){
    if(row.src!=="tob3"||row===rows[i])continue;
    const {desc,...base}=row;
    assert.deepEqual(base,rows[i],row.n);
    assert.match(manifest[row.n][5],/^tob3_/);
    assert.ok(desc.length>100,row.n);
  }
  const giant=eligible.find(r=>r.n==="Giant, Shire");
  const guarded=[{...giant,src:"tob2"},{...giant,ed:"2024"},{...giant,hb:true},{...giant,ref:true},{...giant,desc:"Existing"},{...giant,hp:0},{...giant,actions:[]}];
  assert.deepEqual(describe(guarded),guarded);
});

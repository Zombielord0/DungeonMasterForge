import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const context=vm.createContext({document:{addEventListener(){}}});
vm.runInContext(readFileSync(new URL("../src/app/10a-dynamic-monsters.js",import.meta.url),"utf8"),context);
const {dynamicMonsterReference:contract,dynamicMonsterStats:stats}=context;
const ref=(src,page,name,ed="2014")=>({kind:"Monster",src,page,name,ed});
const get=(src,page,name,inputs)=>JSON.parse(JSON.stringify(stats(contract(ref(src,page,name)),inputs)));
test("each of the 20 catalog references has an exact formula identity",()=>{
 const rows=JSON.parse(readFileSync(new URL("../data/book-references.json",import.meta.url),"utf8"));
 const matches=rows.filter(r=>contract(r));
 assert.equal(matches.length,20);
 assert.equal(new Set(matches.map(r=>JSON.stringify([r.src,r.page,r.name]))).size,20);
 for(const r of matches){assert.equal(contract({...r,ed:"2024"}),null);assert.equal(contract({...r,page:r.page+100}),null);}
});
test("spell scaling handles minimum level, upcasting and explicit forms",()=>{
 assert.deepEqual(get("tce",109,"Aberrant Spirit",{spellLevel:4}),{ac:15,hp:40,hd:null});
 assert.deepEqual(get("tce",109,"Aberrant Spirit",{spellLevel:7}),{ac:18,hp:70,hd:null});
 assert.deepEqual(get("tce",109,"Bestial Spirit",{spellLevel:4,variant:"Air"}),{ac:15,hp:30,hd:null});
 assert.deepEqual(get("tce",109,"Bestial Spirit",{spellLevel:4,variant:"Water"}),{ac:15,hp:40,hd:null});
 assert.deepEqual(get("tce",110,"Celestial Spirit",{spellLevel:5,variant:"Defender"}),{ac:18,hp:40,hd:null});
 assert.deepEqual(get("ftd",21,"Draconic Spirit",{spellLevel:7}),{ac:21,hp:70,hd:"7d10"});
 assert.deepEqual(get("tce",112,"Fiendish Spirit",{spellLevel:8,variant:"Yugoloth"}),{ac:20,hp:90,hd:null});
 assert.deepEqual(get("tce",114,"Undead Spirit",{spellLevel:6,variant:"Skeletal"}),{ac:17,hp:50,hd:null});
 assert.equal(get("tce",109,"Bestial Spirit",{spellLevel:2}),null);
 assert.equal(get("tce",109,"Aberrant Spirit",{spellLevel:3}),null);
 assert.equal(get("tce",109,"Aberrant Spirit",{spellLevel:10}),null);
 assert.equal(get("tce",109,"Aberrant Spirit",{spellLevel:"4"}),null);
});
test("companion formulas use class level and require relevant modifiers",()=>{
 assert.deepEqual(get("tce",61,"Beast of the Land",{classLevel:6,pb:3}),{ac:16,hp:35,hd:"6d8"});
 assert.deepEqual(get("tce",61,"Beast of the Sky",{classLevel:6,pb:3}),{ac:16,hp:28,hd:"6d6"});
 assert.deepEqual(get("ftd",15,"Drake Companion",{classLevel:9,pb:4}),{ac:18,hp:50,hd:"9d10"});
 assert.deepEqual(get("tce",29,"Dancing Item",{classLevel:6}),{ac:16,hp:40,hd:null});
 assert.deepEqual(get("tce",22,"Homunculus Servant",{classLevel:6,intMod:4}),{ac:13,hp:11,hd:"6d4"});
 assert.deepEqual(get("erlw",61,"Steel Defender",{classLevel:6,intMod:4}),{ac:15,hp:36,hd:"6d8"});
 assert.deepEqual(get("tce",40,"Wildfire Spirit",{classLevel:6}),{ac:13,hp:35,hd:null});
 assert.equal(get("tce",61,"Beast of the Land",{classLevel:6}),null);
 assert.equal(get("tce",22,"Homunculus Servant",{classLevel:1,intMod:-5}),null);
 assert.equal(get("tce",29,"Dancing Item",{classLevel:21}),null);
 assert.equal(contract(ref("tce",61,"Steel Defender")),null);
});

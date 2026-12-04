import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {anchorRevisedSrdMonsterNumericTables as anchor} from "../tools/srd-revised-monster-numeric-anchors.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../data/"+n+".json",import.meta.url),"utf8"));
const raw=read("monsters");
const receipts=read("srd-5.2.1-monster-numeric-anchors");

test("331 exact revised SRD numeric tables gain page receipts; only three printed numeric discrepancies change",()=>{
 const result=anchor(raw);
 assert.equal(result["2014"],raw["2014"]);
 const got=[];
 let n=0;
 for(const [i,row] of result["2024"].entries()){
   const prior=raw["2024"][i];
   if(prior.src){assert.equal(row,prior);continue;}
   const {srdRulesPage,...other}=row;
   assert.equal(srdRulesPage,String(receipts[row.n][0]),row.n);
   const allowed=row.n==="Octopus"?{...prior,scores:[4,15,11,3,10,4]}:
     row.n==="Mastiff"?{...prior,saves:["Wis +3"]}:
     row.n==="Swarm of Rats"?{...prior,saves:["Dex +2"]}:prior;
   assert.deepEqual(other,allowed,row.n);
   if(allowed!==prior)got.push(row.n);
   n++;
 }
 assert.equal(n,331);
 assert.deepEqual(got.sort(),["Mastiff","Octopus","Swarm of Rats"]);
});

test("preserve a known equivalent page, refuse mismatched sources and do not guess the Young White Dragon's unsigned INT save",()=>{
 const row=raw["2024"].find(r=>!r.src&&r.n==="Young White Dragon");
 const r=anchor({"2024":[row]})["2024"][0];
 assert.equal(r.srdRulesPage,"340");
 assert.deepEqual(r.saves,row.saves);
 const bad=[{...row,src:"mm-2025"},{...row,ed:"2014"},{...row,ref:true},{...row,srdRulesPage:"99"},
   {...row,hp:99},{...row,init:1},{...row,saves:["Int +2"]}];
 assert.deepEqual(anchor({"2024":bad})["2024"],bad);
});

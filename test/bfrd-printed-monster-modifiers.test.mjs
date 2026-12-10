import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {addBlackFlagPrintedStats as add} from "../tools/supplemental-monster-descriptions.mjs";
import {monsterContentAudit} from "../tools/monster-content-audit.mjs";
const rows=JSON.parse(readFileSync(new URL("../data/extra-monsters.json",import.meta.url),"utf8"));
test("97 exact Black Flag printings expose native modifiers and flat HP without changing compatibility stats",()=>{
 const result=add(rows);
 const changed=result.filter((r,i)=>r!==rows[i]);
 assert.equal(changed.length,97);
 for(const [i,row] of result.entries())if(row!==rows[i]){
   const {bfrdPrintedStats,...unchanged}=row;
   assert.deepEqual(unchanged,rows[i],row.n);
   assert.equal(row.src,"bfrd");
   assert.equal(bfrdPrintedStats.flatHp,true);
   assert.equal(bfrdPrintedStats.version,row.n==="Insatiable Brood"?"2024":"1.2");
   assert.ok(bfrdPrintedStats.page>200);
   assert.deepEqual(bfrdPrintedStats.modifiers,row.scores.map(s=>Math.floor((s-10)/2)),row.n);
 }
 const h=changed.find(r=>r.n==="Hinn");
 assert.equal(h.scores[2],32);
 assert.deepEqual(h.bfrdPrintedStats,{modifiers:[6,1,11,2,7,8],flatHp:true,version:"1.2",page:319});
 const audit=monsterContentAudit({"extra-monsters":[h]});
 for(const row of audit.rows){
   assert.doesNotMatch(row.flags.join(","),/invalid_scores|missing_or_placeholder_hd/);
   assert.equal(row.mechanicalStatus,"unverified");
 }
});
test("an alternate edition, name, attack, source, altered score, or existing hit dice cannot borrow the native receipt",()=>{
 const o=rows.find(r=>r.src==="bfrd"&&r.n==="Hinn");
 const guarded=[{...o,src:"ccdx"},{...o,n:"Variant Hinn"},{...o,ed:"2024"},{...o,ref:true},{...o,hb:true},
   {...o,hd:"12d10+42"},{...o,scores:[22,12,18,14,24,26]},{...o,traits:[],actions:[],bonus:[],reacts:[],legend:[]}];
 assert.deepEqual(add(guarded),guarded);
});

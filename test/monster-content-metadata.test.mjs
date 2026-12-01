import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {annotateMonsterContent} from "../tools/monster-content-metadata.mjs";
import {monsterContentAudit} from "../tools/monster-content-audit.mjs";
const data=JSON.parse(readFileSync(new URL("../data/monsters.json",import.meta.url),"utf8"));
const books=JSON.parse(readFileSync(new URL("../data/extra-books.json",import.meta.url),"utf8")).books;
test("verified actionless SRD records retain exact printing and zero XP",()=>{
 const catalogs=Object.fromEntries(Object.entries(data).map(([ed,rows])=>[ed,annotateMonsterContent(rows,ed,books)]));
 const expected={"2014":[["Frog",372],["Sea Horse",389]],"2024":[["Giant Fly",222],["Shrieker Fungus",286]]};
 for(const [ed,entries] of Object.entries(expected))for(const [name,page] of entries){
  const row=catalogs[ed].find(r=>r.n===name&&!r.src);
  assert.equal(row.xp,0);assert.equal(row.noPrintedActions.page,page);assert.deepEqual(row.actions,[]);
 }
 const report=monsterContentAudit({monsters:catalogs});
 assert.equal(report.rows.filter(r=>r.noPrintedActions).length,4);
 assert.ok(report.rows.filter(r=>r.noPrintedActions).every(r=>!r.flags.includes("no_actions_review")&&r.mechanicalStatus==="unverified"));
});
test("reference-only books remain distinct from open and approved rows",()=>{
 const rows=[{n:"Example",src:"mm-2025"},{n:"Open",src:"bfrd"},{n:"Recovered",src:"mm-2025",recoveryId:"approved"},{n:"Pending",src:"bfrd",pend:true}];
 const result=annotateMonsterContent(rows,"2024",books);
 assert.deepEqual(result.map(r=>r.monsterContentStatus),["reference_only",undefined,undefined,"reference_only"]);
 assert.equal(rows[0].monsterContentStatus,undefined);
});
test("zero-XP exception does not transfer to homonyms, other editions or altered actions",()=>{
 const frog=data["2014"].find(r=>r.n==="Frog");
 const rows=annotateMonsterContent([{...frog,src:"bfrd"},{...frog,actions:[["Attack","Fixture"]]},{...frog,hp:2}],"2014",books);
 assert.ok(rows.every(r=>r.xp===undefined&&r.noPrintedActions===undefined));
 assert.equal(annotateMonsterContent([frog],"2024",books)[0].xp,undefined);
});

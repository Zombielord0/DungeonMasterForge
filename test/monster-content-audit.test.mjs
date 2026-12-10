import test from "node:test";
import assert from "node:assert/strict";
import { monsterContentAudit } from "../tools/monster-content-audit.mjs";

const creature = { n:"Fixture beast",src:"fixture",page:7,type:"beast",size:"small",al:"unaligned",speed:"30 ft.",hd:"2d6",senses:"Passive Perception 10",lang:"None",ac:12,hp:7,cr:0.25,init:2,scores:[10,14,10,2,10,2],traits:[],actions:[["Bite","Deals 3 piercing damage."]] };
test("audit counts runtime editions without certifying any record",()=>{
  const report=monsterContentAudit({monsters:{"2014":[creature],"2024":[]}, "extra-monsters":[{...creature,n:"Shared beast"}]});
  assert.equal(report.counts["2014"].total,2);
  assert.equal(report.counts["2024"].total,1);
  assert.equal(report.counts["2024"].flags.shared_legacy_edition_review,1);
  assert.ok(report.rows.every(r=>r.mechanicalStatus==="unverified"));
  assert.ok(!JSON.stringify(report).includes("Deals 3 piercing damage."));
});
test("audit flags malformed mechanics, duplicate identities and no-action review",()=>{
  const broken={...creature,hd:"",hp:"10 + spell level",scores:[10],actions:[],legend:[["Test","See page 7."]],ref:true};
  const report=monsterContentAudit({monsters:{"2014":[broken,broken],"2024":[{...creature,init:null}]}});
  for(const key of ["missing_or_placeholder_hd","invalid_or_dynamic_hp","invalid_scores","no_actions_review","incomplete_legend","reference_or_unapproved","duplicate_printing_identity"]) assert.equal(report.counts["2014"].flags[key],2,key);
  assert.equal(report.counts["2024"].flags.missing_revised_initiative,1);
});
test("audit reconciles exact source, edition and page and identifies dynamic reference formulas",()=>{
  const refs=[{kind:"Monster",name:creature.n,src:"fixture",page:7},{kind:"Monster",name:creature.n,src:"fixture",page:8},{kind:"Monster",name:creature.n,src:"other",page:7},{kind:"Monster",name:"Summon",src:"fixture",details:[["Hit points","10 + your spell level"]]},{kind:"Monster",name:creature.n,src:"fixture",page:7,ed:"2024"}];
  const report=monsterContentAudit({monsters:{"2014":[creature],"2024":[]},"book-references":refs});
  assert.deepEqual(report.referenceCounts,{same_printing_candidate:1,source_page_review:1,missing_exact_source:3});
  assert.equal(report.dynamicFormulaReferences,1);
  assert.equal(report.references[3].dynamicFormulaReview,true);
});
test("audit respects explicit edition and does not silently duplicate an edition-specific extra",()=>{
  const report=monsterContentAudit({"extra-monsters":[{...creature,ed:"2024"}]});
  assert.equal(report.counts["2014"].total,0);
  assert.equal(report.counts["2024"].total,1);
});

test("description coverage counts per printing and edition independently of mechanics",()=>{
  const rows = [{...creature,desc:"Original private-by-fixture description.",ref:true},
    {...creature,n:"Missing"}, {...creature,n:"Pointer",desc:"See page 34."}];
  const report=monsterContentAudit({monsters:{"2024":rows,"2014":[rows[0]]}});
  assert.deepEqual(report.descriptionCoverage,[
    {edition:"2014",source:"fixture",total:1,present:1,missing:0,pointer_or_placeholder:0,reference_or_unapproved:1},
    {edition:"2024",source:"fixture",total:3,present:1,missing:1,pointer_or_placeholder:1,reference_or_unapproved:1}
  ]);
  assert.deepEqual(report.rows.map(row=>row.descriptionStatus),["present","present","missing","pointer_or_placeholder"]);
  assert.ok(report.rows.every(row=>row.mechanicalStatus==="unverified"));
  assert.ok(!JSON.stringify(report).includes("Original private-by-fixture description."));
});

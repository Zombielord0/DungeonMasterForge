import test from "node:test";
import assert from "node:assert/strict";
import { itemContentAudit } from "../tools/item-content-audit.mjs";

const item={n:"Example Blade",cat:"Weapon",type:"Weapon, rare",r:"Rare",d:"A blade.",page:9};
test("item source locator requires edition, source, name and page",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[{...item,src:"book"}]},"2024":{eq:[],mi:[]}},"extra-items":[],"book-references":[
  {kind:"Item",name:"Example Blade",src:"book",page:9,details:[["Rarity","rare"],["Type","Melee weapon"]]},
  {kind:"Item",name:"Example Blade",src:"book",page:10,details:[["Rarity","rare"]]},
  {kind:"Item",name:"Example Blade",src:"other",page:9,details:[["Rarity","rare"]]},
  {kind:"Item",name:"Example Blade",src:"book",page:9,ed:"2024",details:[]}
 ]});
 assert.deepEqual(report.referenceCounts,{exact_printing_candidate:1,source_page_review:1,same_name_other_source_candidate:1,same_name_other_edition_candidate:1});
 assert.equal(report.references[0].type,"Melee weapon");
 assert.equal(report.references[3].sameNameOtherEditions,1);
 assert.equal(report.references[0].sourceVerification,undefined);
 assert.ok(report.rows.every(x=>x.sourceVerification==="unverified"&&x.mechanicsVerification==="unverified"&&x.functionalVerification==="unverified"));
 assert.ok(!JSON.stringify(report).includes("A blade."));
});
test("item audit preserves summary-only references and flags shared supplements",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[]},"2024":{eq:[],mi:[]}},"extra-items":[{...item,src:"addon"}],"book-references":[
  {kind:"Item",name:"Unmatched",src:"book",page:3,sum:"Short own-words summary",details:[["Rarity","rare"]]}
 ]});
 assert.equal(report.referenceCounts.summary_only_no_exact_printing,1);
 assert.equal(report.counts["2024"].flags.shared_legacy_edition_review,1);
});
test("canonical SRD link requires a matching current canonical item",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[{...item,src:"srd"}]},"2024":{eq:[],mi:[]}},"extra-items":[],"book-references":[
  {kind:"Item",name:"Linked",src:"book",page:3,srd:"Example Blade",details:[]},
  {kind:"Item",name:"Broken",src:"book",page:4,srd:"Missing Blade",details:[]}
 ]});
 assert.deepEqual(report.referenceCounts,{canonical_srd_link:1,broken_canonical_srd_link:1});
});
test("incomplete descriptions and explicit-edition rows stay review signals",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[{...item,src:"book",d:"See the book for the complete rules."}]},"2024":{eq:[],mi:[]}},"extra-items":[{...item,n:"Revised Trinket",src:"addon",ed:"2024",referenceOnly:true}],"book-references":[]});
 assert.equal(report.rows.find(x=>x.name==="Example Blade").descriptionStatus,"incomplete_marker");
 assert.ok(report.rows.find(x=>x.name==="Example Blade").flags.includes("incomplete_or_reference_only_description"));
 assert.ok(report.rows.some(x=>x.name==="Revised Trinket"&&x.edition==="2024"&&x.flags.includes("incomplete_or_reference_only_description")));
 assert.equal(report.counts["2024"].flags.shared_legacy_edition_review,undefined);
});
test("audit reports normalized same-source duplicates separately from cross-source homonyms",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[{...item,src:"book"},{...item,n:"EXAMPLE—BLADE",src:"book"},{...item,src:"other"}]},"2024":{eq:[],mi:[]}},"extra-items":[],"book-references":[]});
 assert.equal(report.counts["2014"].flags.same_source_name_collision,2);
 assert.equal(report.counts["2014"].flags.same_name_multiple_sources,3);
});
test("an other-edition name match is only a locator candidate",()=>{
 const report=itemContentAudit({items:{"2014":{eq:[],mi:[]},"2024":{eq:[],mi:[{...item,src:"srd"}]}},"extra-items":[],"book-references":[
  {kind:"Item",name:"Example Blade",src:"book",page:9,details:[["Rarity","rare"]]}
 ]});
 assert.equal(report.references[0].status,"same_name_other_edition_candidate");
 assert.equal(report.references[0].sameNameOtherEditions,1);
 assert.equal(report.references[0].sourceVerification,undefined);
});

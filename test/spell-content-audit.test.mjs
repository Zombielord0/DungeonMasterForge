import test from "node:test";
import assert from "node:assert/strict";
import {spellContentAudit} from "../tools/spell-content-audit.mjs";
const base={n:"Example",l:1,s:"Evocation",c:["Wizard"],t:"Action",r:"Touch",cp:"VSM",m:"a leaf",du:"Instantaneous",co:0,ri:0,d:"A test effect.",h:""};
test("audit separates edition rows, summaries, references, canonical links and missing printings",()=>{
 const a=spellContentAudit({spells:{"2014":[base],"2024":[{...base,n:"Revised"}]},"extra-spells":[{...base,src:"book",ed:"2014",ref:true,referenceSummary:true,page:3},{...base,n:"Missing",src:"book",ref:true,referenceOnly:true,d:"From Book, page 4. The Forge lists this spell's details but not its rules text: see the book."},{...base,n:"Excluded",ed:"both"}],"book-references":[{kind:"Spell",name:"Example",src:"book",page:3},{kind:"Spell",name:"Alias",src:"book",srdSpell:"Example"},{kind:"Spell",name:"Absent",src:"book"}]});
 assert.equal(a.counts["2014"].total,3);
 assert.equal(a.counts["2024"].total,2);
 assert.equal(a.counts["2014"].certified,0);
 assert.equal(a.referenceCounts.summary_only,1);
 assert.equal(a.referenceCounts.canonical_srd_link,1);
 assert.equal(a.referenceCounts.missing_exact_printing,1);
 assert.equal(a.excluded.length,1);
 assert.ok(a.rows.some(r=>r.flags.includes("missing_or_placeholder_description")));
 assert.ok(a.rows.some(r=>r.flags.includes("same_name_multiple_sources")));
 assert.ok(a.rows.every(r=>r.runtimeReview==="pending"));
 assert.ok(!JSON.stringify(a).includes("A test effect."));
});
test("audit flags identity collisions, invalid fields and broken same-edition links",()=>{
 const a=spellContentAudit({spells:{"2014":[base,{...base,aliases:["Second"]},{...base,n:"Second",l:10,m:"",du:"",co:2}],"2024":[]},"extra-spells":[{...base,n:"Shared",src:"book"}],"book-references":[{kind:"Spell",name:"Missing link",src:"book",ed:"2024",srdSpell:"Example"}]});
 const second=a.rows.find(r=>r.name==="Second");
 for(const flag of ["invalid_level","missing_material_details","missing_or_placeholder_du","concentration_or_ritual_metadata","name_or_alias_collision"])assert.ok(second.flags.includes(flag),flag);
 assert.equal(a.rows.filter(r=>r.flags.includes("duplicate_source_identity")).length,2);
 assert.equal(a.referenceCounts.broken_canonical_link,1);
 assert.ok(a.rows.some(r=>r.edition==="2024"&&r.flags.includes("shared_legacy_edition_review")));
});

import {appendExactSpellReferences} from "../tools/recovered-content.mjs";
test("missing printings stay distinct from same-name rules and never borrow text",()=>{
 const core={"2014":[],"2024":[]};
 const other={n:"Catapult",src:"deepm",l:6,d:"Different spell."};
 const ref={kind:"Spell",name:"Catapult",src:"xge",page:150,details:[["Level","1"],["School","Transmutation"],["Components","S"]]};
 const result=appendExactSpellReferences([other],core,[],[ref,ref],[],{xge:{name:"Example book"}});
 assert.equal(result.data[0],other);
 assert.equal(result.added.length,1);
 assert.equal(result.added[0].l,1);
 assert.equal(result.added[0].src,"xge");
 assert.equal(result.added[0].referenceOnly,true);
 assert.equal(result.added[0].referenceSummary,false);
 assert.deepEqual(result.added[0].c,[]);
 assert.ok(!result.added[0].d.includes(other.d));
 assert.equal(appendExactSpellReferences(result.data,core,[],[ref],[],{}).added.length,0);
 assert.equal(appendExactSpellReferences([],core,[],[ref],[{entry:{ed:"2014",src:"xge",name:"Catapult"},reference:ref}],{}).added.length,0);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateSrdSpellLinks,fillSrdSpellReferences,joinSrdSpellReferences,correctLegacySpellMetadata} from "../tools/ref-srd-spells.mjs";
import {appendReferenceSpells} from "../tools/recovered-content.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../data/"+n+".json",import.meta.url),"utf8"));
test("319 reviewed legacy spell references display canonical full SRD mechanics without shifting slots",()=>{
 const manifest=read("reference-srd-spells"),refs=read("book-references"),core=read("spells");
 const links=validateSrdSpellLinks(manifest,refs,core);
 const previous=appendReferenceSpells(read("extra-spells"),core,read("spell-grants").legacySpells,refs,read("reference-spell-text").spells,read("extra-books").books).data;
 const out=fillSrdSpellReferences(previous,links),joined=joinSrdSpellReferences(refs,links);
 assert.equal(links.length,319);assert.equal(links.filter(x=>x.entry.mode==="existing").length,302);assert.equal(out.length,previous.length);
 assert.deepEqual(out.map(x=>[x.n,x.src,x.ed]),previous.map(x=>[x.n,x.src,x.ed]));
 assert.equal(joined.filter(x=>x.srdSpell).length,319);
 for(const [name,target] of [["Commune with Nature","Commune With Nature"],["Meld into Stone","Meld Into Stone"],
   ["Pass without Trace","Pass Without Trace"],["Protection from Energy","Protection From Energy"]]){
  const row=joined.find(x=>x.name===name&&x.src==="phb-2014"&&(x.ed||"2014")==="2014");
  assert.equal(row?.srdSpell,target);
 }
 assert.equal(out.filter(x=>x.referenceOnly&&!x.srdSpell).length,37);
 for(const {entry:e,payload:p} of links.filter(x=>x.entry.mode!=="existing")){const x=out.find(x=>x.n===e.name&&x.src===e.src&&x.ed===e.ed);assert.equal(x.d,p.d);assert.equal(x.h,p.h);assert.equal(x.m,p.m);assert.equal(x.referenceOnly,true);assert.equal(x.srdSpell,p.n);}
 assert.throws(()=>validateSrdSpellLinks({...manifest,entries:[{...manifest.entries[0],ed:"2024"}]},refs,core));
 assert.throws(()=>validateSrdSpellLinks({...manifest,entries:[{...manifest.entries[0],descriptionHash:"00000000"}]},refs,core));
 assert.throws(()=>fillSrdSpellReferences([],links));
});

test("official 2014 school and casting-time corrections preserve source order and revised rules",()=>{
 const raw=read("spells"),out=correctLegacySpellMetadata(raw);
 assert.deepEqual(out["2024"],raw["2024"]);
 assert.deepEqual(out["2014"].map(x=>x.n),raw["2014"].map(x=>x.n));
 for(const [name,field,value] of [["Mass Cure Wounds","s","Evocation"],["Mass Heal","s","Evocation"],["Revivify","s","Necromancy"],["Plant Growth","t","1 action or 8 hours"]])assert.equal(out["2014"].find(x=>x.n===name&&!x.src)[field],value);
});

import {appendExactSpellReferences} from "../tools/recovered-content.mjs";
test("every book spell shows a summary in our own words, not just its page (owner, 2026-12-01)",()=>{
 const refs=read("book-references"),core=read("spells"),told=read("reference-spell-text").spells,books=read("extra-books").books;
 const links=validateSrdSpellLinks(read("reference-srd-spells"),refs,core);
 let out=appendReferenceSpells(read("extra-spells"),core,read("spell-grants").legacySpells,refs,told,books).data;
 out=fillSrdSpellReferences(out,links);
 /* the build passes its finished core list: corrected, with the legacy grant spells in 2014 */
 const built=correctLegacySpellMetadata(core);built["2014"]=[...built["2014"],...read("spell-grants").legacySpells];
 out=appendExactSpellReferences(out,built,[],refs,links,books,told).data;
 const pageOnly=out.filter(x=>x.ref&&/not its rules text|Complete rules for this exact printing are not included/.test(x.d||"")).map(x=>x.n+" ("+x.src+")");
 assert.deepEqual(pageOnly,[]);
 /* a printing-specific summary ("Name|book") never attaches to another book's spell of the same name */
 const ref={kind:"Spell",name:"Catapult",src:"xge",page:150,details:[["Level","1"]]};
 const shell=appendExactSpellReferences([],{"2014":[],"2024":[]},[],[ref],[],books,{"Catapult":{d:"Deep Magic text"},"Catapult|xge":{d:"Flings a small object."}}).added[0];
 assert.match(shell.d,/^Flings a small object\./);assert.equal(shell.referenceSummary,true);
 assert.equal(appendExactSpellReferences([],{"2014":[],"2024":[]},[],[ref],[],books,{"Catapult":{d:"Deep Magic text"}}).added[0].referenceSummary,false);
});

test("Tasha Artificer details keep exact materials, range and reference-only state", () => {
 const refs=read("book-references"), core=read("spells"), books=read("extra-books").books, told=read("reference-spell-text").spells;
 const original=appendReferenceSpells(read("extra-spells"),core,read("spell-grants").legacySpells,refs,told,books).data;
 const out=appendExactSpellReferences(original,core,[],refs,[],books,told).data;
 const find=(n,src="tce")=>out.find(s=>s.n===n&&s.src===src&&s.ed==="2014");
 const booming=find("Booming Blade"), brew=find("Tasha's Caustic Brew"), fortress=find("Intellect Fortress"), construct=find("Summon Construct");
 assert.equal(booming.r,"Self (5-foot radius)");
 assert.match(booming.m,/1 sp/);
 assert.match(booming.d,/willingly moves at least 5 feet/);
 assert.equal(find("Booming Blade","scag").m,"");
 assert.doesNotMatch(find("Booming Blade","scag").d,/willingly moves at least 5 feet/);
 assert.equal(brew.r,"Self (30-foot line)");
 assert.equal(brew.sv,"DEX");
 assert.match(brew.d,/start of each of its turns/);
 assert.match(brew.h,/2d4/);
 assert.match(fortress.d,/Intelligence, Wisdom and Charisma/);
 assert.match(fortress.h,/every other chosen creature/);
 assert.match(construct.m,/400 gp/);
 for(const name of ["Booming Blade","Green-Flame Blade","Lightning Lure","Sword Burst","Tasha's Caustic Brew","Intellect Fortress","Summon Construct"]) {
  const row=find(name); assert.ok(row?.ref&&row?.referenceSummary, name);
 }
});

test("Legacy Artificer reference details follow the exact Xanathar and PHB printings", () => {
 const refs=read("book-references"),core=read("spells"),books=read("extra-books").books,told=read("reference-spell-text").spells;
 const original=appendReferenceSpells(read("extra-spells"),core,read("spell-grants").legacySpells,refs,told,books).data;
 const out=appendExactSpellReferences(original,core,[],refs,[],books,told).data;
 const get=(n,src="xge")=>out.find(s=>s.n===n&&s.src===src&&s.ed==="2014");
 assert.match(get("Catapult").d,/solid surface stops it/);
 assert.doesNotMatch(get("Catapult").d,/can see/);
 assert.equal(get("Catnap").m,"A pinch of sand");
 assert.equal(get("Thorn Whip","phb-2014").m,"A thorny plant stem");
 assert.match(get("Elemental Weapon","phb-2014").h,/extra 3d4/);
 assert.match(get("Create Bonfire").d,/success takes none/);
 assert.doesNotMatch(get("Create Bonfire").d,/save for half/);
 for(const [n,src] of [["Frostbite","xge"],["Thunderclap","xge"],["Catapult","xge"],["Catnap","xge"],["Thorn Whip","phb-2014"],["Elemental Weapon","phb-2014"],["Create Bonfire","xge"]]){
  const row=get(n,src);assert.ok(row?.ref&&row?.referenceSummary,n);
 }
});

test("Nine Xanathar Artificer holds have independent, exact-printing rules notes", () => {
 const refs=read("book-references"),core=read("spells"),books=read("extra-books").books,told=read("reference-spell-text").spells;
 const original=appendReferenceSpells(read("extra-spells"),core,read("spell-grants").legacySpells,refs,told,books).data;
 const out=appendExactSpellReferences(original,core,[],refs,[],books,told).data;
 const get=n=>out.find(s=>s.n===n&&s.src==="xge"&&s.ed==="2014");
 for(const [name,check] of [
  ["Magic Stone", /hit or miss/], ["Snare", /Intelligence \(Arcana\)/], ["Pyrotechnics", /around corners/],
  ["Skywrite", /visible part of the sky/], ["Flame Arrows", /once twelve pieces have been drawn/],
  ["Tiny Servant", /bonus action to command servants within 120 feet mentally/],
  ["Elemental Bane", /any turn, not just its own turn/], ["Skill Empowerment", /already has proficiency/],
  ["Transmute Rock", /4d8 bludgeoning/],
 ]){
  const row=get(name);assert.ok(row?.ref&&row?.referenceSummary,name);assert.match(row.d,check);
 }
 assert.match(get("Snare").m,/25 feet.*consumed/);
 assert.match(get("Elemental Bane").h,/30 feet/);
 assert.match(get("Transmute Rock").du,/until dispelled/i);
 assert.equal(get("Transmute Rock").m,"Clay and water");
 assert.equal(get("Skywrite").ri,1);
});

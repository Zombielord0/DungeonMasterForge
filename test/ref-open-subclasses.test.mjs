import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recoverOpenSubclasses} from "../tools/ref-open-subclasses.mjs";

test("Tome of Heroes p. 139 errata updates the displayed Earth table and expanded track together", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const isAnimalLords=x=>x.id==="book-toh_animal-lords";
  const feature="Expanded Spell List (Animal Lords)", raw=options.find(isAnimalLords);
  const out=recoverOpenSubclasses(options).find(isAnimalLords);
  const description=out.features.find(row=>row.n===feature).d;
  assert.match(description,/^\| 5th .*\*tree stride\*.*\*cloudkill\*/mi);
  assert.doesNotMatch(description,/hold monster/i);
  assert.match(raw.features.find(row=>row.n===feature).d,/hold monster/i);
  const track=out.openSpellTracks.find(row=>row.feature===feature);
  assert.equal(track.mode,"expanded");
  assert.deepEqual(track.spells.filter(s=>s.level===5).map(s=>[s.affinity??null,s.name]),
    [[null,"Commune With Nature"],["Air","Insect Plague"],["Earth","Tree Stride"],["Water","Cloudkill"]]);
  assert.deepEqual(out.featureSourceReview.correctedFeatures,[feature]);
  assert.equal(out.featureSourceReview.primaryVerified,true);
  assert.match(description,/phantom steed/i);
  assert.doesNotMatch(description,/phantom seed/i);
  assert.deepEqual(track.spells.filter(s=>s.level===3&&s.affinity==="Earth").map(s=>s.name),["Phantom Steed"]);
  assert.match(out.features.find(f=>f.n==="Patron Companion").d,/CR 1\/4.*familiar.*Dodge.*24 hours/i);
  assert.ok(out.openSpellTracks.some(x=>x.mode==="known"&&x.spells[0].name==="Druidcraft"));
  assert.equal(out.featureSourceReview.runtimeVerified,false);
});

test("seven printed Tome Barbarian paths retain identities and fill the missing Hellfire progression", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const recovered=recoverOpenSubclasses(raw);
  const paths=recovered.filter(r=>r.src==="toh"&&r.cls==="Barbarian");
  assert.equal(paths.length,7);
  for(const record of paths){
    assert.equal(record.sourceEdition,"2014");assert.equal(record.ed,"both");
    assert.equal(record.featureSourceReview.primaryVerified,true);
    assert.equal(record.featureSourceReview.runtimeVerified,false);
    assert.ok(record.features.every(f=>f.d.length>25));
  }
  assert.equal(paths.reduce((n,row)=>n+row.features.length,0),33);
  const hellfire=paths.find(x=>x.id==="book-toh_path-of-hellfire");
  assert.deepEqual(hellfire.features.map(x=>[x.l,x.n]),[[3,"Hellish Aspect"],[6,"Hell's Vengeance"],[10,"Hellfire Shield"],[14,"Devilish Essence"]]);
  assert.deepEqual(raw.find(x=>x.id===hellfire.id).features,[]);
  const roar=paths.find(x=>x.id==="book-toh_path-of-booming-magnificence");
  assert.match(roar.features[0].d,/again during this Rage/i);
  assert.match(roar.featureSourceReview.errataReference,/koboldpress/);
});

test("six Tome Bard colleges preserve pinned progression and the Tactics area-effect erratum", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const bards=recoverOpenSubclasses(raw).filter(r=>r.src==="toh"&&r.cls==="Bard");
  assert.equal(bards.length,6);
  for (const row of bards) {
    assert.equal(row.sourceEdition,"2014");
    assert.equal(row.ed,"both");
    assert.equal(row.featureSourceReview.primaryVerified,true);
    assert.equal(row.featureSourceReview.runtimeVerified,false);
    assert.deepEqual(row.features.map(f=>f.l),[3,3,6,14]);
    assert.deepEqual(row.features.map(f=>[f.l,f.n]),raw.find(r=>r.id===row.id).features.map(f=>[f.l,f.n]));
  }
  const tactics=bards.find(r=>r.id.endsWith("-tactics"));
  assert.match(tactics.features.find(f=>f.n==="Ablative Inspiration").d,/spell or another area effect.*saving throw.*every friendly creature within 10 feet/i);
  assert.deepEqual(tactics.featureSourceReview.correctedFeatures,["Ablative Inspiration"]);
  assert.match(tactics.featureSourceReview.errataReference,/koboldpress/);
  const cat=bards.find(r=>r.id.endsWith("-the-cat"));
  assert.match(cat.featureSourceReview.reference,/64–65/);
  assert.match(cat.features.at(-1).d,/holding your Inspiration die.*no uses left/i);
});

test("seven Tome Cleric reviews preserve spell tiers and identities, with the Hunt and Wind corrections", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const clerics=recoverOpenSubclasses(raw).filter(r=>r.src==="toh"&&r.cls==="Cleric");
  const reviewed=clerics.filter(r=>r.featureSourceReview.primaryVerified);
  assert.equal(reviewed.length,7);
  assert.equal(reviewed.reduce((sum,r)=>sum+r.features.length,0),48);
  for (const row of reviewed) {
    const previous=raw.find(r=>r.id===row.id), key=row.features.find(f=>f.n.includes("Domain Spells")).n;
    assert.equal(row.sourceEdition,"2014");
    assert.equal(row.ed,"both");
    assert.equal(row.featureSourceReview.runtimeVerified,false);
    assert.deepEqual(row.features.map(f=>[f.l,f.n]),previous.features.map(f=>[f.l,f.n]));
    if(row.id!=="book-toh_hunt-domain")assert.equal(row.features.find(f=>f.n===key).d,previous.features.find(f=>f.n===key).d);
    const track=row.openSpellTracks.find(s=>s.feature===key);
    assert.equal(track.mode,"prepared");
    assert.deepEqual([...new Set(track.spells.map(s=>s.gate))],[1,3,5,7,9]);
    assert.equal(track.spells.length,10);
  }
  const serpent=reviewed.find(r=>r.id.includes("serpent"));
  assert.deepEqual(serpent.openSpellTracks[0].spells.filter(s=>s.restriction).map(s=>[s.name,s.restriction]),
    [["Find Familiar","snakes only"],["Conjure Animals","snakes only"],["Polymorph","snakes only"]]);
  const wind=reviewed.find(r=>r.id.includes("wind-domain"));
  assert.deepEqual(wind.featureSourceReview.correctedFeatures,["Channel Divinity: Grasp Not the Wind","Dire Tempest"]);
  assert.match(wind.features.find(f=>f.n==="Dire Tempest").d,/use an action/i);
  const hunt=clerics.find(r=>r.id.includes("hunt-domain"));
  assert.equal(hunt.featureSourceReview.primaryVerified,true);
  assert.match(hunt.desc,/forested lands/);
  assert.doesNotMatch(hunt.desc,/\bMidgard\b/i);
  assert.match(hunt.features.find(f=>f.n==="Hunt Domain Spells").d,/bloodhound/i);
  assert.match(raw.find(row=>row.id===hunt.id).features.find(f=>f.n==="Hunt Domain Spells").d,/bloodbound/i);
  assert.deepEqual(hunt.openSpellTracks[0].spells.filter(s=>s.gate===1).map(s=>s.name),["Bloodhound","Illuminate Spoor"]);
  assert.ok(!hunt.openSpellTracks[0].spells.some(s=>s.name==="Bloodbound"));
});

test("all seven Tome Druid circles retain prepared and known tracks, the Green Spirit and Sand errata", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const druids=recoverOpenSubclasses(raw).filter(r=>r.src==="toh"&&r.cls==="Druid");
  assert.equal(druids.length,7);
  for (const row of druids) {
    assert.equal(row.sourceEdition,"2014");
    assert.equal(row.ed,"both");
    assert.equal(row.featureSourceReview.primaryVerified,true);
    assert.equal(row.featureSourceReview.runtimeVerified,false);
    assert.ok(row.features.every(f=>f.d.length>12));
  }
  assert.equal(druids.reduce((sum,r)=>sum+r.features.length,0),37);
  const find=slug=>druids.find(row=>row.id==="book-toh_circle-of-"+slug);
  assert.equal(find("ash").features.find(f=>f.n==="Covered in Ash").l,6);
  assert.match(find("ash").features.find(f=>f.n==="Covered in Ash").d,/twice your proficiency bonus before it takes that damage/);
  const sand=find("sand");
  assert.deepEqual(sand.featureSourceReview.correctedFeatures,["Sand Form","Sand Dervish"]);
  assert.match(sand.features.find(f=>f.n==="Sand Dervish").d,/unoccupied space within 30 feet/);
  assert.doesNotMatch(sand.features.find(f=>f.n==="Sand Form").d,/dismiss it as a bonus action/i);
  assert.match(find("the-green").features.find(f=>f.n==="Summon Green Spirit").d,/defaults to Dodge.*ten fruit.*AC 13.*Thorn Attack/is);
  assert.match(find("the-green").featureSourceReview.companionReference,/circle-of-the-green/);
  for(const [slug, size, cantrip] of [["bees",8,"True Strike"],["the-shapeless",8,"Acid Splash"],["wind",8,"Message"],["the-green",10,null]]){
    const row=find(slug), prepared=row.openSpellTracks.find(t=>t.mode==="prepared"), known=row.openSpellTracks.find(t=>t.mode==="known");
    assert.equal(prepared.spells.length,size);
    assert.equal(known?.spells[0].name,cantrip??undefined);
    assert.equal(known?.spells[0].gate,cantrip?2:undefined);
    assert.equal(prepared.spells[0].gate,slug==="the-green"?2:3);
  }
  assert.equal(find("wind").features.find(f=>f.n.startsWith("Circle Spells")).l,3);
  assert.deepEqual(find("wind").openSpellTracks[0].spells.find(x=>x.restriction),
    {name:"Conjure Elemental",level:5,restriction:"air elemental only",gate:9});
});

test("six Tome Fighter paths retain edition identities and apply the updated publisher errata", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const fighters=recoverOpenSubclasses(raw).filter(r=>r.src==="toh"&&r.cls==="Fighter");
  assert.equal(fighters.length,6);
  for (const row of fighters) {
    assert.equal(row.ed,"both");
    assert.equal(row.sourceEdition,"2014");
    assert.equal(row.featureSourceReview.primaryVerified,true);
    assert.equal(row.featureSourceReview.runtimeVerified,false);
    assert.deepEqual(row.features.map(f=>[f.l,f.n]),raw.find(x=>x.id===row.id).features.map(f=>[f.l,f.n]));
  }
  assert.equal(fighters.reduce((n,r)=>n+r.features.length,0),37);
  const find=id=>fighters.find(row=>row.id==="book-toh_"+id);
  assert.deepEqual(find("legionary").featureSourceReview.correctedFeatures,["Vigilance"]);
  assert.match(find("legionary").features.find(x=>x.n==="Vigilance").d,/0 HP.*React.*without provoking Opportunity Attacks/i);
  const brawler=find("pugilist").features.find(x=>x.n==="Opportunistic Brawler").d;
  assert.match(brawler,/special Reaction.*Unarmed Strike.*not an Opportunity Attack.*at most once per creature/i);
  assert.doesNotMatch(brawler,/proficiency bonus|start of each of your turns/i);
});

test("seven Tome Monk traditions preserve printed ki, edition identity and limits", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const monks=recoverOpenSubclasses(raw).filter(r=>r.src==="toh"&&r.cls==="Monk");
  assert.equal(monks.length,7);
  for(const row of monks){
    assert.equal(row.ed,"both");
    assert.equal(row.sourceEdition,"2014");
    assert.equal(row.featureSourceReview.primaryVerified,true);
    assert.equal(row.featureSourceReview.runtimeVerified,false);
    assert.deepEqual(row.features.map(f=>[f.l,f.n]),raw.find(x=>x.id===row.id).features.map(f=>[f.l,f.n]));
  }
  assert.equal(monks.reduce((sum,r)=>sum+r.features.length,0),33);
  const find=id=>monks.find(row=>row.id==="book-toh_way-of-"+id);
  assert.match(find("concordant-motion").features.at(-1).d,/5 ki.*same Reaction.*Long Rest/i);
  assert.match(find("the-tipsy-monkey").features[0].d,/\+1 to attack and damage if uncommon.*\+2 if rare.*\+3 if very rare/i);
  assert.doesNotMatch(find("the-tipsy-monkey").features[0].d,/legendary/i);
  assert.match(find("the-wildcat").features.at(-1).d,/no benefit at speed 0.*after a miss it provokes normally.*different creature/i);
});

test("Tome Hearth Paladin retains ten exact spell grants and published action-cost erratum", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const out=recoverOpenSubclasses(raw).find(x=>x.id==="book-toh_oath-of-the-hearth");
  assert.equal(out.sourceEdition,"2014");
  assert.equal(out.ed,"both");
  assert.deepEqual(out.openSpellTracks[0].spells.map(x=>[x.gate,x.name]),[
    [3,"Burning Hands"],[3,"Sanctuary"],[5,"Calm Emotions"],[5,"Flame Blade"],
    [9,"Protection From Energy"],[9,"Tiny Hut"],[13,"Guardian Of Faith"],[13,"Wall Of Fire"],[17,"Flame Strike"],[17,"Hallow"]
  ]);
  assert.equal(out.openSpellTracks[0].mode,"prepared");
  assert.match(out.features.find(x=>x.l===7).d,/Cold.*takes none.*30 feet.*18/i);
  assert.match(out.features.find(x=>x.l===20).d,/use an action.*2d8 Fire.*1d6/is);
  assert.deepEqual(out.featureSourceReview.correctedFeatures,["Roaring Fire"]);
  assert.equal(out.featureSourceReview.primaryVerified,true);
  assert.equal(out.featureSourceReview.runtimeVerified,false);
});

test("five Tome Paladin oaths keep stable progression and do not grant Justice’s restored reference spells", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const result=recoverOpenSubclasses(options);
  for(const [key, count] of [["justice",6],["safeguarding",6],["the-elements",8],["the-guardian",6],["the-plaguetouched",7]]){
    const id="book-toh_oath-of-"+key;
    const oath=result.find(x=>x.id===id);
    assert.equal(oath.features.length,count);
    assert.equal(oath.ed,"both");assert.equal(oath.sourceEdition,"2014");
    assert.equal(oath.featureSourceReview.primaryVerified,true);
    assert.equal(oath.featureSourceReview.runtimeVerified,false);
    if(key==="justice"){
      assert.equal(oath.openSpellTracks,undefined);
      assert.match(oath.features.find(x=>x.n.startsWith("Printed Oath Spells")).d,/Paladin 3: Color Spray.*17: Arcane Hand and Hold Monster/i);
    } else {
      const track=oath.openSpellTracks[0];
      assert.equal(track.mode,"prepared");
      assert.deepEqual(track.spells.map(x=>x.gate),[3,3,5,5,9,9,13,13,17,17]);
    }
  }
});

test("six Tome Ranger archetypes keep their 2014 printing, spell tracks and companion references", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const found=recoverOpenSubclasses(options).filter(x=>x.src==="toh"&&x.cls==="Ranger");
  assert.deepEqual(found.map(r=>r.features.length),[5,6,6,6,6,5]);
  assert.ok(found.every(r=>r.ed==="both"&&r.sourceEdition==="2014"&&r.featureSourceReview.primaryVerified&&!r.featureSourceReview.runtimeVerified));
  assert.equal(found.some(r=>r.name==="Gunslinger"),false);
  assert.deepEqual(found.map(r=>r.openSpellTracks?.[0]?.spells.length??0),[0,5,5,5,0,5]);
  for(const r of found.filter(r=>r.openSpellTracks)){
    assert.equal(r.openSpellTracks[0].mode,"known");
    assert.deepEqual(r.openSpellTracks[0].spells.map(x=>x.gate),[3,5,9,13,17]);
  }
  const spirit=found.find(r=>r.id==="book-toh_haunted-warden");
  assert.match(spirit.features.find(x=>x.n==="Spirit Usher").d,/after 1 minute.*companion reference.*10 \+ your PB/s);
  assert.ok(spirit.featureSourceReview.companionReference);
  const waste=found.find(r=>r.id==="book-toh_wasteland-strider");
  assert.match(waste.features.find(x=>x.l===11).d,/within 30 feet.*rating of 5/s);
  assert.deepEqual(waste.featureSourceReview.correctedFeatures,["Call the Otherworldly"]);
});

test("Tome Cat Burglar and Dawn Blade rules remain source-specific and text-only", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const rows=recoverOpenSubclasses(options).filter(x=>x.src==="toh"&&x.cls==="Rogue"&&["Cat Burglar","Dawn Blade"].includes(x.name));
  assert.deepEqual(rows.map(r=>r.features.length),[5,6]);
  assert.ok(rows.every(r=>r.sourceEdition==="2014"&&r.ed==="both"&&r.featureSourceReview.primaryVerified&&!r.featureSourceReview.runtimeVerified));
  assert.match(rows[0].features.find(x=>x.l===17).d,/first trap.*Bonus Action.*30 feet.*Long Rest/i);
  assert.match(rows[1].features.find(x=>x.l===17).d,/Wisdom modifier.*10d6.*24 hours/i);
});

test("Tome Smuggler and Soulspy retain printing, clauses, and the full readable slot schedule", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const recovered=recoverOpenSubclasses(options);
  const rows=recovered.filter(x=>x.src==="toh"&&["Smuggler","Soulspy"].includes(x.name));
  assert.deepEqual(rows.map(r=>r.features.length),[5,6]);
  assert.ok(rows.every(r=>r.sourceEdition==="2014"&&!r.openSpellTracks&&r.featureSourceReview.primaryVerified&&!r.featureSourceReview.runtimeVerified));
  const optionsText=rows[0].features.find(r=>r.l===13).d;
  assert.match(optionsText,/Arcanist’s Magic Aura.*Spider Climb.*defaults to a level-2 casting/i);
  const spells=rows[1].features.find(r=>r.n==="Spellcasting (Soulspy)").d;
  assert.match(spells,/Abjuration or Necromancy.*unrestricted spells at Rogue 8, 14 and 20/i);
  assert.equal(spells.split("\n").filter(line=>/^\d+ \|/.test(line)).length,18);
  assert.match(spells,/^20 \| 4 \| 13 \| 4 \| 3 \| 3 \| 1$/m);
});

test("Underfoot's spellcasting starts at Rogue 3 and the errata adds only two fourth-level slots", () => {
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const r=recoverOpenSubclasses(options).find(o=>o.id==="book-toh_underfoot");
  assert.equal(r.openSpellTracks,undefined);
  assert.ok(r.features.every(f=>f.l>=3));
  const slots=r.features.find(f=>f.n==="Spellcasting Ability").d;
  assert.deepEqual(slots.split("\n").filter(l=>/^\d+ \|.*\| 1$/.test(l)).map(l=>l.split(" ")[0]),["19","20"]);
  assert.match(r.features.find(f=>f.n==="Spellcasting (Underfoot)").d,/Rogue 3.*Shillelagh.*Rogue 10/);
  assert.match(r.featureSourceReview.errataReference,/koboldpress/);
  assert.equal(r.featureSourceReview.primaryVerified,true);
  assert.equal(r.featureSourceReview.runtimeVerified,false);
});

test("six Tome Sorcerer summaries preserve original progressions without grants",()=>{
  const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const out=recoverOpenSubclasses(options);
  for(const k of ["cold-blooded","hungering","resonant-body","rifthopper","spore-sorcery","wastelander"]){
    const a=out.find(r=>r.id==="book-toh_"+k);
    assert.deepEqual(a.features.map(x=>x.l),[1,1,6,14,18]);
    assert.equal(a.sourceEdition,"2014");assert.equal(a.ed,"both");
    assert.equal(a.featureSourceReview.primaryVerified,true);assert.equal(a.featureSourceReview.runtimeVerified,false);
    assert.equal(a.openSpellTracks,undefined);
  }
  assert.match(out.find(r=>r.id==="book-toh_rifthopper").features[0].d,/30\/60\/120\/240\/480\/960.*4d6/);
});

test("four printed Tome Warlock origins keep all expanded spells and apply publisher errata",()=>{
 const options=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
 const rows=recoverOpenSubclasses(options);
 for(const k of ["hunter-in-darkness","old-wood","primordial","wyrdweaver"]){
   const row=rows.find(x=>x.id==="book-toh_"+k);assert.equal(row.ed,"both");assert.equal(row.sourceEdition,"2014");
   assert.ok(row.featureSourceReview.primaryVerified&&!row.featureSourceReview.runtimeVerified);
   const t=row.openSpellTracks.find(x=>x.mode==="expanded");assert.equal(t.spells.length,10);
 }
 assert.match(rows.find(r=>r.id==="book-toh_wyrdweaver").features.find(f=>f.n==="Favored Soul").d,/loses Advantage.*Disadvantage/);
 assert.match(rows.find(r=>r.id==="book-toh_hunter-in-darkness").features.find(f=>f.n==="Step Into Shadow").d,/next attack roll.*next turn starts/);
});

test("six Tome Wizard summaries preserve exact published identities, progression, and no automatic grants",()=>{
 const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
 const rows=recoverOpenSubclasses(raw).filter(x=>x.src==="toh"&&x.cls==="Wizard");
 assert.equal(rows.length,6);
 assert.equal(rows.reduce((n,x)=>n+x.features.length,0),31);
 for(const row of rows){
  assert.equal(row.sourceEdition,"2014");assert.equal(row.ed,"both");assert.equal(row.openSpellTracks,undefined);
  assert.ok(row.featureSourceReview.primaryVerified&&!row.featureSourceReview.runtimeVerified);
  assert.deepEqual(row.features.map(f=>[f.l,f.n]),raw.find(x=>x.id===row.id).features.map(f=>[f.l,f.n]));
 }
 assert.match(rows.find(x=>x.id.endsWith("_gravebinding")).features[1].d,/Heart to Heart at Wizard level 2.*Dead Walking and Gird the Spirit at 3.*Life from Death at 5.*Lay to Rest at 9/);
 assert.match(rows.find(x=>x.id.endsWith("_spellsmith")).features.at(-1).d,/two spells.*ends the oldest.*one Constitution save/i);
});


test("Open5e Necrotic Arts preserves the published discount and adds only a table-ruling note", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const id="book-open5e_school-of-necrotic-arts", before=raw.find(row=>row.id===id);
  const after=recoverOpenSubclasses(raw).find(row=>row.id===id);
  assert.deepEqual(after.features.map(({l,n})=>[l,n]),before.features.map(({l,n})=>[l,n]));
  for(const [i,f] of after.features.entries()){
    if(f.n==="Expert Necromancer"){
      assert.ok(f.d.startsWith(before.features[i].d));
      assert.match(f.d,/abjuration school.*Source note.*Ask your DM.*does not apply this discount/is);
    }else assert.deepEqual(f,before.features[i]);
  }
  assert.equal(after.featureSourceReview.primaryVerified,true);
  assert.equal(after.featureSourceReview.runtimeVerified,false);
  assert.equal(after.openSpellTracks,undefined);
});

test("the four original Tal’Dorei summaries preserve pinned progression and grants", () => {
  const raw=JSON.parse(readFileSync(new URL("../data/extra-options.json",import.meta.url)));
  const before=raw.filter(row=>row.src==="tdcs"&&row.kind==="subclass");
  const after=recoverOpenSubclasses(raw).filter(row=>row.src==="tdcs"&&row.kind==="subclass");
  assert.equal(after.length,4);
  const shape=rows=>rows.map(x=>[x.id,x.name,x.ed,x.cls,x.features.map(f=>[f.l,f.n])]);
  assert.deepEqual(shape(after),shape(before));
  assert.ok(after.every(x=>x.featureSourceReview.primaryVerified&&x.featureSourceReview.runtimeVerified===false&&x.sourceEdition==="2014"));
  const blood=after.find(row=>row.name==="Blood Domain");
  assert.deepEqual(blood.openSpellTracks[0].spells.map(x=>[x.name.toLowerCase(),x.gate]),[
    ["sleep",1],["ray of sickness",1],["ray of enfeeblement",3],["crown of madness",3],["haste",5],["slow",5],["blight",7],["stoneskin",7],["dominate person",9],["hold monster",9]
  ]);
  assert.match(after.find(row=>row.cls==="Monk").desc,/Way of the Cobalt Soul.*Cerulean Spirit/);
  assert.ok(after.filter(row=>row!==blood).every(row=>!row.openSpellTracks));
});

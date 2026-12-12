// Spell bubbles and the spell window (2026-11-18). Run with:  npm run test:cast
// Starts its own static server for public/; uses the "Use without an account" mode.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  const open = async (w, h, phone) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", reducedMotion: "reduce", ...(phone ? { hasTouch: true, isMobile: true } : {}) });
    await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); localStorage.setItem("dmforge.newsSeen", "9999"); });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(e.message); console.error(e.stack); }); return { ctx, p };
  };
  const setup = p => p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ seed: "CAST1", name: "Sister Ana", cls: "Cleric", level: 5, ed: "2014" }));
    c.prepared = [{ n: "Cure Wounds", l: 1, ed: "2014" }, { n: "Sacred Flame", l: 0, ed: "2014" }, { n: "Spiritual Weapon", l: 2, ed: "2014" }, { n: "Bless", l: 1, ed: "2014" }, { n: "Spirit Guardians", l: 3, ed: "2014" }];
    c.used = { slot3: 2 }; PCS.roster.push(c); pcPersist(); RC.id = c.id; return c.id;
  });
  const bubble = n => `#rcPrepared .prep-b[data-spell="2014|${n}"]`;

  {
    const { ctx, p } = await open(1300, 900);
    await p.goto(URL + "#roster"); await p.waitForTimeout(400);
    const id = await setup(p); await p.evaluate(() => renderRosterTab()); await p.waitForTimeout(300);
    check("spells show as bubbles, without the old ✦ button", await p.locator(bubble("Cure Wounds")).count() === 1 && await p.locator("#rcPrepared [data-cast]").count() === 0);
    check("bubbles look like bubbles (rounded, bordered, readable text)", await p.evaluate(s => { const cs = getComputedStyle(document.querySelector(s)); return parseFloat(cs.borderRadius) >= 12 && parseFloat(cs.borderTopWidth) >= 1 && parseFloat(cs.fontSize) >= 14; }, bubble("Cure Wounds")));
    check("a concentration spell's bubble is marked C", await p.locator(bubble("Bless") + " .prep-mk").textContent() === "C");
    const concentrationDCs = await p.evaluate(() => {
      const damage = [1, 19, 20, 25, 59, 60, 80, 198, 200, 201];
      return ["2014", "2024"].map(ed => {
        const c = pcEnsure(generateCharacter({ seed: "CONC-DC-" + ed, cls: "Cleric", level: 5, ed }));
        c.hp = c.hpCur = 1000;
        return damage.map(n => {
          concStart(c, "Bless");
          pcDamaged(c, n, false);
          return c.concCheck;
        });
      });
    });
    check("2014 concentration DC floors at 10 and has no artificial maximum",
      JSON.stringify(concentrationDCs[0]) === JSON.stringify([10,10,10,12,29,30,40,99,100,100]), JSON.stringify(concentrationDCs[0]));
    check("2024 concentration DC floors at 10 and caps at 30",
      JSON.stringify(concentrationDCs[1]) === JSON.stringify([10,10,10,12,29,30,30,30,30,30]), JSON.stringify(concentrationDCs[1]));
    const ritualCases=await p.evaluate(()=>{
      const make=(ed,cls)=>pcEnsure(generateCharacter({seed:"RITUAL-"+ed+cls,cls,level:5,ed}));
      const spell=(ed)=>spellOf(ed,"Detect Magic");
      const opts=(c,sp,ed)=>castOpts(c,sp,ed).map(x=>x[0]);
      const prepared=(c,sp,ed)=>{c.prepared=[{n:sp.n,l:sp.l,ed}];return c;};
      const classCases=["2014","2024"].flatMap(ed=>["Cleric","Wizard","Sorcerer","Ranger","Paladin","Fighter"].map(cls=>{
        const sp=spell(ed),c=prepared(make(ed,cls),sp,ed);
        return {ed,cls,ritual:opts(c,sp,ed).includes("ritual")};
      }));
      const wiz=make("2024","Wizard"),wsp=spell("2024");
      wiz.prepared=[];wiz.wizardBook={edition:"2024",spells:[wsp.n]};
      const wizardBook=opts(wiz,wsp,"2024");
      const quickBook=ritualCastingSources(wiz,wsp,"2024",true).length;
      wiz.wizardBook.spells=[];
      const notInBook=opts(wiz,wsp,"2024");
      const legacy=make("2014","Fighter"),lsp=spell("2014");
      legacy.prepared=[{n:lsp.n,l:lsp.l,ed:"2014",bookGrant:true,src:"Ritual Caster",sources:[{kind:"feat",name:"Ritual Caster",innate:true,ritualOnly:true,ab:"wis"}]}];
      const legacyOpts=opts(legacy,lsp,"2014"),legacyAbility=spellCaster(legacy,lsp,"ritual","2014").ab;
      const revised=make("2024","Fighter");
      revised.prepared=[{n:wsp.n,l:wsp.l,ed:"2024",bookGrant:true,src:"Ritual Caster",sources:[{kind:"feat",name:"Ritual Caster",ab:"cha"}]}];
      const revisedOpts=opts(revised,wsp,"2024"),revisedAbility=spellCaster(revised,wsp,"ritual","2024").ab;
      const quickPrepared=ritualCastingSources(revised,wsp,"2024",true).length;
      revised.prepared[0].sources=[{kind:"species",name:"Test innate",innate:true}];
      const innateOpts=opts(revised,wsp,"2024");
      return {classCases,wizardBook,quickBook,notInBook,legacyOpts,legacyAbility,revisedOpts,revisedAbility,quickPrepared,innateOpts};
    });
    check("legacy rituals require a qualifying class while revised prepared spells allow rituals",
      ritualCases.classCases.every(x=>x.ritual===(x.ed==="2014"?["Cleric","Wizard"].includes(x.cls):x.cls!=="Fighter")),JSON.stringify(ritualCases.classCases));
    check("unprepared wizard book ritual works without slots or Quick Ritual",
      ritualCases.wizardBook.join(",")==="ritual"&&ritualCases.quickBook===0&&!ritualCases.notInBook.length,JSON.stringify(ritualCases));
    check("2014 ritual-only feat grant keeps its casting ability and cannot use normal slots",
      ritualCases.legacyOpts.join(",")==="ritual"&&ritualCases.legacyAbility==="wis",JSON.stringify(ritualCases));
    check("revised prepared feat ritual uses its own ability and is eligible for Quick Ritual",
      ritualCases.revisedOpts.includes("ritual")&&ritualCases.revisedAbility==="cha"&&ritualCases.quickPrepared===1,JSON.stringify(ritualCases));
    check("innate-only grant does not confer ritual entitlement",!ritualCases.innateOpts.includes("ritual"));
    const books=await p.evaluate(()=>{
      const make=(ed,cls,level,subclass="none")=>pcEnsure(generateCharacter({seed:"BOOK-"+ed+cls+level,ed,cls,level,subclass,race:"Human",bg:"Sage"}));
      const barb=["2014","2024"].flatMap(ed=>[3,9,10].map(level=>{
        const c=make(ed,"Barbarian",level,ed==="2014"?"Path of the Totem Warrior":"Path of the Wild Heart");
        syncGrantedSpells(c);
        const names=["Beast Sense","Speak with Animals","Commune with Nature"];
        return {ed,level,grants:names.map(n=>spellPreparationSources(c,n,ed).some(g=>g.ritualOnly)),options:castOpts(c,spellOf(ed,"Speak with Animals"),ed).map(o=>o[0])};
      }));
      const w=make("2014","Warlock",5);w.choices={...(w.choices||{}),"Pact Boon":["tome"],"Eldritch Invocations":["book"]};
      w.prepared=[];
      const initial=ritualBookOptions(w,"ancient").map(o=>o[0]);
      w.choices["Ancient Secrets Initial"]=["Detect Magic","Find Familiar","Comprehend Languages"];
      const copy=ritualBookOptions(w,"ancient",true);
      w.choices["Ancient Secrets Copies"]=["Water Breathing","Commune with Nature","Detect Magic"];
      syncGrantedSpells(w);
      const granted=w.prepared.filter(p=>p.sources?.some(g=>g.feature==="Book of Ancient Secrets")).map(p=>p.n);
      const ritual=castOpts(w,spellOf("2014","Find Familiar"),"2014").map(o=>o[0]);
      const caster=spellCaster(w,spellOf("2014","Find Familiar"),"ritual","2014");
      w.choices["Eldritch Invocations"]=[];syncGrantedSpells(w);
      const removed=!w.prepared.some(p=>p.sources?.some(g=>g.feature==="Book of Ancient Secrets"));
      const f=make("2014","Fighter",5);
      f.feats=[...(f.feats||[]),{f:"Feat: Ritual Caster"}];
      f.choices={...(f.choices||{}),"Feat spell list: Ritual Caster":["Wizard"],"Feat spells: Ritual Caster":["Detect Magic","Find Familiar"],"Ritual Caster Copies":["Water Breathing","Commune with Nature"]};
      syncGrantedSpells(f);
      const feat=spellPreparationSources(f,"Water Breathing","2014").some(g=>g.ritualOnly&&g.ritualBook);
      const invalidFeat=!ritualBookSelections(f,"feat",true).includes("Commune with Nature");
      return {barb,initial,copy,granted,ritual,caster,removed,feat,invalidFeat};
    });
    check("both Barbarian ritual subclasses grant spells at their own class levels",
      books.barb.every(x=>x.grants[0]&&x.grants[1]&&x.grants[2]===(x.level>=10)&&x.options.join(",")==="ritual"),JSON.stringify(books.barb));
    check("Ancient Secrets has two initial rituals and level-capped optional copies",
      books.initial.includes("Find Familiar")&&books.granted.includes("Detect Magic")&&books.granted.includes("Find Familiar")&&books.granted.includes("Water Breathing")&&!books.granted.includes("Comprehend Languages")&&!books.granted.includes("Commune with Nature"),JSON.stringify(books));
    check("copied ritual displays transcription expense and time",books.copy.some(o=>o[0]==="Water Breathing"&&o[1].includes("150 GP")&&o[1].includes("6 h")));
    check("Ancient Secrets ritual-only casting uses Charisma and book guidance",books.ritual.join(",")==="ritual"&&books.caster.ab==="cha"&&books.caster.ritualBook);
    check("removing invocation removes its spells",books.removed);
    check("legacy Ritual Caster copies respect selected class and level",books.feat&&books.invalidFeat,JSON.stringify(books));
    const gates=await p.evaluate(()=>{
      spLoad();
      const c=pcEnsure(generateCharacter({seed:"SPELL-GATE",ed:"2024",cls:"Wizard",level:5,race:"Human",bg:"Sage",subclass:"none"}));
      /* C5 (2026-12-08) gave every 2024 summary its full rules, so a stand-in summary row checks the gate */
      if(!SP.data["2024"].some(s=>s.rulesSummary)){const L=SP.data["2024"],g=L.find(s=>s.n==="Wardaway"&&s.src==="hof"),x={...g,n:"Forge Test Summary",rulesSummary:true};for(const k of ["id","hay","hayD","aliases","catalogKey","recoveryId"])delete x[k];spPrep(x,"2024",L.length);L.push(x);}
      const summary=SP.data["2024"].find(s=>s.rulesSummary),ref=SP.data["2014"].find(s=>s.ref&&!s.srdSpell);
      const linked=SP.data["2014"].find(s=>s.srdSpell&&s.ref);
      const unique=SP.data["2024"].find(s=>!s.pend&&!s.shadow&&!SP.data["2014"].some(x=>[x.n,...(x.aliases||[])].some(n=>n.toLowerCase().replaceAll("’","'")===s.n.toLowerCase().replaceAll("’","'"))));
      c.prepared=[];
      const before=c.prepared.length,denied=togglePrep(c,summary,"2024")===false&&c.prepared.length===before;
      c.prepared=[{n:summary.n,ed:"2024",l:summary.l}];
      const savedBlocked=castOpts(c,summary,"2024").length===0&&c.prepared.some(x=>x.n===summary.n);
      const removable=togglePrep(c,summary,"2024")===false&&!c.prepared.some(x=>x.n===summary.n);
      const refBlocked=spellCastBlocked(c,ref,"2014");
      const canonical=spellOf("2014",linked.n);
      const onlyEdition=spellOf("2014",unique.n)===null;
      const normal=spellOf("2024","Detect Magic"),normalPlayable=!spellCastBlocked(c,normal,"2024");
      const owned={n:"Gate test homebrew",hb:true,pend:true,d:"Custom effect.",l:1};
      const rejected=spellCastBlocked(c,owned,"2024");c.hbPending=[{kind:"spell",ed:"2024",name:owned.n,desc:owned.d}];
      return {denied,savedBlocked,removable,refBlocked,canonical:canonical?.n===linked.srdSpell&&!canonical.ref,onlyEdition,normalPlayable,rejected,owned:!spellCastBlocked(c,owned,"2024"),summaryPool:pcSpellPool(c,"2024").includes(summary)};
    });
    check("incomplete published summaries remain visible but cannot be newly prepared or cast",gates.denied&&gates.savedBlocked&&!gates.summaryPool,JSON.stringify(gates));
    check("existing incomplete manual spell can be removed without casting",gates.removable);
    check("reference shells blocked while explicit SRD links resolve",gates.refBlocked&&gates.canonical);
    check("lookup never silently substitutes another edition",gates.onlyEdition);
    check("normal spell and owning pending homebrew still work; others are blocked",gates.normalPlayable&&gates.rejected&&gates.owned);
    const printings=await p.evaluate(()=>{
      spLoad();
      const c=pcEnsure(generateCharacter({seed:"PRINTING-TEST",ed:"2014",cls:"Wizard",level:15,race:"Human",bg:"Sage",subclass:"none"}));
      const official=SP.data["2014"].find(s=>s.n==="Catapult"&&s.src==="xge");
      const third=SP.data["2014"].find(s=>s.n==="Catapult"&&s.src==="deepm");
      const legacy={ed:"2014",n:"Catapult",l:1};
      const oldRecord=savedSpellRecord(legacy);
      /* the Xanathar's printing has full rules since C5 (2026-12-07), so it now casts */
      const sourceMatch=!!official&&oldRecord===official&&!spellRulesIncomplete(official);
      const selected=togglePrep(c,third,"2014");
      const entry=c.prepared.find(p=>p.n==="Catapult"&&!p.src);
      const identity=entry?.catalogKey===spellCatalogKey(third)&&savedSpellRecord(entry)===third;
      const copy=JSON.parse(JSON.stringify(entry));
      const reload=savedSpellRecord(copy)===third;
      const wrong={...third,src:"test-other-source"};
      SP.data["2014"].push(wrong);
      try{
        const ambiguous=savedSpellRecord({ed:"2014",n:"Catapult",l:6})===null;
        const distinct=togglePrep(c,wrong,"2014");
        const both=c.prepared.filter(p=>p.n==="Catapult"&&!p.src).length===2;
        c.prepared.push({ed:"2014",n:"Catapult",l:6,src:"Example grant",bookGrant:true,catalogKey:spellCatalogKey(wrong),sources:[{kind:"feat",name:"Example grant"}]});
        const sources=spellPreparationSources(c,"Catapult","2014",third).length===0&&spellPreparationSources(c,"Catapult","2014",wrong).length===1;
        const manual=manualPreparedSpells(c).some(p=>p.catalogKey===spellCatalogKey(third));
        removePreparedEntry(c,preparedEntryKey(entry));
        const remaining=c.prepared.some(p=>p.catalogKey===spellCatalogKey(wrong)&&!p.src)&&!c.prepared.some(p=>p.catalogKey===spellCatalogKey(third)&&!p.src);
        return {sourceMatch,selected,identity,reload,ambiguous,distinct,both,sources,manual,remaining};
      }finally{SP.data["2014"].pop();}
    });
    check("legacy spell level cannot silently select a same-name different-level printing",printings.sourceMatch,JSON.stringify(printings));
    check("new published spell selection persists exact printing identity",printings.selected&&printings.identity&&printings.reload,JSON.stringify(printings));
    check("same-name same-level ambiguous legacy entry is not resolved automatically",printings.ambiguous);
    check("independent printings can be prepared, counted and removed separately",printings.distinct&&printings.both&&printings.manual&&printings.remaining,JSON.stringify(printings));
    check("feature sources are isolated by exact spell printing",printings.sources);
    const derivedGrants=await p.evaluate(()=>{
      const a={n:"Grant identity test",l:1,src:"test-a",page:10},b={...a,src:"test-b"};
      const first={kind:"feat",name:"Test grant",book:"test-a"},second={...first,book:"test-b"};
      const grants=new Map();
      recordSpellGrant(grants,"2014",a,a,first,{free:"first"});
      recordSpellGrant(grants,"2014",a,a,first,{free:"first"});
      recordSpellGrant(grants,"2014",a,a,second,{free:"second"});
      recordSpellGrant(grants,"2014",b,b,second);
      recordSpellGrant(grants,"2014",a,null,first);
      const entries=JSON.parse(JSON.stringify([...grants.values()]));
      const c={prepared:entries};
      const aa=entries.find(e=>e.catalogKey===spellCatalogKey(a));
      const bb=entries.find(e=>e.catalogKey===spellCatalogKey(b));
      const ref=entries.find(e=>e.reference);
      return {distinct:entries.length===3&&!!aa&&!!bb&&!!ref,
        independent:aa?.sources.length===2&&bb?.sources.length===1,
        resources:aa?.sources.map(s=>s.free).join(",")==="first,second",
        filtered:spellPreparationSources(c,a.n,"2014",a).length===2&&spellPreparationSources(c,b.n,"2014",b).length===1,
        reference:!!ref&&!ref.catalogKey&&savedSpellRecord(ref)===null};
    });
    check("derived grant entries separate same-name spell printings and unresolved references",derivedGrants.distinct&&derivedGrants.reference,JSON.stringify(derivedGrants));
    check("derived grant owners and free resources survive serialization without duplicate sources",derivedGrants.independent&&derivedGrants.resources&&derivedGrants.filtered,JSON.stringify(derivedGrants));
    const constrainedGrants=await p.evaluate(()=>{
      spLoad();
      const names=[["Catapult",1,6],["Frostbite",0,5],["Power Word Pain",7,4],["Thunderclap",0,3]];
      const actual=names.map(([name,official,third])=>{
        const row=constrainedGrantSpell("2014",name,official,"xge");
        const other=constrainedGrantSpell("2014",name,third,"deepm");
        return {name,official:row?.src==="xge"&&row.l===official,third:other?.src==="deepm"&&other.l===third,wrong:constrainedGrantSpell("2014",name,official,"deepm")===null};
      });
      const rows=SP.data["2014"],a={n:"Level contract test",l:2,src:"test-a"},b={...a,src:"test-b"};
      const custom={...a,n:"Unique homebrew contract test",hb:true};
      rows.push(a,b,{...a,hb:true},custom);
      try{
        return {actual,ambiguous:constrainedGrantSpell("2014",a.n,2)===null,
          exact:constrainedGrantSpell("2014",a.n,2,"test-a")===a,
          absent:constrainedGrantSpell("2014",a.n,1)===null,
          edition:constrainedGrantSpell("2024",a.n,2)===null,
          shape:constrainedGrantSpell("2014","Shape Water",0,"xge")?.src==="xge",
          homebrew:constrainedGrantSpell("2014",custom.n,2)===null&&constrainedGrantSpell("2014",custom.n,2,undefined,true)===custom&&constrainedGrantSpell("2014",custom.n,2,"test-a",true)===null};
      }finally{rows.splice(-4);}
    });
    check("declared grant source and level disambiguate four actual spell collisions",constrainedGrants.actual.every(x=>x.official&&x.third&&x.wrong),JSON.stringify(constrainedGrants));
    check("ambiguous, absent and wrong-edition automatic printings are not substituted",constrainedGrants.ambiguous&&constrainedGrants.exact&&constrainedGrants.absent&&constrainedGrants.edition,JSON.stringify(constrainedGrants));
    check("legacy Shape Water source binding resolves only its indexed cantrip",constrainedGrants.shape);
    check("unique approved homebrew remains eligible for explicit player choices, not fixed published grants",constrainedGrants.homebrew);
    const fixedCore=await p.evaluate(()=>{
      spLoad();
      const missing=[];
      for(const [name,level] of Object.entries(FIXED_CORE_GRANT_LEVELS))for(const ed of ["2014","2024"]){
        if(ed==="2014"&&["Power Word Heal","Divine Smite"].includes(name))continue;
        const row=constrainedGrantSpell(ed,name,level,"srd");
        if(!row||row.hb||row.src||row.l!==level)missing.push({name,ed,level});
      }
      const rows=SP.data["2024"],core=constrainedGrantSpell("2024","Mending",0,"srd");
      const copies=[{...core,src:"test-supplement"},{...core,hb:true,src:"test-homebrew"},{...core,l:3,src:"test-wrong-level"}];
      rows.unshift(...copies);
      try{
        return {missing,stable:constrainedGrantSpell("2024","Mending",0,"srd")===core};
      }finally{rows.splice(0,copies.length);}
    });
    check("fixed core grant contracts resolve every supported edition printing",fixedCore.missing.length===0,JSON.stringify(fixedCore.missing));
    check("fixed grant core binding ignores earlier homonyms from homebrew and supplemental catalogs",fixedCore.stable);
    const fixedTracks=await p.evaluate(()=>{
      spLoad();
      const missing=[];
      for(const [ed,table] of Object.entries(FIXED_TRACK_PRINTINGS))for(const [name,[canonical,level,book]] of Object.entries(table)){
        const row=constrainedGrantSpell(ed,canonical,level,book);
        if(!row||row.hb||row.l!==level||(row.src||"srd")!==book)missing.push({ed,name,canonical,level,book});
      }
      const results=[];
      for(const ed of ["2014","2024"]){
        const rows=SP.data[ed],core=constrainedGrantSpell(ed,"Fireball",3,"srd");
        const fake={...core,src:"test-foreign-fireball"};
        rows.unshift(fake);
        try{
          const c=pcEnsure(generateCharacter({seed:"FIXED-DOMAIN-"+ed,ed,cls:"Cleric",subclass:"Light Domain",level:5,race:"Human",bg:"Acolyte"}));
          syncGrantedSpells(c);
          const grant=c.prepared.find(p=>p.bookGrant&&p.n==="Fireball"&&p.sources?.some(s=>s.name==="Light Domain"));
          results.push({ed,exact:!!grant&&grant.catalogKey===spellCatalogKey(core)&&savedSpellRecord(grant)===core});
        }finally{rows.shift();}
      }
      const aliases=fixedTrackContract("2014","Nystul's Magic Aura")?.[0]==="Arcanist's Magic Aura"&&fixedTrackContract("2024","Branding Smite")?.[0]==="Shining Smite";
      return {missing,results,aliases};
    });
    check("fixed track metadata matches the emitted catalog by edition, source and level",fixedTracks.missing.length===0,JSON.stringify(fixedTracks.missing));
    check("generated Light Domain grants ignore a same-name supplemental spell in both editions",fixedTracks.results.every(x=>x.exact),JSON.stringify(fixedTracks.results));
    check("legacy and revised spell aliases retain their canonical printing contracts",fixedTracks.aliases);
    const openGrantAudit=await p.evaluate(()=>{
      spLoad();const missing=[];let checked=0,unresolved=0;
      for(const ed of ["2014","2024"])for(const [key,contract] of Object.entries(OPEN_SUBCLASS_GRANT_PRINTINGS[ed])){
        if(!contract){unresolved++;continue;}
        checked++;
        const row=constrainedGrantSpell(ed,...contract);
        if(!row||row.hb||(row.src||"srd")!==contract[2]||row.l!==contract[1])missing.push([ed,key,contract]);
      }
      const alias=openSubclassGrantContract("2024","toh","Branding Smite",2);
      const native=alias&&constrainedGrantSpell("2024",...alias);
      const rows=SP.data["2024"];if(!native)return {missing,checked,unresolved,alias:false,isolation:false};
      rows.unshift({...native,src:"test-open-grant-homonym"});
      try{return {missing,checked,unresolved,alias:alias[0]==="Shining Smite",bloodbound:openSubclassGrantContract("2014","toh","Bloodbound",1)===null,isolation:constrainedGrantSpell("2024",...alias)===native};}
      finally{rows.shift();}
    });
    check("supplemental subclass grant printings match the emitted edition and spell level",openGrantAudit.checked===364&&openGrantAudit.unresolved===2&&openGrantAudit.missing.length===0&&openGrantAudit.alias&&openGrantAudit.bloodbound,JSON.stringify(openGrantAudit));
    check("supplemental subclass spell printing excludes injected unrelated homonym",openGrantAudit.isolation);

    const wowDynamicGrants=await p.evaluate(()=>{
      spLoad();
      const missing=Object.entries(WOW_DYNAMIC_GRANT_PRINTINGS).filter(([name,[canonical,level,book]])=>{
        const row=constrainedGrantSpell("2024",canonical,level,book);
        return !row||row.hb||(row.src||"srd")!==book||row.l!==level;
      }).map(([name])=>name);
      const rows=SP.data["2024"],native=constrainedGrantSpell("2024","Rune Strike",1,"wow");
      const injected=[{...native,src:"test-unrelated"},{...native,l:3,src:"test-wrong-level"}];
      rows.unshift(...injected);
      try{
        const c=dynamicGrantContract("2024","wow","Rune Strike");
        return {missing,count:Object.keys(WOW_DYNAMIC_GRANT_PRINTINGS).length,
          native:c&&constrainedGrantSpell("2024",...c)===native,
          unbound:dynamicGrantContract("2014","wow","Rune Strike")===null&&dynamicGrantContract("2024","unrelated","Rune Strike")===null&&dynamicGrantContract("2024","wow","Unknown spell")===null,
          nonGate:dynamicGrantContract("2024","wow","Breath of Eons")?.[1]===4};
      }finally{rows.splice(0,injected.length);}
    });
    check("Warcraft dynamic grant contracts match revised catalog sources and spell levels",wowDynamicGrants.count===62&&wowDynamicGrants.missing.length===0,JSON.stringify(wowDynamicGrants));
    check("Warcraft dynamic grants exclude foreign names and preserve actual spell levels",wowDynamicGrants.native&&wowDynamicGrants.unbound&&wowDynamicGrants.nonGate,JSON.stringify(wowDynamicGrants));

    const grantChoices=await p.evaluate(()=>{
      spLoad();
      const rows=SP.data["2024"],core=constrainedGrantSpell("2024","Cure Wounds",1,"srd");
      const a={...core,n:"Choice isolation test",c:["Cleric"],src:"test-choice-a"},
        b={...a,c:["Wizard"],src:"test-choice-b"},
        wrong={...a,l:0,src:"test-choice-c"},pending={...a,pend:true,src:"test-choice-d"},
        custom={...a,n:"Unique custom choice",hb:true,src:"test-choice-e"};
      const injected=[a,b,wrong,pending,custom];rows.unshift(...injected);
      try{
        const cleric=s=>(s.c||[]).includes("Cleric");
        const wizard=s=>(s.c||[]).includes("Wizard");
        const exact=eligibleGrantChoice("2024",a.n,1,cleric)===a&&eligibleGrantChoice("2024",a.n,1,wizard)===b;
        const ambiguous=eligibleGrantChoice("2024",a.n,1,()=>true)===null;
        const levels=eligibleGrantChoice("2024",a.n,0,cleric)===wrong&&eligibleGrantChoice("2024",a.n,2,cleric)===null;
        const customChoice=eligibleGrantChoice("2024",custom.n,1,cleric)===custom;
        const c=pcEnsure(generateCharacter({seed:"CHOICE-SAFE-MI",ed:"2024",cls:"Fighter",level:4,race:"Dwarf",bg:"Acolyte",subclass:"none",bonusFeats:[{n:"Magic Initiate",a:"wis"}]}));
        // The helper must remain source/level safe even when a same-name record is earlier in the catalog.
        const noCross=eligibleGrantChoice("2014",a.n,1,cleric)===null;
        return {exact,ambiguous,levels,customChoice,noCross,character:!!c,prayer:fixedTrackContract("2024","Prayer of Healing")?.[1]===2};
      }finally{rows.splice(0,injected.length);}
    });
    check("choice grants resolve only a unique eligible list and spell level",grantChoices.exact&&grantChoices.ambiguous&&grantChoices.levels&&grantChoices.noCross,JSON.stringify(grantChoices));
    check("unique approved homebrew choices and revised Prayer of Healing contract remain supported",grantChoices.customChoice&&grantChoices.prayer);




    const sec = await p.evaluate(() => { const s = document.querySelector("#sec-spells"), a = document.querySelector("#sec-attacks"); return { slots: !!(s && s.querySelector(".slots [data-use]")), dc: !!(s && /Spell save DC/.test(s.textContent)), browse: !!(s && s.querySelector("[data-spells]")), atkSlots: !!(a && a.querySelector(".slots")), atkTitle: a && a.querySelector("h3").textContent }; });
    check("the slot tracker, spell DC and Browse are in the Spells box", sec.slots && sec.dc && sec.browse, JSON.stringify(sec));
    check("the Attacks box keeps just attacks", !sec.atkSlots && sec.atkTitle === "Attacks", JSON.stringify(sec));
    check("each level shows its slots left", await p.evaluate(() => /4 of 4 slots left/.test(document.querySelector("#rcPrepared").textContent) && /3 of 3 slots left/.test(document.querySelector("#rcPrepared").textContent)));
    await p.click(bubble("Cure Wounds")); await p.waitForTimeout(200);
    const w = await p.evaluate(() => { const m = document.querySelector("#actModal.open"); if (!m) return null; const r = m.querySelector(".spell-rules"); const b = s => m.querySelector(`[data-castlv="${s}"]`); return { rules: r && r.offsetParent && /touch/i.test(r.textContent), l1: b("slot1") && b("slot1").getAttribute("aria-pressed"), l2: b("slot2") && b("slot2").textContent.trim(), l3dis: b("slot3") && b("slot3").disabled, fx: (m.querySelector("#castFx") || {}).textContent || "" }; });
    check("tapping a bubble opens the full rules", w && w.rules, JSON.stringify(w));    check("the window's wording doesn't repeat 'level'", await p.evaluate(() => !/level[- ]level/i.test(document.querySelector("#actModal").textContent)));
    check("the lowest level with a slot is picked first", w && w.l1 === "true");
    check("a level button shows its slots left", w && /2nd/.test(w.l2) && /3 left/.test(w.l2), w && w.l2);
    check("a used-up level is greyed out", w && w.l3dis === true);
    check("the effect line shows the dice at the picked level", w && /1d8/.test(w.fx), w && w.fx);
    await p.click('#actModal [data-castlv="slot2"]'); await p.waitForTimeout(100);
    check("picking a higher level changes the dice", /2d8/.test(await p.locator("#castFx").textContent()), await p.locator("#castFx").textContent());
    await p.click("#actModal [data-castgo]"); await p.waitForTimeout(300);
    check("Cast spends the picked level's slot", await p.evaluate(id => { const c = PCS.roster.find(x => x.id === id); return (+c.used.slot2 || 0) === 1 && !(+c.used.slot1 || 0); }, id));
    await p.evaluate(() => actClose());
    // every slot that fits is used up: nothing is picked, and Cast waits for a choice
    await p.evaluate(id => { const c = PCS.roster.find(x => x.id === id); c.used = { slot3: 2 }; renderRosterTab(); }, id); await p.waitForTimeout(200);
    await p.click(bubble("Spirit Guardians")).catch(() => {});
    const none = await p.evaluate(() => { const m = document.querySelector("#actModal.open"); if (!m) return null; return { picked: [...m.querySelectorAll('[data-castlv][aria-pressed="true"]')].map(b => b.dataset.castlv), cast: m.querySelector("[data-castgo]").disabled, fx: m.querySelector("#castFx").textContent }; });
    check("with no slots left, nothing is picked and Cast waits for a choice", none && !none.picked.length && none.cast && /No slots left/.test(none.fx), JSON.stringify(none));
    await p.click('#actModal [data-castlv="free"]'); await p.waitForTimeout(100);
    check("…choosing Without a slot then allows Cast", await p.evaluate(() => !document.querySelector("#actModal [data-castgo]").disabled));
    check("the spell window is wider than other pop-ups", await p.evaluate(() => document.querySelector("#actModal .box").getBoundingClientRect().width > 560));
    await p.evaluate(() => { actClose(); actDialog('<h3 id="actTitle">x</h3>'); });
    check("…and other pop-ups don't keep its width", await p.evaluate(() => !document.querySelector("#actBox").classList.contains("spell-box")));
    await p.evaluate(() => actClose()); await p.evaluate(() => renderRosterTab()); await p.waitForTimeout(200);
    await p.click(bubble("Sacred Flame")); await p.waitForTimeout(200);
    check("a cantrip has no slot buttons, and can be cast", await p.evaluate(() => !document.querySelector('#actModal [data-castlv^="slot"]') && !!document.querySelector("#actModal [data-castgo]")));
    await p.evaluate(() => actClose());
    await p.click('#rcPrepared [data-unprep="2014|Bless"]'); await p.waitForTimeout(200);
    check("the ✕ still removes a spell", await p.evaluate(id => !PCS.roster.find(x => x.id === id).prepared.some(s => s.n === "Bless"), id));
    // a non-caster's feat spells: no ✕ (the feat would bring them back)
    check("a non-caster's feat spells have no ✕", await p.evaluate(() => { const c = pcEnsure(generateCharacter({ seed: "MI1", cls: "Fighter", level: 2, ed: "2014" })); c.prepared = [{ n: "Fire Bolt", l: 0, ed: "2014", src: "Magic Initiate" }]; const h = preparedHTML(c, true); return /data-spell=/.test(h) && !/data-unprep=/.test(h); }));
    // a newly forged (unsaved) character uses the same sheet as saved ones (one Characters tab since 2026-11-19)
    await p.goto(URL + "#character"); await p.waitForTimeout(300);
    await p.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "CAST2", name: "Brother Tam", cls: "Cleric", level: 3, ed: "2014" })); currentPC.prepared = [{ n: "Cure Wounds", l: 1, ed: "2014" }]; renderPC(); });
    await p.waitForTimeout(200);
    check("a new character's sheet has the Spells box with DC and slots, not under Attacks", await p.evaluate(() => { const s = document.querySelector("#sec-spells"); return !!document.querySelector("#rosterMain .draft-bar") && !!s && /Spell save DC/.test(s.textContent) && /slot/i.test(s.textContent) && ![...document.querySelectorAll("#rosterMain h3")].some(h => /Spellcasting/.test(h.textContent)); }));
    await p.click(bubble("Cure Wounds")); await p.waitForTimeout(200);
    check("a new character's spell opens the window with Cast", await p.evaluate(() => { const m = document.querySelector("#actModal.open"); return !!m && !!m.querySelector(".spell-rules") && !!m.querySelector("[data-castgo]"); }));
    await ctx.close();
  }
  for (const ed of ["2014", "2024"]) {
    const { ctx, p } = await open(1300, 900);
    await p.goto(URL + "#roster");
    await p.waitForFunction(() => typeof renderRosterTab === "function" && !!spellOf("2024","False Life"));
    const awards = await p.evaluate(ed => {
      const get = (n, slot, how) => selfSpellTempHP(spellOf(ed,n), ed, slot, how);
      const duplicate = { ...spellOf(ed,"False Life"), hb:true };
      return {
        armor:get("Armor of Agathys",3)?.amount,
        vigor:get("False Life",1,"invocation:vigor"),
        heroism:get("Heroism",1),
        duplicate:selfSpellTempHP(duplicate,ed,1,"slot1"),
        viper:ed==="2024"?get("Syluné's Viper",4)?.amount:null
      };
    }, ed);
    check(`${ed} auto-grants use exact self-cast printings, never Heroism or a homebrew homonym`,
      awards.armor===15 && (ed==="2024"?awards.vigor?.amount===12 && awards.viper===20:awards.vigor?.dice==="1d4+4")
      && awards.heroism===null && awards.duplicate===null, JSON.stringify(awards));
    const id = await p.evaluate(ed => {
      const c = pcEnsure(generateCharacter({ seed:"TEMP-" + ed, name:"Temp HP Wizard", cls:"Wizard", level:5, ed }));
      c.prepared = [{n:"False Life", l:1, ed}];
      c.hpCur = c.hp - 2;
      c.used = {};
      PCS.roster.push(c); RC.id = c.id; pcPersist(); renderRosterTab();
      return c.id;
    }, ed);
    const spell = p.locator(`#rcPrepared [data-spell="${ed}|False Life"]`);
    const at = async slot => {
      await spell.click();
      await p.locator(`#actModal [data-castlv="slot${slot}"]`).click();
      await p.evaluate(() => { window.savedTempRandom = Math.random; Math.random = () => .5; });
      await p.locator("#actModal [data-castgo]").click();
      await p.evaluate(() => { Math.random = window.savedTempRandom; delete window.savedTempRandom; if (document.querySelector("#actModal.open")) actClose(); });
    };
    await at(2);
    const expected = ed === "2014" ? 12 : 15;
    const first = await p.evaluate(() => {const c=rosterCur();return {temp:c.hpTemp, cur:c.hpCur, max:c.hp, slot:c.used.slot2};});
    check(`${ed} False Life at level 2 updates Temp HP, not current HP, and spends one slot`,
      first.temp === expected && first.cur === first.max - 2 && first.slot === 1, JSON.stringify(first));
    await at(1);
    check(`${ed} a smaller award neither stacks nor lowers existing Temp HP`,
      await p.evaluate(n => rosterCur().hpTemp === n && rosterCur().used.slot1 === 1, expected));
    await p.reload();
    await p.waitForFunction(id => PCS.roster.some(c => c.id === id), id);
    check(`${ed} temporary HP is saved and displayed on reload`, await p.evaluate(({id,expected}) => {
      RC.id=id; renderRosterTab();
      return rosterCur().hpTemp === expected && +document.querySelector('[data-rf="hpTemp"]').value === expected;
    }, {id,expected}));
    await ctx.close();
  }
  {
    const { ctx, p } = await open(375, 812, true);
    await p.goto(URL + "#roster"); await p.waitForTimeout(400);
    await setup(p); await p.evaluate(() => renderRosterTab()); await p.waitForTimeout(300);
    await p.getByRole("tab", { name: "Spells", exact: true }).tap();
    const h = await p.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().height), bubble("Cure Wounds"));
    check("phone: bubbles are at least 44px tall", h >= 44, `${h}px`);
    await p.locator(bubble("Cure Wounds")).tap();
    await p.waitForSelector("#actModal.open");
    check("phone: the spell window fits the screen width", await p.evaluate(() => { const b = document.querySelector("#actModal.open .box"); return !!b && b.getBoundingClientRect().right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }));
    await p.locator("#actModal [data-castgo]").tap();
    check("phone: casting after the spell shortcut spends the slot", await p.evaluate(() => rosterCur().used.slot1 === 1));
    await ctx.close();
  }
  {
    const { ctx, p } = await open(1300, 900);
    await p.goto(URL + "#roster");
    await p.evaluate(() => {
      const bonusFeats = [{ n: "Fey Touched", a: "wis" }, { n: "Telekinetic", a: "int" }];
      const c = generateCharacter({ seed: "FEATCAST", cls: "Fighter", subclass: "none", race: "Dwarf", bg: "Acolyte", level: 4, ed: "2024", bonusFeats });
      c.bonusFeats = bonusFeats;
      c.choices = { "Feat: Magic Initiate": ["c:Guidance", "s:Bless"] };
      c.prepared = [{ n: "Bless", l: 1, ed: "2024", src: "Magic Initiate" }];
      PCS.roster.push(pcEnsure(c)); RC.id = c.id; pcPersist(); renderRosterTab();
    });
    const spell = n => p.locator(`#rcPrepared [data-spell="2024|${n}"]`);
    await spell("Bless").waitFor();
    check("saved Magic Initiate choices rebuild the spell list without duplicate entries",
      await spell("Bless").count() === 1 && await spell("Guidance").count() === 1
      && /Feat · Magic Initiate/.test(await spell("Bless").locator("..").textContent()));
    check("feat spells and abilities reach a noncaster's sheet and print export",
      await spell("Mage Hand").count() === 1 && await p.getByText("Telekinetic Shove", { exact: true }).count() === 1
      && await p.evaluate(() => /Granted spells/.test(sheetDoc(rosterCur())) && /Misty Step/.test(sheetDoc(rosterCur()))));
    await p.locator('[data-choice="Feat spells: Fey Touched"]').selectOption("Bless");
    check("spells granted by two feats keep both sources on one row",
      await spell("Bless").count() === 1 && /Fey Touched/.test(await spell("Bless").locator("..").textContent()));
    await spell("Misty Step").click();
    const free = p.locator('#actModal [data-castlv^="featSpell:"]');
    await free.click();
    check("the feat casts with the ASI ability",
      await p.evaluate(() => spellCaster(rosterCur(), spellOf("2024", "Misty Step"), document.querySelector("#castSlot").value).ab === "wis"));
    await p.locator("#actModal [data-castgo]").click();
    await p.evaluate(() => actClose());
    await spell("Misty Step").click();
    check("the free cast is spent and the feat-only spell has no untracked cast",
      await free.isDisabled() && await p.locator('#actModal [data-castlv="free"]').count() === 0);
    await p.evaluate(() => actClose());
    await p.reload();
    await spell("Misty Step").click();
    check("the tracked free cast is still spent after reloading", await free.isDisabled());
    await p.evaluate(() => actClose());
    await p.evaluate(() => { pcRest(rosterCur(), "long"); pcPersist(); renderRosterMain(); });
    await spell("Misty Step").click();
    check("a long rest restores the feat cast", await free.isEnabled());
    await p.evaluate(() => actClose());
    await p.getByRole("button", { name: "Remove Fey Touched" }).click();
    await p.getByRole("button", { name: "Remove", exact: true }).click();
    await spell("Misty Step").waitFor({ state: "detached" });
    check("removing a feat removes only that feat's spell grants",
      await spell("Misty Step").count() === 0 && await spell("Bless").count() === 1
      && !/Fey Touched/.test(await spell("Bless").locator("..").textContent()));
    await ctx.close();
  }
  // multiclass into a caster (owner's bug, 2026-11-18): a Fighter/Wizard prepares Wizard spells
  {
    const { ctx, p } = await open(1300, 900);
    await p.goto(URL + "#roster"); await p.waitForTimeout(400);
    const mc = await p.evaluate(() => {
      const fw = pcEnsure(generateCharacter({ seed: "MCF", name: "Gruff", cls: "Fighter", level: 3, ed: "2014", multi: [{ cls: "Wizard", lv: 2 }] }));
      const pool = pcSpellPool(fw, "2014").map(s => s.n);
      const cw = pcEnsure(generateCharacter({ seed: "MCC", cls: "Cleric", level: 3, ed: "2014", multi: [{ cls: "Wizard", lv: 1 }] }));
      const pool2 = pcSpellPool(cw, "2014").map(s => s.n);
      PCS.roster.push(fw); RC.id = fw.id; renderRosterTab();
      return { fwMM: pool.includes("Magic Missile"), fwFire: pool.includes("Fire Bolt"), fwBall: pool.includes("Fireball"), fwN: pool.length,
        cwSW: pool2.includes("Spiritual Weapon"), cwMM: pool2.includes("Magic Missile"), cwMisty: pool2.includes("Misty Step"),
        ph: (document.querySelector("#rcPrepQ") || {}).placeholder || "" };
    });
    check("a Fighter/Wizard can prepare Wizard spells and cantrips", mc.fwMM && mc.fwFire && !mc.fwBall, JSON.stringify(mc));
    check("a Cleric 3 / Wizard 1 gets both lists, each up to its own level", mc.cwSW && mc.cwMM && !mc.cwMisty, JSON.stringify(mc));
    check("the spell search names the casting class, not Fighter", /Wizard/.test(mc.ph) && !/Fighter/.test(mc.ph), mc.ph);
    const br = await p.evaluate(() => { const b = document.querySelector("#view-roster [data-spells]"); return b ? { d: b.dataset.spells, t: b.textContent } : null; });
    check("My Characters: Browse opens the Wizard list for a Fighter/Wizard", br && /^Wizard\|/.test(br.d) && /Wizard/.test(br.t) && !/Fighter/.test(br.t), JSON.stringify(br));
    const warn = await p.evaluate(() => { spLoad(); const fw = PCS.roster.find(x => x.id === RC.id); let said = ""; const old = toast; toast = m => { said += m + " | "; }; SP.target = fw.id; SP.ed = "2014"; try { spPrepToggle(SP.data["2014"].find(s => s.n === "Magic Missile")); } finally { toast = old; } return said; });
    check("Spells tab: preparing a Wizard spell for a Fighter/Wizard gives no wrong-list warning", !/isn't on the/.test(warn), warn);
    await ctx.close();
  }
  // A spell preview on the character sheet is informative, not a cast or a preparation action.
  {
    const {ctx,p}=await open(1300,900);
    await p.goto(URL+"#roster");
    await p.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PREP-DETAIL",cls:"Cleric",race:"Dwarf",subclass:"Light Domain",level:3,ed:"2024"}));
      c.prepared=[]; PCS.roster.push(c); RC.id=c.id; renderRosterTab();
    });
    await p.locator('#sec-spells [data-ra="prep"]').click();
    const search=p.locator("#rcPrepQ"), edition=p.locator("#rcPrepEd");
    await search.fill("Cure Wounds");
    const pick=p.getByRole("button",{name:"Spell details: Cure Wounds",exact:true});
    const dialog=p.getByRole("dialog",{name:"Cure Wounds",exact:true});
    const snapshot=()=>p.evaluate(()=>{const c=rosterCur();return JSON.stringify([c.prepared,c.used]);});
    const before=await snapshot();
    await edition.selectOption("2014");
    await pick.focus(); await p.keyboard.press("Enter");
    const legacy=await dialog.textContent();
    check("spell preparation opens the selected 2014 spell details",/2014 rules.*Casting time.*Range.*Components.*Duration.*1d8/is.test(legacy));
    check("viewing details does not prepare or cast the spell",await snapshot()===before && await dialog.getByRole("button",{name:/prepare|cast/i}).count()===0);
    await p.keyboard.press("Escape"); await dialog.waitFor({state:"hidden"});
    check("closing the spell detail restores focus and keeps the search",await pick.evaluate(b=>b===document.activeElement) && await search.inputValue()==="Cure Wounds");
    await ctx.close();
  }
  {
    const {ctx,p}=await open(390,844,true);
    await p.goto(URL+"#roster");
    await p.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"PREP-DETAIL-PHONE",cls:"Cleric",race:"Dwarf",subclass:"Light Domain",level:3,ed:"2024"}));
      c.prepared=[]; PCS.roster.push(c); RC.id=c.id; renderRosterTab();
    });
    await p.getByRole("tab",{name:"Spells",exact:true}).tap();
    await p.locator('#sec-spells [data-ra="prep"]').tap();
    await p.locator("#rcPrepEd").selectOption("2024");
    await p.locator("#rcPrepQ").fill("Cure Wounds");
    const pick=p.getByRole("button",{name:"Spell details: Cure Wounds",exact:true});
    check("phone: the spell details button is easy to tap",await pick.evaluate(b=>b.getBoundingClientRect().height>=44));
    await pick.tap();
    const dialog=p.getByRole("dialog",{name:"Cure Wounds",exact:true});
    check("spell preview fits on a phone and shows revised rules",/2024 rules.*2d8/is.test(await dialog.textContent()) && await dialog.evaluate(d=>d.getBoundingClientRect().right<=innerWidth && d.getBoundingClientRect().left>=0));
    await dialog.getByRole("button",{name:"Close",exact:true}).tap();
    await p.locator('#rcPrepList .prep-spell-result').filter({has:pick}).getByRole("button",{name:"+ Prepare",exact:true}).tap();
    check("the separate Prepare button still prepares the correct edition",await p.locator('#rcPrepared [data-spell="2024|Cure Wounds"]').count()===1 && await p.locator('#rcPrepared [data-spell="2014|Cure Wounds"]').count()===0);
    await ctx.close();
  }
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll spell window checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

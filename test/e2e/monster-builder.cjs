// The monster builder's Senses, languages & defenses box (2026-11-25): every field has a drop-down.
// Run with:  npm run test:mbuild
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let fails = 0;
const CRS = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)], crSteps = cr => CRS.indexOf(cr);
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
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#monsters"); await p.waitForFunction(() => typeof mbCompile === "function");
    await p.click('label.opt:has(input[name="monMode"][value="build"])'); await p.waitForTimeout(300);

    // senses: each is a drop-down of distances
    const senses = await p.evaluate(() => ["dark", "blind", "tremor", "true"].map(k => { const el = document.querySelector(`#mbForm [data-mb="senses.${k}"]`); return el && el.tagName === "SELECT" && [...el.options].some(o => o.value === "60") && [...el.options].some(o => o.value === ""); }));
    check("each sense is a drop-down of distances, with none", senses.every(Boolean), JSON.stringify(senses));
    await p.selectOption('#mbForm [data-mb="senses.blind"]', "30"); await p.waitForTimeout(400);
    check("picking blindsight 30 ft. shows in the stat block", await p.evaluate(() => /blindsight 30 ft\./.test(document.querySelector("#mbPreview").textContent)));

    // languages and defences: a drop-down beside each that adds to the list
    const picks = await p.evaluate(() => ["lang", "res", "imm", "vul", "ci"].map(k => { const s = document.querySelector(`#mbForm select[data-mbpick="${k}"]`); return s ? s.options.length : 0; }));
    check("languages, resistances, immunities, vulnerabilities and condition immunities each have a drop-down", picks.every(n => n > 5), JSON.stringify(picks));
    await p.selectOption('#mbForm select[data-mbpick="lang"]', "Common");
    await p.selectOption('#mbForm select[data-mbpick="lang"]', "Draconic");
    await p.selectOption('#mbForm select[data-mbpick="lang"]', "telepathy 60 ft.");
    check("languages add up, replacing the dash", await p.evaluate(() => document.querySelector("#mbLang").value === "Common, Draconic, telepathy 60 ft." && MB.f.lang === "Common, Draconic, telepathy 60 ft."), await p.evaluate(() => document.querySelector("#mbLang").value));
    await p.selectOption('#mbForm select[data-mbpick="lang"]', "Common");
    check("picking one already there doesn't add it twice", await p.evaluate(() => document.querySelector("#mbLang").value === "Common, Draconic, telepathy 60 ft."));
    check("the drop-down goes back to its prompt", await p.evaluate(() => document.querySelector('#mbForm select[data-mbpick="lang"]').value === ""));
    await p.selectOption('#mbForm select[data-mbpick="res"]', "cold");
    await p.selectOption('#mbForm select[data-mbpick="res"]', "bludgeoning, piercing, and slashing from nonmagical attacks");
    check("a resistance with commas joins with a semicolon", await p.evaluate(() => document.querySelector("#mbRes").value === "cold; bludgeoning, piercing, and slashing from nonmagical attacks"), await p.evaluate(() => document.querySelector("#mbRes").value));
    await p.selectOption('#mbForm select[data-mbpick="imm"]', "poison");
    await p.selectOption('#mbForm select[data-mbpick="vul"]', "radiant");
    await p.selectOption('#mbForm select[data-mbpick="ci"]', "poisoned");
    await p.selectOption('#mbForm select[data-mbpick="ci"]', "exhaustion");
    await p.waitForTimeout(400);
    const prev = await p.evaluate(() => document.querySelector("#mbPreview").textContent);
    check("the stat block shows them all", /Common, Draconic, telepathy 60 ft\./.test(prev) && /poisoned, exhaustion/.test(prev) && /radiant/.test(prev), prev.slice(0, 400));
    check("the text boxes can still be typed in", await p.evaluate(() => ["#mbLang", "#mbRes", "#mbImm", "#mbVul", "#mbCI"].every(s => document.querySelector(s).tagName === "INPUT")));

    // editing a copy of a monster with an unusual distance keeps it
    await p.evaluate(() => { const m = Object.assign(mbCompile(mbBlank()), { senses: "darkvision 45 ft., passive Perception 10", n: "Odd" }); mbOpen(mbFromMonster(m)); });
    check("an unusual distance from a copied monster stays picked", await p.evaluate(() => document.querySelector('#mbForm [data-mb="senses.dark"]').value === "45"));
    /* recommended CR (2026-11-25): how close it gets to the SRD monsters' real CRs (the Guide's table measured 0.76 / 0.74) */
    const acc = await p.evaluate(() => { bsLoad(); return ["2014", "2024"].map(ed => { const L = BS.data[ed].filter(m => !m.src && m.cr >= 0.125); return L.filter(m => Math.abs(crIdx(crRecommend(m).cr) - crIdx(m.cr)) <= 1).length / L.length; }); });
    check("recommended CR is within 1 of the real CR for at least 70% of SRD monsters (2014, 2024)", acc.every(a => a >= 0.7), acc.map(a => a.toFixed(2)).join(", "));
    const owl = await p.evaluate(() => { bsLoad(); const m = BS.data["2014"].find(x => x.n === "Owlbear"); return crRecommend(m).cr; });
    check("an Owlbear (CR 3) comes out within 1 CR", [2, 3, 4].includes(owl), String(owl));
    /* the builder shows it, and features move it */
    await p.evaluate(() => {
      const f = mbBlank(); Object.assign(f, { name: "Test Brute", cr: 1, ac: 15, hdN: 15, hdD: 10, scores: [18, 12, 16, 6, 10, 8] });
      f.actions = [{ n: "Multiattack", t: "The brute makes two Slam attacks." }, { n: "Slam", t: "Melee Weapon Attack: +6 to hit, reach 5 ft., one target. Hit: 13 (2d8 + 4) bludgeoning damage." }];
      mbOpen(f);
    });
    await p.waitForTimeout(500);
    const rec0 = await p.evaluate(() => ({ text: document.querySelector("#mbCRRec").textContent, cr: MB.rec && MB.rec.cr }));
    check("the builder shows a recommended CR with defense and offense", /Recommended: CR \d/.test(rec0.text) && /defense/i.test(rec0.text) && /offense/i.test(rec0.text), rec0.text);
    await p.evaluate(() => { MB.f.legend = [{ n: "Slam", t: "The brute makes one Slam attack." }, { n: "Stomp (Costs 2 Actions)", t: "Melee Weapon Attack: +6 to hit, reach 5 ft. Hit: 20 (3d10 + 4) bludgeoning damage." }]; MB.f.traits = [{ n: "Legendary Resistance (3/Day)", t: "If the brute fails a saving throw, it can choose to succeed instead." }]; mbFillForm(); });
    await p.waitForTimeout(500);
    const rec1 = await p.evaluate(() => ({ text: document.querySelector("#mbCRRec").textContent, cr: MB.rec && MB.rec.cr }));
    check("legendary actions and resistance raise it by at least 2 CR", crSteps(rec1.cr) - crSteps(rec0.cr) >= 2 && /Legendary actions/.test(rec1.text) && /Legendary Resistance/.test(rec1.text), `${rec0.cr} -> ${rec1.cr}: ${rec1.text}`);
    await p.click("[data-mbcruse]"); await p.waitForTimeout(300);
    check("Use CR sets the challenge rating", await p.evaluate(cr => +document.querySelector("#mbCR").value === cr && +MB.f.cr === cr, rec1.cr));
    check("…and the button goes once they match", await p.evaluate(() => !document.querySelector("[data-mbcruse]")));
    const camps = await p.evaluate(() => {
      const titan = blankCampaign("Undead Titan"), other = blankCampaign("Other Campaign");
      Store.save(titan); Store.save(other); renderCampList();
      const f = mbBlank(); Object.assign(f, { name: "Goblin", hp: 88, ac: 19, cr: 7, actions: [{ n: "Titan Spark", t: "The goblin casts fireball." }] });
      mbOpen(f);
      return { titan: titan.id, other: other.id };
    });
    await p.click("#mbSave");
    check("a private monster with the same name leaves the campaign's catalog and stats alone", await p.evaluate(id => {
      const c = Store.get(id), enc = newEncounter(null, "Test", 3, []);
      const stats = makeEnemies([{ name: "Goblin", stat: "Goblin", cr: .25, count: 1 }], c)[0];
      return stats.hp !== 88 && !encMonsterList(c).includes("Campaign creature") && fightMonster({ stat: "Goblin" }, c).mon.hp !== 88;
    }, camps.titan));
    await p.selectOption("#mbCamp", camps.titan);
    await p.click("#mbToCamp");
    check("explicit addition puts the homebrew copy and its stats in only the selected campaign", await p.evaluate(({ titan, other }) => {
      const c = Store.get(titan), outside = Store.get(other), b = c.bestiary[0];
      const group = { name: b.name, stat: b.name, cr: 7, count: 1 };
      const m = makeEnemies([group], c)[0];
      return b.name !== "Goblin" && m.hp === 88 && m.ac === 19 &&
        fightMonster(m, c).mon.actions.some(([name]) => name === "Titan Spark") &&
        !fightMonster(m, outside) && encMonsterList(c).includes(b.name);
    }, camps));
    await p.fill("#mbName", "A private revision");
    await p.click("#mbSave");
    check("private edits don't change a monster already added to a campaign", await p.evaluate(id => {
      const c = Store.get(id), b = c.bestiary[0];
      return fightMonster({ stat: b.name }, c).mon.n === "Goblin" && MB.lib.some(f => f.name === "A private revision");
    }, camps.titan));
    // Phase 6: membership must distinguish same-name book printings and custom copies.
    const identity = await p.evaluate(() => {
      const m = { n: "Test Monster", id: "2014-99", src: "book-a" };
      const saved = { name: m.n, srd: m.id, ed: "2014", src: m.src };
      return [
        bsCampaignMatch(saved, m, "2014"),
        !bsCampaignMatch({ ...saved, srd: "2014-98" }, m, "2014"),
        !bsCampaignMatch({ ...saved, src: "book-b" }, m, "2014"),
        !bsCampaignMatch({ ...saved, ed: "2024" }, m, "2014"),
        bsCampaignMatch({ name: m.n, ed: "2014", src: m.src }, m, "2014"),
        !bsCampaignMatch({ name: m.n, ed: "2014", src: "book-b" }, m, "2014"),
        bsCampaignMatch({ srd: "custom-key", ed: "custom" }, { n: m.n, key: "custom-key" }, "custom"),
        !bsCampaignMatch({ name: m.n, ed: "custom" }, { n: m.n, key: "custom-key" }, "custom")
      ];
    });
    check("campaign membership is edition-, source- and printing-specific", identity.every(Boolean), JSON.stringify(identity));
    const printing = await p.evaluate(() => {
      const a = { n: "Printing Test", src: "book-a", page: 10, id: "2014-10" };
      const b = { ...a, src: "book-b", id: "2014-11" };
      const saved = { name: a.n, ed: "2014", src: a.src, srd: a.id, monsterRef: bsPrintingRef(a, "2014"), monsterName: a.n };
      const moved = { ...a, id: "2014-20" };
      const core = dmData("monsterData")["2014"].find(m => m.n === "Owlbear");
      const campaign = { bestiary: [{ name: "Owlbear", ed: "2014", src: "missing-book", monsterRef: "missing", text: "Saved printing text" }] };
      return [
        bsCampaignMatch(saved, moved, "2014"),
        !bsCampaignMatch(saved, b, "2014"),
        bsSavedPrinting(saved, [b, moved], "2014") === moved,
        bsSavedPrinting(saved, [b], "2014") === null,
        bsSavedPrinting(saved, [moved, {...moved}], "2014") === null,
        bsSavedPrinting({...saved, monsterRef: undefined}, [b, moved], "2014") === moved,
        fightMonster({stat: "Owlbear"}, campaign)?.text === "Saved printing text",
        fightMonster({stat: "Owlbear", statEdition: "2014", statRef: bsPrintingRef(core, "2014")}, campaign)?.mon === core,
        !fightMonster({stat: "Owlbear", statEdition: "2014", statRef: "missing"}, campaign)
      ];
    });
    check("saved monster printings survive reordering and never substitute another source", printing.every(Boolean), JSON.stringify(printing));
    const zeroXp = await p.evaluate(() => {
      bsLoad();
      const frog=BS.data["2014"].find(m=>m.n==="Frog"&&!m.src);
      const shrieker=BS.data["2024"].find(m=>m.n==="Shrieker Fungus"&&!m.src);
      const cat=BS.data["2014"].find(m=>m.n==="Cat"&&!m.src);
      const partial=BS.data["2024"].find(m=>m.src==="mm-2025");
      const c={bestiary:[bsEntry(frog,"2014",frog.n)]};
      const foe=makeEnemies([{name:frog.n,stat:frog.n,cr:0,count:1}],c)[0];
      const e={level:1,enemies:[foe,{name:"Fixture",stat:"Fixture",cr:1,hp:20}]};
      const rules={sourceRules:{edition:"2024",books:["mm-2025"],homebrew:false}};
      return [
        frog.xp===0&&shrieker.xp===0&&monsterXP(cat)===10,
        bsText(frog,"2014").includes("0 XP"),
        bsSbHTML(shrieker,"2024").includes("0 XP"),
        foe.xp===0&&encMath(c,e).raw===200&&encMath(c,e).adj===200,
        monsterReferenceOnly(partial)&&bsSbHTML(partial,"2024").includes("Reference only"),
        !encounterCatalog(rules).has(partial.n)||!monsterReferenceOnly(encounterCatalog(rules).get(partial.n))
      ];
    });
    check("source-verified zero-XP creatures and incomplete sourcebooks remain distinct", zeroXp.every(Boolean), JSON.stringify(zeroXp));
    const remainingBoundaries=await p.evaluate(()=>{
      const a={n:"Twin Beast",src:"book-a",page:1,id:"2014-10"}, b={...a,src:"book-b",id:"2014-11"};
      const saved={n:a.n,ed:"2014",src:a.src,monsterRef:bsPrintingRef(a,"2014")};
      const moved={...a,id:"2014-80"};
      const legacy={n:a.n,ed:"2014"};
      const owl=dmData("monsterData")["2014"].find(m=>m.n==="Owlbear"&&!m.src);
      const ref=dmData("monsterData")["2024"].find(m=>m.src==="mm-2025");
      const old={name:ref.n,ed:"2024",src:ref.src,monsterRef:bsPrintingRef(ref,"2024")};
      const custom={name:"Private beast",ed:"custom"};
      return [
        compResolve(saved,[b,moved])===moved,
        compResolve(saved,[b])===null,
        compResolve(legacy,[a,b])===null,
        compResolve(legacy,[a])===a,
        !compMatches(saved,b,"2014",[a,b]),
        !compMatches(saved,a,"2024",[a,b]),
        !campaignBestiaryEntryAllowed({},old),
        !campaignBestiaryEntryAllowed({sourceRules:{edition:"2024",books:["mm-2025"],homebrew:true}},old),
        campaignBestiaryEntryAllowed({},custom),
        foeSaveBonus({stat:owl.n,statEdition:"2014",statRef:bsPrintingRef(owl,"2014")},"str","2024",{})===mod(owl.scores[0]),
        foeSaveBonus({stat:ref.n,statEdition:"2024",statRef:bsPrintingRef(ref,"2024")},"str","2014",{})===null,
        foeSaveBonus({stat:owl.n,statEdition:"2014",statRef:"missing"},"str","2024",{})===null
      ];
    });
    check("companion printings, old reference copies and foe saves preserve source boundaries",remainingBoundaries.every(Boolean),JSON.stringify(remainingBoundaries));
    const formChecks=await p.evaluate(()=>{
      bsLoad();
      const wolf=BS.data["2014"].find(m=>m.n==="Wolf"&&!m.src), ref=bsPrintingRef(wolf,"2014");
      const oldId=Object.keys(LEGACY_BEAST_FORM_REFS).find(k=>LEGACY_BEAST_FORM_REFS[k]===ref);
      const moved={...wolf,id:"2014-90000"}, other={...wolf,src:"fixture",id:wolf.id};
      const pool={"2014":[other,moved],"2024":[]};
      const druid=generateCharacter({seed:"FORM-PRINTING",ed:"2014",cls:"Druid",level:4});
      const choices=ACT["Wild Shape"].choices(druid);
      const result=actRun(druid,"Wild Shape",ref);
      return [
        !!oldId&&beastFormRef(oldId)===ref,
        beastFormRecord(ref,pool)===moved,
        beastFormRecord(oldId,pool)===moved,
        beastFormRecord(ref,{"2014":[other]})===null,
        beastFormRecord(ref,{"2014":[moved,{...moved}]})===null,
        beastFormRecord(ref,{"2014":[{...moved,monsterContentStatus:"reference_only"}]})===null,
        beastFormRef("2014-999999")===null,
        choices.some(x=>x[0]===ref)&&choices.every(x=>x[0].startsWith("[")),
        typeof result==="string"&&druid.active?.["Wild Shape"]===ref&&pcFx(druid).form?.name==="Wolf",
        companionForms("beast14").some(x=>x[0]===ref)
      ];
    });
    check("Wild Shape and legacy companion identities are stable across catalog reordering",formChecks.every(Boolean),JSON.stringify(formChecks));
    const summonChecks=await p.evaluate(()=>{
      const c={party:[{id:"caster",pcId:"fixture-summon-pc",name:"Caster"}],currentLevel:5};
      const e={id:"fixture-enc",status:"Active",round:1,turn:"caster",pcInit:{caster:16},level:5,enemies:[{id:"enemy",name:"Owlbear",stat:"Owlbear",cr:3,ac:13,hp:59,max:59,init:10}]};
      const cast={id:"fixture-cast",pcId:"fixture-summon-pc",spell:"Fixture Summon",edition:"2024",slot:4,concentration:null};
      const m=summonTrackRecord(c,e,c.party[0],cast,{name:"Owlbear",ac:15,hp:40,rounds:10,confirm:true});
      e.enemies.push(m);
      const order=encOrder(c,e),math=encMath(c,e),before=combatSnapshot(e);
      m.summoned.ended=true;
      const ended=encOrder(c,e).every(x=>x.key!==m.id);
      combatRecord(e,before,"Dismiss fixture summon");combatUndo(c,e);
      return [
        order.map(x=>x.key).join(",")==="caster,"+m.id+",enemy",
        order[1].ally===true,
        math.raw===xpOf(3)&&math.adj===xpOf(3)*1.5, /* a party of 1 uses the next multiplier up (DMG p. 83; C6 QA-3) */
        fightMonster(m,c)===null,
        ended,
        !m.summoned.ended&&encOrder(c,e).some(x=>x.key===m.id)
      ];
    });
    check("summon ally initiative, XP exclusion, no static substitution and dismissal undo",summonChecks.every(Boolean),JSON.stringify(summonChecks));
    const allyTV=await p.evaluate(()=>{
      const c={id:"tv-camp",party:[{id:"owner",pcId:"unloaded-fixture",name:"Owner"}]};
      const e={id:"tv-enc",status:"Active",round:1,turn:"owner",pcInit:{owner:16},enemies:[
        {id:"shared",name:"Shared-turn ally",hp:9,max:20,ac:13,summoned:{ownerId:"owner",pcId:"unloaded-fixture",duringOwner:true,ended:false}},
        {id:"separate",name:"Separate-turn ally",hp:20,max:20,ac:13,summoned:{ownerId:"owner",pcId:"unloaded-fixture",ended:false}}
      ]};
      const order=encOrder(c,e),rows=tvInitRows(c,e);
      return [
        order.map(x=>x.key).join(",")==="owner,separate",
        rows.map(x=>x.name).join(",")==="Owner,Shared-turn ally,Separate-turn ally",
        rows[1].cur===true&&rows[1].foe===false&&rows[1].state==="Bloodied",
        !Object.hasOwn(rows[1],"hp")&&!Object.hasOwn(rows[1],"max"),
        rows[2].cur===false
      ];
    });
    check("TV displays shared-turn allies without extra turns or private HP",allyTV.every(Boolean),JSON.stringify(allyTV));
    const allyDefenseChecks=await p.evaluate(()=>{
      const c={party:[{id:"owner",pcId:"fixture-dragon",name:"Owner"}]},e={status:"Active",round:1,turn:"dragon",enemies:[]};
      const m={id:"dragon",name:"Draconic Spirit",hp:50,max:50,statEdition:"2024",summoned:{ownerId:"owner",pcId:"fixture-dragon",edition:"2024",source:"",spell:"Summon Dragon",slot:5,stats:{form:"Dragon"}}};
      e.enemies.push(m);const w=fightWho(c,e,"foe:dragon"),profile=fightCreatureDamageProfile(m,c);
      const blocked=fightAddCond(c,e,w,{k:"frightened",ends:"removed"});
      const allowed=fightAddCond(c,e,w,{k:"restrained",ends:"saveEnd",save:{ab:"dex",dc:15}});
      const spec=fightSaveSpec(c,e,{who:w.key,type:"save",condId:allowed.id});
      return [
        fightTypedFoeDamage(profile,9,"fire")===4,
        fightTypedFoeDamage(profile,9,"force")===9,
        fightMixedFoeDamage(profile,[{type:"fire",amount:9},{type:"force",amount:5}])===9,
        fightTypedFoeDamage({knownImmunity:["cold"]},10,"cold")===0,
        fightTypedFoeDamage({knownImmunity:["cold"]},10,"fire")===null,
        blocked===null&&e.enemies[0].conds.every(x=>x.k!=="frightened"),
        allowed.k==="restrained"&&spec.bonus===2&&spec.state.dis.includes("restrained"),
        foeSaveBonus(m,"con","2014",c)===3,
        fightCreatureDamageProfile({...m,summoned:{...m.summoned,spell:"Summon Beast"}},c)===null
      ];
    });
    check("supported ally damage and saves fail closed for unverified mechanics",allyDefenseChecks.every(Boolean),JSON.stringify(allyDefenseChecks));
    const roundTrip=await p.evaluate(async()=>{
      bsLoad(); const bad=[];
      for(const m of Object.values(BS.data).flat().filter(x=>x&&x.scores&&x.cr!==undefined&&(x.skills||[]).length||/passive/.test(x.senses||""))){
        let c; try{ c=mbCompile(mbFromMonster(m),"rt"); }catch(e){ bad.push(m.n+": "+e.message); continue; }
        const same=(a,b)=>JSON.stringify((a||[]).map(x=>x.toLowerCase()).sort())===JSON.stringify((b||[]).map(x=>x.toLowerCase()).sort());
        const pp=x=>/passive Perception (\d+)/.exec(x||"")?.[1];
        if(!same(m.skills,c.skills)||(pp(m.senses)&&pp(m.senses)!==pp(c.senses)))bad.push(m.n);
      }
      return bad;
    });
    check("Edit a copy keeps every SRD monster's printed skills and passive Perception",roundTrip.length===0,roundTrip.slice(0,8).join(", "));
    check("no page errors", !errs.length, errs.join(" | "));
    await ctx.close();
  } catch (e) { console.error(e); fails++; }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll monster builder checks passed");
  process.exit(fails ? 1 : 0);
})();

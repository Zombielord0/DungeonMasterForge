// The fight window (2026-11-25): conditions for foes and heroes, save reminders, concentration.
// Run with:  npm run test:fight
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const W = "#fightWin";

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
    const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function");
    const ids = await p.evaluate(() => {
      const pc = pcEnsure(generateCharacter({ seed: "fight1", name: "Mira", cls: "Cleric", level: 5, ed: "2014" }));
      pc.hpCur = pc.hp - 3; pc.hpTemp = 2;
      pc.prepared.push({ n: "Hold Person", l: 2, ed: "2014" });
      PCS.roster = [pc]; pcPersist();
      const c = blankCampaign("Ashfall"); c.party = [{ id: "pt1", name: "Mira", pcId: pc.id }];
      const e = newEncounter(null, "Goblin ambush", 3, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 2, boss: false }]);
      e.notes = "Lanterns mark the stairs.\nAsk before moving to the lower level.";
      c.encounters = [e]; Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker();
      return { eid: e.id, g1: e.enemies[0].id, g2: e.enemies[1].id, pcId: pc.id, hp: pc.hp, dc: pc.spell.dc, save: sgn(pcSaveBonus(pc, "wis")), attack: pc.attacks[0].name };
    });
    const foe = n => `foe:${n === 1 ? ids.g1 : ids.g2}`;
    const st = fn => p.evaluate(fn, ids);
    const enc = () => p.evaluate(i => { const e = findEnc(curCamp(), i.eid); return JSON.parse(JSON.stringify(e)); }, ids);

    const workspace = p.getByRole("region", {name:"Encounter workspace"});
    check("the tracker lists the saved encounter and its combatants",
      await workspace.locator("select").inputValue() === ids.eid &&
      await workspace.locator("tbody tr").count() === 3);
    const secondId = await p.evaluate(() => {
      const campaign = curCamp();
      const second = newEncounter(null, "Second watch", 1, []);
      second.pcInit = {pt1:18};
      campaign.encounters.push(second);
      Store.save(campaign);
      renderTracker();
      return second.id;
    });
    await workspace.getByRole("combobox", {name:"Encounter", exact:true}).selectOption(secondId);
    await workspace.getByRole("button", {name:/Next turn/}).click();
    await workspace.locator('tr[aria-current="step"]').waitFor();
    check("advancing the selected encounter updates its row and preserves the other encounter",
      await workspace.locator('tr[aria-current="step"]').innerText().then(text => text.includes("Mira")) &&
      !(await enc()).round);
    await workspace.getByRole("combobox", {name:"Encounter", exact:true}).selectOption(ids.eid);
    await workspace.getByRole("button", {name:"Add creature"}).click();
    check("Add creature focuses the existing monster picker", await p.locator(`[data-addsel="${ids.eid}"]`).evaluate(el => el === document.activeElement));
    await workspace.getByRole("button", {name:"Open fight controls"}).click(); await p.waitForTimeout(300);
    check("▶ Run fight opens the fight window full screen", await p.evaluate(s => { const w = document.querySelector(s); if (!w) return false; const r = w.getBoundingClientRect(); return r.width > 1200 && r.height > 700; }, W));
    check("the redesign shows the current encounter name and its native DM notes",
      await p.locator(`${W} .ru-fight-title h2`).textContent() === "Goblin ambush" &&
      (await p.locator(`${W} .ru-fight-notes`).innerText()).includes("Lanterns mark the stairs."));
    await p.setViewportSize({width:390,height:700});
    check("phone: the encounter workspace fits, with a thumb-sized Next turn",
      await p.locator(W).evaluate(w => {
        const next=w.querySelector('[data-ea="next"]').getBoundingClientRect();
        const frame=w.querySelector(".fight-order").getBoundingClientRect();
        return w.scrollWidth<=w.clientWidth+1 && frame.right<=innerWidth && next.height>=44;
      }));
    await p.click(`${W} [data-fmin=minimize]`);
    const dock = await p.locator(W).boundingBox();
    check("phone: the minimized fight frees the viewport and fits without covering navigation",
      dock.height < 110 && dock.x + dock.width <= 390 && dock.y + dock.height < 695 &&
      await p.evaluate(() => !document.documentElement.classList.contains("fight-open")));
    await p.click(`${W} [data-fmin=resume]`);
    check("phone: resuming reopens the same encounter",
      await p.locator(`${W} .ru-fight-title h2`).textContent() === "Goblin ambush" &&
      await p.evaluate(() => document.documentElement.classList.contains("fight-open")));
    await p.setViewportSize({width:1366,height:800});
    await p.evaluate(i => { const e = findEnc(curCamp(), i.eid); e.pcInit = { pt1: 12 }; Store.save(curCamp()); }, ids);
    await p.click(`${W} [data-ea="roll"]`); await p.waitForTimeout(300);
    const order = await p.evaluate(s => [...document.querySelectorAll(`${s} [data-fsel]`)].map(r => r.dataset.fsel), W);
    check("the turn order lists the goblins and Mira", order.length === 3 && order.includes("pc:pt1"), order.join());
    /* QA-1 (2026-12-01): the damage-type drop-down stays inside its row and leaves the AC/HP text uncovered */
    const fit = await p.evaluate(s => [...document.querySelectorAll(`${s} .fight-row`)].map(r => {
      const sel = r.querySelector("select[data-fdamage-type], select[data-fpcdamage-type]"); if (!sel) return true;
      const a = sel.getBoundingClientRect(), row = r.getBoundingClientRect(), side = r.querySelector(".fight-side"), card = r.closest(".card").getBoundingClientRect();
      const main = r.querySelector(".fight-main").getBoundingClientRect();
      return a.right <= row.right + 1 && a.right <= card.right + 1 && a.left >= main.right - 1 && side.scrollWidth <= side.clientWidth + 1;
    }), W);
    check("laptop: every damage-type drop-down fits inside its turn-order row", fit.every(Boolean), JSON.stringify(fit));

    await p.click(`${W} [data-fsel="pc:pt1"]`);
    const hero = p.locator("#fightDetails .fight-character");
    const details = await hero.innerText();
    check("selecting Mira shows her current HP, saves, attacks and prepared spells in the fight",
      details.includes(`HP ${ids.hp - 3}/${ids.hp} (+2 temp)`) && details.includes(ids.attack) &&
      details.includes(`Spell save DC ${ids.dc}`) && details.includes("Hold Person") &&
      (await hero.locator(".ab").nth(4).locator(".sv").innerText()) === `Save ${ids.save}`, details);
    check("the Fight card offers manual critical damage beside an attack", await hero.locator('[data-fight-crit="0"]').isVisible());
    await hero.locator('[data-fight-crit="0"]').click();
    check("Fight card manual critical damage doubles the damage dice", await st(i => /critical: dice doubled/.test(PCS.roster.find(x => x.id === i.pcId).rollLog?.[0]?.note || "")));
    check("manual critical damage is recorded in the encounter log", /critical damage roll · \d+ damage/.test((await enc()).combatHistory?.[0]?.label || ""));
    check("Temp HP is editable from the selected hero's fight card", await hero.locator("[data-fight-hp-temp]").inputValue() === "2");
    await hero.locator("[data-fight-hp-temp]").fill("5"); await hero.locator("[data-fight-hp-temp]").dispatchEvent("change");
    check("manually increasing Temp HP persists", await st(i => +PCS.roster.find(x => x.id === i.pcId).hpTemp) === 5);
    check("manual Temp HP changes appear in the encounter log", /temporary hit points 2 → 5/.test((await enc()).combatHistory?.[0]?.label || ""));
    await hero.locator("[data-fight-hp-temp]").fill("2"); await hero.locator("[data-fight-hp-temp]").dispatchEvent("change");
    await p.fill(`${W} input[data-pgamt="${ids.pcId}"]`, "1"); await p.click(`${W} button[data-pg="damage"][data-pc="${ids.pcId}"]`);
    check("damage removes Temp HP before current HP", await st(i => { const pc=PCS.roster.find(x=>x.id===i.pcId); return +pc.hpTemp===1 && +pc.hpCur===i.hp-3; }));
    await p.click(`${W} [data-fsel="${foe(1)}"]`);
    check("selecting a Goblin still opens its enemy stat block", await p.locator("#fightDetails .statblock .sb-name").innerText() === "Goblin");
    await p.click(`${W} [data-fsel="pc:pt1"]`);
    const itemSaveContext = await p.evaluate(i => {
      const c=curCamp(),e=findEnc(c,i.eid),w=fightWho(c,e,"pc:pt1"),pc=w.pc;pc.inv||=[];
      const item={id:"test-spell-mantle",n:"Homebrew Spell Mantle",qty:1,eq:true,
        itemRules:{kind:"custom",n:"Homebrew Spell Mantle",d:"You have advantage on saving throws against spells."}};
      pc.inv.push(item);
      const spellCond=fightAddCond(c,e,w,{k:"charmed",ends:"saveEnd",save:{ab:"wis",dc:12},src:{spell:"Hold Person"}});
      const spellSpec=fightSaveSpec(c,e,{type:"save",who:w.key,condId:spellCond.id});
      let die=0;const spellRoll=fightSavePreview(spellSpec,"normal",()=>[4,17][die++]);
      const otherCond=fightAddCond(c,e,w,{k:"frightened",ends:"saveEnd",save:{ab:"wis",dc:12}});
      const otherSpec=fightSaveSpec(c,e,{type:"save",who:w.key,condId:otherCond.id});
      const result={spellAdv:spellSpec.state.adv.some(x=>x.includes("Homebrew Spell Mantle")),spellRoll:spellRoll.text,
        unrelatedSave:!otherSpec.state.adv.some(x=>x.includes("Homebrew Spell Mantle"))};
      fightRemoveCond(c,e,w,spellCond.id);fightRemoveCond(c,e,w,otherCond.id);pc.inv=pc.inv.filter(x=>x.id!==item.id);
      return result;
    },ids);
    check("equipped item advantage follows a spell-sourced condition save and does not affect other saves",
      itemSaveContext.spellAdv && /4 \/ 17 \(adv\)/.test(itemSaveContext.spellRoll) && itemSaveContext.unrelatedSave,JSON.stringify(itemSaveContext));
    const beforeSheet = await enc();
    await p.fill("#fcDC", "17");
    await p.click("#fightDetails [data-fsheet]");
    await p.locator("#view-roster.active #ruSheetSummary .ru-sheet-edit").click(); /* name, HP and AC sit behind the header's pencil */
    const sheet = p.locator('#view-roster.active #rosterMain [data-rf="name"]');
    check("Run Fight opens the visible editable sheet for the selected hero",
      await sheet.isVisible() && await sheet.inputValue() === "Mira" && !await p.locator(W).isVisible());
    await p.fill('#rosterMain [data-rf="hpCur"]', String(ids.hp - 6));
    check("the sheet offers a manual critical damage action", await p.locator('#rosterMain [data-roll="crit:0"]').isVisible());
    await p.click('#rosterMain [data-roll="crit:0"]');
    check("manual critical damage records doubled dice", await st(i => /critical: dice doubled/.test(PCS.roster.find(x => x.id === i.pcId).rollLog?.[0]?.note || "")));
    await p.click("#fightSheetReturn");
    const afterSheet = await enc();
    check("returning from the sheet keeps the encounter, turn, selected hero and condition draft",
      await hero.isVisible() && await p.locator(`${W} [data-fsel="pc:pt1"]`).getAttribute("aria-pressed") === "true" &&
      await p.locator("#fcDC").inputValue() === "17" && await p.evaluate(() => location.hash === "#tracker") &&
      afterSheet.id === beforeSheet.id && afterSheet.round === beforeSheet.round && afterSheet.turn === beforeSheet.turn);
    check("HP edits on the full sheet show in the fight", (await hero.innerText()).includes(`HP ${ids.hp - 6}/${ids.hp}`));

    // quick conditions
    await p.selectOption(`${W} select[data-fqk="${foe(2)}"]`, "prone"); await p.waitForTimeout(250);
    check("+ Condition puts Prone on Goblin 2", (await enc()).enemies[1].conds.some(x => x.k === "prone") && await p.evaluate(s => /Prone/.test(document.querySelector(s).textContent), W));
    await p.selectOption(`${W} select[data-fqk="pc:pt1"]`, "stunned"); await p.waitForTimeout(250);
    check("+ Condition puts Stunned on Mira's sheet", await st(i => !!PCS.roster.find(x => x.id === i.pcId).conds.stunned));
    await p.click(`${W} [data-frm][data-fwho="pc:pt1"]`); await p.waitForTimeout(250);
    check("✕ takes it off her sheet", await st(i => !PCS.roster.find(x => x.id === i.pcId).conds.stunned));

    // Hold Person from Mira on Goblin 1: filled in for you
    await p.click(`${W} [data-fsel="${foe(1)}"]`); await p.waitForTimeout(200);
    await p.selectOption("#fcCaster", "pc:pt1");
    await p.fill("#fcSpell", "Hold Person"); await p.dispatchEvent("#fcSpell", "change"); await p.waitForTimeout(200);
    const form = await p.evaluate(() => ({ ab: $("#fcAb").value, dc: +$("#fcDC").value, cond: $("#fcCond").value, ends: $("#fcEnds").value, conc: $("#fcConc").checked }));
    check("Hold Person fills in WIS, Mira's spell save DC, Paralyzed, a save at the end of each turn and concentration",
      form.ab === "wis" && form.dc === ids.dc && form.cond === "paralyzed" && form.ends === "saveEnd" && form.conc, JSON.stringify(form) + " dc " + ids.dc);
    await p.click("#fcAdd"); await p.waitForTimeout(300);
    let e = await enc();
    const hp = e.enemies[0].conds.find(x => x.k === "paralyzed");
    check("Goblin 1 is Paralyzed by Hold Person (Mira), linked to her casting", !!hp && hp.castId && e.casts[hp.castId] && e.casts[hp.castId].spell === "Hold Person");
    check("Mira is concentrating on Hold Person (on her sheet)", await st(i => (PCS.roster.find(x => x.id === i.pcId).conc || {}).spell === "Hold Person"));
    check("the chip says the save", await p.evaluate(s => /Paralyzed[^]*WIS\s*\d+/.test(document.querySelector(s).textContent), W));

    // the end-of-turn save reminder
    await p.evaluate(i => { const e = findEnc(curCamp(), i.eid); e.turn = i.g1; Store.save(curCamp()); fightRender(); }, ids);
    await p.click(`${W} [data-ea="next"]`); await p.waitForTimeout(400);
    const rem = await p.evaluate(s => (document.querySelector(`${s} .fight-rem`) || {}).textContent || "", W);
    check("Next turn after Goblin 1's turn asks for its WIS save to end Paralyzed", /Goblin 1/.test(rem) && /WIS/i.test(rem) && /Paralyzed/.test(rem) && new RegExp("DC\\s*" + ids.dc).test(rem), rem);
    await p.click(`${W} [data-fp="fail"]`); await p.waitForTimeout(250);
    check("Failed keeps it", (await enc()).enemies[0].conds.some(x => x.k === "paralyzed"));
    await p.evaluate(i => { const e = findEnc(curCamp(), i.eid); e.turn = i.g1; Store.save(curCamp()); fightRender(); }, ids);
    await p.click(`${W} [data-ea="next"]`); await p.waitForTimeout(300);
    await p.click(`${W} [data-fp="ok"]`); await p.waitForTimeout(250);
    check("Saved removes it", !(await enc()).enemies[0].conds.some(x => x.k === "paralyzed"));

    // a hero's concentration ending elsewhere frees the target
    await p.click(`${W} [data-fsel="${foe(1)}"]`);
    await p.selectOption("#fcCaster", "pc:pt1"); await p.fill("#fcSpell", "Hold Person"); await p.dispatchEvent("#fcSpell", "change"); await p.click("#fcAdd"); await p.waitForTimeout(250);
    await st(i => { const pc = PCS.roster.find(x => x.id === i.pcId); delete pc.conc; pcPersist(); fightRender(); });
    await p.waitForTimeout(250);
    check("when Mira's concentration ends on her sheet, Goblin 1 is freed", !(await enc()).enemies[0].conds.some(x => x.k === "paralyzed"));

    // Each separate damage event must remain pending until its own save is resolved.
    await st(i => {
      const pc=PCS.roster.find(x=>x.id===i.pcId);
      concStart(pc,"Bless");
      pcDamaged(pc,30,false);
      pcDamaged(pc,8,false);
      pcDamaged(pc,8,false);
      pcPersist();fightRender();
    });
    const queued=await st(i=>pendingConcentrationChecks(PCS.roster.find(x=>x.id===i.pcId)));
    check("three separate damage events preserve their DCs and unique IDs",
      queued.map(x=>x.dc).join(",")==="15,10,10"&&new Set(queued.map(x=>x.id)).size===3,JSON.stringify(queued));
    check("fight shows the first pending concentration save", (await enc()).prompts.some(x=>x.type==="pcconc"&&x.checkId===queued[0].id&&x.dc===15));
    await p.click(`${W} [data-fp="ok"]`);await p.waitForTimeout(200);
    check("keeping concentration advances to the next check", (await enc()).prompts.some(x=>x.type==="pcconc"&&x.checkId===queued[1].id&&x.dc===10));
    await p.click(`${W} [data-ea="undo"]`);await p.waitForTimeout(250);
    check("undo a successful concentration save restores all three checks and the original prompt",
      await st(i=>pendingConcentrationChecks(PCS.roster.find(x=>x.id===i.pcId)).length)===3 &&
      (await enc()).prompts.some(x=>x.type==="pcconc"&&x.checkId===queued[0].id&&x.dc===15));
    await p.click(`${W} [data-fp="ok"]`);await p.waitForTimeout(200);
    await st(i=>{
      const pc=PCS.roster.find(x=>x.id===i.pcId);
      resolveConcentrationCheck(pc,pendingConcentrationChecks(pc)[0].id,true);
      pcPersist();fightRender();
    });
    check("a sheet-side resolution replaces the stale fight prompt with the third check",
      (await enc()).prompts.some(x=>x.type==="pcconc"&&x.checkId===queued[2].id));
    await p.click(`${W} [data-fp="fail"]`);await p.waitForTimeout(200);
    check("a failed check clears concentration and the queue",
      await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);return !pc.conc&&!pc.concCheck&&!pendingConcentrationChecks(pc).length;})&&!(await enc()).prompts.some(x=>x.type==="pcconc"));
    await p.click(`${W} [data-ea="undo"]`);await p.waitForTimeout(250);
    check("undo a failed concentration save restores the spell and its outstanding check",
      await p.evaluate(({pcId,expected})=>{const pc=PCS.roster.find(x=>x.id===pcId);return pc.conc?.spell==="Bless"&&pendingConcentrationChecks(pc)[0]?.id===expected;},{pcId:ids.pcId,expected:queued[2].id}) &&
      (await enc()).prompts.some(x=>x.type==="pcconc"&&x.checkId===queued[2].id));
    await p.click(`${W} [data-fp="fail"]`);await p.waitForTimeout(200);
    // A new spell on the sheet must not be overwritten by undoing the previous failure.
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);concStart(pc,"Detect Magic");pcPersist();fightRender();});
    await p.click(`${W} [data-ea="undo"]`);await p.waitForTimeout(250);
    check("undo refuses to overwrite a later concentration spell",
      await st(i=>PCS.roster.find(x=>x.id===i.pcId).conc?.spell)==="Detect Magic" &&
      !(await enc()).combatHistory[0].undone);
    await st(i=>{
      const pc=PCS.roster.find(x=>x.id===i.pcId);
      concStart(pc,"Bless");pcDamaged(pc,30,false);pcPersist();fightRender();
      concStart(pc,"Bless");pcPersist();fightRender();
    });
    check("recasting clears unresolved saves for the previous concentration",!(await enc()).prompts.some(x=>x.type==="pcconc"));

    // Undo a failed save for a spell with a tracked encounter target.
    await p.click(`${W} [data-fsel="${foe(1)}"]`);
    await p.selectOption("#fcCaster","pc:pt1");await p.fill("#fcSpell","Hold Person");await p.dispatchEvent("#fcSpell","change");await p.click("#fcAdd");await p.waitForTimeout(200);
    const linked=await enc(), linkedCast=linked.enemies[0].conds.find(x=>x.k==="paralyzed")?.castId;
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);pcDamaged(pc,8,false);pcPersist();fightRender();});
    await p.click(`${W} [data-fp="fail"]`);await p.waitForTimeout(200);
    check("losing concentration removes the tracked target condition",!!linkedCast&&!(await enc()).casts[linkedCast]&&!(await enc()).enemies[0].conds.some(x=>x.castId===linkedCast));
    await p.click(`${W} [data-ea="undo"]`);await p.waitForTimeout(250);
    const restored=await enc();
    check("undo restores the linked cast, target condition and sheet concentration",
      !!restored.casts[linkedCast]&&restored.enemies[0].conds.some(x=>x.castId===linkedCast)&&await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);return pc.conc?.spell==="Hold Person"&&pc.concCheck===10;}));
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);delete pc.conc;delete pc.concCheck;pcPersist();fightRender();});

    // a foe concentrating: damage asks for a save, Lost ends its spell on Mira
    await p.click(`${W} [data-fsel="pc:pt1"]`);
    await p.selectOption("#fcCaster", foe(2)); await p.fill("#fcSpell", "Hold Person"); await p.dispatchEvent("#fcSpell", "change");
    await p.fill("#fcDC", "13"); await p.click("#fcAdd"); await p.waitForTimeout(250);
    check("Goblin 2 concentrates, Mira is Paralyzed on her sheet", (await enc()).enemies[1].conc && await st(i => !!PCS.roster.find(x => x.id === i.pcId).conds.paralyzed));
    await p.fill(`${W} [data-amt="${ids.g2}"]`, "3"); await p.click(`${W} [data-ea="dmg"][data-mid="${ids.g2}"]`); await p.waitForTimeout(400);
    const crem = await p.evaluate(s => (document.querySelector(`${s} .fight-rem`) || {}).textContent || "", W);
    check("damage to a concentrating foe asks for a CON save DC 10", /Goblin 2/.test(crem) && /Concentration/i.test(crem) && /DC\s*10/.test(crem), crem);
    await p.click(`${W} [data-fp="fail"]`); await p.waitForTimeout(300);
    check("Lost ends Hold Person: Mira is free and Goblin 2 stops concentrating", !(await enc()).enemies[1].conc && await st(i => !PCS.roster.find(x => x.id === i.pcId).conds.paralyzed));

    // Incapacitation ends concentration, including linked effects; undo restores both.
    await p.click(`${W} [data-fsel="${foe(1)}"]`);
    await p.selectOption("#fcCaster","pc:pt1"); await p.fill("#fcSpell","Hold Person"); await p.dispatchEvent("#fcSpell","change");
    await p.click("#fcAdd"); await p.waitForTimeout(200);
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);enqueueConcentrationCheck(pc,10);pcPersist();fightRender();});
    await p.selectOption(`${W} select[data-fqk="pc:pt1"]`,"stunned"); await p.waitForTimeout(200);
    check("stunning a concentrating hero ends the cast, linked condition and pending save",
      !(await enc()).enemies[0].conds.some(x=>x.k==="paralyzed") &&
      !(await enc()).prompts.some(x=>x.type==="pcconc") &&
      await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);return !pc.conc&&pc.conds.stunned;}));
    await p.click(`${W} [data-ea="undo"]`); await p.waitForTimeout(200);
    check("undo of stunning restores concentration, condition and pending save",
      (await enc()).enemies[0].conds.some(x=>x.k==="paralyzed") &&
      (await enc()).prompts.some(x=>x.type==="pcconc") &&
      await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);return pc.conc?.spell==="Hold Person"&&pc.concCheck===10&&!pc.conds.stunned;}));
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);delete pc.conc;delete pc.concCheck;pcPersist();fightRender();});
    await p.click(`${W} [data-fsel="pc:pt1"]`);
    await p.selectOption("#fcCaster",foe(2)); await p.fill("#fcSpell","Hold Person"); await p.dispatchEvent("#fcSpell","change");
    await p.click("#fcAdd"); await p.waitForTimeout(200);
    await p.selectOption(`${W} select[data-fqk="${foe(2)}"]`,"incapacitated"); await p.waitForTimeout(200);
    check("incapacitating a foe clears its concentration and frees its target",
      !(await enc()).enemies[1].conc && await st(i=>!PCS.roster.find(x=>x.id===i.pcId).conds.paralyzed));
    await p.click(`${W} [data-ea="undo"]`); await p.waitForTimeout(200);
    check("undo of foe incapacitation restores the cast and linked PC condition",
      !!(await enc()).enemies[1].conc && await st(i=>!!PCS.roster.find(x=>x.id===i.pcId).conds.paralyzed));
    await p.selectOption(`${W} select[data-fqk="${foe(2)}"]`,"incapacitated"); await p.waitForTimeout(200);
    await p.click(`${W} [data-frm][data-fwho="${foe(2)}"]`); await p.waitForTimeout(200);

    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);pc.hpCur=0;pc.death={s:0,f:0};pcPersist();FIGHT.sel="pc:pt1";fightRender();});
    await p.click(`${W} [data-fight-death-adjust="s"][data-pc="${ids.pcId}"]`);
    await p.click(`${W} [data-fight-death-adjust="f"][data-pc="${ids.pcId}"]`);
    check("manual death-save successes and failures persist from the fight", await st(i=>{const d=PCS.roster.find(x=>x.id===i.pcId).death;return d.s===1&&d.f===1;}));
    check("manual death-save adjustments appear in the encounter log", /manually added a death-save failure/.test((await enc()).combatHistory?.[0]?.label || ""));
    await p.click(`${W} [data-ea="undo"]`); await p.waitForTimeout(150);
    check("Undo restores the previous manually adjusted death-save counters", await st(i=>{const d=PCS.roster.find(x=>x.id===i.pcId).death;return d.s===1&&d.f===0;}));
    await st(i=>{const pc=PCS.roster.find(x=>x.id===i.pcId);pc.hpCur=i.hp-6;delete pc.death;pcPersist();fightRender();});

    // rounds run out
    await p.click(`${W} [data-fsel="${foe(1)}"]`);
    await p.selectOption("#fcCond", "blinded"); await p.selectOption("#fcEnds", "rounds"); await p.fill("#fcRounds", "1"); await p.selectOption("#fcCaster", ""); await p.fill("#fcSpell", "");
    await p.click("#fcAdd"); await p.waitForTimeout(250);
    for (let k = 0; k < 4; k++) { await p.click(`${W} [data-ea="next"]`); await p.waitForTimeout(150); for (let j = 0; j < 3 && await p.$(`${W} [data-fp]`); j++) { await p.click(`${W} [data-fp="fail"]`); await p.waitForTimeout(100); } }
    check("Blinded for 1 round ends by itself", !(await enc()).enemies[0].conds.some(x => x.k === "blinded"));

    // Undo
    await p.selectOption(`${W} select[data-fqk="${foe(1)}"]`, "grappled"); await p.waitForTimeout(200);
    await p.click(`${W} [data-ea="undo"]`); await p.waitForTimeout(250);
    check("Undo takes back a foe's condition", !(await enc()).enemies[0].conds.some(x => x.k === "grappled"));

    // names as text
    await p.evaluate(i => { const e = findEnc(curCamp(), i.eid); e.enemies[0].name = "<img src=x onerror=window.__x=1>Gob"; Store.save(curCamp()); fightRender(); }, ids);
    await p.waitForTimeout(200);
    check("names show as text, never as HTML", await p.evaluate(s => window.__x === undefined && !document.querySelector(`${s} img[src="x"]`), W));
    /* code review (2026-11-25): a hero with no saved sheet can still concentrate */
    await st(i => { const c = curCamp(); c.party.push({ id: "pt9", name: "Nobody" }); Store.save(c); fightRender(); });
    await p.click(`${W} [data-fsel="pc:pt9"]`);
    check("an unlinked party member can be selected and still has condition controls",
      /has no saved character sheet/.test(await p.innerText("#fightDetails")) &&
      await p.locator("#fcAdd").isVisible() && !await p.locator("#fightDetails [data-fsheet]").count());
    await p.click(`${W} [data-fsel="${foe(2)}"]`);
    await p.selectOption("#fcCaster", "pc:pt9"); await p.fill("#fcSpell", "Hold Person"); await p.dispatchEvent("#fcSpell", "change"); await p.fill("#fcDC", "12");
    await p.click("#fcAdd"); await p.waitForTimeout(300); await st(() => fightRender()); await p.waitForTimeout(200);
    e = await enc();
    check("a hero with no saved sheet keeps their concentration spell and its condition", e.enemies[1].conds.some(x => x.k === "paralyzed" && x.castId && e.casts[x.castId]), JSON.stringify(e.enemies[1].conds));
    /* a fight down to one creature still asks for saves and ends rounds */
    const solo = await st(() => {
      const c = curCamp(), e = newEncounter(null, "Solo", 2, [{ name: "Ogre", stat: "Ogre", cr: monCR("Ogre"), count: 1, boss: false }]);
      c.encounters.push(e); e.enemies[0].init = 10; e.round = 1; e.turn = e.enemies[0].id; e.status = "Active";
      const w = fightWho(c, e, "foe:" + e.enemies[0].id);
      fightAddCond(c, e, w, { k: "blinded", ends: "rounds", rounds: 1 }); fightAddCond(c, e, w, { k: "restrained", ends: "saveEnd", save: { ab: "str", dc: 12 } });
      Store.save(c); return e.id;
    });
    await st(() => { FIGHT.eid = null; }); await p.evaluate(id => fightOpen(id), solo); await p.waitForTimeout(200);
    await p.click(`${W} [data-ea="next"]`); await p.waitForTimeout(300);
    const so = await p.evaluate(id => { const e = findEnc(curCamp(), id); return { conds: e.enemies[0].conds.map(x => x.k), prompts: (e.prompts || []).map(x => x.text) }; }, solo);
    check("one creature left: Next turn still asks its end-of-turn save and ends its rounds", !so.conds.includes("blinded") && so.prompts.some(t => /STR save DC 12/.test(t)), JSON.stringify(so));
    /* IDEA-2 (2026-12-01): a dragon's empty lair says why, instead of an empty list */
    const drag = await st(() => {
      const c = curCamp(), e = newEncounter(null, "Dragon", 5, [{ name: "Adult Red Dragon", stat: "Adult Red Dragon", cr: monCR("Adult Red Dragon"), count: 1, boss: true }]);
      c.encounters.push(e); e.bossKit = bossFresh(bossSeed(c, e, e.enemies[0].id)); Store.save(c); return e.id;
    });
    await st(() => { FIGHT.eid = null; }); await p.evaluate(id => fightOpen(id), drag); await p.waitForTimeout(200);
    const lairNote = await p.evaluate(s => (document.querySelector(`${s} .boss-lair-note`) || {}).textContent || "", W);
    check("IDEA-2: a dragon with no lair actions shows why, and how to add them", /free rules/.test(lairNote) && /Edit \/ import/.test(lairNote), lairNote);
    /* IDEA-3 (2026-12-01): Preview TV shows what the TV would get from this kit: public clock labels only */
    await p.evaluate(id => {
      const c = curCamp(), e = findEnc(c, id);
      e.bossKit = bossFresh(bossConfig({ ...e.bossKit.config, clocks: [
        { id: "ritual", name: "Ritual of Ash", publicLabel: "The ritual", visible: true, max: 4, text: "DC 18 to disrupt" },
        { id: "secret", name: "Secret countdown", visible: false, max: 3, text: "only the DM knows" }] }));
      Store.save(c); FIGHT.eid = null;
    }, drag);
    await p.evaluate(id => fightOpen(id), drag); await p.waitForTimeout(200);
    await p.click(`${W} [data-boss="preview"]`); await p.waitForTimeout(200);
    const prev = await p.evaluate(() => { const d = document.querySelector("#bossTvPreview"); if (!d || !d.open) return null; const img = d.querySelector("img"); return { text: d.textContent, img: !!img && img.naturalWidth > 0 }; });
    check("IDEA-3: Preview TV opens a picture of the TV and lists only public clock labels",
      !!prev && prev.img && /The ritual/.test(prev.text) && !/Secret countdown|Ritual of Ash|DC 18|only the DM knows/.test(prev.text) && /1 hidden clock/.test(prev.text), JSON.stringify(prev));
    await p.evaluate(() => document.querySelector("#bossTvPreview").close());
    /* with the linked map open: public markers by their public label, hidden ones counted only */
    await p.evaluate(id => {
      $("#mapSeed").value = "PREV1"; $("#mapRooms").value = 6; renderMap();
      const c = curCamp(), e = findEnc(c, id), r = currentMap.rooms[0];
      e.bossKit = bossFresh(bossConfig({ ...e.bossKit.config, mapKey: fogKey(currentMap.params), objects: [
        { id: "pillar", name: "Soul pillar", publicLabel: "Glowing pillar", visible: true, x: r.cx, y: r.cy, hp: 20, ac: 15 },
        { id: "trap", name: "Hidden glyph", visible: false, x: r.cx, y: r.cy, hp: 5, ac: 10 }] }));
      Store.save(c); FIGHT.eid = null;
    }, drag);
    await p.evaluate(id => fightOpen(id), drag); await p.waitForTimeout(200);
    await p.click(`${W} [data-boss="preview"]`); await p.waitForTimeout(300);
    const prevMap = await p.evaluate(() => { const d = document.querySelector("#bossTvPreview"); if (!d || !d.open) return null; const img = d.querySelector("img"); return { text: d.textContent, img: !!img && img.naturalWidth > 0 }; });
    check("IDEA-3: with the linked map open, the preview lists public markers by their public label only",
      !!prevMap && prevMap.img && /Map marker: Glowing pillar/.test(prevMap.text) && !/Soul pillar|Hidden glyph/.test(prevMap.text) && /1 hidden marker/.test(prevMap.text), JSON.stringify(prevMap));
    await p.evaluate(() => document.querySelector("#bossTvPreview").close());
    await st(() => { FIGHT.eid = null; }); await p.evaluate(i => fightOpen(i.eid), ids); await p.waitForTimeout(200);
    /* security review (2026-11-25): a player's death-save counters are numbers, never page code */
    const bad = await st(i => {
      const pc = PCS.roster.find(x => x.id === i.pcId); pc.hpCur = 0; pc.death = { s: "<b id=fightInj>x</b>", f: "<i id=fightInj2>y</i>" };
      const inc = pcIncoming(JSON.parse(JSON.stringify(pc)));
      fightRender(); return { s: inc.death.s, f: inc.death.f };
    });
    check("death-save counters arriving from a campaign become numbers", bad.s === 0 && bad.f === 0, JSON.stringify(bad));
    check("death-save counters show as numbers in the fight window, never as HTML", await p.evaluate(s => !document.querySelector("#fightInj, #fightInj2") && /Dying 0✓ 0✗/.test(document.querySelector(s).textContent), W));
    await p.click(`${W} [data-fclose]`); await p.waitForTimeout(200);
    check("✕ Close goes back to the Tracker", await p.evaluate(s => !document.querySelector(s), W));

    const raven=await p.evaluate(()=>{
      const pc=pcEnsure(generateCharacter({seed:"RAVEN-FIGHT",ed:"2014",race:"Elf",sub:"Shadar-kai",level:3,cls:"Fighter",bg:"Sage"}));
      PCS.roster.push(pc);
      const c=blankCampaign("Raven Queen test");
      c.party=[{id:"shadar",pcId:pc.id}];
      const e=newEncounter(null,"Raven Queen test",1,[{name:"Goblin",stat:"Goblin",cr:monCR("Goblin"),count:1}]);
      e.status="Active";
      e.round=1;
      e.turn="shadar";
      e.pcInit={shadar:19};
      e.enemies[0].init=10;
      c.encounters=[e];
      Store.save(c);
      activeId=c.id;
      actRun(pc,RAVEN_QUEEN_BLESSING,"confirm");
      const target="pc:"+pc.id, hp=pc.hp;
      actApply(target,7,"damage",{rolledDamage:true});
      const resisted=hp-pc.hpCur;
      actApply(target,2,"damage");
      const entered=hp-pc.hpCur-resisted;
      fightOpen(e.id);
      return {pcId:pc.id,resisted,entered};
    });
    const wardActive=()=>p.evaluate(id=>ravenQueenBlessingActive(PCS.roster.find(pc=>pc.id===id)),raven.pcId);
    check("Raven Queen resistance reduces applied rolls and leaves entered HP damage as entered",raven.resisted===3&&raven.entered===2);
    await p.click(W+' [data-ea="next"]');
    check("Raven Queen resistance stays active on another creature’s turn",await wardActive());
    await p.click(W+' [data-ea="next"]');
    check("Raven Queen resistance ends at the Shadar-kai’s next initiative turn",!await wardActive());
    await p.click(W+' [data-ea="undo"]');
    check("Undo restores resistance when it restores the previous turn",await wardActive());
    const editionChecks = await p.evaluate(() => {
      spLoad();
      const old = SP.data["2014"], revised = SP.data["2024"];
      const name = "Phase Six Test Spell";
      const spell = { n: name, d: "The target makes a Wisdom saving throw.", sv: "wis", du: "1 minute", co: 1 };
      const legacyFoe = { t: "foe", m: { stat: "Owlbear", statEdition: "2014" } };
      const c = { sourceRules: { edition: "2024", books: [], homebrew: false } };
      try {
        old.push(spell, { ...spell, n: "Phase Six Pending", pend: true }, { ...spell, n: "Phase Six Book", src: "test-book" });
        const valid = fightSpellInfo(name, "2014", null);
        const checks = [
          fightCasterEdition(c, legacyFoe) === "2014",
          valid?.ab === "wis" && valid.rounds === 10 && valid.conc,
          fightSpellInfo(name, "2024", null) === null,
          fightSpellInfo("Phase Six Pending", "2014", null) === null,
          fightSpellInfo("Phase Six Book", "2014", normalizeSourceRules(c.sourceRules)) === null,
          !fightSpellsAll("2024", null).includes(name)
        ];
        old.push({ ...spell, src: "test-book" });
        checks.push(fightSpellInfo(name, "2014", null) === null);
        return checks;
      } finally {
        for (let i = old.length - 1; i >= 0; i--) if (old[i].n.startsWith("Phase Six ")) old.splice(i, 1);
      }
    });
    check("monster spell lookup respects caster edition, eligibility and ambiguous printings", editionChecks.every(Boolean), JSON.stringify(editionChecks));
    const dragon = await p.evaluate(() => {
      const pc = pcEnsure(generateCharacter({ seed: "DRAGON-ACTION", name: "Dragon Caster", cls: "Wizard", level: 9, ed: "2024" }));
      PCS.roster = [pc]; pcPersist();
      const c = blankCampaign("Dragon action test");
      const owner = { id: "dragon-owner", pcId: pc.id, name: pc.name };
      c.party = [owner];
      const e = newEncounter(null, "Dragon action test", 1, []);
      e.status = "Active"; e.round = 1;
      const spell = spellOf("2024", "Summon Dragon");
      const stats = summonSpiritStats(spell, "2024", 5, "Dragon");
      const cast = { id: "dragon-cast", pcId: pc.id, spell: "Summon Dragon", source: "", edition: "2024", slot: 5,
        forms: [{ form: "Dragon", name: "Draconic Spirit", ...stats, attackBonus: 8, dc: 16 }] };
      const m = summonTrackRecord(c, e, owner, cast, { form: "Dragon", rounds: null, confirm: true });
      e.enemies.push(m); e.pcInit = { [owner.id]: 20 }; e.turn = m.id; c.encounters = [e];
      Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker(); fightOpen(e.id);
      return { eid: e.id, mid: m.id };
    });
    check("exact Draconic Spirit offers tracked actions", await p.locator(`${W} [data-summon-roll="multiattack"]`).isVisible());
    await p.click(`${W} [data-summon-roll="multiattack"]`);
    await p.locator(`${W} [data-summon-roll="rendAttack"]`).waitFor();
    check("Multiattack records its action and one attack choice", await p.evaluate(({ eid, mid }) => {
      const m = findEnc(curCamp(), eid).enemies.find(x => x.id === mid);
      return m.summoned.actionEconomy.action === "multiattack" &&
        !!document.querySelector('#fightWin [data-summon-roll="rendAttack"]') &&
        !document.querySelector('#fightWin [data-summon-roll="singleBreath"]');
    }, dragon));
    await p.click(`${W} [data-ea="undo"]`);
    await p.waitForTimeout(100);
    const dragonUndo = await p.evaluate(({ eid, mid }) => {
      const m = findEnc(curCamp(), eid).enemies.find(x => x.id === mid);
      return { state: m.summoned.actionEconomy, button: !!document.querySelector('#fightWin [data-summon-roll="multiattack"]'), history: findEnc(curCamp(), eid).combatHistory };
    }, dragon);
    check("Undo restores the summon action budget", !dragonUndo.state && dragonUndo.button, JSON.stringify(dragonUndo));
    const wildfire = await p.evaluate(() => {
      const pc = pcEnsure(generateCharacter({ seed: "WILDFIRE-ACTION", name: "Wildfire Druid", cls: "Druid",
        subclass: "Circle of Wildfire", level: 5, ed: "2014", bg: "Sage" }));
      pc.subCompanions = { wildfire: { form: "fire", hp: 30 } };
      PCS.roster = [pc]; pcPersist();
      const c = blankCampaign("Wildfire action test");
      const owner = { id: "wildfire-owner", pcId: pc.id, name: pc.name };
      c.party = [owner];
      const e = newEncounter(null, "Wildfire action test", 1, []);
      e.status = "Active"; e.round = 1; e.pcInit = { [owner.id]: 20 };
      const m = encounterCompanionRecord(c, e, owner, pc, "wildfire");
      if (!m) return { error: "Wildfire companion contract unavailable", level: companionLevel(pc, "wildfire") };
      e.enemies.push(m); e.turn = m.id; c.encounters = [e];
      Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker(); fightOpen(e.id);
      return { eid: e.id, mid: m.id };
    });
    check("Wildfire companion has an exact encounter contract", !!wildfire.mid, JSON.stringify(wildfire));
    if (wildfire.mid) {
      await p.click(`${W} [data-companion-action="commandBonus"]`);
      await p.locator(`${W} [data-companion-action="fieryTeleport"]`).waitFor();
      await p.click(`${W} [data-companion-action="fieryTeleport"]`);
      await p.locator(`${W} [data-companion-action="fieryTeleport"]`).waitFor({ state: "detached" });
      check("Fiery Teleportation consumes the spirit action and records the fire roll", await p.evaluate(({ eid, mid }) => {
        const e = findEnc(curCamp(), eid), m = e.enemies.find(x => x.id === mid);
        return m.summoned.companionActions.action === "other" &&
          e.combatHistory[0].label.includes("Fiery Teleportation") &&
          !document.querySelector('#fightWin [data-companion-action="attackAction"]');
      }, wildfire));
      await p.click(`${W} [data-ea="undo"]`);
      await p.locator(`${W} [data-companion-action="fieryTeleport"]`).waitFor();
      check("Undo restores Fiery Teleportation availability", await p.evaluate(({ eid, mid }) => {
        const m = findEnc(curCamp(), eid).enemies.find(x => x.id === mid);
        return m.summoned.companionActions.action === null;
      }, wildfire));
    }
    check("no page errors", !errs.length, errs.join(" | "));
    await ctx.close();

    // phone: the columns stack, turn order first
    const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    await ph.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const q = await ph.newPage(); await q.goto(URL + "#tracker"); await q.waitForFunction(() => typeof renderTracker === "function");
    const eid = await q.evaluate(() => {
      const pc = pcEnsure(generateCharacter({ seed: "phone-fight", name: "Robin", cls: "Fighter", level: 2, ed: "2024" }));
      PCS.roster = [pc]; pcPersist();
      const c = blankCampaign("P"); c.party = [{ id: "robin", name: pc.name, pcId: pc.id }];
      const e = newEncounter(null, "Fight", 2, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 2, boss: false }]);
      c.encounters = [e]; Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker(); return e.id;
    });
    await q.click(`[data-fopen="${eid}"]`); await q.waitForTimeout(300);
    const lay = await q.evaluate(() => { const a = document.querySelector("#fightWin .fight-order").getBoundingClientRect(), b = document.querySelector("#fightWin .fight-now").getBoundingClientRect(); return { stacked: b.top >= a.bottom - 1, sw: document.documentElement.scrollWidth, w: Math.round(a.width) }; });
    check("phone: turn order first, the rest under it, nothing wider than the screen", lay.stacked && lay.sw <= 391 && lay.w >= 340, JSON.stringify(lay));
    await q.click(`${W} [data-fsel="pc:robin"]`);
    check("phone: selecting the hero brings their details into view without horizontal overflow", await q.evaluate(() => {
      const panel = $("#fightDetails"), heading = panel.querySelector("h3").getBoundingClientRect(), fight = $("#fightWin"), top = document.querySelector("#fightWin .fight-top"), under = top ? top.getBoundingClientRect().bottom : 0;
      /* QA 2026-12-19: the heading lands just below the sticky header, not behind it */
      return panel.querySelector("h3").textContent === "Robin" && heading.top >= under - 1 && heading.bottom < under + 120 &&
        fight.scrollWidth <= fight.clientWidth + 1;
    }));
    await q.click("#fightDetails [data-fsheet]");
    check("phone: opens the character sheet with a visible return control",
      await q.locator("#fightSheetReturn").isVisible() && await q.locator("#rosterMain .mobile-sheet-quick h3").innerText() === "Robin");
    await q.click("#fightSheetReturn");
    check("phone: returning reopens the hero's details", await q.locator("#fightDetails .fight-character").isVisible());
    await ph.close();
  } catch (e) { console.error(e); fails++; }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll fight window checks passed");
  process.exit(fails ? 1 : 0);
})();


// Combat C8 (2026-12-08): area effects in the fight window (saves, Evasion, resistance, immunity, vulnerability,
// Legendary Resistance), the 2014 Lucky feat, heroes' action economy, sheet concentration in the fight,
// undoing a cast from the spell window, and only changing sheets you may change.
// Run with:  npm run test:c8-combat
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
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function" && typeof areaHTML === "function");
    const ids = await p.evaluate(() => {
      const rogue = pcEnsure(generateCharacter({ seed: "c8r", name: "Vex", cls: "Rogue", level: 7, ed: "2014" }));
      const cleric = pcEnsure(generateCharacter({ seed: "c8c", name: "Odo", cls: "Cleric", level: 5, ed: "2014" }));
      cleric.feats.push({ f: "Feat: Lucky", d: "Luck points" });
      cleric.prepared.push({ n: "Bless", l: 1, ed: "2014", cls: "Cleric" });
      rogue.hpCur = rogue.hp; cleric.hpCur = cleric.hp;
      PCS.roster = [rogue, cleric]; pcPersist();
      const c = blankCampaign("Cinders"); c.sourceRules = { ...(c.sourceRules || {}), edition: "2014" };
      c.party = [{ id: "pt1", name: "Vex", pcId: rogue.id }, { id: "pt2", name: "Odo", pcId: cleric.id }];
      const e = newEncounter(null, "Dragon's lair", 9, [
        { name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 1, boss: false },
        { name: "Ice Mephit", stat: "Ice Mephit", cr: monCR("Ice Mephit"), count: 1, boss: false },
        { name: "Adult Red Dragon", stat: "Adult Red Dragon", cr: monCR("Adult Red Dragon"), count: 1, boss: false }]);
      e.enemies.forEach(m => { m.statEdition = "2014"; });
      e.pcInit = { pt1: 15, pt2: 10 };
      c.encounters = [e]; Store.save(c); activeId = c.id; subTab = "encounters"; renderTracker();
      const prof = m => { const mon = fightCreatureDamageProfile(m, c); return { imm: mon?.imm, vul: mon?.vul, lr: !!fightLegendaryResistance(c, e, { t: "foe", m }) }; };
      return { eid: e.id, cid: c.id, gob: e.enemies[0].id, meph: e.enemies[1].id, drag: e.enemies[2].id, rogue: rogue.id, cleric: cleric.id,
        rogueEv: areaEvasionPC(rogue), clericEv: areaEvasionPC(cleric), profs: e.enemies.map(prof),
        hp: Object.fromEntries(e.enemies.map(m => [m.id, m.hp])), clericHp: cleric.hp, rogueHp: rogue.hp };
    });
    check("setup: a 7th-level Rogue has Evasion and a Cleric doesn't", ids.rogueEv && !ids.clericEv);
    check("setup: the Ice Mephit is vulnerable to fire and the dragon immune with Legendary Resistance",
      /fire/.test(ids.profs[1].vul || "") && /fire/.test(ids.profs[2].imm || "") && ids.profs[2].lr, JSON.stringify(ids.profs));
    const enc = () => p.evaluate(i => JSON.parse(JSON.stringify(findEnc(curCamp(), i.eid))), ids);
    const pcs = () => p.evaluate(i => Object.fromEntries(PCS.roster.map(c => [c.id, { hp: +(c.hpCur ?? c.hp), used: { ...(c.used || {}) }, conc: c.conc || null }])), ids);

    await p.click(`[data-fopen="${ids.eid}"]`); await p.waitForTimeout(200);
    await p.click(`${W} [data-ea="roll"]`); await p.waitForTimeout(200);

    /* the spell window opens under the fight window here, so it is driven through the page (as a player's tap would) */
    const tick = (sel, on) => p.evaluate(([s, v]) => { const el = document.querySelector(s); el.checked = v; el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, on]);
    const tap = sel => p.evaluate(s => document.querySelector(s).click(), sel);
    /* ---- Casting from the sheet, end to end (PR 41 review: the target picker threw on every cast) ---- */
    await p.evaluate(i => { const pc = PCS.roster.find(c => c.id === i.cleric); pc.prepared.push({ n: "Guiding Bolt", l: 1, ed: "2014", cls: "Cleric" }); }, ids);
    const ordBefore = (await pcs())[ids.cleric], ordErrs = errs.length;
    await p.evaluate(i => castDialog(PCS.roster.find(c => c.id === i.cleric), "2014", "Guiding Bolt"), ids);
    await p.waitForSelector("#actModal.open [data-castgo]");
    check("an ordinary leveled spell has no party target picker", await p.locator("#castSupportTargets").count() === 0);
    await p.evaluate(() => { const b = document.querySelector('#actModal [data-castlv="slot1"]'); if (b) b.click(); });
    await tap("#actModal [data-castgo]"); await p.waitForTimeout(150);
    const ordAfter = (await pcs())[ids.cleric];
    check("casting Guiding Bolt from the sheet spends a 1st-level slot without a page error",
      (ordAfter.used.slot1 || 0) === (ordBefore.used.slot1 || 0) + 1 && errs.length === ordErrs, JSON.stringify(ordAfter.used) + " " + errs.slice(ordErrs).join(" | "));
    await p.evaluate(() => { if (document.querySelector("#actModal.open")) actClose(); });

    /* ---- Party targeting for support spells ---- */
    const blessBefore = (await pcs())[ids.cleric], blessErrs = errs.length;
    await p.evaluate(i => castDialog(PCS.roster.find(c => c.id === i.cleric), "2014", "Bless"), ids);
    check("Bless offers party members in its target picker",
      await p.locator("#castSupportTargets [data-cast-target]").count() === 2 &&
      await p.locator('#castSupportTargets [data-cast-target="pc:' + ids.rogue + '"]').count() === 1);
    check("the party picker is optional: Bless can be cast with nobody ticked", await p.locator("[data-castgo]").isEnabled());
    await tick('#castSupportTargets [data-cast-target="pc:' + ids.rogue + '"]', true);
    check("a selected ally is recorded in the cast result", await p.locator("[data-castgo]").isEnabled());
    check("support target limits scale for Bless but Haste stays single target",
      await p.evaluate(() => spellSupportTargetLimit({ n: "Bless", l: 1 }, 2) === 4 && spellSupportTargetLimit({ n: "Haste", l: 3 }, 5) === 1));
    await tick('#castSupportTargets [data-cast-target="pc:' + ids.cleric + '"]', true);
    check("ticking past the 1st-level limit isn't possible (3 for Bless, 2 heroes here, so both stay open)",
      await p.locator("#castSupportTargets [data-cast-target]:disabled").count() === 0 && await p.locator("[data-castgo]").isEnabled());
    await tick('#castSupportTargets [data-cast-target="pc:' + ids.cleric + '"]', false);
    await tap("#actModal [data-castgo]"); await p.waitForTimeout(100);
    check("the cast result names the chosen party member", (await p.locator("#actBox").innerText()).includes("Targets: Vex") || (await p.locator("#toast").textContent()).includes("Targets: Vex"));
    const blessAfter = (await pcs())[ids.cleric];
    check("casting Bless with a party target spends a slot without a page error",
      Object.values(blessAfter.used).reduce((a, b) => a + (+b || 0), 0) === Object.values(blessBefore.used).reduce((a, b) => a + (+b || 0), 0) + 1 && errs.length === blessErrs,
      JSON.stringify(blessAfter.used) + " " + errs.slice(blessErrs).join(" | "));
    await p.evaluate(() => { if (document.querySelector("#actModal.open")) actClose(); });

    /* ---- C8.1 / C8.2: an area effect ---- */
    await p.click(`${W} [data-farea="open"]`);
    check("💥 Area effect opens a form in the fight window, foes ticked and heroes not",
      await p.evaluate(i => !!document.querySelector("#faDice") && document.querySelector(`[data-fat="foe:${i.gob}"]`).checked && !document.querySelector('[data-fat="pc:pt1"]').checked, ids));
    await p.fill("#faName", "Fire Breath"); await p.fill("#faDice", "20");
    await p.selectOption("#faType", "fire"); await p.selectOption("#faCtx", "other");
    await p.selectOption("#faAb", "dex"); await p.fill("#faDC", "15");
    await p.check('[data-fat="pc:pt1"]'); await p.check('[data-fat="pc:pt2"]');
    /* a sync redraw keeps what was typed */
    await p.evaluate(() => fightRender());
    check("what's typed in the area form survives a redraw", await p.inputValue("#faName") === "Fire Breath" && await p.inputValue("#faDice") === "20");
    await p.click(`${W} [data-farea="roll"]`); await p.waitForTimeout(150);
    const rows = await p.evaluate(() => FIGHT.area.rows.map(r => r.key));
    check("rolling makes one row for each creature in the area", rows.length === 5, rows.join());
    const setSave = async (key, ok) => { const i = rows.indexOf(key); await p.selectOption(`[data-faok="${i}"]`, ok ? "1" : "0"); await p.waitForTimeout(60); };
    await setSave(`foe:${ids.gob}`, false); await setSave(`foe:${ids.meph}`, false); await setSave(`foe:${ids.drag}`, false);
    await setSave("pc:pt1", true); await setSave("pc:pt2", false);
    const shown = async key => p.evaluate(i => { const el = document.querySelector(`[data-faman="${i}"]`); return el ? el.placeholder : null; }, rows.indexOf(key));
    check("a failed save: the goblin takes the full 20", await shown(`foe:${ids.gob}`) === "20");
    check("vulnerability doubles: the Ice Mephit takes 40", await shown(`foe:${ids.meph}`) === "40");
    check("immunity: the red dragon takes 0", await shown(`foe:${ids.drag}`) === "0");
    check("Evasion: the Rogue who saved takes no damage", await shown("pc:pt1") === "0");
    check("the Cleric who failed takes 20", await shown("pc:pt2") === "20");
    await setSave("pc:pt1", false);
    check("Evasion: the Rogue who failed takes half (10)", await shown("pc:pt1") === "10");
    /* 2014 Lucky on the failed Cleric */
    const luckBtn = `[data-farow="${rows.indexOf("pc:pt2")}"][data-faact="lucky14"]`;
    const hasLuck = await p.locator(luckBtn).count();
    check("the 2014 Lucky feat offers another d20 after the save is rolled", hasLuck === 1);
    if (hasLuck) {
      await p.click(luckBtn); await p.waitForTimeout(100);
      const after = await pcs(), row = await p.evaluate(i => FIGHT.area.rows[i], rows.indexOf("pc:pt2"));
      check("…it spends one Luck point and marks the save as rerolled", after[ids.cleric].used.luckfeat === 1 && row.save.lucky14 === true && /^Lucky: extra d20/.test(row.save.text), JSON.stringify(row.save));
      check("…and can't be used twice on the same roll", await p.locator(luckBtn).count() === 0);
      await setSave("pc:pt2", false);
    }
    /* Legendary Resistance on the dragon's failed save */
    const lrBtn = `[data-farow="${rows.indexOf(`foe:${ids.drag}`)}"][data-faact="lr"]`;
    check("a failed save by a foe with Legendary Resistance offers it", await p.locator(lrBtn).count() === 1);
    await p.click(lrBtn); await p.waitForTimeout(60);
    check("…and nothing is spent until the damage is applied", (await enc()).enemies.find(m => m.id === ids.drag).legendaryResistanceUsed === undefined);
    /* a DM-typed final amount wins */
    await p.fill(`[data-faman="${rows.indexOf(`foe:${ids.gob}`)}"]`, "3"); await p.press(`[data-faman="${rows.indexOf(`foe:${ids.gob}`)}"]`, "Tab");
    await p.click(`${W} [data-farea="apply"]`); await p.waitForTimeout(200);
    let e1 = await enc(), pc1 = await pcs();
    const hp = id => e1.enemies.find(m => m.id === id).hp;
    check("Apply: the goblin takes the DM's 3", hp(ids.gob) === Math.max(0, ids.hp[ids.gob] - 3), `${hp(ids.gob)}`);
    check("Apply: the Ice Mephit takes 40", hp(ids.meph) === Math.max(0, ids.hp[ids.meph] - 40), `${hp(ids.meph)}`);
    check("Apply: the dragon is unhurt and has used 1 Legendary Resistance", hp(ids.drag) === ids.hp[ids.drag] && e1.enemies.find(m => m.id === ids.drag).legendaryResistanceUsed === 1);
    check("Apply: the Rogue takes 10 and the Cleric 20 on their sheets", pc1[ids.rogue].hp === ids.rogueHp - 10 && pc1[ids.cleric].hp === Math.max(0, ids.clericHp - 20), JSON.stringify(pc1));
    check("the panel closes after applying", await p.evaluate(() => FIGHT.area === null && !document.querySelector("#faDice")));
    /* Undo walks back each target */
    for (let i = 0; i < 3; i++) { await p.click(`${W} [data-ea="undo"]`); await p.waitForTimeout(120); }
    e1 = await enc(); pc1 = await pcs();
    check("Undo gives back the foes' HP and the Legendary Resistance", e1.enemies.every(m => m.hp === ids.hp[m.id]) && !e1.enemies.find(m => m.id === ids.drag).legendaryResistanceUsed, JSON.stringify(e1.enemies.map(m => [m.hp, m.legendaryResistanceUsed])));
    check("Undo gives back the heroes' HP", pc1[ids.rogue].hp === ids.rogueHp && pc1[ids.cleric].hp === ids.clericHp, JSON.stringify(pc1));

    /* the sheet's own area dialog now uses each foe's defenses */
    const sheetAoe = await p.evaluate(i => {
      const m = actApply(`foe:${i.cid}:${i.eid}:${i.meph}`, 7, "damage", { damageType: "fire", context: "spell" });
      const d = actApply(`foe:${i.cid}:${i.eid}:${i.drag}`, 7, "damage", { damageType: "fire", context: "spell" });
      const e = findEnc(curCamp(), i.eid);
      return { m, d, meph: e.enemies.find(x => x.id === i.meph).hp, drag: e.enemies.find(x => x.id === i.drag).hp };
    }, ids);
    check("a sheet's typed damage doubles for a vulnerable foe and skips an immune one", sheetAoe.meph === Math.max(0, ids.hp[ids.meph] - 14) && sheetAoe.drag === ids.hp[ids.drag] && /no fire damage/.test(sheetAoe.d), JSON.stringify(sheetAoe));

    /* ---- C8.3: heroes' action economy ---- */
    await p.click(`${W} [data-fsel="pc:pt1"]`);
    await p.click(`${W} [data-fpecon="action"]`); await p.click(`${W} [data-fpecon="reaction"]`); await p.waitForTimeout(100);
    let e2 = await enc();
    check("a hero's action and reaction can be marked used", e2.pcEcon?.pt1?.action === true && e2.pcEcon?.pt1?.reaction === true, JSON.stringify(e2.pcEcon));
    check("…and the chips say so", (await p.locator(`${W} [data-fpecon="action"]`).innerText()).includes("used"));
    const turnBack = await p.evaluate(i => { const c = curCamp(), e = findEnc(c, i.eid); const prev = e.turn; e.turn = "pt1"; fightOnTurn(c, e, prev, e.round); return JSON.parse(JSON.stringify(e.pcEcon || {})); }, ids);
    check("they all come back at the start of the hero's own turn", !turnBack.pt1, JSON.stringify(turnBack));
    check("the hero's turn marks go in the undo history", (await enc()).combatHistory.some(r => /Vex: action used/.test(r.label)));

    /* ---- C8.3: concentration from the sheet shows in the fight ---- */
    await p.evaluate(i => { const pc = PCS.roster.find(x => x.id === i.cleric); concStart(pc, "Bless"); pcPersist(); fightRender(); }, ids);
    check("a hero concentrating from their sheet shows in the Concentration box", (await p.locator(`${W} .fight-right`).innerText()).includes("Odo: Bless (cast from the sheet)"));
    await p.evaluate(i => { const pc = PCS.roster.find(x => x.id === i.cleric); delete pc.conc; pcPersist(); fightRender(); }, ids);

    /* ---- C8.4: only change sheets you may change ---- */
    const perm = await p.evaluate(i => {
      window.Portal = { cloud: true, isDM: () => false, canChangeSheet: id => id !== i.cleric };
      const before = +PCS.roster.find(x => x.id === i.cleric).hpCur;
      const msg = actApply("pc:" + i.cleric, 5, "damage");
      const after = +PCS.roster.find(x => x.id === i.cleric).hpCur;
      FIGHT.area = areaFresh(curCamp(), findEnc(curCamp(), i.eid)); fightRender();
      const box = document.querySelector('[data-fat="pc:pt2"]'), own = document.querySelector('[data-fat="pc:pt1"]');
      const res = { msg, same: before === after, disabled: !!box?.disabled, ownOK: !!own && !own.disabled };
      FIGHT.area = null; delete window.Portal; fightRender();
      return res;
    }, ids);
    check("signed in without the right to a sheet, fight damage to it is refused", perm.same && /Only the DM or Odo's player/.test(perm.msg), JSON.stringify(perm));
    check("…and the area form greys that hero out, while your own stays", perm.disabled && perm.ownOK, JSON.stringify(perm));
    await p.click(`${W} [data-fclose]`);

    /* ---- C8.3: undo a cast from the spell window ---- */
    const before = (await pcs())[ids.cleric];
    await p.evaluate(i => { const pc = PCS.roster.find(x => x.id === i.cleric); castDialog(pc, "2014", "Bless"); }, ids);
    await p.waitForSelector("#actModal.open [data-castgo]");
    await p.evaluate(() => { const b = document.querySelector('#actModal [data-castlv="slot1"]'); if (b) b.click(); });
    await p.click("#actModal [data-castgo]"); await p.waitForTimeout(200);
    const cast = (await pcs())[ids.cleric];
    check("casting Bless spends a 1st-level slot and starts concentration", (cast.used.slot1 || 0) === (before.used.slot1 || 0) + 1 && cast.conc?.spell === "Bless", JSON.stringify(cast));
    await p.evaluate(i => { if (document.querySelector("#actModal.open")) actClose(); location.hash = "#roster"; }, ids);
    await p.waitForTimeout(200);
    await p.evaluate(i => { RC.id = i.cleric; renderRosterMain(); }, ids);
    await p.waitForTimeout(150);
    check("the sheet's Spells box offers ↶ Undo Bless", (await p.locator("#sec-spells [data-castundo]").count()) === 1);
    await p.click("#sec-spells [data-castundo]"); await p.waitForTimeout(150);
    const undone = (await pcs())[ids.cleric];
    check("Undo gives the slot back and ends the concentration", (undone.used.slot1 || 0) === (before.used.slot1 || 0) && !undone.conc, JSON.stringify(undone));
    check("…and the button goes away", (await p.locator("#sec-spells [data-castundo]").count()) === 0);
    /* a later change blocks the undo */
    await p.evaluate(i => { const pc = PCS.roster.find(x => x.id === i.cleric); castDialog(pc, "2014", "Bless"); }, ids);
    await p.waitForSelector("#actModal.open [data-castgo]");
    await p.evaluate(() => { const b = document.querySelector('#actModal [data-castlv="slot1"]'); if (b) b.click(); });
    await p.click("#actModal [data-castgo]"); await p.waitForTimeout(150);
    const blocked = await p.evaluate(i => { const pc = PCS.roster.find(x => x.id === i.cleric); pc.used.slot1 = (pc.used.slot1 || 0) + 1; return { ready: castUndoReady(pc), msg: castUndo(pc), used: pc.used.slot1, conc: pc.conc?.spell }; }, ids);
    check("a cast can't be undone once something it changed has changed again", !blocked.ready && /can't be undone/.test(blocked.msg) && blocked.conc === "Bless", JSON.stringify(blocked));

    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); server.close(); }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll C8 combat checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

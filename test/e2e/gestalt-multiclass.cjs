// Gestalt Phase 13: multiclassing inside a track (PDF §16.1) on a real sheet: the PDF's Fighter / Warlock taking Rogue levels.
// Run with:  npm run test:gestalt-multiclass
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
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
  const errs = [], toasts = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#roster");
  await p.waitForFunction(() => typeof gestaltSheetHTML === "function" && typeof gbLevelPreview === "function", null, { timeout: 15000 });
  await p.evaluate(() => {
    spLoad(); const real = toast; window.__toasts = []; toast = m => { window.__toasts.push(m); real(m); };
    const sub = (k, n) => gbSubclassId(k, n);
    const r = { id: "pc-vel", name: "Vel", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5, race: "Human", bg: "Soldier", align: "True neutral",
      classTracks: [{ id: "A", classes: [{ classId: "Fighter", level: 5, subclassId: sub("Fighter", "Champion") }] }, { id: "B", classes: [{ classId: "Warlock", level: 5, subclassId: sub("Warlock", "Fiend Patron") }] }],
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 13, con: 14, int: 10, wis: 10, cha: 13 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } },
        saves: ["con", "cha"], skills: ["Athletics", "Intimidation", "Arcana"], hp: { method: "fixed" } } };
    PCS.roster = [r]; pcPersist(); RC.id = r.id; pcShow("sheet"); renderRosterTab();
  });
  const cur = () => p.evaluate(() => PCS.roster.find(x => x.id === "pc-vel"));
  const txt = s => p.evaluate(s => document.querySelector(s)?.textContent.replace(/\s+/g, " ") || "", s);
  check("the Fighter / Warlock 5 starts valid", await p.evaluate(() => GP.gestaltRecordError(PCS.roster[0]) === ""));

  // owner, 2026-12-02: a Gestalt Warlock gets the Eldritch Invocations section and its jump link, as a Standard Warlock does
  check("the Gestalt Warlock has an Eldritch Invocations section (5 at Warlock 5) and a ✧ Invocations jump link", await p.evaluate(() => /0 \/ 5/.test(document.querySelector("#rosterMain #sec-invocations .inv-count")?.textContent || "") && !!document.querySelector('#rosterMain .sheet-jump [data-jump="invocations"]')));
  const inv = await p.evaluate(() => [...document.querySelectorAll('#rosterMain #sec-invocations select[data-choice="Eldritch Invocations"] option')].map(o => o.value).filter(Boolean));
  await p.selectOption('#rosterMain #sec-invocations select[data-choice="Eldritch Invocations"]', inv.includes("sight") ? "sight" : inv[0]);
  check("…picking one there saves it on the character and counts it", await p.evaluate(() => (PCS.roster[0].choices?.["Eldritch Invocations"] || []).length === 1 && /1 \/ 5/.test(document.querySelector("#rosterMain #sec-invocations .inv-count").textContent)), inv.join());
  await p.click('#rosterMain #sec-invocations [data-choicerm^="Eldritch Invocations|"]');
  check("…and ✕ removes it again", await p.evaluate(() => !(PCS.roster[0].choices?.["Eldritch Invocations"] || []).length));
  check("…with Eldritch Blast prepared as a Warlock cantrip, Agonizing Blast is offered for it", await p.evaluate(() => { const r = JSON.parse(JSON.stringify(PCS.roster[0])); r.prepared = [{ n: "Eldritch Blast", l: 0, ed: "2024", cls: "Warlock" }]; return CHOICES["Eldritch Invocations"].opts(gestaltView(r)).some(o => o[0] === "agonizing:Eldritch Blast"); }));
  // owner, 2026-12-02 ("double check this for wizards and others"): class choices the Standard sheet offers appear on the Gestalt sheet too
  const par = await p.evaluate(() => {
    const mk = (K, S, B, SB, L) => { const o = GP.saveOptions("balanced", K, B); return { id: "g-par", name: "Par", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: L, race: "Human", bg: "Soldier", align: "True neutral",
      classTracks: [{ id: "A", classes: [{ classId: K, level: L, subclassId: gbSubclassId(K, S) }] }, { id: "B", classes: [{ classId: B, level: L, subclassId: gbSubclassId(B, SB) }] }],
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 14, dex: 14, con: 14, int: 13, wis: 13, cha: 13 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } }, saves: o.combined || o.groups.map(g => g[0]), skills: ["Perception"], hp: { method: "fixed" } } }; };
    const fey = mk("Ranger", "Fey Wanderer", "Fighter", "Champion", 3), wiz = mk("Wizard", "Evoker", "Fighter", "Champion", 18);
    wiz.spellbook = [{ n: "Magic Missile", l: 1 }, { n: "Shield", l: 1 }, { n: "Misty Step", l: 2 }];
    const keep = PCS.roster, html = r => { PCS.roster = [r]; RC.id = r.id; renderRosterTab(); return document.getElementById("rosterMain").innerHTML; };
    const out = { err: [GP.gestaltRecordError(fey), GP.gestaltRecordError(wiz)], fey: /data-choice="Otherworldly Glamour"/.test(html(fey)) };
    const w = html(wiz); out.m1 = /data-choice="Spell Mastery \(1st level\)"/.test(w); out.m2 = /data-choice="Spell Mastery \(2nd level\)"/.test(w);
    out.opts1 = [...document.querySelectorAll('#rosterMain select[data-choice="Spell Mastery (1st level)"] option')].map(o => o.value).filter(Boolean);
    PCS.roster = keep; RC.id = keep[0].id; renderRosterTab();
    return out;
  });
  check("the Gestalt Fey Wanderer Ranger chooses its Otherworldly Glamour skill", par.fey && par.err.every(e => !e), JSON.stringify(par));
  check("the Gestalt Wizard 18 chooses its Spell Mastery spells (1st and 2nd level) from its spellbook", par.m1 && par.m2 && par.opts1.includes("Magic Missile") && !par.opts1.includes("Sleep"), JSON.stringify({ ...par, opts1: par.opts1.slice(0, 5) }));
  check("a Gestalt character without a Warlock has no Invocations section", await p.evaluate(() => { const r = PCS.roster[0], o = JSON.parse(JSON.stringify(r)); o.id = "pc-nowl"; o.classTracks[1].classes[0] = { classId: "Rogue", level: 5, subclassId: gbSubclassId("Rogue", "Thief") }; return !/sec-invocations/.test(gestaltSheetHTML(o)); }));

  // 13.5: level up, Class A takes a level of Rogue (offline: no campaign, so multiclassing is open)
  await p.click("[data-gblvup]");
  const opts = await p.evaluate(() => [...document.querySelectorAll('[data-gblvadv="A"] option')].map(o => o.value));
  check("13.5 Class A can gain a level in Fighter or a new class; Warlock (on Class B) isn't offered for A", opts.includes("Fighter") && opts.includes("Rogue") && !opts.includes("Warlock"), opts.join());
  await p.selectOption('[data-gblvadv="A"]', "Rogue");
  check("…the summary says Level 6: Fighter 5 + Rogue 1 / Warlock 6", /Level 6: Fighter 5 \+ Rogue 1 \/ Warlock 6/.test(await txt("[data-gblevelup]")), await txt("[data-gblevelup] h3"));
  check("13.8 the level's Hit Die is the larger of Rogue d8 and Warlock d8: hit points +5 + CON 2 (44 → 51)", /Hit points:? 44 → 51/.test(await txt("[data-gblvchanges]")), await txt("[data-gblvchanges]"));
  check("…ready only once the Rogue's Expertise and multiclass skill are chosen", await p.evaluate(() => document.querySelector("[data-gblvok]").disabled));
  await p.selectOption("[data-gblvmcskill]", "Stealth");
  for (const s of ["Athletics", "Intimidation"]) await p.check(`[data-gblvexp="Rogue"][data-skill="${s}"]`);
  await p.click("[data-gblvok]");
  let c = await cur();
  check("13.2 the record: Fighter 5 + Rogue 1 on A, Warlock 6 on B, one character level 6", c.characterLevel === 6 && JSON.stringify(c.classTracks.map(t => t.classes.map(e => [e.classId, e.level]))) === JSON.stringify([[["Fighter", 5], ["Rogue", 1]], [["Warlock", 6]]]), JSON.stringify(c.classTracks));
  check("13.8 the level history and the multiclass switch are saved", c.gestaltOptions.allowMulticlassing === true && c.gestaltLevels.length === 6 && c.gestaltLevels[5].A === "Rogue" && c.gestaltLevels[5].B === "Warlock");
  check("…the Rogue's skill and Expertise", JSON.stringify(c.gestaltBuild.mcSkills) === JSON.stringify([{ classId: "Rogue", skill: "Stealth" }]) && c.gestaltBuild.expertise.filter(e => e.classId === "Rogue").length === 2);
  check("the header reads Level 6 Fighter 5 + Rogue 1 / Warlock 6", /Level 6 Fighter 5 \+ Rogue 1 \/ Warlock 6/.test(await txt("[data-gbhead]")), await txt("[data-gbhead]"));

  // 13.7, 13.12: the Rogue's own features at Rogue level 1, its multiclass training, the skill
  const S = await p.evaluate(() => { const r = PCS.roster[0], T = gestaltTraining(r), St = gestaltStats(r); return {
    feats: document.querySelector('[data-gbmc="Rogue"]')?.textContent.replace(/\s+/g, " ") || "", tools: T.tools.map(([k, f]) => `${k}:${f.join("/")}`), armor: T.armor.map(([k]) => k),
    stealth: St.skills.find(s => s.s === "Stealth")?.src.join(), hp: St.hp.max, hd: St.hitDice, sneak: gestaltSheetHTML(r).includes("Sneak Attack") }; });
  check("13.12 the Rogue's level 1 features appear under Class A (multiclass)", /Rogue 1/.test(S.feats) && /Sneak Attack/.test(S.feats) && !/Uncanny Dodge/.test(S.feats), S.feats.slice(0, 200));
  check("13.7 multiclass training only: Thieves' tools from the Rogue, no new armor", S.tools.some(t => /^Thieves' tools:.*Rogue/.test(t)) && S.armor.join() === "Light,Medium,Heavy,Shields", JSON.stringify(S));
  check("…and the multiclass skill, Stealth", /Multiclass skill \(Rogue\)/.test(S.stealth || ""), S.stealth);
  check("13.8 hit points 51 (5 × d10 levels + one d8 level, CON +2) and Hit Dice 5d10 + 1d8", S.hp === 51 && S.hd === "5d10 + 1d8", `${S.hp} ${S.hd}`);

  // 13.9, 13.10: Pact Magic by the Warlock's own level (6: two 3rd-level slots)
  const C = await p.evaluate(() => gestaltCasting(PCS.roster[0]).slots.pact);
  check("13.9 Pact Magic follows the Warlock's own level 6", C && C.n === 2 && C.level === 3, JSON.stringify(C));

  // 13.6, 13.11: two more Rogue levels by default; the Rogue's subclass at Rogue 3 (character level 8); its feat at Rogue 4 (character 9)
  await p.evaluate(() => { const r = PCS.roster[0]; const n = GP.gestaltLevelTo(r, 7).character; n.gestaltBuild = r.gestaltBuild; Object.assign(r, n); pcPersist(); renderRosterMain(); });
  await p.click("[data-gblvup]");
  const sub = await p.evaluate(() => [...document.querySelectorAll('[data-gblvsub="A"] option')].map(o => o.value).filter(Boolean));
  check("13.6 at character level 8 the Rogue reaches 3 and asks for a Rogue subclass", sub.includes("Thief"), sub.join());
  await p.selectOption('[data-gblvsub="A"]', "Thief");
  await p.click("[data-gblvok]");
  c = await cur();
  check("…Rogue 3 with Thief", c.classTracks[0].classes[1].level === 3 && /Thief$/.test(c.classTracks[0].classes[1].subclassId));
  const opp9 = await p.evaluate(() => { const r = PCS.roster[0], n = GP.gestaltLevelTo(r, 9).character; return GP.gestaltFeatOpportunities(n).map(o => o.level); });
  check("13.11 feats at 4 (Fighter 4 + Warlock 4: one), 8 (Warlock 8) and 9 (Rogue 4)", opp9.join() === "4,8,9", opp9.join());
  check("the party entry names the classes per track", await p.evaluate(() => gbPartyFields(PCS.roster[0]).cls === "Human Fighter + Rogue / Warlock (Gestalt)"));
  check("a file of the character imports again, every class checked", await p.evaluate(() => { const D = pcFileRead(JSON.parse(JSON.stringify(pcFileMake(PCS.roster[0])))); return !D.error && GP.isGestaltMulticlass(D.c); }));

  // 13.13 retraining: Change build explains; level down removes the Rogue level by level and drops its skill
  await p.click("[data-gbedit]");
  check("13.13 Change build on a multiclass character explains retraining", await p.evaluate(() => window.__toasts.some(t => /Level down until each track has one class/.test(t))));
  /* through the sheet's own level-down (gbApplyLevel), not by hand */
  for (let i = 0; i < 3; i++) { await p.click("[data-gblvdown]"); await p.click("#modalYes"); await p.waitForTimeout(100); }
  c = await cur();
  check("…down to 5 the Rogue and its skill are gone, and the track has one class again", c.classTracks[0].classes.length === 1 && !c.gestaltBuild.mcSkills && !c.gestaltLevels && await p.evaluate(() => GP.gestaltRecordError(PCS.roster[0]) === ""), JSON.stringify(c.gestaltBuild.mcSkills));

  // code review: both tracks take a new class at once (Rogue on A, Bard on B): one multiclass skill each, never the same skill
  await p.click("[data-gblvup]");
  await p.selectOption('[data-gblvadv="A"]', "Rogue");
  await p.selectOption('[data-gblvadv="B"]', "Bard");
  const two = await p.evaluate(() => [...document.querySelectorAll("[data-gblvmcskill]")].map(x => x.dataset.gblvmcskill));
  check("both new classes ask for their own multiclass skill", two.join() === "Rogue,Bard", two.join());
  await p.selectOption('[data-gblvmcskill="Rogue"]', "Stealth");
  const bardOpts = await p.evaluate(() => [...document.querySelectorAll('[data-gblvmcskill="Bard"] option')].map(o => o.value));
  check("…the Bard can't take the skill the Rogue just took", !bardOpts.includes("Stealth") && bardOpts.includes("History"), bardOpts.join());
  await p.selectOption('[data-gblvmcskill="Bard"]', "History");
  for (const s of ["Athletics", "Intimidation"]) await p.check(`[data-gblvexp="Rogue"][data-skill="${s}"]`);
  await p.click("[data-gblvok]"); await p.waitForTimeout(100);
  c = await cur();
  check("…both skills are saved", JSON.stringify(c.gestaltBuild.mcSkills) === JSON.stringify([{ classId: "Rogue", skill: "Stealth" }, { classId: "Bard", skill: "History" }]) && c.characterLevel === 6, JSON.stringify(c.gestaltBuild.mcSkills));
  await p.click("[data-gblvdown]"); await p.click("#modalYes"); await p.waitForTimeout(100);

  // 13.1 a player in a shared campaign: only when the DM allows it
  const P = await p.evaluate(() => {
    const real = window.Portal, out = {}, r = PCS.roster[0];
    const as = (rules, party = true) => { window.Portal = { cloud: true, isDM: () => false, gestaltRules: () => rules, inParty: id => party && id === r.id }; };
    as({ mode: "mixed" }); GL.id = r.id; out.off = gestaltLevelSummaryHTML(r);
    as({ mode: "mixed", approval: true }); out.appr = gestaltLevelSummaryHTML(r);
    as({ mode: "mixed", multiclass: true }); out.on = gestaltLevelSummaryHTML(r);
    as({ mode: "mixed" }, false); out.own = gestaltLevelSummaryHTML(r);
    GL.id = null; window.Portal = real; return { off: /A new class/.test(out.off), offHint: /needs your DM's permission/.test(out.off), on: /A new class/.test(out.on), appr: /A new class/.test(out.appr), own: /A new class/.test(out.own) };
  });
  check("13.1 a player's party character isn't offered a new class unless the DM allows multiclassing", !P.off && P.offHint && P.on && !P.appr, JSON.stringify(P));
  check("…a character not in the party (the player's own) can multiclass freely (owner, 2026-12-02)", P.own, JSON.stringify(P));
  const cid = await p.evaluate(() => { const k = blankCampaign("Tracks"); Store.save(k); activeId = k.id; subTab = "sources"; location.hash = "#tracker"; renderTracker(); return k.id; });
  await p.waitForSelector("#campaignGestalt input[name=gmulticlass]");
  await p.check("#campaignGestalt input[name=gmulticlass]");
  await p.click("#campaignGestalt button[type=submit]"); await p.waitForTimeout(150);
  const R = await p.evaluate(id => ({ m: Store.get(id).gestaltRules.multiclass, log: (Store.get(id).gestaltRulesLog || []).map(x => x.text), j: journalFor(Store.get(id)).gestaltRules.multiclass }), cid);
  check("13.1 the DM allows it on the Sources tab: saved, logged and shared", R.m === true && R.j === true && R.log.includes("Multiclassing inside a Gestalt track allowed"), JSON.stringify(R));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

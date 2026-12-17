/* Sorcerer origins (2026-12-17): origin abilities, Wild Magic Surge, Metamagic in the cast window, Elemental Affinity, Psionic Sorcery. Run after npm run build. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof actRun === "function" && typeof rosterCur === "function");

    const r = await page.evaluate(async () => {
      const left = (c, k) => { const x = pcResources(c).find(y => y.key === k); return x ? resLeft(c, x) : null; };
      const mk = (ed, level, subclass, choices) => { const c = pcEnsure(generateCharacter({ seed:"so", ed, cls:"Sorcerer", level, race:"Human", bg:"Sage", subclass })); c.choices = choices || {}; PCS.roster = [c]; currentPC = null; RC.id = c.id; c.used = c.used || {}; ACTX.c = c; ACTX.log = []; return c; };
      const names = c => pcAbilities(c).map(a => a.name);
      const cast = async (c, ed, spell, how, ticks) => {
        castDialog(c, ed, spell); await new Promise(r => setTimeout(r, 200));
        if (how) document.querySelector(`[data-castlv="${how}"]`)?.click();
        for (const t of ticks || []) { const b = document.querySelector(`[data-castmeta="${t}"]`); if (b) b.checked = true; }
        const toasts = []; const ot = window.toast; window.toast = m => toasts.push(m);
        castGoRun(); await new Promise(r => setTimeout(r, 200)); window.toast = ot;
        return { toasts, text: document.querySelector("#actTitle")?.parentElement?.textContent || "" };
      };
      const out = {};
      let c = mk("2014", 18, "Storm Sorcery");
      out.storm = { res: [...pcFx(c).res].includes("lightning"), fly: pcFx(c).fly, names: names(c).filter(n => /Tempestuous|Wind Soul|Storm/.test(n)) };
      c = mk("2014", 18, "Divine Soul"); out.divine = names(c).filter(n => /Empowered Healing|Otherworldly|Unearthly/.test(n));
      c = mk("2024", 18, "Shadow Sorcery"); out.shadow = names(c).filter(n => /Shadow Walk|Umbral|Ill Omen|Power of Shadow/.test(n));
      c = mk("2024", 8, "Wild Magic Sorcery"); out.surge = actRun(c, "Wild Magic Surge", "table");
      // Metamagic ticked in the cast window
      c = mk("2014", 8, "Draconic Bloodline", { "Dragon Ancestor": ["Red"], Metamagic: ["quickened", "twinned", "empowered"] });
      out.affType = sorcAffinityType(c); out.resistAbility = names(c).includes("Elemental Affinity: resistance");
      const sp0 = left(c, "sorc"); const a = await cast(c, "2014", "Fireball", "slot3", ["twinned", "empowered"]);
      out.twinEmp = { spent: sp0 - left(c, "sorc"), text: a.text.includes("+5") && /Elemental Affinity/.test(a.text) };
      c = mk("2014", 8, "Draconic Bloodline", { "Dragon Ancestor": ["Red"], Metamagic: ["quickened", "twinned"] });
      const b = await cast(c, "2014", "Fireball", "slot3", ["twinned", "quickened"]); out.tooMany = { toast: b.toasts[0] || "", spent: left(c, "sorc") };
      // Psionic Sorcery pays Sorcery Points instead of a slot
      c = mk("2024", 8, "Aberrant Sorcery", {}); const s1 = left(c, "sorc"), slot1 = left(c, "slot3");
      await cast(c, "2024", "Hunger of Hadar", "psionic", []); out.psionic = { sp: s1 - left(c, "sorc"), slot: slot1 - left(c, "slot3") };
      c = mk("2024", 20, "Draconic Sorcery", {}); c.active = { "Innate Sorcery": true }; out.presence = ACT["Draconic Presence"] && typeof ACT["Draconic Presence"].cost;
      c = mk("2014", 18, "Draconic Bloodline", { "Dragon Ancestor": ["Red"] }); out.presenceCost = ACT["Draconic Presence"].cost(c);
      c = mk("2024", 18, "Spellfire Sorcery"); out.spellfire = { names: names(c).filter(n => /Spellfire Burst|Crown of Spellfire|Absorb Spells/.test(n)), burst: actRun(c, "Spellfire Burst", "bolstering") };
      out.extra = {};
      for (const [ed, sub] of [["2024", "Runechild"], ["2014", "Wyrd Magic"], ["2014", "Cold-Blooded"], ["2014", "Hungering"], ["2014", "Resonant Body"], ["2014", "Rifthopper"], ["2014", "Spore Sorcery"], ["2014", "Wastelander"]]) {
        c = mk(ed, 18, sub); out.extra[sub] = names(c).length;
      }
      c = mk("2014", 18, "Wyrd Magic"); out.weaver = left(c, "sub:wyrd-weaver");
      c = mk("2014", 18, "Hungering"); c.used.sorc = 5; out.feast = actRun(c, "Feast of Arcana"); out.feastLeft = left(c, "sorc");
      c = mk("2024", 18, "Shadow Sorcery"); const spU = left(c, "sorc"); c.active = { "Innate Sorcery": true };
      actRun(c, "Umbral Form"); out.umbral1 = spU - left(c, "sorc"); c.active = { "Innate Sorcery": true }; delete c.active["Umbral Form"];
      actRun(c, "Umbral Form"); out.umbral2 = spU - left(c, "sorc");
      c = mk("2014", 18, "Shadow Magic"); const spS = left(c, "sorc"); out.umbral14msg = actRun(c, "Umbral Form"); out.umbral14 = spS - left(c, "sorc");
      c = mk("2024", 18, "Runechild"); out.runeBefore = names(c).includes("Essence Runes"); const spR = left(c, "sorc"); out.runeMsg = actRun(c, "Essence Runes", "charge:3"); out.runeSp = spR - left(c, "sorc"); out.runeSpend = actRun(c, "Essence Runes", "spend:2");
      c = mk("2014", 8, "Wild Magic"); pcFx(c); await new Promise(r => setTimeout(r, 2500)); out.surge14 = actRun(c, "Wild Magic Surge", "table");
      return out;
    });
    assert.ok(r.storm.res && r.storm.fly >= 60, "Storm 18: resistance and flying speed");
    assert.ok(r.storm.names.length >= 3, "Storm abilities listed");
    assert.equal(r.divine.length, 3, "Divine Soul abilities");
    assert.ok(r.shadow.length >= 3, "2024 Shadow Sorcery abilities");
    assert.ok(r.surge && String(r.surge).length > 10, "Wild Magic Surge rolls");
    assert.equal(r.affType, "fire");
    assert.ok(r.resistAbility, "2014 Elemental Affinity resistance ability");
    assert.equal(r.twinEmp.spent, 4, "Twinned (spell level 3) + Empowered (1) = 4 Sorcery Points");
    assert.ok(r.twinEmp.text, "Elemental Affinity adds Charisma to fire damage");
    assert.match(r.tooMany.toast, /Only 1 Metamagic option/);
    assert.equal(r.tooMany.spent, 8, "nothing spent when the limit is broken");
    assert.deepEqual(r.psionic, { sp: 3, slot: 0 }, "Psionic Sorcery spends Sorcery Points, not a slot");
    assert.equal(r.presenceCost, 5, "Draconic Presence costs 5 Sorcery Points");
    assert.equal(r.spellfire.names.length, 3, "Spellfire Sorcery abilities, no duplicates");
    assert.match(r.spellfire.burst, /Temporary Hit Points/);
    assert.ok(Object.values(r.extra).every(n => n >= 5), "every extra-book origin lists its abilities");
    assert.equal(r.weaver, 1);
    assert.equal(r.umbral1, 0, "2024 Umbral Form: first use is free");
    assert.equal(r.umbral2, 6, "2024 Umbral Form: next use costs 6 Sorcery Points");
    assert.ok(!/Not enough/.test(r.umbral14msg) && r.umbral14 === 6, "2014 Shadow Magic Umbral Form spends 6 Sorcery Points");
    assert.ok(r.runeBefore && r.runeSp === 3 && /1 of 18 charged/.test(r.runeSpend), "Runechild runes: charge with Sorcery Points, then spend");
    assert.ok(!/still loading/.test(r.surge14), "2014 surge table is ready after the sheet has been drawn");
    console.log("PASS Sorcerer origins: abilities, surge, Metamagic cast, Elemental Affinity, Psionic Sorcery");
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

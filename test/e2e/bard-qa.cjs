/* Bard QA (2026-12-17): fixes found in the three Bard test passes. Run after npm run build. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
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
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");

    const r = await page.evaluate(() => {
      spLoad();
      const sheet = (ed, lv, sub) => {
        let c = pcEnsure(generateCharacter({ seed: "BQA", ed, cls: "Bard", level: lv, race: "Human", bg: "Sage", subclass: sub }));
        PCS.roster = [c]; RC.id = c.id; renderRosterMain();
        return { c: PCS.roster[0], text: document.querySelector("#rosterMain").innerText };
      };
      const out = {};
      const swords = sheet("2014", 6, "College of Swords");
      out.swordsWeapons = (swords.text.match(/Weapons\n([^\n]*)/) || [])[1];
      const l20 = sheet("2014", 20, "College of Lore");
      out.secrets = (l20.text.match(/Magical Secrets \(lv \d+\)/g) || []);
      const l20b = sheet("2024", 20, "College of Lore");
      out.font = (l20b.text.match(/Font of Inspiration \(lv 5\)\n([^\n]*)/) || [])[1];
      out.counter = (l20b.text.match(/Countercharm \(lv 7\)\n([^\n]*)/) || [])[1];
      out.superior = (l20b.text.match(/Superior Inspiration \(lv 18\)\n([^\n]*)/) || [])[1];
      out.secrets24 = (l20b.text.match(/Magical Secrets \(lv 10\)\n([^\n]*)/) || [])[1];
      const inv = sheet("2014", 6, "College of Investigation");
      out.investigationTitle = (inv.text.match(/Bonus Proficiencies[^\n]*lv 3\)/) || [])[0];
      const lists = n => ["2014", "2024"].map(ed => (SP.data[ed].find(s => s.n === n && !s.ref) || {}).c);
      out.faerie = lists("Faerie Fire"); out.antipathy = lists("Antipathy/Sympathy"); out.bond = lists("Telepathic Bond");
      return out;
    });
    assert.match(r.swordsWeapons, /Scimitars/);
    assert.deepEqual(r.secrets, ["Magical Secrets (lv 10)", "Magical Secrets (lv 14)", "Magical Secrets (lv 18)"]);
    assert.match(r.font, /expend a spell slot/i);
    assert.match(r.counter, /Reaction/);
    assert.match(r.superior, /until you have two/);
    assert.match(r.secrets24, /Bard, Cleric, Druid and Wizard/);
    assert.equal(r.investigationTitle, "Bonus Proficiencies (College of Investigation, lv 3)");
    assert.ok(r.faerie[0].includes("Bard") && r.antipathy[0].includes("Bard") && r.bond[0].includes("Bard"), "2014 PHB Bard spells");
    console.log("PASS Bard pass 1 fixes");

    /* pass 2: the 2014 (Xanathar's) Glamour Mantle of Inspiration gives a fixed 5, 8, 11 or 14 temporary hit points */
    const mantle = await page.evaluate(() => {
      const run = (ed, lv) => {
        let c = pcEnsure(generateCharacter({ seed: "BQA", ed, cls: "Bard", level: lv, race: "Human", bg: "Sage", subclass: "College of Glamour" }));
        PCS.roster = [c]; RC.id = c.id; renderRosterMain(); c = PCS.roster[0]; c.used = {};
        const m = actRun(c, "Mantle of Inspiration");
        return { amount: m.amount, used: c.used.bardic };
      };
      return { l3: run("2014", 3), l5: run("2014", 5), l10: run("2014", 10), l15: run("2014", 15), n24: run("2024", 10) };
    });
    assert.deepEqual([mantle.l3.amount, mantle.l5.amount, mantle.l10.amount, mantle.l15.amount], [5, 8, 11, 14]);
    assert.equal(mantle.l10.used, 1);
    assert.ok(mantle.n24.amount % 2 === 0 && mantle.n24.amount >= 2 && mantle.n24.amount <= 20, "2024: twice the die");
    console.log("PASS Bard pass 2 fixes");

    /* build: Bard class and college buttons, bonus skills, Magical Secrets pool, Tactics pool */
    const b = await page.evaluate(() => {
      const mk = (ed, sub, lv) => { let c = pcEnsure(generateCharacter({ seed: "BQB", ed, cls: "Bard", level: lv, race: "Human", bg: "Sage", subclass: sub })); PCS.roster = [c]; RC.id = c.id; renderRosterMain(); c = PCS.roster[0]; c.used = {}; return c; };
      const names = c => pcAbilities(c).map(a => a.name);
      const sw = mk("2014", "College of Swords", 5), val = mk("2014", "College of Valor", 17);
      const slash = actRun(sw, "Slashing Flourish");
      const song = actRun(val, "Song of Rest");
      const tac = mk("2014", "College of Tactics", 5);
      const inv = mk("2014", "College of Investigation", 5), cat = mk("2014", "College of the Cat", 5);
      const lore = mk("2014", "College of Lore", 10), lore24 = mk("2024", "College of Lore", 10);
      const font = mk("2024", "College of Valor", 5); font.used = { bardic: 2 };
      const slotLeft = () => pcResources(font).find(r => r.key === "slot1");
      const before = +(font.used.slot1 || 0);
      const fr = actRun(font, "Font of Inspiration: spend a spell slot", "1");
      const moon = mk("2024", "College of the Moon", 6);
      return { swNames: names(sw), slash, song, tacMax: pcResources(tac).find(r => r.key === "bardic").max, chaPb: Math.max(1, tac.mods.cha) + tac.prof,
        invIns: inv.skills.find(s => s.s === "Insight").p, catSkills: ["Acrobatics", "Stealth"].every(n => cat.skills.find(s => s.s === n).p),
        poolOut14: pcSpellPool(lore, "2014").some(s => !(s.c || []).includes("Bard")), poolOut24: pcSpellPool(lore24, "2024").some(s => !(s.c || []).some(x => ["Bard", "Cleric", "Druid", "Wizard"].includes(x))),
        fontBI: font.used.bardic, fontSlot: (+font.used.slot1 || 0) - before, fr, moonBtn: names(moon).includes("Moon's Inspiration"), swDefensive: names(sw).includes("Defensive Flourish") };
    });
    assert.ok(b.swDefensive && b.swNames.includes("Mobile Flourish"));
    assert.match(b.slash, /Slashing Flourish: 1d8/);
    assert.match(b.song, /1d12/);
    assert.equal(b.tacMax, b.chaPb);
    assert.ok(b.invIns && b.catSkills, "Investigation Insight, Cat Acrobatics and Stealth");
    assert.ok(b.poolOut14, "2014 Magical Secrets pool has other classes' spells");
    assert.ok(!b.poolOut24, "2024 Magical Secrets pool is Bard, Cleric, Druid and Wizard only");
    assert.equal(b.fontBI, 1); assert.equal(b.fontSlot, 1);
    assert.ok(b.moonBtn);
    console.log("PASS Bard build: buttons, skills, Magical Secrets pool");

    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

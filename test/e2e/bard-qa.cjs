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

    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

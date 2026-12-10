// npm run test:c2-subclass-text: QA C2 (2026-12-09). Book subclass tables read as plain lines on the sheet,
// Open5e feature names are tidy, and the 2024 Battle Master's level 18 feature has its 2024 name.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost"), file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    try { const body = await readFile(file); const type = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(file)]; if (type) res.setHeader("Content-Type", type); res.end(body); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof generateCharacter === "function");
    const r = await page.evaluate(() => {
      const prep = c => { c.id = "x"; pcEnsure(c); c.inv = c.inv || []; c.coins = c.coins || {}; c.hpCur = c.hp; pcRecompute(c); return c; };
      const text = (ed, cls, sub, level = 20) => { const c = prep(generateCharacter({ cls, level, ed, seed: "c2", subclass: sub, method: "array", bonus: "flex" })); const el = document.createElement("div"); el.innerHTML = rosterHTML(c); return el.textContent; };
      const names = (ed, cls, sub) => subclassFeatureRows(ed, cls, sub, true).map(f => f.n);
      const tables = [];
      for (const ed of ["2014", "2024"]) for (const cls of classList(ed)) for (const s of subclassList(ed, cls, () => true)) {
        if (!subclassFeatureRows(ed, cls, s[0], true).some(f => /\|\s*\d+(st|nd|rd|th)?\s*\|/.test(f.d || ""))) continue;
        if (/\|\s*(-{2,}|—{2,})|\|\s*\d+(st|nd|rd|th)\s*\|/.test(text(ed, cls, s[0]))) tables.push(ed + " " + cls + " " + s[0]);
      }
      return { tables, mercy: text("2014", "Cleric", "Mercy Domain"), mischief: names("2014", "Cleric", "Mischief Domain"), demise: names("2014", "Cleric", "Demise Domain"), storm: names("2014", "Cleric", "Storm Domain"), bm: names("2024", "Fighter", "Battle Master") };
    });
    assert.deepEqual(r.tables, [], "raw markdown tables on the sheet");
    assert.match(r.mercy, /1st: divine favor, healing word/);
    assert.ok(r.mischief.includes("Mischief Domain Spells") && !r.mischief.some(n => /Mischeif|\(table\)/.test(n)), r.mischief.join());
    assert.ok(r.demise.includes("Demise Domain Spells") && !r.demise.some(n => /Death Domain|\(table\)/.test(n)), r.demise.join());
    assert.ok(r.storm.includes("Storm Domain Spells") && !r.storm.some(n => /\(table\)/.test(n)), r.storm.join());
    assert.ok(r.bm.includes("Ultimate Combat Superiority") && r.bm.filter(n => n === "Improved Combat Superiority").length === 1, r.bm.join());
    assert.deepEqual(errors, []);
    console.log("PASS c2-subclass-text");
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

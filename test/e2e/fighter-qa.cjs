/* Fighter QA checks (2026-12-17). Run after npm run build. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");
(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const p = new URL(req.url, "http://localhost").pathname;
    const f = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(f); if (types[path.extname(f)]) res.setHeader("Content-Type", types[path.extname(f)]); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage();
    page.setDefaultTimeout(20000);
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");
    const r = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed:"s", ed:"2014", cls:"Fighter", level:5, race:"Human", bg:"Soldier", subclass:"none" }));
      currentPC = null; PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab();
      const a = PCS.roster[0]; a.fightStyles = ["Dueling"]; pcRecompute(a);
      const sword = a.attacks.find(x => x.name === "Longsword");
      return sword.dmg;
    });
    assert.equal(r, "1d8+6", "Dueling applies to a sword and shield even with a crossbow carried");
    console.log("PASS Fighter: Dueling with sword, shield and a carried crossbow");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

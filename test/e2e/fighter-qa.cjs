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
    const rows = await page.evaluate(() => {
      const names = (ed, sub, lv) => {
        const c = pcEnsure(generateCharacter({ seed:"m", ed, cls:"Fighter", level:lv, race:"Human", bg:"Soldier", subclass:sub }));
        currentPC = null; PCS.roster = [c]; RC.id = c.id; pcPersist(); renderRosterTab();
        return { a: PCS.roster[0], names: pcAbilities(PCS.roster[0]).map(x => x.name) };
      };
      const out = {};
      const k24 = names("2024", "Champion", 13); out.core24 = ["Tactical Mind", "Tactical Shift", "Studied Attacks"].every(n => k24.names.includes(n));
      const a = k24.a; a.used = {}; actRun(a, "Tactical Mind", "miss"); out.refund = +(a.used.wind || 0) === 0; actRun(a, "Tactical Mind", "hit"); out.spend = +(a.used.wind || 0) === 1;
      out.bm = names("2014", "Battle Master", 10).names.includes("Know Your Enemy");
      out.cav = ["Born to the Saddle", "Hold the Line", "Vigilant Defender"].every(n => names("2014", "Cavalier", 18).names.includes(n));
      out.sam = ["Elegant Courtier", "Rapid Strike"].every(n => names("2014", "Samurai", 15).names.includes(n));
      out.ban = ["Rallying Cry", "Royal Envoy", "Bulwark"].every(n => names("2014", "Purple Dragon Knight (Banneret)", 15).names.includes(n));
      out.ban24 = ["Group Recovery", "Rallying Surge", "Shared Resilience"].every(n => names("2024", "Banneret", 15).names.includes(n));
      out.ek = names("2014", "Eldritch Knight", 3).names.includes("Weapon Bond");
      out.styles = fightStyleOptions(names("2014", "Champion", 3).a).includes("Unarmed Fighting");
      return out;
    });
    for (const [k, v] of Object.entries(rows)) assert.equal(v, true, "Fighter feature check failed: " + k);
    console.log("PASS Fighter: 2024 core rows, subclass rows, Tactical Mind refund, Tasha's styles");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

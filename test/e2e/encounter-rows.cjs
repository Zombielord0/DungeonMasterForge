// The Encounters tab (2026-12-15): compact rows that open, and the searchable monster list.
// Run with:  npm run test:enc-rows
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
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
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof newEncounter === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  const ids = await p.evaluate(() => {
    const c = blankCampaign("Rows"); Store.save(c); activeId = c.id;
    const a = newEncounter(null, "Gate fight", 3, [{ name: "Goblin", stat: "Goblin", cr: 0.25, count: 2, boss: false }]);
    const b = newEncounter(null, "Cellar fight", 3, []);
    c.encounters.push(a, b); Store.save(c); subTab = "encounters"; renderTracker(); return { a: a.id, b: b.id };
  });
  const body = id => p.locator(`#enc-${id} .enc-body`);
  check("with several encounters, planned ones start as one short row", !(await body(ids.a).isVisible()) && !(await body(ids.b).isVisible()));
  await p.click(`#enc-${ids.a} .enc-rname`);
  check("clicking a row opens its planner", await body(ids.a).isVisible());
  await p.click(`#enc-${ids.a} .enc-rname`);
  check("clicking it again closes it", !(await body(ids.a).isVisible()));
  await p.click(`#enc-${ids.b} .enc-rname`);
  const sel = `[data-addsel="${ids.b}"]`;
  check("the add-monster box is a search with every monster in its list", await p.evaluate(s => { const i = document.querySelector(s), l = document.getElementById(i.getAttribute("list")); return i.type === "search" && l.options.length > 50; }, sel));
  await p.fill(sel, " goblin ");
  await p.press(sel, "Enter");
  check("Enter adds the typed monster", await p.evaluate(id => curCamp().encounters.find(x => x.id === id).enemies.some(m => m.stat === "Goblin"), ids.b));
  await p.evaluate(() => renderTracker());
  await p.click(`#enc-${ids.b} .enc-rname`); await p.evaluate(() => renderTracker());
  check("a row you closed stays closed after the page redraws", !(await body(ids.b).isVisible()));
  /* QA 2026-12-19: a campaign with no sourcebook rules can add any complete monster, and a partial name finds it */
  await p.evaluate(() => { const c = curCamp(); c.sourceRules = null; Store.save(c); renderTracker(); });
  await p.click(`#enc-${ids.b} .enc-rname`).catch(() => { });
  const open0 = await p.evaluate(() => [...document.querySelectorAll("#encMonList option")].map(o => o.value));
  check("Open selection: the add-monster list has more than the short built-in table (Brown Bear, Tarrasque)", open0.includes("Brown Bear") && open0.includes("Tarrasque") && open0.length > 250, String(open0.length));
  await p.evaluate(id => { const c = curCamp(), e = c.encounters.find(x => x.id === id); e.enemies = []; Store.save(c); renderTracker(); }, ids.b);
  if (!(await body(ids.b).isVisible())) await p.click(`#enc-${ids.b} .enc-rname`);
  await p.fill(sel, "brown b"); await p.press(sel, "Enter");
  const bear = await p.evaluate(id => curCamp().encounters.find(x => x.id === id).enemies.map(m => ({ s: m.stat, hp: m.hp, ac: m.ac })), ids.b);
  check("a partial name that matches one monster adds it with its real stat block", bear.length === 1 && bear[0].s === "Brown Bear" && bear[0].hp > 20, JSON.stringify(bear));
  check("the party size used for difficulty is the real party, not the Adventure tab's old number", await p.evaluate(() => { const c = { gen: { settings: { party: 4 } }, party: [1, 2, 3, 4, 5, 6].map(i => ({ id: "p" + i, name: "H" + i })) }; return partySize(c) === 6 && partySize({ gen: { settings: { party: 5 } }, party: [] }) === 5; }));
  check("generated fights use the party's own multiplier (a party of 1 never gets x1)", await p.evaluate(() => { for (let i = 0; i < 80; i++) { const r = buildEncounter(makeRng("qa" + i), 2 + (i % 5), 1, "hard", null); if (r.adj / r.xp < 1.49) return false; } return true; }));
  await p.evaluate(id => fightOpen(id), ids.a);
  await p.waitForSelector("#fightWin");
  check("the fight window has Group by monster and Complete combat", await p.locator('#fightWin [data-ef="groupInit"]').count() === 1 && await p.locator('#fightWin [data-ea="complete"]').count() === 1);
  await p.check(`#fightWin [data-ef="groupInit"]`);
  check("Group by monster in the fight window saves on the encounter", await p.evaluate(id => curCamp().encounters.find(x => x.id === id).groupInit === true, ids.a));
  await p.click('#fightWin [data-ea="complete"]'); await p.waitForSelector("#modal.open");
  await p.click("#modalYes"); await p.waitForTimeout(300);
  check("Complete combat marks the encounter Done and closes the fight window", await p.evaluate(id => curCamp().encounters.find(x => x.id === id).status === "Done" && !document.getElementById("fightWin"), ids.a));
  check("Complete combat leaves no turn-order display open for the finished fight", await p.evaluate(id => !ruDisplayIs("fight", "eid", id), ids.a));
  check("no page errors", errs.length === 0, errs.join("; "));
  await browser.close(); server.close();
  console.log(fails ? `${fails} check(s) failed` : "All Encounters tab checks passed"); process.exit(fails ? 1 : 0);
})();

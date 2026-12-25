// Hiding enemies until the DM reveals them. Run with:  npm run test:hidefoes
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
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const dm = await ctx.newPage(); dm.on("pageerror", e => errs.push(e.message));
  await dm.goto(URL + "#tracker"); await dm.waitForFunction(() => typeof hostStart === "function");
  await dm.click("#newCamp"); await dm.waitForTimeout(300);
  const eid = await dm.evaluate(() => {
    const c = curCamp(); const e = newEncounter(null, "Ambush", 3, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 3, boss: false }]);
    e.enemies.forEach((m, i) => m.init = 20 - i); e.round = 1; e.turn = e.enemies[2].id;
    c.encounters = c.encounters || []; c.encounters.push(e); subTab = "encounters"; Store.save(c); renderTracker(); return e.id;
  });
  const names = () => dm.evaluate(id => { const c = curCamp(), e = findEnc(c, id); return tvInitRows(c, e).filter(r => r.foe).length; }, eid);
  check("all three enemies are in the turn order at first", await names() === 3);

  // one enemy, from the table row
  await dm.evaluate(id => { const e = findEnc(curCamp(), id); openEncs.add(id); rerenderEnc(curCamp(), e); }, eid);
  await dm.waitForSelector(`[data-ea="hide"][data-eid="${eid}"]`);
  await dm.locator(`[data-ea="hide"][data-eid="${eid}"]`).first().click(); await dm.waitForTimeout(100);
  check("hiding one enemy takes it out of the TV and phone turn order", await names() === 2);
  check("the DM's table shows it tagged Hidden", await dm.locator(".foe-hid-tag").count() >= 1);
  check("turnsNow-style rows never name the hidden enemy", await dm.evaluate(id => { const c = curCamp(), e = findEnc(c, id), h = e.enemies.find(m => m.hidden); return !JSON.stringify(tvInitRows(c, e, { conds: true })).includes(h.name); }, eid));
  await dm.locator(`[data-ea="hide"][data-eid="${eid}"]`).first().click(); await dm.waitForTimeout(100);
  check("revealing it puts it back", await names() === 3);

  // all
  await dm.click(`[data-ea="hideAll"][data-eid="${eid}"]`); await dm.waitForTimeout(100);
  check("Hide all enemies hides every enemy", await names() === 0);
  check("Reveal all is offered and works", (await dm.locator(`[data-ea="revealAll"][data-eid="${eid}"]`).isEnabled()) && (await dm.click(`[data-ea="revealAll"][data-eid="${eid}"]`), await dm.waitForTimeout(100), await names() === 3));

  // new enemies start hidden
  await dm.evaluate(id => { const c = curCamp(), e = findEnc(c, id); e.hideNew = true; e.enemies.push(...makeEnemies([{ name: "Orc", stat: "Orc", cr: monCR("Orc"), count: 1, boss: false }])); e.enemies[3].hidden = true; }, eid);
  check("an enemy added hidden is not in the players' order", await names() === 3);

  // tokens follow
  const hideSync = await dm.evaluate(id => {
    const c = curCamp(), e = findEnc(c, id), m = e.enemies[0];
    HOST.tokens = [{ id: "t1", name: m.name, kind: "foe", x: 1, y: 1, campaignId: c.id, encounterId: e.id, foeId: m.id }];
    foeHideApply(e, [m], true);
    const hid = HOST.tokens[0].hidden === true; foeHideApply(e, [m], false);
    return { hid, shown: HOST.tokens[0].hidden === undefined };
  }, eid);
  check("hiding an enemy hides its map token, revealing shows it", hideSync.hid && hideSync.shown);
  // a token saved on another map still stays hidden when its enemy is hidden
  const other = await dm.evaluate(id => {
    const c = curCamp(), e = findEnc(c, id), m = e.enemies[0];
    HOST.tokens = [{ id: "t9", name: m.name, kind: "foe", x: 1, y: 1, campaignId: c.id, encounterId: e.id, foeId: m.id }];
    m.hidden = true; const a = tokenPublic().length; delete m.hidden; return { a, b: tokenPublic().length };
  }, eid);
  check("a hidden enemy's token is never shown, even if it was saved on another map", other.a === 0 && other.b === 1);
  // a hidden boss's lair clocks stay off the players' pictures
  const clocks = await dm.evaluate(id => {
    const e = findEnc(curCamp(), id), m = e.enemies[0];
    e.bossKit = { config: { owner: m.id, clocks: [{ id: "k", visible: true, publicLabel: "Doom", max: 4 }] }, state: { clocks: { k: { value: 1, stopped: false } } } };
    const shown = bossPublicClocks(e).length; m.hidden = true; const hid = bossPublicClocks(e).length; delete m.hidden; delete e.bossKit;
    return { shown, hid };
  }, eid);
  check("a hidden boss's lair clocks are not shown to players", clocks.shown === 1 && clocks.hid === 0);
  // the fight window
  await dm.evaluate(id => { const c = curCamp(); findEnc(c, id).enemies.forEach(m => delete m.hidden); fightOpen(id); }, eid);
  await dm.waitForSelector("#fightWin .fight-row.foe");
  await dm.locator('#fightWin .foe-hide-btn').first().click(); await dm.waitForTimeout(150);
  check("the fight window hides one enemy and tags it", await names() === 2 && await dm.locator("#fightWin .fight-row.foe-hidden").count() === 1);
  await dm.click('#fightWin [data-ea="revealAll"]'); await dm.waitForTimeout(150);
  check("the fight window reveals everyone again", await names() === 3);
  check("no script errors", errs.length === 0, errs.join("; "));
  await browser.close(); server.close();
  process.exit(fails ? 1 : 0);
})();

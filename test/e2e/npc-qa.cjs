// NPC tab QA fixes (2026-12-20): same-name NPCs keep their own custom stat blocks; a deleted NPC's fight chip says so. Run with:  npm run test:npcqa
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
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
  const browser = await chromium.launch(), errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.goto(URL + "#tracker");
  await p.waitForFunction(() => typeof renderNpcLib === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  const ids = await p.evaluate(() => {
    const a = blankCampaign("Alpha"); a.sourceRules = undefined;
    a.npcs.push({ id: uid("n"), name: "Gatewarden", role: "Gate", attitude: "Friendly", notes: "", stat: "Veteran" }, { id: uid("n"), name: "Gatewarden", role: "Tower", attitude: "Hostile", notes: "", stat: "Mage" }, { id: uid("n"), name: "Mage", role: "Hedge wizard", attitude: "Wary", notes: "", stat: "Mage" });
    a.encounters = [{ id: uid("e"), name: "Gate", enemies: [], kind: "random" }];
    Store.save(a); return { a: a.id, e: a.encounters[0].id, n: a.npcs.map(npcLibId) };
  });
  const custom = async (lib, cr) => {
    await p.goto(URL + "#npc"); await p.waitForTimeout(300);
    await p.evaluate(l => { NL.selected = l; renderNpcLib(); }, lib);
    await p.locator('[data-nl="statedit"]').click(); await p.waitForTimeout(400);
    await p.evaluate(c => { MB.f.cr = c; mbFillForm(); mbStore(); }, cr);
  };
  await custom(ids.n[0], 3); await custom(ids.n[1], 9);
  let st = await p.evaluate(id => Store.get(id).npcs.map(n => n.stat), ids.a);
  check("two NPCs with the same name get different stat blocks", st[0] !== st[1] && st[0] === "Gatewarden" && /^Gatewarden \d+$/.test(st[1]), JSON.stringify(st));
  const crs = await p.evaluate(id => Store.get(id).npcs.slice(0, 2).map(n => npcStatFind(n.stat).m.cr), ids.a);
  check("each keeps its own CR", crs[0] === 3 && crs[1] === 9, JSON.stringify(crs));
  await custom(ids.n[2], 5);
  st = await p.evaluate(id => Store.get(id).npcs.map(n => n.stat), ids.a);
  check("an NPC called Mage doesn't replace the built-in Mage", /^Mage \d+$/.test(st[2]), JSON.stringify(st));
  check("the built-in Mage is still the built-in one", await p.evaluate(() => npcStatFind("Mage").ed !== "custom"));
  await custom(ids.n[0], 4);
  check("re-saving a linked stat block keeps its name", await p.evaluate(id => Store.get(id).npcs[0].stat, ids.a) === "Gatewarden");
  // fight chip for a deleted NPC
  await p.goto(URL + "#npc"); await p.waitForTimeout(300);
  await p.evaluate(({ id, lib }) => { activeId = id; const c = curCamp(); npcEncAdd(lib, c.id + "|" + c.encounters[0].id); }, { id: ids.a, lib: ids.n[0] });
  await p.evaluate(({ id, lib }) => { const c = curCamp(); c.npcs = c.npcs.filter(n => npcLibId(n) !== lib); Store.save(c); location.hash = "tracker"; }, { id: ids.a, lib: ids.n[0] });
  await p.waitForTimeout(300);
  await p.evaluate(() => fightOpen(curCamp().encounters[0].id)); await p.waitForTimeout(300);
  await p.locator("[data-fnpc]").first().click(); await p.waitForTimeout(300);
  check("the chip of a deleted NPC stays in the fight and says so", await p.evaluate(() => !!document.querySelector("#fightWin") && /deleted/i.test(document.body.innerText)));
  // features: shared hint, duplicate add asks, remove from fight, rename follows
  const f = await p.evaluate(async ids => {
    activeId = ids.a; const c = curCamp(); const enc = c.encounters[0]; enc.enemies = [];
    c.npcs.forEach(n => { n.stat = "Gatewarden 2"; }); Store.save(c);
    const g = npcGroups().find(x => x.lib === ids.n[1]);
    const hint = /1 other NPC also uses/.test(npcSharedHint(g));
    await npcEncAdd(ids.n[1], c.id + "|" + enc.id);
    const fights = npcFightsHTML(g, Store.list()).includes("data-nlrm");
    return { hint, fights, foes: curCamp().encounters[0].enemies.length };
  }, ids);
  check("shared stat block hint", f.hint);
  check("the NPC's Combat box lists its fights with Remove", f.fights && f.foes === 1, JSON.stringify(f));
  await p.evaluate(ids => { const c = curCamp(); npcFightRemove(c.id + "|" + c.encounters[0].id + "|" + c.encounters[0].enemies[0].id); }, ids);
  check("Remove takes the foe out", await p.evaluate(() => curCamp().encounters[0].enemies.length) === 0);
  await p.evaluate(ids => { const c = curCamp(); npcEncAdd(ids.n[1], c.id + "|" + c.encounters[0].id); }, ids);
  await p.waitForTimeout(200);
  await p.evaluate(ids => { const c = curCamp(); npcEncAdd(ids.n[1], c.id + "|" + c.encounters[0].id); }, ids);
  await p.waitForTimeout(300);
  check("adding the same NPC again asks first", await p.locator("#modalYes").isVisible() && await p.evaluate(() => curCamp().encounters[0].enemies.length) === 1);
  await p.locator("#modalYes").click(); await p.waitForTimeout(300);
  check("saying yes adds it", await p.evaluate(() => curCamp().encounters[0].enemies.length) === 2);
  await p.evaluate(() => { npcStatRenamed("Gatewarden 2", "Tower Warden"); });
  check("renaming a stat block moves every NPC using it", await p.evaluate(() => curCamp().npcs.filter(n => n.stat === "Tower Warden").length) === 2);
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})();

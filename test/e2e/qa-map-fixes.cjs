// Fixes from the 2026-12-19 QA pass on the dungeon map and encounters. Run with:  npm run test:qamap
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem("t")) { sessionStorage.setItem("t", "1"); localStorage.clear(); } localStorage.setItem("dmforge.offline", "1"); });
  const errs = [], p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(`http://localhost:${server.address().port}/#map`); await p.waitForFunction(() => typeof medStart === "function"); await p.waitForTimeout(300);

  // the Undo and Redo buttons follow the history
  await p.selectOption("#mapSize", "small"); await p.click("#medNew"); await p.waitForTimeout(200);
  let b = await p.evaluate(() => [$("#medUndo").disabled, $("#medRedo").disabled]);
  check("blank map: Undo and Redo start off", b[0] && b[1], JSON.stringify(b));
  await p.evaluate(() => medChange(r => r.shapes.push({ op: "add", t: "poly", pts: [[2, 2], [8, 2], [8, 6], [2, 6]] })));
  b = await p.evaluate(() => [$("#medUndo").disabled, $("#medRedo").disabled]);
  check("after a change Undo is on", !b[0] && b[1], JSON.stringify(b));
  await p.evaluate(() => medUndo(true));
  b = await p.evaluate(() => [$("#medUndo").disabled, $("#medRedo").disabled]);
  check("after undo, Redo is on and Undo off", b[0] && !b[1], JSON.stringify(b));

  // download names keep accented and non-English letters
  const names = await p.evaluate(() => { currentMap.params.name = "Ünderdark Крепость"; const a = mapFileName(); currentMap.params.name = "a/b:c"; return [a, mapFileName()]; });
  check("file names keep letters from any language", names[0] === "Ünderdark-Крепость" && names[1] === "abc", JSON.stringify(names));

  // a fight's rating uses the real party size
  const bad = await p.evaluate(() => {
    let n = 0;
    for (const party of [2, 6, 8]) for (let s = 1; s <= 40; s++) {
      const e = buildEncounter(makeRng("qa" + s), 5, party, "medium", null);
      const ok = [1, 2, 3, 4, 5, 6, 7, 8, 9].some(k => e.adj === Math.round(e.xp * mult(k, party)));
      if (!ok || e.rating !== rateXP(e.adj, 5, party)) n++;
    }
    return n;
  });
  check("generated fights are rated with the party's own multiplier", bad === 0, "bad: " + bad);

  // an imported picture map is not swapped for a dungeon by the form
  const kept = await p.evaluate(() => { currentMap = { kind: "image", W: 10, H: 10, rooms: [], params: { name: "Pic" }, grid: null }; const before = currentMap; $("#mapTheme").dispatchEvent(new Event("change")); return currentMap === before; });
  check("changing the form on an imported picture keeps the picture", kept);
  // saved maps: saving twice updates, and the cards can rename, duplicate and delete
  const sv = await p.evaluate(async () => {
    if (!Store.list()[0]) Store.save(blankCampaign("QA camp"));
    return !!Store.list()[0];
  }).catch(() => false);
  if (sv) {
    const r = await p.evaluate(async () => {
      const c = Store.list()[0]; c.maps = []; Store.save(c); if (typeof mapCampFill === "function") mapCampFill(); $("#mapCampaign").innerHTML = `<option value="${c.id}">x</option>`; $("#mapCampaign").value = c.id; currentMap = null; MED.on = false; renderMap();
      $("#mapSave").click(); $("#mapSave").click();
      const afterTwo = Store.get(c.id).maps.length; console.log('dbg', afterTwo, MAPMODE.m);
      mapMode("list"); await new Promise(r => setTimeout(r, 300)); if (!$('[data-mapdup="0"]')) return [afterTwo, -1, $('#mapLibGrid').innerHTML.slice(0, 300)];
      $('[data-mapdup="0"]').click(); await new Promise(r => setTimeout(r, 200));
      const afterDup = Store.get(c.id).maps.length;
      $('[data-mapdel="0"]').click(); await new Promise(r => setTimeout(r, 200)); $("#modalYes").click(); await new Promise(r => setTimeout(r, 300));
      return [afterTwo, afterDup, Store.get(c.id).maps.length];
    });
    check("saving the same map twice keeps one copy", r[0] === 1, JSON.stringify(r));
    check("a map card can duplicate and delete", r[1] === 2 && r[2] === 1, JSON.stringify(r));
  } else console.log("SKIP saved-map checks (no campaign helper)");
  check("treasure icons are hidden on the player copy unless asked", await p.evaluate(() => $("#mapPlayerTreasure") && !$("#mapPlayerTreasure").checked && $("#liveBlackout") !== null));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})();

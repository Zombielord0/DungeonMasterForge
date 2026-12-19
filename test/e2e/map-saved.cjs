// Saved maps keep the fog and tokens from play (QA 2026-12-19). Run with:  npm run test:map-saved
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
  await p.goto(URL + "#map"); await p.waitForFunction(() => typeof fogSeedFromSaved === "function" && typeof mapFogForExport === "function", null, { timeout: 15000 });
  const r = await p.evaluate(() => {
    const m = { kind: "gen", seed: "QASEED", theme: "dungeon", size: "small", rooms: 6, fog: "1a,", found: [], tokens: [] }, key = fogKey(m);
    localStorage.removeItem(FOG_LS);
    fogSeedFromSaved(m, key); const first = fogStoreRead()[key] && fogStoreRead()[key].f;
    fogStorePut(key, "0z,", [3], [{ id: "t1", name: "Party" }]); /* what play left behind */
    fogSeedFromSaved(m, key); const kept = fogStoreRead()[key];
    HOST.fog = null; HOST.key = null;
    return { first, keptFog: kept.f, keptTokens: kept.k.length, exp: mapFogForExport(key) };
  });
  check("a saved map seeds the fog when this browser has none", r.first === "1a,");
  check("reopening a saved map keeps the fog and tokens left by play", r.keptFog === "0z," && r.keptTokens === 1, JSON.stringify(r));
  check("the map file export carries the tokens", r.exp.tokens && r.exp.tokens.length === 1 && r.exp.fog === "0z,", JSON.stringify(r.exp));
  const sv = await p.evaluate(() => {
    const c = blankCampaign("SaveTest"); Store.save(c); activeId = c.id; renderCampList();
    location.hash = "map"; $("#mapSeed").value = "SAVE1"; renderMap(); selectMapCampaign(c.id);
    if (!$("#mapCampaign").value) $("#mapCampaign").value = c.id; $("#mapSave").click(); $("#mapSave").click();
    const one = (Store.get(c.id).maps || []).length, id0 = ((Store.get(c.id).maps || [])[0] || {}).id, dbg = [$("#mapCampaign").value, c.id, !!currentMap];
    $("#mapSeed").value = "SAVE2"; renderMap(); $("#mapSave").click();
    return { dbg, one, two: (Store.get(c.id).maps || []).length, same: Store.get(c.id).maps.some(m => m.id === id0) };
  });
  check("saving the same map twice updates it instead of adding a copy", sv.one === 1 && sv.two === 2 && sv.same, JSON.stringify(sv));
  check("no page errors", errs.length === 0, errs.join("; "));
  await browser.close(); server.close();
  console.log(fails ? `${fails} check(s) failed` : "All saved-map checks passed"); process.exit(fails ? 1 : 0);
})();

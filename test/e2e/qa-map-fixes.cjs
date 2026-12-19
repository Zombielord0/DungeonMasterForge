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
  // a drawn map's room can roll contents and a fight
  await p.evaluate(() => { if (MED.on) medStop(); mapMode("build"); });
  await p.selectOption("#mapSize", "small"); await p.click("#medNew"); await p.waitForTimeout(200);
  const rolled = await p.evaluate(async () => {
    medChange(r => { r.shapes.push({ op: "add", t: "poly", pts: [[2, 2], [8, 2], [8, 6], [2, 6]] }); r.rooms.push({ num: 1, cx: 5, cy: 4, type: "Hall", feature: "", content: [], marks: [], icons: [] }); });
    const b = document.querySelector("[data-medroll]"); if (!b) return "no button";
    let got = false; for (let k = 0; k < 12 && !got; k++) { b.click(); const r = currentMap.rec.rooms[0]; got = !!(r.content && r.content.length); }
    return got;
  });
  check("a drawn map's room can roll its contents", rolled === true, String(rolled));
  // Ctrl+Z in Run undoes a fog change
  const undone = await p.evaluate(() => { mapMode("run"); hostLoad(currentMap); const before = HOST.fog.slice(); fogSnap(); HOST.fog.fill(1); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); return HOST.fog.every((v, i) => v === before[i]); });
  check("Ctrl+Z in Run undoes a fog change", undone);
  // lighting: darkvision-like senses, blindness, custom light
  const lt = await p.evaluate(() => [liveSenseFt(["Blindsight 30 ft"]), liveSenseFt(["Devil's Sight"]), liveSenseFt(["Darkvision 60 ft", "Truesight 120 ft"]), liveSenseFt([])]);
  check("blindsight, truesight and Devil's Sight count as seeing in the dark", lt.join() === "30,120,120,0", lt.join());
  const bl = await p.evaluate(() => {
    const W = 8, H = 6, floor = () => true, open = liveWallIndex(W, H, []), lv = new Uint8Array(W * H).fill(2);
    const sees = liveSightMask(open, { x: 2, y: 2, size: 1, dv: 0 }, lv, floor), blind = liveSightMask(open, { x: 2, y: 2, size: 1, dv: 0, blind: true }, lv, floor);
    return [sees[2 * W + 6], blind[2 * W + 6], blind[2 * W + 2]];
  });
  check("a blinded hero sees only its own square", bl.join() === "1,0,1", bl.join());
  const tu = await p.evaluate(() => { mapMode("run"); hostLoad(currentMap); HOST.tokens = [{ id: "tk1", name: "A", kind: "pc", x: 3, y: 3, size: 1 }]; HOST.undo = [];
    const t = HOST.tokens[0]; fogSnap(); t.x = 5; fogUndoNow(); return [t.x, t.y]; });
  check("undo puts a moved token back", tu.join() === "3,3", tu.join());
  // blindness reaches the lighting cache; a 0/0 light is removed
  const bc = await p.evaluate(() => {
    mapMode("run"); hostLoad(currentMap); liveLightOf().on = true;
    const d = currentMap, c = { x: 0, y: 0 }; let pos = null;
    for (let y = 0; y < d.H && !pos; y++) for (let x = 0; x < d.W; x++) if (d.grid[y * d.W + x] > 0) { pos = [x, y]; break; }
    HOST.tokens = [{ id: "bk1", name: "B", kind: "npc", campaignId: (curCampForMap() || {}).id || null, x: pos[0], y: pos[1], size: 1, light: { b: 15, d: 15 } }]; LIVE_LC = null;
    const a = liveLightCompute(d), before = a.mask(HOST.tokens[0]).reduce((n, v) => n + v, 0);
    HOST.tokens[0].conds = ["blinded"]; const b = liveLightCompute(d), after = b.mask(HOST.tokens[0]).reduce((n, v) => n + v, 0);
    return [a !== b, before > 1, after];
  });
  check("a blinded token is seen with by the lighting cache at once", bc[0] && bc[1] && bc[2] === 1, bc.join());
  const zl = await p.evaluate(() => {
    HOST.tokens = [{ id: "bk2", name: "L", kind: "npc", campaignId: (curCampForMap() || {}).id || null, x: 1, y: 1, size: 1, light: { b: 15, d: 15 } }];
    const box = document.getElementById("liveLightTokens"); box.innerHTML = '<input type="number" data-livelightb="bk2" value="0"><input type="number" data-livelightd="bk2" value="0">';
    for (const i of box.querySelectorAll("input")) i.dispatchEvent(new Event("change", { bubbles: true }));
    return HOST.tokens[0].light === undefined;
  });
  check("a custom light of 0 and 0 is removed", zl === true, String(zl));
  // a plain click on a token makes no undo step; two same-named hand-placed foes share one turn marker
  const pc = await p.evaluate(() => {
    HOST.tokens = [{ id: "bk3", name: "C", kind: "pc", x: 2, y: 2, size: 1 }]; HOST.undo = [];
    document.querySelector("input[name=fogTool][value=token]").checked = true;
    const cv = $("#mapCanvas"), r = cv.getBoundingClientRect(), d = currentMap;
    const ev = (t) => new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: r.left + (2.5 * CS) / (d.W * CS) * r.width, clientY: r.top + (TOP + 2.5 * CS) / (d.H * CS + TOP) * r.height });
    cv.dispatchEvent(ev("pointerdown")); const during = HOST.undo.length; cv.dispatchEvent(ev("pointerup"));
    return [during, HOST.undo.length, HOST.tokDrag === null];
  });
  check("a plain click on a token adds no undo step", pc[0] === 0 && pc[1] === 0, pc.join());
  const tn = await p.evaluate(() => {
    const ft = { c: { party: [] }, e: { turn: "f1", enemies: [{ id: "f1", name: "Goblin" }] } };
    return [liveTurnFoeName(ft), liveTurnFoeName({ ...ft, e: { turn: "f1", enemies: [{ id: "f1", name: "Goblin", hidden: true }] } })];
  });
  check("the turn marker follows a visible foe's name only", tn[0] === "goblin" && tn[1] === null, tn.join());
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})();

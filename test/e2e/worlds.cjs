// Several worlds: each with its own map and places, and each Tracker campaign linked to one. Run with:  npm run test:worlds
// Starts its own static server for public/ on a free port; uses the "Use without an account" mode.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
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
  let promptAnswer = "";
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    p.on("dialog", d => d.type() === "prompt" ? d.accept(promptAnswer) : d.accept());
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderWorld === "function" && typeof wdList === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
    return p;
  };
  const p = await open();

  /* a save from before worlds: one map, one place, one campaign that uses it */
  const ids = await p.evaluate(() => {
    const atlas = { v: 2, seed: "at-OLD1", shape: "coast", land: "balanced", climate: "temperate", pins: { p1: { x: .4, y: .5 } }, names: [] };
    localStorage.setItem(WORLD_KEY, JSON.stringify({ places: [{ id: "p1", name: "Ashford", type: "town", parent: null, desc: "A river town." }], atlas }));
    const a = blankCampaign("Alpha"), b = blankCampaign("Beta");
    a.lore.push({ id: "lo1", name: "Ashford", type: "place", tags: ["Location"], desc: "A river town.", wpId: "p1" });
    Store.save(a); Store.save(b); return { a: a.id, b: b.id };
  });
  await p.evaluate(() => Store.flushForReload());
  await p.reload(); await p.waitForFunction(() => typeof renderWorld === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  await p.goto(URL + "#world"); await p.waitForSelector("#worldPick");
  await p.click('#worldSide label.opt:has(input[value="tree"])'); await p.waitForTimeout(100); /* the nested view lists every top-level place */
  let st = await p.evaluate(ids => ({ worlds: wdList(), cur: W.cur, map: !!atlasOf("world") && atlasOf("world").seed, place: wpWorld(wp("p1")), camp: Store.get(ids.a).worldId, campW: campWorld(Store.get(ids.a)),
    opts: $$("#worldPick option").map(o => o.textContent), tree: !!$('#worldTree [data-w="sel"][data-id="p1"]') }), ids);
  check("an existing map and places stay as the first world", st.worlds.length === 1 && st.cur === "world" && st.map === "at-OLD1" && st.place === "world" && st.tree, JSON.stringify(st));
  check("existing campaigns use the first world without anything written to them", st.camp === undefined && st.campW === "world", JSON.stringify(st));
  check("the world picker names it The World", st.opts.length === 1 && st.opts[0] === "The World", JSON.stringify(st));

  /* make a new world, used by Alpha */
  await p.click('[data-w="wdnew"]'); await p.waitForSelector("#wdMapCv");
  check("the new-world maker shows a map preview and its places", await p.locator("#worldMain .wb-out .wb-list li").count() > 0);
  await p.fill("#nw-name", "Eldoria");
  check("typing a name keeps the cursor in the box", await p.evaluate(() => document.activeElement && document.activeElement.id === "nw-name"));
  await p.selectOption("#nw-camp", ids.a); await p.waitForSelector("#wdMapCv");
  await p.click('[data-wd="create"]'); await p.waitForSelector("#atlasCv");
  st = await p.evaluate(ids => { const w = W.worlds.find(x => x.name === "Eldoria"); return { w: w && w.id, atlas: !!(w && w.atlas && w.atlas.seed), cur: W.cur, view: W.atlasId, camp: Store.get(ids.a).worldId, beta: campWorld(Store.get(ids.b)),
    places: w ? [...wdPlaces(w.id)].length : 0, pins: w ? Object.keys(w.atlas.pins).filter(k => wp(k)).length : 0, mainPins: Object.keys(atlasOf("world").pins), opts: $$("#worldPick option").length }; }, ids);
  const eld = st.w;
  check("Make this world adds a world with its own map", !!eld && st.atlas && st.opts === 2, JSON.stringify(st));
  check("it opens on the new world's map", st.cur === eld && st.view === eld, JSON.stringify(st));
  check("its kingdoms and towns are places in that world, pinned on its map", st.places > 0 && st.pins > 0 && st.pins <= st.places, JSON.stringify(st));
  check("the campaign picked for it now uses it, and the others don't", st.camp === eld && st.beta === "world", JSON.stringify(st));
  check("the first world's map is unchanged", JSON.stringify(st.mainPins) === '["p1"]', JSON.stringify(st));

  /* each world shows only its own places */
  await p.evaluate(() => { W.mode = "place"; renderWorld(); });
  check("the tree shows only the chosen world's places", await p.locator('#worldTree [data-w="sel"][data-id="p1"]').count() === 0 && await p.locator("#worldTree .wname").count() > 0);
  await p.selectOption("#worldPick", "world"); await p.waitForTimeout(150);
  check("switching worlds shows the other world's places", await p.locator('#worldTree [data-w="sel"][data-id="p1"]').count() === 1 && await p.evaluate(() => W.cur) === "world");
  check("the map button names the chosen world", (await p.locator("#worldMapName").textContent()) === "The World");

  /* a place added while a world is shown belongs to it */
  await p.selectOption("#worldPick", eld); await p.waitForTimeout(100);
  const added = await p.evaluate(() => { const n = wpNew({ name: "Lantern Keep", type: "fortress", parent: null }); worldSave(); return wpWorld(n); });
  check("a new top-level place joins the world on screen", added === eld, added);

  /* move a top-level place to another world, with what's inside it */
  await p.evaluate(() => { const k = wpNew({ name: "Ashford Mill", type: "building", parent: "p1" }); worldSave(); W.sel = "p1"; W.mode = "place"; renderWorld(); });
  await p.waitForSelector("#wpWorld");
  await p.selectOption("#wpWorld", eld); await p.waitForTimeout(150);
  st = await p.evaluate(() => ({ p1: wpWorld(wp("p1")), mill: wpWorld(W.places.find(x => x.name === "Ashford Mill")), cur: W.cur, sel: W.sel }));
  check("moving a place to another world takes what's inside it", st.p1 === eld && st.mill === eld && st.cur === eld && st.sel === "p1", JSON.stringify(st));
  await p.selectOption("#wpWorld", "world"); await p.waitForTimeout(150);
  check("and it can move back", await p.evaluate(() => wpWorld(wp("p1"))) === "world");

  /* a place opened from elsewhere shows its own world */
  await p.evaluate(() => { wdSetCur(W.worlds[0].id); W.sel = "p1"; W.mode = "place"; renderWorld(); });
  check("opening a place from search or the Tracker switches to its world", await p.evaluate(() => W.cur) === "world" && await p.locator('#worldTree [data-w="sel"][data-id="p1"]').count() === 1);

  /* the Tracker: each campaign's World box */
  await p.evaluate(id => { activeId = id; location.hash = "tracker"; }, ids.a); await p.waitForSelector("#campWorld");
  check("the campaign shows the world it uses", await p.locator("#campWorld").inputValue() === eld);
  await p.selectOption("#campWorld", "world"); await p.waitForTimeout(100);
  check("picking a world in the Tracker links the campaign to it", await p.evaluate(id => Store.get(id).worldId, ids.a) === "world");
  await p.selectOption("#campWorld", eld); await p.waitForTimeout(100);
  await p.click("[data-campworld]"); await p.waitForSelector("#atlasCv");
  st = await p.evaluate(() => ({ hash: location.hash, cur: W.cur, mode: W.mode, view: W.atlasId }));
  check("🌍 Open shows the campaign's world map", st.hash === "#world" && st.cur === eld && st.mode === "atlas" && st.view === eld, JSON.stringify(st));

  /* a campaign's NPCs and Lore only match places in its own world */
  st = await p.evaluate(ids => {
    const mill = W.places.find(x => x.name === "Ashford Mill"), a = Store.get(ids.a), b = Store.get(ids.b);
    a.npcs.push({ id: "n9", name: "Bran", role: "Miller", attitude: "Friendly", place: "Ashford Mill", notes: "" }); Store.save(a);
    b.npcs.push({ id: "n8", name: "Cora", role: "Miller", attitude: "Friendly", place: "Ashford Mill", notes: "" }); Store.save(b); worldAdopt();
    const na = Store.get(ids.a).npcs.find(x => x.id === "n9"), nb = Store.get(ids.b).npcs.find(x => x.id === "n8");
    return { mill: mill.id, millWorld: wpWorld(mill), a: na.placeId, aWorld: wp(na.placeId) && wpWorld(wp(na.placeId)), b: nb.placeId };
  }, ids);
  check("an NPC in another world's campaign gets its own place, not the first world's of the same name", st.millWorld === "world" && st.a !== st.mill && st.aWorld === eld, JSON.stringify(st));
  check("an NPC in a first-world campaign still finds that place", st.b === st.mill, JSON.stringify(st));
  promptAnswer = "Hollow Fen";
  st = await p.evaluate(ids => { const was = W.cur; W.cur = WD_MAIN; const pl = wpPick(NL_NEW, "Bran", campWorld(Store.get(ids.a))); W.cur = was; return pl && wpWorld(pl); }, ids); /* the first world on screen: the place still goes to the campaign's */
  check("＋ New place for a campaign's NPC goes into the campaign's world", st === eld, String(st));

  /* rename */
  promptAnswer = "Eldoria Prime";
  await p.click('[data-wd="rename"]'); await p.waitForTimeout(150);
  check("Rename world renames it", await p.evaluate(id => wdName(id), eld) === "Eldoria Prime");
  promptAnswer = "Midgard";
  await p.evaluate(() => atlasOpen("world")); await p.waitForSelector('[data-wd="rename"]');
  check("the first world can't be deleted", await p.locator('[data-wd="del"]').count() === 0);
  await p.click('[data-wd="rename"]'); await p.waitForTimeout(150);
  check("the first world can be named", await p.evaluate(() => wdName("world")) === "Midgard" && await p.evaluate(() => atlasOf("world").seed) === "at-OLD1");

  /* saved and reloaded: the doc keeps the first map where it was, and the worlds in its places list */
  st = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem(WORLD_KEY)); return { atlas: d.atlas && d.atlas.seed, worlds: d.places.filter(x => x.type === "world").map(x => x.name).sort() }; });
  check("the save keeps the first map in its old place and the worlds as records", st.atlas === "at-OLD1" && JSON.stringify(st.worlds) === '["Eldoria Prime","Midgard"]', JSON.stringify(st));
  await p.reload(); await p.waitForFunction(() => typeof renderWorld === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  st = await p.evaluate(id => { worldLoad(); return { list: wdList(), name: wdName(id), places: [...wdPlaces(id)].length, worldsInPlaces: W.places.some(x => x.type === "world") }; }, eld);
  check("worlds load back after a reload, kept apart from places", st.list.length === 2 && st.name === "Eldoria Prime" && st.places > 0 && !st.worldsInPlaces, JSON.stringify(st));

  /* account sync merges worlds one by one, like places */
  st = await p.evaluate(() => {
    const def = CLOUD_LISTS.world, base = { places: [{ id: "p1", name: "Ashford", type: "town", parent: null }], atlas: { seed: "at-OLD1", pins: {}, names: [] } };
    const local = { places: [...base.places, { id: "wd-a", type: "world", name: "Here" }], atlas: base.atlas }, remote = { places: [...base.places, { id: "wd-b", type: "world", name: "There" }], atlas: base.atlas };
    const r = cloudListMerge(def, local, remote, cloudListBase(def, base));
    return { names: r.data.places.filter(x => x.type === "world").map(x => x.name).sort(), atlas: r.data.atlas && r.data.atlas.seed, conflicts: r.conflicts.length };
  });
  check("a world made on each of two devices keeps both after a sync", JSON.stringify(st.names) === '["Here","There"]' && st.atlas === "at-OLD1" && !st.conflicts, JSON.stringify(st));

  /* a campaign file carries its world and map to another browser */
  const ex = await p.evaluate(id => { worldLoad(); const c = Store.get(id); c.lore[0].wpId = W.places.find(x => wpWorld(x) === c.worldId && !x.parent).id; Store.save(c); return JSON.parse(JSON.stringify(campExtras(c))); }, ids.a);
  check("a campaign's export names its world and brings its map", ex.worldDef && ex.worldDef.id === eld && ex.worldDef.name === "Eldoria Prime" && ex.worldMap && !!ex.worldMap.seed, JSON.stringify(ex.worldDef));
  ex.worldMap.img = "atlas-world"; /* a picture key in a file must not point the new world at this browser's pictures */
  const q = await open();
  await q.evaluate(() => localStorage.setItem(WORLD_KEY, JSON.stringify({ places: [{ id: "q1", name: "Elsewhere", type: "town", parent: null }] })));
  st = await q.evaluate(async ex => { worldLoad(); const out = await campExtrasAdopt(ex); const w = wdRec(ex.worldDef.id); return { out, made: !!w && w.name, map: !!(w && w.atlas && w.atlas.seed), img: w && w.atlas && w.atlas.img, placesIn: w ? [...wdPlaces(w.id)].length : 0, firstMap: !!W.atlas, mainPlaces: [...wdPlaces("world")].length }; }, ex);
  check("importing it makes the world with its map and places", st.made === "Eldoria Prime" && st.map && st.placesIn > 0, JSON.stringify(st));
  check("an imported world's map keeps no picture key from the file", st.img === undefined, JSON.stringify(st));
  check("and leaves the other browser's own world alone", !st.firstMap && st.mainPlaces === 1, JSON.stringify(st));
  const bad = await q.evaluate(async () => { const n = W.worlds.length; await campExtrasAdopt({ worldDef: { id: "<img src=x>", name: "Bad" }, world: [{ id: "wd-x", type: "world", name: "Sneaky" }] }); return W.worlds.length - n; });
  check("an import with a malformed world id or a world hidden in its places adds no world", bad === 0, String(bad));
  await q.context().close();

  /* delete a world: its places and campaigns go back to the first world */
  await p.goto(URL + "#world"); await p.waitForSelector("#worldPick");
  await p.evaluate(id => atlasOpen(id), eld); await p.waitForSelector('[data-wd="del"]');
  const before = await p.evaluate(id => [...wdPlaces(id)].length, eld);
  await p.click('[data-wd="del"]'); await p.waitForSelector("#modalYes", { state: "visible" }); await p.click("#modalYes"); await p.waitForTimeout(200);
  st = await p.evaluate(ids => ({ list: wdList(), main: [...wdPlaces("world")].length, camp: Store.get(ids.a).worldId, cur: W.cur, name: wdName("world") }), ids);
  check("Delete world removes it and moves its places to the first world", st.list.length === 1 && st.main >= before + 1 && st.cur === "world" && st.name === "Midgard", JSON.stringify({ ...st, before }));
  check("campaigns that used it go back to the first world", st.camp === undefined, JSON.stringify(st));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Worlds checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

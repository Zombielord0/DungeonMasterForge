// Worlds: each world has its own places and world map, and a campaign belongs to one. Run with:  npm run test:worlds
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
  const URL = `http://localhost:${server.address().port}/`, browser = await chromium.launch(), errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  /* an old save: one world map and two places, no worlds */
  await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); if (!localStorage.getItem("dmforge.world.v1")) localStorage.setItem("dmforge.world.v1", JSON.stringify({ places: [{ id: "wp-old1", name: "Oldtown", type: "town", parent: null, desc: "" }, { id: "wp-old2", name: "Oldkeep", type: "building", parent: "wp-old1", desc: "" }], atlas: { v: 2, seed: "at-old", shape: "island", land: "balanced", climate: "temperate", pins: {}, names: [] } })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept("Skyreach"));
  await p.goto(URL + "#world"); await p.waitForFunction(() => typeof renderWorld === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  await p.waitForTimeout(300);
  let st = await p.evaluate(() => { worldLoad(); return { n: W.worlds.length, name: W.worlds[0].name, atlas: W.atlas && W.atlas.seed, inWorld: W.places.every(wpInWorld) }; });
  check("an older save becomes one world holding its places and map", st.n === 1 && st.name === "My world" && st.atlas === "at-old" && st.inWorld, JSON.stringify(st));
  await p.click('[data-w="wnew"]'); await p.waitForTimeout(200);
  st = await p.evaluate(() => ({ n: W.worlds.length, active: worldPick().name, atlas: W.atlas, tree: $("#worldTree").textContent }));
  check("a new world starts empty with no map", st.n === 2 && st.active === "Skyreach" && !st.atlas && !/Oldtown/.test(st.tree), JSON.stringify(st));
  /* make a place and a world map in the new world */
  st = await p.evaluate(() => { const a = wpNew({ name: "Cloudport", type: "city" }); worldSave(); atlasMake("world", { shape: "island", land: "balanced" }); worldSave(); return { w: a.worldId === worldPick().id, seed: W.atlas && W.atlas.seed }; });
  check("places and the map made now belong to the new world", st.w && st.seed && st.seed !== "at-old", JSON.stringify(st));
  await p.selectOption("#worldSel", "w-main"); await p.waitForTimeout(200);
  st = await p.evaluate(() => ({ seed: W.atlas && W.atlas.seed, tree: $("#worldTree").textContent }));
  check("switching back shows the first world's places and its own map", st.seed === "at-old" && /Oldtown|Town/.test(st.tree) && !/Cloudport/.test(st.tree), JSON.stringify(st));
  /* campaigns */
  st = await p.evaluate(() => { const a = blankCampaign("Alpha"), b = blankCampaign("Beta"); Store.save(a); Store.save(b); const sky = W.worlds[1].id; b.worldId = sky; Store.save(b); return { a: campWorld(a).name, b: campWorld(b).name, sky }; });
  check("a campaign belongs to one world (default: the first)", st.a === "My world" && st.b === "Skyreach", JSON.stringify(st));
  await p.evaluate(() => renderWorld()); await p.selectOption("#worldCamp", { label: "Beta" }); await p.waitForTimeout(200);
  st = await p.evaluate(() => ({ active: worldPick().name, tree: $("#worldTree").textContent }));
  check("choosing a campaign shows its world", st.active === "Skyreach" && !/Oldkeep/.test(st.tree), JSON.stringify(st));
  await p.selectOption("#worldCamp", ""); await p.waitForTimeout(100);
  const alpha = await p.evaluate(() => Store.list().find(c => c.name === "Alpha").id);
  await p.click(`label.chip:has([data-wcamp="${alpha}"])`); await p.waitForTimeout(150);
  st = await p.evaluate(id => ({ w: Store.get(id).worldId, active: worldPick().id }), alpha);
  check("ticking a campaign puts it in the shown world", st.w === st.active && st.w !== "w-main", JSON.stringify(st));
  /* lore places of a campaign land in its world, and same-named places in other worlds don't merge */
  st = await p.evaluate(() => { const b = Store.list().find(c => c.name === "Beta"); b.lore.push({ id: "lo9", name: "Oldtown", type: "place", tags: [], desc: "Sky copy", sections: [] }); Store.save(b); worldAdopt(); const m = W.places.filter(x => x.name === "Oldtown"); return { n: m.length, worlds: m.map(x => wpWorld(x)).sort().join() , sky: W.worlds[1].id }; });
  check("a campaign's Lore place joins its own world, not a same-named one elsewhere", st.n === 2 && st.worlds.includes(st.sky), JSON.stringify(st));
  /* moving a place with what's inside */
  st = await p.evaluate(() => { const t = wp("wp-old1"); W.sel = t.id; W.mode = "place"; renderWorld(); return null; });
  await p.selectOption("#wpWorld", { label: "Skyreach" }); await p.waitForTimeout(150);
  st = await p.evaluate(() => ({ a: wpWorld(wp("wp-old1")), b: wpWorld(wp("wp-old2")), sky: W.worlds[1].id }));
  check("a place's World box moves it and what's inside it", st.a === st.sky && st.b === st.sky, JSON.stringify(st));
  st = await p.evaluate(() => { W.worldId = "w-main"; W.sel = "wp-old1"; renderWorld(); return { shown: worldPick().id, sky: W.worlds[1].id }; });
  check("opening a place from another world shows that world", st.shown === st.sky, JSON.stringify(st));
  /* only an empty world can be deleted */
  st = await p.evaluate(() => { const w = { id: "w-tmp", name: "Temp" }; W.worlds.push(w); W.worldId = "w-tmp"; W.sel = null; renderWorld(); return { dis: $('[data-w="wdel"]').disabled }; });
  check("an empty world can be deleted", st.dis === false);
  await p.click('[data-w="wdel"]'); await p.click("#modalYes"); await p.waitForTimeout(300);
  st = await p.evaluate(() => ({ n: W.worlds.length, has: W.worlds.some(w => w.id === "w-tmp") }));
  check("…and it goes", !st.has, JSON.stringify(st));
  /* reload keeps worlds and the map of each */
  await p.waitForTimeout(800); await p.reload(); await p.waitForFunction(() => typeof renderWorld === "function");
  st = await p.evaluate(() => { worldLoad(); return { names: W.worlds.map(w => w.name).join(), seeds: W.worlds.map(w => w.atlas ? w.atlas.seed : "-").join() }; });
  check("worlds and their maps survive a reload", st.names === "My world,Skyreach" && /^at-old,/.test(st.seeds) && !/-$/.test(st.seeds), JSON.stringify(st));
  check("no page errors", !errs.length, errs.join("|"));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Worlds checks passed"); process.exit(fails ? 1 : 0);
})();

// The World tab: nested places, Lore links, NPCs by place, the Tracker's place tabs. Run with:  npm run test:world
// Starts its own static server for public/ on a free port; uses the "Use without an account" mode.
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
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
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderWorld === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
    return p;
  };
  const p = await open();
  const ids = await p.evaluate(() => {
    const a = blankCampaign("Alpha"), b = blankCampaign("Beta");
    a.lore.push({ id: "lo1", name: "Ashford", type: "place", tags: ["Location"], desc: "A river town.", sections: [{ t: "Secrets", x: "Smugglers.", dm: true }] });
    a.npcs.push({ id: "n1", name: "Garrick", role: "Innkeeper", attitude: "Friendly", place: "Ashford", notes: "" }, { id: "n2", name: "Mara", role: "Guard", attitude: "Neutral", place: "Ashford", notes: "" }, { id: "n3", name: "Tobin", role: "Farmer", attitude: "Unknown", notes: "" });
    Store.save(a); Store.save(b); return { a: a.id, b: b.id };
  });
  await p.goto(URL + "#world"); await p.waitForTimeout(300);
  let st = await p.evaluate(ids => { const w = W.places.find(x => x.name === "Ashford"), a = Store.get(ids.a); return { n: W.places.length, type: w && w.type, desc: w && w.desc, secs: w && (w.sections || []).length, link: a.lore[0].wpId === (w && w.id), npc: a.npcs.filter(n => n.placeId === (w && w.id)).length }; }, ids);
  check("a Lore place becomes a World place, typed from its text", st.n === 1 && st.type === "town" && st.desc === "A river town." && st.secs === 1 && st.link, JSON.stringify(st));
  check("NPCs whose place names it are linked to it", st.npc === 2, JSON.stringify(st));
  await p.click('#worldSide label.opt:has(input[value="tree"])'); await p.waitForTimeout(100); /* the nested view */
  const ash = await p.evaluate(() => W.places[0].id);
  await p.click(`#worldTree [data-w="sel"][data-id="${ash}"]`); await p.waitForTimeout(150);
  check("its page lists its NPCs", (await p.locator("#worldMain .wnpc").allTextContents()).join("|").includes("Garrick"));
  check("Alpha is ticked on its page", await p.locator(`#worldMain [data-wc="${ids.a}"]`).isChecked());

  // a place inside it
  await p.click('#worldMain [data-w="child"]'); await p.waitForTimeout(150);
  await p.locator("#worldMain .title-input").fill("The Gilded Goose"); await p.keyboard.press("Tab"); await p.waitForTimeout(100);
  await p.selectOption('#worldMain [data-wf="type"]', "tavern"); await p.waitForTimeout(100);
  const goose = await p.evaluate(() => W.sel);
  st = await p.evaluate(g => { const x = wp(g); return { name: x.name, type: x.type, parent: wp(x.parent) && wp(x.parent).name }; }, goose);
  check("+ Add a place inside makes a child place", st.name === "The Gilded Goose" && st.type === "tavern" && st.parent === "Ashford", JSON.stringify(st));
  await p.selectOption("#worldMain [data-w-move]", { label: "Garrick (now in Ashford)" }); await p.waitForTimeout(150);
  check("Move an NPC here files Garrick in the tavern", await p.evaluate(g => Store.list().find(c => c.name === "Alpha").npcs.find(n => n.name === "Garrick").placeId === g, goose));
  await p.click(`#worldMain .wcrumb[data-id="${ash}"]`); await p.waitForTimeout(150);
  const page = await p.locator("#worldMain").textContent();
  check("the town's page shows NPCs inside its places too", /In The Gilded Goose/.test(page) && page.includes("Garrick") && page.includes("Mara"), page.slice(0, 300));
  check("the tree counts NPCs inside", (await p.locator(`#worldTree [data-id="${ash}"] .wcount`).textContent()).trim() === "2");

  // tick Beta, edit the description: both campaigns' Lore follow
  await p.locator(`#worldMain label:has([data-wc="${ids.b}"])`).click(); await p.waitForTimeout(150);
  await p.locator('#worldMain [data-wf="desc"]').fill("A busy river town."); await p.locator('#worldMain [data-wf="desc"]').blur(); await p.waitForTimeout(150);
  st = await p.evaluate(ids => [ids.a, ids.b].map(id => (Store.get(id).lore.find(l => l.name === "Ashford") || {}).desc), ids);
  check("ticking Beta adds it to Beta's Lore, and edits reach both", st[0] === "A busy river town." && st[1] === "A busy river town.", JSON.stringify(st));
  // edit in a campaign's Lore: the World and the other campaign follow
  await p.goto(URL + "#tracker"); await p.waitForTimeout(150);
  await p.evaluate(id => { activeId = id; subTab = "lore"; renderTracker(); }, ids.a); await p.waitForTimeout(150);
  await p.locator('.lore-card:has-text("Ashford") [data-lore="edit"]').click(); await p.waitForTimeout(100);
  await p.locator('[data-lf="desc"]').fill("Ashford, rebuilt."); await p.click('[data-lore="save"]'); await p.waitForTimeout(150);
  st = await p.evaluate(ids => ({ w: W.places.find(x => x.name === "Ashford").desc, b: Store.get(ids.b).lore.find(l => l.name === "Ashford").desc }), ids);
  check("a Lore edit updates the World place and the other campaign", st.w === "Ashford, rebuilt." && st.b === "Ashford, rebuilt.", JSON.stringify(st));

  // the Tracker's NPCs tab has the same place tabs, and a place picker
  await p.evaluate(() => { subTab = "npcs"; renderTracker(); }); await p.waitForTimeout(150);
  check("Tracker NPCs has place tabs", await p.locator(`#campMain [data-tntab="${ash}"]`).count() === 1 && await p.locator(`#campMain [data-tntab="-"]`).count() === 1);
  await p.click(`#campMain [data-tntab="${goose}"]`); await p.waitForTimeout(150);
  let names = await p.locator('#campMain [data-list="npcs"][data-key="name"]').evaluateAll(els => els.map(e => e.value));
  check("the tavern's tab shows only Garrick", names.join() === "Garrick", names.join());
  await p.click(`#campMain [data-tntab="${ash}"]`); await p.waitForTimeout(150);
  names = await p.locator('#campMain [data-list="npcs"][data-key="name"]').evaluateAll(els => els.map(e => e.value));
  check("the town's tab includes the tavern's NPCs", names.sort().join() === "Garrick,Mara", names.join());
  await p.click('#campMain [data-add="npcs"]'); await p.waitForTimeout(150);
  check("+ Add NPC on a place tab files the new NPC there", await p.evaluate(a => Store.get(a).npcs.filter(n => n.placeId === wp(TN.tab).id).length === 2, ids.a));
  await p.click('#campMain [data-tntab="-"]'); await p.waitForTimeout(150);
  await p.locator('#campMain [data-npcplace]').first().selectOption(goose); await p.waitForTimeout(150);
  check("the place picker on a Tracker NPC moves it", await p.evaluate(([a, g]) => Store.get(a).npcs.find(n => n.name === "Tobin").placeId === g, [ids.a, goose]));

  // rename: NPC place names follow
  await p.goto(URL + "#world"); await p.waitForTimeout(150);
  await p.click(`#worldTree [data-w="sel"][data-id="${ash}"]`); await p.waitForTimeout(100);
  await p.locator("#worldMain .title-input").fill("Ashford-on-Lune"); await p.keyboard.press("Tab"); await p.waitForTimeout(150);
  st = await p.evaluate(ids => ({ npc: Store.get(ids.a).npcs.find(n => n.name === "Mara").place, lore: Store.get(ids.b).lore[0].name }), ids);
  check("renaming a place renames it in NPCs and Lore", st.npc === "Ashford-on-Lune" && st.lore === "Ashford-on-Lune", JSON.stringify(st));

  // Forge campaign file carries the places and their nesting
  const file = path.join(os.tmpdir(), "dmforge-world-camp.json");
  fs.writeFileSync(file, await p.evaluate(a => JSON.stringify({ ...Store.get(a), extras: campExtras(Store.get(a)) }), ids.a));
  const q = await open();
  await q.setInputFiles("#importFile", file); await q.waitForTimeout(700);
  st = await q.evaluate(() => W.places.map(x => x.name + "<" + (wp(x.parent) ? wp(x.parent).name : "")).sort());
  check("a campaign file brings its World places and nesting", st.join() === "Ashford-on-Lune<,The Gilded Goose<Ashford-on-Lune", JSON.stringify(st));

  // delete the town: the tavern moves up, its NPCs lose the place, Lore entries go
  await p.click('#worldMain [data-w="del"]'); await p.click("#modalYes"); await p.waitForTimeout(200);
  st = await p.evaluate(ids => ({ places: W.places.map(x => x.name + "<" + (x.parent || "")), mara: Store.get(ids.a).npcs.find(n => n.name === "Mara").placeId || "", lore: [ids.a, ids.b].map(id => Store.get(id).lore.length) }), ids);
  check("deleting a place moves what's inside up and clears it from NPCs and Lore", st.places.join() === "The Gilded Goose<" && !st.mara && st.lore.join() === "0,0", JSON.stringify(st));
  check("World is in the backup keys", await p.evaluate(() => BACKUP_KEYS.includes("dmforge.world.v1")));

  // MythWeaver places nest by their tags, Location sections and "in X" wording
  const mw = { format: "mythweaver-account-export", campaigns: [{ id: 3, name: "Lune Valley", lore: [
    { id: 31, name: "Sword Coast", type: "location", description: "The western coast.", tags: ["Region"] },
    { id: 32, name: "Riverford", type: "location", description: "A river town.", tags: ["Location", "Sword Coast"] },
    { id: 33, name: "The Copper Kettle", type: "location", description: "A cosy inn in Riverford. Ale is cheap.", tags: [] },
    { id: 34, name: "Mill District", type: "location", description: "Mills and smoke.", tags: [], sections: [{ title: "Location", text: "The northern quarter of Riverford." }] },
    { id: 35, name: "Cinder Gate", type: "location", description: "An old gate near Riverford.", tags: [] },
    { id: 36, name: "Sunken Crypt", type: "location", description: "A crypt within the Sword Coast hills.", tags: [] },
    { id: 37, name: "Hilda", type: "npc", description: "Smith.", tags: ["The Copper Kettle"] }], sessions: [] }], otherLore: [], characters: [], images: [] };
  const mwFile = path.join(os.tmpdir(), "dmforge-world-mw.json"); fs.writeFileSync(mwFile, JSON.stringify(mw));
  const r = await open();
  await r.setInputFiles("#importFile", mwFile); await r.waitForTimeout(500); await r.click("#impCampGo"); await r.waitForTimeout(900);
  await r.goto(URL + "#world"); await r.waitForTimeout(300);
  const tree = await r.evaluate(() => Object.fromEntries(W.places.map(x => [x.name, (wp(x.parent) || {}).name || ""])));
  check("a tag naming a place nests it (town in region)", tree["Riverford"] === "Sword Coast", JSON.stringify(tree));
  check("'an inn in X' nests a tavern in the town", tree["The Copper Kettle"] === "Riverford", JSON.stringify(tree));
  check("a Location section nests a district", tree["Mill District"] === "Riverford", JSON.stringify(tree));
  check("'near X' doesn't nest", tree["Cinder Gate"] === "", JSON.stringify(tree));
  check("'within the X hills' nests a dungeon in the region", tree["Sunken Crypt"] === "Sword Coast", JSON.stringify(tree));
  check("the region stays at the top", tree["Sword Coast"] === "", JSON.stringify(tree));
  check("the NPC is filed in the tavern and counted up the tree", await r.evaluate(() => { const k = W.places.find(x => x.name === "Sword Coast"); return npcGroups().find(g => g.n.name === "Hilda").n.place === "The Copper Kettle" && wpUnder(k.id).has(npcGroups().find(g => g.n.name === "Hilda").n.placeId); }));
  // the DM's own choice sticks: move Riverford to the top, adopt again, it stays
  const kept = await r.evaluate(() => { const x = W.places.find(p => p.name === "Riverford"); x.parent = null; worldSave(); worldAdopt(); return W.places.find(p => p.name === "Riverford").parent; });
  check("a place the DM moved isn't nested again", kept === null, String(kept));
  await r.setInputFiles("#importFile", mwFile); await r.waitForTimeout(500); await r.click("#impCampGo"); await r.waitForTimeout(900);
  check("importing again doesn't move it back either", await r.evaluate(() => W.places.find(p => p.name === "Riverford").parent) === null);

  // a map for a place: generate one, open it, save changes back, upload a picture, remove it
  await r.goto(URL + "#world"); await r.waitForTimeout(300);
  const kid = await r.evaluate(() => { const x = W.places.find(p => p.name === "Sunken Crypt"); W.sel = x.id; renderWorld(); return x.id; });
  await r.click('#worldMain [data-w="genmap"]'); await r.waitForTimeout(500);
  st = await r.evaluate(k => ({ hash: location.hash, name: $("#mapName").value, theme: $("#mapTheme").value, map: wp(k).map && { theme: wp(k).map.theme, seed: wp(k).map.seed }, sel: $("#mapPlace").value }), kid);
  check("Generate a dungeon map makes one named after the place, and saves it", st.hash === "#map" && st.name === "Sunken Crypt" && st.theme === "crypt" && st.map && st.map.seed && st.sel === kid, JSON.stringify(st));
  const seed1 = st.map.seed;
  await r.click("#mapForm button[type=submit]"); await r.waitForTimeout(300);
  await r.click("#mapSavePlace"); await r.waitForTimeout(200);
  const seed2 = await r.evaluate(k => wp(k).map.seed, kid);
  check("Save to a World place keeps the rerolled map", seed2 && seed2 !== seed1, seed1 + " / " + seed2);
  await r.goto(URL + "#world"); await r.waitForTimeout(400);
  check("the place page shows the map", await r.locator("#wpMapView canvas").count() === 1);
  await r.click('#worldMain button[data-w="openmap"].primary'); await r.waitForTimeout(500);
  check("Open on Dungeon Map opens that map", await r.evaluate(s2 => location.hash === "#map" && $("#mapSeed").value === s2, seed2));
  // upload a picture instead
  await r.goto(URL + "#world"); await r.waitForTimeout(300);
  const png = Buffer.from(await r.evaluate(() => { const c = document.createElement("canvas"); c.width = 280; c.height = 210; const g = c.getContext("2d"); g.fillStyle = "#c9a"; g.fillRect(0, 0, 280, 210); return c.toDataURL("image/png").split(",")[1]; }), "base64");
  await r.setInputFiles("#wpMapFile", { name: "crypt.png", mimeType: "image/png", buffer: png }); await r.waitForTimeout(800);
  st = await r.evaluate(async k => { const m = wp(k).map; return { kind: m.kind, name: m.name, has: !!(await MAPIMG.get(m.imgId)) }; }, kid);
  check("Replace with a picture keeps the picture on this computer", st.kind === "image" && st.name === "Sunken Crypt" && st.has, JSON.stringify(st));
  await r.waitForSelector("#wpMapView img", { timeout: 5000 }).catch(() => {});
  check("the place page shows the picture", await r.locator("#wpMapView img").count() === 1);
  await r.click('#worldMain [data-w="openmap"].primary'); await r.waitForTimeout(700);
  check("the picture opens as an imported map", await r.evaluate(() => location.hash === "#map" && currentMap && currentMap.kind === "image" && currentMap.params.name === "Sunken Crypt"));
  await r.goto(URL + "#world"); await r.waitForTimeout(300);
  const imgId = await r.evaluate(k => wp(k).map.imgId, kid);
  await r.click('#worldMain [data-w="rmmap"]'); await r.click("#modalYes"); await r.waitForTimeout(300);
  st = await r.evaluate(async ([k, id]) => ({ map: !!wp(k).map, gen: !!document.querySelector('#worldMain [data-w="genmap"]') }), [kid, imgId]);
  check("Remove map takes it off the place", !st.map && st.gen, JSON.stringify(st));

  // the World builder and the By type view
  const z = await open(); await z.goto(URL + "#world"); await z.waitForTimeout(300);
  const zc = await z.evaluate(() => { const c = blankCampaign("Zed"); Store.save(c); return c.id; });
  await z.goto(URL + "#tracker"); await z.waitForTimeout(100); await z.goto(URL + "#world"); await z.waitForTimeout(300);
  await z.click('#worldSide [data-w="build"]'); await z.waitForTimeout(200);
  check("the World builder opens with the Settlement builder", await z.locator('#worldMain [data-w="wbkind"][data-k="settlement"].on').count() === 1 && await z.locator("#worldMain .wb-out h2").count() === 1);
  await z.selectOption('#worldMain [data-wb="size"]', "city"); await z.waitForTimeout(150);
  await z.selectOption('#worldMain [data-wb="terrain"]', "coast"); await z.waitForTimeout(150);
  await z.selectOption('#worldMain [data-wb="camp"]', zc); await z.waitForTimeout(150);
  await z.locator('#worldMain [data-wb="name"]').fill("Saltmere"); await z.waitForTimeout(50);
  const before = await z.locator("#worldMain .wb-out").textContent();
  await z.click('#worldMain [data-w="wbroll"]'); await z.waitForTimeout(150);
  check("Roll again changes the preview", (await z.locator("#worldMain .wb-out").textContent()) !== before);
  check("the preview shows the city's districts, places and NPCs", /Places inside/.test(await z.locator("#worldMain .wb-out").textContent()) && /District/.test(await z.locator("#worldMain .wb-out").textContent()) && /Who's here/.test(await z.locator("#worldMain .wb-out").textContent()));
  await z.click('#worldMain [data-w="wbadd"]'); await z.waitForTimeout(300);
  st = await z.evaluate(zc => { const top = W.places.find(p => p.name === "Saltmere"); const under = wpUnder(top.id); const kids = W.places.filter(p => under.has(p.id) && p.id !== top.id);
    return { type: top.type, sel: W.sel === top.id, districts: kids.filter(k => k.type === "district" && k.parent === top.id).length, taverns: kids.filter(k => k.type === "tavern").length, shops: kids.filter(k => k.shop).length, temples: kids.filter(k => k.type === "temple").length,
      npcs: Store.get(zc).npcs.filter(n => under.has(n.placeId)).length, lore: Store.get(zc).lore.some(l => l.wpId === top.id), terrain: /harbour/.test(top.desc) }; }, zc);
  check("Add to World makes the city, its districts and places, and selects it", st.type === "city" && st.sel && st.districts >= 3 && st.taverns === 2 && st.shops >= 3 && st.temples === 1 && st.terrain, JSON.stringify(st));
  check("its NPCs go into the chosen campaign, filed under their places", st.npcs >= 10 && st.lore, JSON.stringify(st));
  // By type view: groups open and close; the campaign filter
  check("By type shows a Cities group", await z.locator('#worldTree [data-w="tgroup"][data-t="city"]').count() === 1);
  const tav = '#worldTree [data-w="tgroup"][data-t="tavern"]';
  check("groups start closed unless they hold the chosen place", await z.locator(tav).getAttribute("aria-expanded") === "false" && await z.locator('#worldTree [data-w="tgroup"][data-t="city"]').getAttribute("aria-expanded") === "true");
  await z.click(tav); await z.waitForTimeout(100);
  check("clicking a group opens it and lists its places", await z.locator(tav).getAttribute("aria-expanded") === "true" && await z.locator('#worldTree .wgroup:has([data-t="tavern"]) .wname').count() === 2);
  await z.evaluate(() => { wpNew({ name: "Lonely Tower", type: "building" }); worldSave(); renderWorld(); });
  await z.selectOption("#worldCamp", zc); await z.waitForTimeout(100);
  check("the campaign filter shows only that campaign's places", await z.locator('#worldTree [data-t="building"]').count() === 0 && await z.locator('#worldTree [data-t="city"]').count() === 1);
  await z.click('#worldSide label.opt:has(input[value="tree"])'); await z.waitForTimeout(100);
  check("Map view shows the nesting", await z.locator('#worldTree [role="tree"] [data-w="tog"]').count() >= 1);
  // a shop from the builder opens on the Items tab
  const shopId = await z.evaluate(() => W.places.find(p => p.shop && p.type === "shop").id);
  await z.click('#worldSide label.opt:has(input[value="type"])'); await z.evaluate(id => { W.sel = id; W.mode = "place"; renderWorld(); }, shopId); await z.waitForTimeout(100);
  await z.click('#worldMain [data-w="openshop"]'); await z.waitForTimeout(400);
  check("Open the shop shows its stock on the Items tab", await z.evaluate(id => location.hash === "#items" && IT.shop && IT.shop.seed === wp(id).shop.seed && !$("#itShop").hidden, shopId));
  // the other builders
  await z.goto(URL + "#world"); await z.waitForTimeout(200);
  for (const k of ["tavern", "shop", "temple", "dungeon"]) {
    await z.click('#worldSide [data-w="build"]'); await z.waitForTimeout(100);
    await z.click(`#worldMain [data-w="wbkind"][data-k="${k}"]`); await z.waitForTimeout(150);
    await z.click('#worldMain [data-w="wbadd"]'); await z.waitForTimeout(250);
    const got = await z.evaluate(() => { const p = wp(W.sel); return p && { type: p.type, secs: (p.sections || []).length, map: !!p.map, shop: !!p.shop }; });
    check(`the ${k} builder adds a place`, got && got.secs >= 1 && (k !== "dungeon" || got.map) && (k !== "shop" || got.shop) && (k === "shop" ? ["shop", "temple"].includes(got.type) : got.type === k), JSON.stringify(got));
  }
  check("a built dungeon's map draws on its page", await z.locator("#wpMapView canvas").count() === 1);
  // shop options in the builder (2026-11-17)
  const town = await z.evaluate(() => { const t = wpNew({ name: "Brindle", type: "town" }), d = wpNew({ name: "Lowmarket", type: "district", parent: t.id }); worldSave(); W.mode = "build"; wbStart("shop"); W.build.parent = null; W.build.o.size = "city"; renderWorld(); return d.id; });
  await z.selectOption('#worldMain [data-wb="parent"]', town); await z.waitForTimeout(150);
  check("the shop's settlement size follows where it is", await z.evaluate(() => W.build.o.size === "town"));
  await z.selectOption('#worldMain [data-wb="type"]', "magic"); await z.waitForTimeout(150);
  await z.check('#worldMain [data-wbrar="2"]'); await z.waitForTimeout(150);
  const rr = await z.evaluate(() => ({ rar: JSON.stringify(W.build.o.rar), auto: $('#worldMain [data-wbrar="auto"]').checked, magic: /\(magic\)/.test($("#worldMain .wb-out").textContent) }));
  check("ticking a rarity picks it and unticks Automatic", rr.rar === "[2]" && !rr.auto, JSON.stringify(rr));
  check("the preview has magic items", rr.magic);
  await z.selectOption('#worldMain [data-wb="amount"]', "large"); await z.waitForTimeout(150);
  await z.selectOption('#worldMain [data-wb="moodIx"]', "1"); await z.waitForTimeout(150);
  const prevIds = await z.evaluate(() => wbDraft().shopFull.stock.map(x => x.id).join());
  await z.click('#worldMain [data-w="wbadd"]'); await z.waitForTimeout(250);
  const sv = await z.evaluate(() => { const s = wp(W.sel).shop; return { n: s.stock.length, amount: s.amount, moodIx: s.moodIx, markup: s.markup, ids: s.stock.map(x => x.id).join(), rk: s.stock.filter(x => x.kind === "magic").every(x => x.rk === 2) }; });
  check("Add to World saves the stock you saw, with your choices", sv.n > 0 && sv.amount === "large" && sv.moodIx === 1 && sv.markup === 0 && sv.ids === prevIds && sv.rk, JSON.stringify(sv));
  await z.click('#worldSide [data-w="build"]'); await z.waitForTimeout(100);
  await z.click('#worldMain [data-w="wbkind"][data-k="shop"]'); await z.waitForTimeout(150);
  await z.selectOption('#worldMain [data-wb="type"]', "general"); await z.waitForTimeout(150);
  check("a general store says rarity doesn't apply", await z.locator("#worldMain .wb-note").isVisible());

  // Failed builder writes keep the draft and leave the place and NPC lists unchanged.
  await z.click('#worldSide [data-w="build"]');
  await z.click('#worldMain [data-w="wbkind"][data-k="tavern"]');
  await z.fill('#worldMain [data-wb="name"]', "Quota tavern");
  const builderFailure = await z.evaluate(() => {
    const setItem = Storage.prototype.setItem, count = W.places.length, before = npcLoose().length, seed = W.build.seed;
    try {
      Storage.prototype.setItem = function (key, value) {
        if (key === WORLD_KEY) throw new DOMException("Test quota exceeded", "QuotaExceededError");
        return setItem.call(this, key, value);
      };
      $('[data-w="wbadd"]').click();
      return /Couldn't save/.test($("#toast").textContent) && W.mode === "build" &&
        W.places.length === count && npcLoose().length === before && W.build.seed === seed &&
        W.build.o.name === "Quota tavern";
    } finally {
      Storage.prototype.setItem = setItem;
    }
  });
  check("World Builder rolls back the failed addition and keeps its draft", builderFailure);
  await z.click('#worldMain [data-w="wbadd"]');
  check("retrying the retained draft adds the place once",
    await z.evaluate(() => W.places.filter(place => place.name === "Quota tavern").length === 1));

  // Saving the World place is not sufficient if the linked campaign write fails.
  await z.click('#worldSide [data-w="build"]');
  await z.click('#worldMain [data-w="wbkind"][data-k="tavern"]');
  await z.fill('#worldMain [data-wb="name"]', "Pending campaign tavern");
  await z.selectOption('#worldMain [data-wb="camp"]', zc);
  await z.evaluate(() => {
    Store.write = async () => { throw {code:"local"}; };
  });
  await z.click('#worldMain [data-w="wbadd"]');
  await z.waitForFunction(() => /campaign NPCs and Lore link could not be saved/.test(document.querySelector('#worldMain [role="status"]')?.textContent || ""));
  const staged = await z.evaluate(() => ({...W.build.pending, count:W.places.filter(p => p.name === "Pending campaign tavern").length}));
  check("a failed campaign write leaves one place and a retry instead of a completion", staged.count === 1 && staged.npcs.length > 0);
  await z.reload();
  await z.waitForSelector("#worldSide [data-w=build]");
  await z.click("#worldSide [data-w=build]");
  await z.getByRole("button", {name:"Retry save"}).click();
  await z.waitForFunction(() => /Pending campaign tavern added to your World/.test($("#toast").textContent));
  check("World Builder retry survives reload without duplicate places, NPCs or Lore links", await z.evaluate(pending => {
    const c = Store.get(pending.campId);
    return W.places.filter(p => p.name === pending.name).length === 1 &&
      c.lore.filter(l => l.wpId === pending.placeId).length === 1 &&
      pending.npcs.every(n => c.npcs.filter(x => x.id === n.id).length === 1) &&
      !sessionStorage.getItem(wbPendingKey());
  }, staged));

  // A failed place write must leave the persisted map and its picture usable.
  await z.goto(URL + "#map");
  const placeId = await z.evaluate(async () => {
    mapShowBuild();
    const canvas = document.createElement("canvas");
    await MAPIMG.put("quota-old-map", await canvasBlob(canvas));
    const place = wpNew({ name: "Quota test", map: { id: "old-map", kind: "image", imgId: "quota-old-map" } });
    worldSave();
    mapPlaceFill();
    return place.id;
  });
  await z.selectOption("#mapPlace", placeId);
  const failedWrite = await z.evaluate(async id => {
    const setItem = Storage.prototype.setItem;
    try {
      Storage.prototype.setItem = function (key, value) {
        if (key === WORLD_KEY) throw new DOMException("Test quota exceeded", "QuotaExceededError");
        return setItem.call(this, key, value);
      };
      $("#mapSavePlace").click();
      const saved = JSON.parse(localStorage.getItem(WORLD_KEY)).places.find(place => place.id === id);
      return {
        shown: $("#toast").textContent,
        inMemory: wp(id).map?.id,
        stored: saved.map?.id,
        hasPicture: !!(await MAPIMG.get("quota-old-map"))
      };
    } finally {
      Storage.prototype.setItem = setItem;
    }
  }, placeId);
  check("a failed map save reports the failure and preserves the original map and picture",
    /Couldn't save/.test(failedWrite.shown) && failedWrite.inMemory === "old-map" &&
    failedWrite.stored === "old-map" && failedWrite.hasPicture, JSON.stringify(failedWrite));
  await z.click("#mapSavePlace");
  await z.waitForFunction(async id => {
    const saved = JSON.parse(localStorage.getItem(WORLD_KEY)).places.find(place => place.id === id);
    return saved.map?.id !== "old-map" && !(await MAPIMG.get("quota-old-map"));
  }, placeId);
  check("a retry saves first and then removes the unreferenced old picture", true);

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll World checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

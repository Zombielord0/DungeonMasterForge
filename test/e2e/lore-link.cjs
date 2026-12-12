// Lore entries saved as an Item, Monster or Encounter also land on their tabs; list groups and sheet sections fold.
// Run with:  npm run test:lorelink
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
  await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof renderTracker === "function");
  await p.evaluate(() => {
    const c = blankCampaign("Link Test");
    IT.custom.push({ ...ciRecord({ ...ciNew(), n: "Old Lantern" }) }); itPersist();
    Store.save(c); activeId = c.id; subTab = "lore"; renderTracker();
  });
  await p.waitForTimeout(300);
  const add = async (name, type, desc, secs = []) => {
    await p.click('[data-lore="add"]'); await p.waitForTimeout(150);
    await p.fill('[data-lf="name"]', name); await p.selectOption('[data-lf="type"]', type); await p.fill('[data-lf="desc"]', desc);
    for (let i = 0; i < secs.length; i++) {
      await p.click('[data-lore="secadd"]'); await p.waitForTimeout(100);
      await p.fill(`[data-ls="t"][data-i="${i}"]`, secs[i][0]); await p.fill(`[data-ls="x"][data-i="${i}"]`, secs[i][1]);
      if (secs[i][2]) await p.check(`[data-ls="dm"][data-i="${i}"]`);
    }
    await p.click('[data-lore="save"]'); await p.waitForTimeout(300);
  };
  // an item
  await add("Ring of Ember Ward", "item", "A rare ring. Requires attunement.", [["Secret", "Forged by the lich.", true]]);
  let it = await p.evaluate(() => IT.custom.find(x => x.n === "Ring of Ember Ward"));
  check("a Lore item is added to Items → Custom", it && it.cat === "Ring" && it.r === "Rare" && it.att === "Required", JSON.stringify(it));
  check("DM-only sections stay out of the item's text", it && /rare ring/i.test(it.d) && !/lich/.test(it.d), it && it.d);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("dmforge.items.v1")).list.some(x => x.n === "Ring of Ember Ward"));
  check("the item is saved in the browser", saved);
  // editing the entry updates the same item, not a second one
  const lid = await p.evaluate(() => curCamp().lore.find(x => x.name === "Ring of Ember Ward").id);
  await p.click(`[data-lore="edit"][data-id="${lid}"]`); await p.waitForTimeout(150);
  await p.fill('[data-lf="name"]', "Ring of Ember Guard"); await p.click('[data-lore="save"]'); await p.waitForTimeout(300);
  const rings = await p.evaluate(() => IT.custom.filter(x => /^Ring of Ember/.test(x.n)).map(x => x.n));
  check("editing the Lore entry renames the same item", JSON.stringify(rings) === '["Ring of Ember Guard"]', JSON.stringify(rings));
  // a name that's already a custom item, or a built-in one, isn't added twice
  await add("Old Lantern", "item", "Dusty.");
  await add("Bag of Holding", "item", "The party's bag.");
  const dupes = await p.evaluate(() => [IT.custom.filter(x => x.n === "Old Lantern").length, IT.custom.filter(x => x.n === "Bag of Holding").length]);
  check("same-named custom or built-in items aren't duplicated", JSON.stringify(dupes) === "[1,0]", JSON.stringify(dupes));
  // once edited in the Items builder, the Lore leaves the item alone
  await p.evaluate(() => { const x = IT.custom.find(y => y.n === "Ring of Ember Guard"); IT.draft = { ...JSON.parse(JSON.stringify(x.draft)), n: "My Ring" }; ciSave(); });
  await p.click(`[data-lore="edit"][data-id="${lid}"]`); await p.waitForTimeout(150);
  await p.fill('[data-lf="desc"]', "Changed."); await p.click('[data-lore="save"]'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => IT.custom.filter(x => /Ring/.test(x.n)).map(x => x.n));
  check("an item changed in the Items builder isn't touched again", JSON.stringify(after) === '["My Ring"]', JSON.stringify(after));
  // a monster, with a stat block
  await add("Ash Wight", "monster", "Medium undead, neutral evil\nArmor Class 14 (studded leather)\nHit Points 45 (6d8 + 18)\nSpeed 30 ft.\nSTR 15 DEX 14 CON 16 INT 10 WIS 13 CHA 15\nChallenge 3");
  const mon = await p.evaluate(() => MB.lib.find(x => x.name === "Ash Wight"));
  check("a Lore monster is added to My monsters with its numbers", mon && mon.ac === 14 && mon.hp === 45 && !mon.needsStats && mon.cr === 3, JSON.stringify(mon && { ac: mon.ac, hp: mon.hp, cr: mon.cr, n: mon.needsStats }));
  const inMM = await p.evaluate(() => JSON.parse(localStorage.getItem("dmforge.mymonsters.v1")).some(x => x.name === "Ash Wight"));
  check("the monster is saved in the browser", inMM);
  await add("Fog Thing", "monster", "Nobody knows.");
  const fog = await p.evaluate(() => MB.lib.find(x => x.name === "Fog Thing"));
  check("a monster without a stat block is marked as needing stats", fog && fog.needsStats);
  // an encounter
  await p.evaluate(() => {
    const monster = mbBlank();
    monster.name = "Hidden Brute";
    MB.lib.push(monster); mbSaveLib();
  });
  await add("Ambush at the Ford", "encounter", "Three goblins and an Ash Wight wait in the reeds by a statue of a Hidden Brute.");
  const enc = await p.evaluate(() => curCamp().encounters.find(e => e.name === "Ambush at the Ford"));
  const names = enc ? enc.enemies.map(m => m.stat || m.name) : [];
  check("a Lore encounter is added to the Encounters tab with the monsters it names", enc && names.filter(n => /goblin/i.test(n)).length === 3 && names.some(n => /Ash Wight/.test(n)), JSON.stringify(names));
  check("Lore encounters use this campaign's creatures and ignore unassigned library monsters", enc &&
    enc.enemies.find(m => m.name === "Ash Wight")?.hp === 45 && !names.some(n => /Hidden Brute/.test(n)), JSON.stringify(names));
  const eid = await p.evaluate(() => curCamp().lore.find(x => x.name === "Ambush at the Ford").id);
  await p.click(`[data-lore="edit"][data-id="${eid}"]`); await p.waitForTimeout(150);
  await p.fill('[data-lf="name"]', "Ambush at the Old Ford"); await p.click('[data-lore="save"]'); await p.waitForTimeout(300);
  const encs = await p.evaluate(() => curCamp().encounters.map(e => e.name));
  check("editing the encounter entry renames the same encounter", JSON.stringify(encs) === '["Ambush at the Old Ford"]', JSON.stringify(encs));
  // other types don't make anything
  const before = await p.evaluate(() => [IT.custom.length, MB.lib.length, curCamp().encounters.length]);
  await add("Prophecy", "other", "A rare ring of goblins.");
  const after2 = await p.evaluate(() => [IT.custom.length, MB.lib.length, curCamp().encounters.length]);
  check("an Other entry adds nothing elsewhere", JSON.stringify(before) === JSON.stringify(after2));

  // Linked items remain searchable and readable in the paged Items catalog.
  await p.goto(URL + "#items");
  await p.locator("#itList .compendium-entry").first().waitFor();
  await p.evaluate(() => { IT.draft = { ...ciNew(), n: "Freshly Saved Thing" }; ciSave(); });
  const fresh = p.locator('#itList [data-it="toggle"]').filter({hasText:"Freshly Saved Thing"});
  check("a newly saved custom item is shown in the list", await fresh.isVisible());
  check("a custom item opens with its native editing action", await p.locator('#characterReference[open] [data-it="edit"]').isVisible());
  await p.reload();
  await p.locator("#itList .compendium-entry").first().waitFor();
  check("the custom item remains in the catalog after reload", await fresh.isVisible());
  await p.goto(URL + "#spells");
  await p.locator("#spList .compendium-entry").first().waitFor();
  await p.fill("#spQ", "fireball");
  await p.locator("#spList button").filter({hasText:"Fireball"}).first().waitFor();
  check("spell search shows matching paged cards", await p.evaluate(() => spFiltered().every(s=>s.n.toLowerCase().includes("fireball"))));
  await p.goto(URL + "#monsters"); await p.waitForTimeout(300); await p.evaluate(() => { const r = document.querySelector('input[name="monMode"][value="manual"]') || document.querySelector('input[name="monMode"]:not([value="build"])'); if (r) { r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); } if (typeof renderBestiary === "function") renderBestiary(); }); await p.waitForTimeout(300);
  check("Monster Manual challenge groups fold too", await p.locator("#bsList .sec.foldable .fold-btn").count() > 5);
  // My Characters: a header button keeps its job, and the jump bar opens a folded section
  await p.goto(URL + "#character"); await p.waitForFunction(() => typeof generateCharacter === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
  await p.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "FOLD1", name: "Folda", ed: "2024", level: 3 })); keepPC(); });
  await p.goto(URL + "#roster"); await p.waitForFunction(() => document.querySelector("#rosterMain .sec.foldable"));
  check("character sheet sections fold, and start open", await p.locator('#rosterMain .sec.foldable[data-foldk="sheet|Skills"]').count() === 1 && await p.evaluate(() => ![...document.querySelectorAll("#rosterMain .sec.foldable")].some(s => s.classList.contains("folded"))));
  const firstSec = await p.evaluate(() => document.querySelector("#rosterMain .sec.foldable").dataset.foldk);
  check("the sheet has a Fold all switch in its first section", await p.locator("#rosterMain .fold-all").count() === 1 && await p.evaluate(() => document.querySelector("#rosterMain .fold-all").closest(".sec") === document.querySelector("#rosterMain .sec.foldable")), firstSec);
  await p.click('#rosterMain .fold-all[data-foldall="1"]');
  check("Fold all folds every section of the sheet", await p.evaluate(() => [...document.querySelectorAll("#rosterMain .sec.foldable")].every(s => s.classList.contains("folded"))));
  check("the sheet switch then says Unfold all", (await p.getAttribute("#rosterMain .fold-all", "aria-label")) === "Unfold all");
  await p.click('#rosterMain .fold-all[data-foldall="0"]');
  check("Unfold all opens every section again", await p.evaluate(() => [...document.querySelectorAll("#rosterMain .sec.foldable")].every(s => !s.classList.contains("folded"))));
  await p.goto(URL + "#character"); await p.waitForTimeout(300);
  await p.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "FOLD2", name: "Foldo", ed: "2024", level: 3 })); renderPC(); });
  await p.waitForTimeout(100);
  check("a new, unsaved character's sheet has the switch too", await p.locator("#rosterMain .draft-bar").count() === 1 && await p.locator("#rosterMain .fold-all").count() === 1);
  await p.goto(URL + "#roster"); await p.waitForFunction(() => document.querySelector("#rosterMain .sec.foldable"));
  await p.click("#sec-gear > .sec-h > .fold-btn");
  check("the Inventory section folds", await p.evaluate(() => document.getElementById("sec-gear").classList.contains("folded")));
  await p.evaluate(() => sheetJump("gear")); await p.waitForTimeout(200);
  check("jumping to a folded section opens it", await p.evaluate(() => !document.getElementById("sec-gear").classList.contains("folded")));
  // phones: title bars don't overflow, and sheet titles aren't cut short ("S…" for Skills)
  {
    const pc = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    await pc.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const q = await pc.newPage(); q.on("pageerror", e => errs.push(e.message));
    const bad = sel => q.evaluate(s => [...document.querySelectorAll(s + " .sec-h")].filter(e => e.offsetHeight).map(e => { const h = e.querySelector("h3"); return { t: e.textContent.trim().slice(0, 25), over: e.scrollWidth > e.clientWidth + 1, cut: !!h && h.scrollWidth > h.clientWidth + 1 }; }).filter(x => x.over || (x.cut && s === "#rosterMain")), sel);
    await q.goto(URL + "#items"); await q.waitForFunction(() => document.querySelector("#itList .compendium-entry"));
    let b = await bad("#itList"); check("phone: item title bars fit", !b.length, JSON.stringify(b));
    await q.goto(URL + "#character"); await q.waitForFunction(() => typeof generateCharacter === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
    await q.evaluate(() => { currentPC = pcEnsure(generateCharacter({ seed: "FOLD3", name: "Fitz", ed: "2024", level: 3, cls: "Wizard" })); keepPC(); });
    await q.goto(URL + "#roster"); await q.waitForFunction(() => document.querySelector("#rosterMain .sec.foldable"));
    b = await bad("#rosterMain"); check("phone: sheet titles show in full and their bars fit", !b.length, JSON.stringify(b));
    await pc.close();
  }
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

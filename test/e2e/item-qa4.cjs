// npm run test:item-qa4: a Down foe's "Add its loot" chip in the fight window, and the sheet's inventory art slot.
const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const errs = []; const dm = await ctx.newPage(); dm.on("pageerror", e => errs.push(e.message));
    await dm.goto(URL + "#tracker"); await dm.waitForFunction(() => typeof hostStart === "function");
    await dm.click("#newCamp"); await dm.waitForTimeout(300);
    const eid = await dm.evaluate(() => {
      const c = curCamp(); const e = newEncounter(null, "Ambush", 3, [{ name: "Goblin", stat: "Goblin", cr: monCR("Goblin"), count: 2, boss: false }]);
      e.enemies.forEach((m, i) => m.init = 20 - i); e.round = 1; e.turn = e.enemies[1].id; e.enemies[0].hp = 0;
      c.encounters = c.encounters || []; c.encounters.push(e); subTab = "encounters"; Store.save(c); renderTracker(); return e.id;
    });
    await dm.evaluate(id => fightOpen(id), eid); await dm.waitForSelector(".fight-row");
    assert.equal(await dm.locator('[data-ea="foeloot"]').count(), 1, "only the Down foe offers its loot");
    await dm.locator('[data-ea="foeloot"]').click(); await dm.waitForTimeout(150);
    const loot = await dm.evaluate(() => curCamp().loot.map(l => l.item));
    assert.equal(loot.length, 1, "one Loot entry was added");
    assert.match(loot[0], /^Loot from Goblin/);
    assert.equal(await dm.locator('[data-ea="foeloot"]').count(), 0, "the chip is gone once the loot is added");
    assert.match(await dm.locator(".fight-chip", { hasText: "In Loot" }).first().textContent(), /In Loot/);
    /* the sheet's inventory has a place for the item's art */
    const art = await dm.evaluate(() => {
      const c = pcEnsure(generateCharacter({ ed: "2024", cls: "Fighter", level: 2, seed: "art", race: "Human", bg: "Sage", method: "array", bonus: "fixed" }));
      c.id = "artc"; PCS.roster = [c]; RC.id = c.id; location.hash = "#roster"; renderRosterTab(); return document.querySelectorAll("#rosterMain [data-invart]").length > 0;
    });
    assert.equal(art, true, "inventory rows have an art slot");
    assert.equal(await dm.evaluate(() => getComputedStyle(document.querySelector("#rosterMain [data-invart]")).display), "none", "an empty art slot takes no room");
    const dup = await dm.evaluate(eid => { const c = curCamp(), e = findEnc(c, eid); e.enemies[0].looted = true; const before = c.encounters.length; location.hash = "#tracker"; subTab = "encounters"; renderTracker(); const b = document.querySelector(`[data-ea="dupEnc"][data-eid="${eid}"]`); b && b.click(); const copy = c.encounters[c.encounters.length - 1]; return { made: c.encounters.length > before, looted: copy.enemies.some(m => m.looted) }; }, eid);
    assert.deepEqual(dup, { made: true, looted: false }, "a duplicated encounter starts with no foe marked as looted");
    assert.deepEqual(errs, []);
    console.log("item-qa4 ok");
  } finally { await browser.close(); server.close(); }
})();

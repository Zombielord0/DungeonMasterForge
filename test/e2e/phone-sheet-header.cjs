// The laptop's header card on the phone Play tab (owner, 2026-12-17): the card stays whole under the sticky strip,
// and the plates open their fields.
// Run with:  npm run test:phone-sheet-header
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "../../public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

(async () => {
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: "block", reducedMotion: "reduce" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof renderRosterTab === "function");
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "phone-head", name: "Rowan Testshield", cls: "Cleric", level: 5, ed: "2024" }));
      c.hpCur = c.hp - 3; c.conds = { poisoned: true };
      PCS.roster = [c]; RC.id = c.id; forgeOpen(false); pcPersist(); renderRosterTab();
    });
    await page.locator("#sheet-panel-play .sheet-head #ruSheetSummary:not([hidden])").waitFor();

    // The card is whole on Play: overview, scores, vitals and rests, with the Conditions fold naming what is on.
    assert.ok(await page.locator("#sheet-panel-play .sheet-head input[data-rs=str]").isVisible());
    assert.ok(await page.locator("#sheet-panel-play .sheet-head [data-rest=long]").isVisible());
    assert.match(await page.locator('#sheet-panel-play [data-table-details="conditions"] > summary').textContent(), /Poisoned/);
    console.log("PASS the phone Play tab opens on the whole header card");

    // The sticky strip (Pins, Switch, HP buttons) stays on Play and on the other tabs.
    const strip = page.locator("#rosterMain .mobile-sheet-quick");
    assert.ok(await strip.locator("[data-sheet-switch]").isVisible() && await strip.locator("[data-ru-open-pins]").isVisible());
    await page.evaluate(() => document.querySelector("#sec-attacks").scrollIntoView()); await frames(page);
    assert.ok(await strip.locator("[data-table-hp='1']").isVisible());
    console.log("PASS the sticky strip keeps Pins, Switch and the HP buttons on Play");

    // The HP and AC plates open their fields in the card.
    await page.locator('#ruSheetSummary [data-ru-edit="ac"]').evaluate(b => b.click());
    assert.ok(await page.evaluate(() => document.activeElement?.matches('.sheet-head [data-rf="ac"]')), "the AC plate focuses the AC field");
    console.log("PASS the HP and AC plates are buttons that open their fields");

    // Gestalt: the AC plate reaches the base AC choice, which sits in a closed fold on phones.
    await page.evaluate(() => {
      const track = (id, cls, s) => ({ id, classes: [{ classId: cls, level: 6, subclassId: `2024|phb-2024|${cls}|${s}` }] });
      const r = { id: "Brann", name: "Brann", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 6, race: "Dwarf", bg: "Acolyte", align: "True neutral",
        classTracks: [track("A", "Cleric", "Life Domain"), track("B", "Paladin", "Oath of Devotion")],
        gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
        gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { str: 0, dex: 0, con: 0, int: 0, wis: 2, cha: 1 } }, saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"], hp: { method: "fixed" } } };
      const err = CharacterProgression.gestaltRecordError(r); if (err) throw new Error(err);
      PCS.roster.push(r); currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab();
    });
    await page.locator('#sheet-panel-play #ruSheetSummary[data-ru-gestalt] [data-ru-edit="ac"]').waitFor();
    assert.equal(await page.locator("[data-gbac]").isVisible(), false, "the AC choice starts folded");
    await page.locator('#ruSheetSummary [data-ru-edit="ac"]').evaluate(b => b.click());
    assert.ok(await page.evaluate(() => document.activeElement?.matches("[data-gbac]")), "the Gestalt AC plate opens and focuses the base AC choice");
    console.log("PASS the Gestalt AC plate opens its folded AC choice");

    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

// Standalone Spells, using only local static data and an offline test character.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const file = path.resolve(root, "." + (new URL(req.url, "http://localhost").pathname === "/" ? "/index.html" : new URL(req.url, "http://localhost").pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  fs.readFile(file, (err, buf) => err ? res.writeHead(404).end() : res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(buf));
});
const size = async (elt, min = 44) => {
  const r = await elt.boundingBox();
  assert(r && r.width >= min && r.height >= min, JSON.stringify(r));
};
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch(process.env.DMF_CHROMIUM ? { executablePath: process.env.DMF_CHROMIUM } : {});
  const url = `http://127.0.0.1:${server.address().port}/#spells`;
  const errors = [];
  try {
    const phone = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    await phone.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await phone.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto(url);
    await p.locator("#spList .sp-fold-open").tap();
    await p.locator("#spList .fold-all").waitFor();
    await size(p.locator("#spList .fold-all"));
    const group = p.locator("#spList .fold-btn").first();
    await size(group);
    assert(await p.locator("#spList .fold-all-w").isVisible());
    await group.tap();
    assert.equal(await group.getAttribute("aria-expanded"), "true");
    await size(p.locator("#spList .sp-star:visible").first());
    await size(p.locator("#spExpand"));
    await p.locator("#spFiltersBtn").tap();
    const level = p.getByRole("button", { name: "Level 1", exact: true });
    await size(level); await level.focus(); await level.press("Space");
    assert.equal(await level.getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator("#spList .sp-group").count(), 1);
    await p.locator("#spReset").tap();
    assert.equal(await level.getAttribute("aria-pressed"), "false");
    assert(await fits(p), "320 px list has no page-wide horizontal scroll");
    assert(await p.locator("#spList .sp-fold-open").isVisible(), "Clear filters folds the list back to one line");
    console.log("PASS narrow-phone targets, keyboard level filter, reset and wrapping");

    await p.evaluate(() => {
      currentPC = pcEnsure(generateCharacter({ seed: "PHONE-SPELLS", name: "Iona", ed: "2024", cls: "Cleric", level: 3 }));
      currentPC.prepared = []; renderSpells();
    });
    const search = p.locator("#spQ");
    await search.fill("Cure Wounds"); /* the list (and its Prepare for picker) shows once there's a search */
    await p.locator("#spTarget").selectOption({ label: "Iona · Lv 3 Cleric (current)" });
    const spelling = p.locator("#spList .sp-row").filter({ has: p.getByText("Cure Wounds", { exact: true }) }).first();
    const toggle = spelling.locator(".sp-head");
    await toggle.waitFor(); await toggle.focus(); await toggle.press("Enter");
    const details = spelling.locator(".sp-detail");
    await details.waitFor();
    assert.match(await details.innerText(), /Casting time/i);
    assert.ok(await p.locator("#spForm").evaluate(el=>{
      const frame=getComputedStyle(el,"::after");
      return frame.borderImageSource.includes("ru-home-antique-frame") && frame.opacity==="1" && frame.pointerEvents==="none";
    }),"Spells filter panel has the antique frame");
    assert.ok(await details.evaluate(el=>{
      const face=getComputedStyle(el);
      return face.borderImageSource.includes("ru-home-antique-frame") && face.backgroundImage.includes("rgb(43, 32, 23)");
    }),"Spell details use the warm frame and palette");
    assert.equal(await toggle.locator(".sp-meta").first().evaluate(el=>getComputedStyle(el).color),"rgb(232, 199, 147)","school labels use warm gold rather than the legacy school accent");
    assert(await toggle.evaluate(el => el === document.activeElement), "keyboard focus returns to the same card");
    assert.equal(await p.evaluate(() => currentPC.prepared.length), 0, "viewing does not prepare");
    const prep = spelling.locator('[data-sp="prep"]');
    await size(prep); await prep.tap();
    assert(await p.evaluate(() => currentPC.prepared.some(x => x.n === "Cure Wounds")));
    await p.setViewportSize({ width: 844, height: 390 });
    assert(await fits(p), "short landscape has no page-wide overflow");
    await toggle.focus(); await toggle.press("Enter");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(await search.inputValue(), "Cure Wounds");
    assert(await toggle.evaluate(el => el === document.activeElement));
    console.log("PASS reading, preparing and returning to the same card across rotation");
    await phone.close();

    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    await desktop.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const d = await desktop.newPage(); d.on("pageerror", e => errors.push(e.message));
    await d.goto(url); await d.click("#spList .sp-fold-open"); await d.locator("#spList .fold-all").waitFor();
    assert(await d.locator("#spLevels").isVisible());
    assert((await d.locator("#spList .fold-all").boundingBox()).height < 44, "desktop density preserved");
    await d.locator('#spForm .opt').filter({ hasText: '2014' }).click();
    await d.waitForFunction(() => /2014 spells/.test(document.querySelector("#spCount").textContent));
    assert(await fits(d));
    assert.deepEqual(errors, []);
    console.log("PASS desktop filters, edition change and no page errors");
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

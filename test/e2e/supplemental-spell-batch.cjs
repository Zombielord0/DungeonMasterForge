// Run after npm run build; optionally set PLAYWRIGHT_CHROMIUM_EXECUTABLE.
const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const filename = path.resolve(root, "." + (pathname === "/" ? "/index.html" : decodeURIComponent(pathname)));
  if (!filename.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(filename, (error, bytes) => error ? res.writeHead(404).end() :
    res.writeHead(200, { "content-type": mime[path.extname(filename)] || "application/octet-stream" }).end(bytes));
});

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
    const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: "block" });
    await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/#spells`);
    const q = page.locator("#spQ"), row = page.locator("#spList button").filter({ hasText: "Air Bubble" });
    await q.waitFor({ state: "visible" });
    await page.locator('label:has(input[name=spEd][value="2024"])').click();
    await q.fill("Air Bubble");
    assert.equal(await row.count(), 0, "legacy printing stays out of the revised browser");
    await page.locator('label:has(input[name=spEd][value="2014"])').click();
    await row.waitFor({ state: "visible" });
    assert.equal(await row.count(), 1, "one match in legacy");
    await row.click();
    const detail = page.locator("#spReader .sp-detail");
    await detail.waitFor({ state: "visible" });
    assert.match(await detail.innerText(), /Astral Adventurer's Guide.*p\. 22/s);
    assert.match(await detail.innerText(), /At Higher Levels/);
    assert.doesNotMatch(await detail.innerText(), /Reference only/);
    await q.fill("Spirit of Death");
    await page.locator("#spList button").filter({ hasText: "Spirit of Death" }).click();
    await detail.waitFor({ state: "visible" });
    assert.match(await detail.innerText(), /Reaper Spirit \(manual stat-block reference\).*Haunt Creature/s);
    assert.doesNotMatch(await detail.innerText(), /summonSpellLevel/);
    await q.fill("Jim's Magic Missile");
    await page.locator("#spList button").filter({ hasText: "Jim's Magic Missile" }).click();
    await detail.waitFor({ state: "visible" });
    assert.match(await detail.innerText(), /Royalty component:.*1 gp.*manually/s);
    for (const name of ["Gift of Gab", "Jim's Glowing Coin"]) {
      await q.fill(name);
      await page.locator("#spList button").filter({ hasText: name }).click();
      await detail.waitFor({ state: "visible" });
      assert.match(await detail.innerText(), /Royalty component:.*2 gp.*manually/s, name);
    }
    const allPrintings = require("../../data/supplemental-spell-batch.json");
    const result = await page.evaluate(names => {
      spLoad();
      return names.map(name => {
        const legacy = SP.data["2014"].filter(row => row.n === name && !row.shadow);
        const revised = SP.data["2024"].filter(row => row.n === name && !row.shadow);
        const s = legacy[0];
        return [legacy.length, revised.length, !!s && !spellRulesIncomplete(s) &&
          spellManualResolution(s) && spellByCatalogKey("2014", spellCatalogKey(s)) === s && spellMatch1("2014", name)?.s === s];
      });
    }, allPrintings.map(x => x.n));
    assert.deepEqual(result, allPrintings.map(() => [1, 0, true]), "stable keys and manual resolution for each new printing");
    assert.deepEqual(errors, []);
    console.log("PASS: Spells tab search and reader, 20 legacy-only native printings, stable keys, manual effects, zero page errors");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

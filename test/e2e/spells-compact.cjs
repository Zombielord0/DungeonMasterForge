// The compact Spells tab (owner, 2026-12-09): search, edition and levels on top, the rest under "More filters",
// and a list that starts as one folded line until a level is picked, a search typed, a filter set or "Open all" pressed.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const p = new URL(req.url, "http://localhost").pathname, file = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  fs.readFile(file, (err, buf) => err ? res.writeHead(404).end() : res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(buf));
});
let failed = 0;
const check = (name, ok, info = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !info ? "" : " — " + info}`); if (!ok) failed++; };
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const URL = `http://127.0.0.1:${server.address().port}/#spells`;
  const browser = await chromium.launch(process.env.DMF_CHROMIUM ? { executablePath: process.env.DMF_CHROMIUM } : {});
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto(URL); await p.waitForSelector("#spList .sp-fold-open");
    const start = await p.evaluate(() => ({ line: document.querySelector("#spList .sp-fold-open").textContent.replace(/\s+/g, " ").trim(), rows: document.querySelectorAll("#spList .sp-row").length, countCard: document.querySelector("#spCountCard").hidden }));
    check("the list starts as one folded Spells line with the count", /Spells [\d,]+ spells\. Pick a level or search to see them\. Open all/.test(start.line) && start.rows === 0 && start.countCard, JSON.stringify(start));
    check("search, edition and level chips are on top", await p.locator("#spQ").isVisible() && await p.locator('#spForm label.opt:has(input[name=spEd][value="2014"])').isVisible() && await p.locator('#spLevels .chip[data-l="9"]').isVisible());
    check("the other filters are folded under More filters", await p.locator("#spClass").isHidden() && /More filters/.test(await p.textContent("#spFiltersBtn")));

    await p.click('#spLevels .chip[data-l="3"]'); await p.waitForSelector("#spList .sp-row");
    const l3 = await p.evaluate(() => ({ showing: document.querySelector("#spShowing").textContent.trim(), levels: [...new Set(spFiltered().map(s => s.l))], open: [...document.querySelectorAll("#spList > .sec.foldable")].every(s => !s.classList.contains("folded")), row: document.querySelector("#spList .sp-row").offsetHeight > 0 }));
    check("picking 3rd level shows only 3rd-level spells, open", l3.levels.join() === "3" && l3.open && l3.row, JSON.stringify(l3));
    check("…with “Showing 3rd level · Clear”", l3.showing === "Showing 3rd level · Clear", l3.showing);
    await p.click("#spShowing [data-sp-clear]"); await p.waitForSelector("#spList .sp-fold-open");
    check("Clear folds the list back to one line", await p.evaluate(() => !document.querySelector("#spLevels .chip.on") && !document.querySelector("#spList .sp-row")));

    await p.fill("#spQ", "fireball"); await p.waitForFunction(() => document.querySelector("#spList .sp-row"));
    check("typing a search shows the matching spells", await p.evaluate(() => [...document.querySelectorAll("#spList .sp-row .sp-name")].some(n => n.textContent === "Fireball") && /fireball/.test(document.querySelector("#spShowing").textContent)));
    await p.fill("#spQ", ""); await p.waitForSelector("#spList .sp-fold-open");
    check("emptying the search folds it again", true);

    await p.click("#spFiltersBtn");
    check("More filters opens the class, school, damage, save and book filters", await p.locator("#spClass").isVisible() && await p.locator("#spBook").isVisible() && await p.getAttribute("#spFiltersBtn", "aria-expanded") === "true");
    await p.selectOption("#spClass", "Wizard"); await p.waitForFunction(() => document.querySelector("#spList .sp-row"));
    check("a filter alone shows its spells and is counted", await p.evaluate(() => spFiltered().every(s => s.c.includes("Wizard")) && /1 filter/.test(document.querySelector("#spShowing").textContent) && /1 on/.test(document.querySelector("#spFiltersBtn").textContent)));
    await p.click("#spReset"); await p.waitForSelector("#spList .sp-fold-open");

    await p.click("#spList .sp-fold-open"); await p.waitForSelector("#spList .sec.foldable");
    const all = await p.evaluate(() => ({ groups: document.querySelectorAll("#spList > .sec.foldable").length, folded: [...document.querySelectorAll("#spList > .sec.foldable")].every(s => s.classList.contains("folded")), showing: document.querySelector("#spShowing").textContent }));
    check("Open all shows every level as a folded group", all.groups >= 10 && all.folded && /every spell/.test(all.showing), JSON.stringify(all));

    await p.evaluate(() => openSpellsFor("Wizard", 2, true)); await p.waitForFunction(() => document.querySelector("#spList .sp-row"));
    check("a sheet's Browse spells still opens its class and levels", await p.evaluate(() => [...new Set(spFiltered().map(s => s.l))].sort().join() === "0,1,2" && spFiltered().every(s => s.c.includes("Wizard"))));

    const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    await phone.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const q = await phone.newPage(); q.on("pageerror", e => errors.push(e.message));
    await q.goto(URL); await q.waitForSelector("#spList .sp-fold-open");
    check("on a phone the folded line and More filters fit the screen", await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && await q.locator("#spFiltersBtn").isVisible() && await q.locator("#spList .sp-fold-open").isVisible());
    await q.locator('#spLevels .chip[data-l="0"]').tap(); await q.waitForSelector("#spList .sp-row");
    check("…and a cantrip tap shows the cantrips", await q.evaluate(() => /Showing cantrips/.test(document.querySelector("#spShowing").textContent) && document.documentElement.scrollWidth <= innerWidth + 1));
    check("no page errors", !errors.length, errors.join(" | "));
  } finally { await browser.close(); server.close(); }
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll compact Spells checks passed");
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

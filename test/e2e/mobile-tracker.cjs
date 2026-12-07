// Build with npm run build, then run node test/e2e/mobile-tracker.cjs.
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve, sep, extname } = require("node:path");
const { chromium, devices } = require("playwright");

const publicRoot = resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = resolve(publicRoot, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(publicRoot + sep)) throw new Error("outside public");
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(data);
  } catch { res.writeHead(404).end(); }
});
const size = async (loc, n = 44) => assert.ok((await loc.boundingBox()).height >= n);
const noHorizontalOverflow = async page => assert.equal(await page.evaluate(() =>
  document.documentElement.scrollWidth <= innerWidth), true);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    const url = "http://127.0.0.1:" + server.address().port + "/#tracker";
    browser = await chromium.launch();
    const errors = [];
    async function open(options) {
      const context = await browser.newContext({ ...options, reducedMotion: "reduce", serviceWorkers: "block" });
      await context.addInitScript(() => {
        localStorage.setItem("dmforge.offline", "1");
        if (localStorage.getItem("dmforge.campaigns.v1")) return;
        const campaigns = ["Winter Watch", "Moon Docks"].map((name, idx) => ({
          id: "c-tracker-test-" + idx, name, created: 1700000000000 - idx, updated: 1700000000000 - idx,
          currentLevel: idx + 2, gen: null, chapters: [], encounters: [], sessions: [], party: [], npcs: [],
          lore: [], quests: [], loot: [], maps: [], notes: "Original " + name, secrets: "",
        }));
        localStorage.setItem("dmforge.campaigns.v1", JSON.stringify(campaigns));
      });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(url);
      await page.getByRole("group", { name: "Campaign sections" }).waitFor();
      return page;
    }
    const mobile = await open({ ...devices["iPhone 13"], viewport: { width: 320, height: 680 } });
    const nav = mobile.getByRole("group", { name: "Campaign sections" });
    const more = nav.getByRole("button", { name: /More sections/ });
    const extra = nav.locator("[data-tracker-extra]");
    const visible = () => nav.locator("[data-sub]:visible").evaluateAll(xs => xs.map(n => n.dataset.sub));
    assert.deepEqual(await visible(), ["overview","session","encounters","party"]);
    assert.equal(await more.getAttribute("aria-expanded"), "false");
    for (const btn of await nav.getByRole("button").all()) await size(btn);
    await noHorizontalOverflow(mobile);

    await more.focus();
    await mobile.keyboard.press("Enter");
    assert.equal(await more.getAttribute("aria-expanded"), "true");
    assert.equal((await visible()).length, 14);
    await mobile.keyboard.press("Tab");
    assert.equal(await extra.first().evaluate(el => el === document.activeElement), true);
    await mobile.keyboard.press("Escape");
    assert.equal(await more.getAttribute("aria-expanded"), "false");
    assert.equal(await more.evaluate(el => el === document.activeElement), true);

    await more.tap();
    await nav.getByRole("button", { name: "Notes", exact: true }).tap();
    const notes = mobile.locator('#subBody textarea[data-field="notes"]');
    assert.equal(await notes.inputValue(), "Original Winter Watch");
    assert.match(await more.textContent(), /More sections.*Notes/s);
    assert.equal(await more.getAttribute("aria-current"), "true");
    assert.equal(await more.getAttribute("aria-expanded"), "false");
    assert.equal(await more.evaluate(el => el === document.activeElement), true);

    await notes.fill("An in-progress phone edit.");
    await mobile.setViewportSize({ width: 844, height: 390 });
    assert.equal(await notes.inputValue(), "An in-progress phone edit.");
    assert.equal(await notes.evaluate(el => el === document.activeElement), true);
    assert.equal(await more.getAttribute("aria-current"), "true");
    await noHorizontalOverflow(mobile);

    await more.tap();
    const moon = mobile.locator('#campList [data-camp="c-tracker-test-1"]');
    await moon.tap();
    assert.equal(await moon.evaluate(el => el === document.activeElement), true);
    assert.equal(await more.getAttribute("aria-expanded"), "false");
    assert.equal(await nav.getByRole("button", { name: "Overview", exact: true }).getAttribute("aria-current"), "true");
    assert.equal(await more.getAttribute("aria-current"), null);
    await more.tap();
    await nav.getByRole("button", { name: "Notes", exact: true }).tap();
    assert.equal(await notes.inputValue(), "Original Moon Docks");

    const winter = mobile.locator('#campList [data-camp="c-tracker-test-0"]');
    await winter.tap();
    await nav.getByRole("button", { name: "Open Session", exact: true }).tap();
    assert.equal(await mobile.locator("#subBody").getByRole("heading", { name: "Active encounters" }).isVisible(), true);
    await mobile.locator('#subBody [data-sub="sessions"]').tap();
    assert.equal(await more.getAttribute("aria-current"), "true");
    assert.match(await more.textContent(), /More sections.*Sessions/s);
    await more.tap();
    await nav.getByRole("button", { name: "Notes", exact: true }).tap();
    assert.equal(await notes.inputValue(), "An in-progress phone edit.");

    const desktop = await open({ viewport: { width: 1280, height: 900 } });
    const desktopNav = desktop.getByRole("group", { name: "Campaign sections" });
    assert.equal(await desktopNav.locator("[data-tracker-more]").isVisible(), false);
    assert.deepEqual(await desktopNav.locator("[data-sub]:visible").evaluateAll(xs => xs.map(n => n.dataset.sub)), [
      "overview","session","encounters","sessions","party","npcs","lore","quests","loot","notes","maps","calendar","sources","handouts"
    ]);
    await desktopNav.getByRole("button", { name: "Notes", exact: true }).click();
    assert.equal(await desktop.locator('#subBody textarea[data-field="notes"]').inputValue(), "Original Winter Watch");
    assert.deepEqual(errors, []);
    console.log("PASS phone Tracker shortcuts, More disclosure, keyboard, rotation without losing edits, campaign switching, deep links, and desktop order.");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

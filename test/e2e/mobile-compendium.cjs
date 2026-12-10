// Build with npm run build, then run node test/e2e/mobile-compendium.cjs.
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
    const url = "http://127.0.0.1:" + server.address().port + "/#compendium";
    browser = await chromium.launch();
    const errors = [];
    async function open(options) {
      const context = await browser.newContext({ ...options, reducedMotion: "reduce", serviceWorkers: "block" });
      await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(url);
      await page.locator("#compendiumResults [data-compendium-result]").first().waitFor();
      return page;
    }

    const mobile = await open(devices["iPhone 13"]);
    const results = mobile.locator("#compendiumResults [data-compendium-result]");
    const count = mobile.locator("#compendiumCount"), query = mobile.locator("#compendiumQuery");
    const filters = mobile.locator("#compendiumForm :is(input,select)");
    const bottom = mobile.locator("#compendiumPhonePages");
    assert.equal(await results.count(), 20);
    assert.match(await count.textContent(), /^Showing 1–20/);
    for (const filter of await filters.all()) await size(filter);
    await size(results.first());
    assert.equal(await bottom.getByRole("button", { name: "Previous page" }).isDisabled(), true);
    const first = await results.first().textContent();
    await bottom.getByRole("button", { name: "Next page" }).tap();
    assert.match(await count.textContent(), /^Showing 21–40/);
    assert.equal(await count.evaluate(el => document.activeElement === el), true);
    assert.notEqual(await results.first().textContent(), first);
    assert.ok((await count.boundingBox()).y < 250, "pager moves the viewport back to the results");
    await bottom.getByRole("button", { name: "Previous page" }).focus();
    await mobile.keyboard.press("Enter");
    assert.equal(await results.first().textContent(), first);

    // Search the whole catalog independently of page boundaries and do not scroll or blur while typing.
    await mobile.locator("#compendiumType").selectOption("Spell");
    await query.fill("fireb");
    const fireball = mobile.getByRole("button", { name: /Fireball.*Spell/ }).first();
    await fireball.waitFor();
    assert.equal(await query.evaluate(el => document.activeElement === el), true);
    assert.equal(await bottom.isVisible(), false);
    await mobile.setViewportSize({ width: 320, height: 690 });
    await noHorizontalOverflow(mobile);
    await fireball.tap();
    const reference = mobile.locator("#characterReference[open]");
    const rules = reference.getByRole("tab", { name: "Rules" });
    assert.equal(await rules.getAttribute("aria-selected"), "true", "spells open on Rules by default");
    await size(rules);
    const overview = reference.getByRole("tab", { name: "Overview" });
    await overview.tap();
    assert.equal(await overview.getAttribute("aria-selected"), "true");
    await rules.tap();
    assert.equal(await reference.getByText("Casting time").isVisible(), true);
    assert.equal(await reference.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await reference.getByRole("button", { name: "Close" }).tap();
    await mobile.waitForFunction(() => document.activeElement.matches("[data-compendium-result]"));

    // Rotate while staying on the same page and with the same controls/text.
    await mobile.setViewportSize({ width: 844, height: 390 });
    assert.equal(await query.inputValue(), "fireb");
    await fireball.tap();
    assert.equal(await reference.evaluate(el => Math.abs(el.clientWidth - innerWidth) <= 1), true);
    await size(reference.getByRole("button", { name: "Close" }));
    await mobile.keyboard.press("Escape");
    assert.equal(await reference.isVisible(), false);
    await query.fill("");
    await mobile.waitForFunction(() => /^Showing 1–20/.test(document.getElementById("compendiumCount").textContent));
    await noHorizontalOverflow(mobile);
    assert.equal(await bottom.isVisible(), true);

    // An edition-locked campaign keeps its restrictions on the phone. Tasha-only Rune Knight stays excluded.
    await mobile.evaluate(() => {
      const campaign = { ...blankCampaign(), sourceRules: { edition: "2014", books: [], homebrew: false, strict: true } };
      Store.save(campaign);
      activeId = campaign.id;
    });
    await mobile.locator("#compendiumType").selectOption("Subclass");
    await query.fill("Rune Knight");
    await mobile.waitForFunction(() => document.getElementById("compendiumCount").textContent.startsWith("0 matches"));
    assert.equal(await mobile.locator("#compendiumEdition").isDisabled(), true);
    assert.equal(await mobile.locator("#compendiumEdition").inputValue(), "2014");
    assert.equal(await results.count(), 0);

    const desktop = await open({ viewport: { width: 1280, height: 900 } });
    assert.equal(await desktop.locator("#compendiumResults [data-compendium-result]").count(), 60);
    assert.equal(await desktop.locator("#compendiumPhonePages").isVisible(), false);
    await desktop.getByRole("button", { name: "Next page" }).click();
    assert.match(await desktop.locator("#compendiumCount").textContent(), /^Showing 61–120/);
    assert.deepEqual(errors, []);
    console.log("PASS mobile Compendium paging, filter and reference touch targets, keyboard focus, rotation, campaign filtering, and desktop control.");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Phone DM Settings through the signed-in entry point, with local fake accounts and database.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../..");
const port = Number(process.env.DMF_MOBILE_DM_PORT || 8914);
const url = `http://localhost:${port}/`;
(async () => {
  require("esbuild").buildSync({ absWorkingDir: root, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-mobile-dm-settings.js", logLevel: "warning" });
  const server = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-mobile-dm-settings.js", String(port)], { cwd: root });
  let browser;
  try {
    await new Promise((ok, fail) => {
      const deadline = setTimeout(() => fail(Error("test server did not start")), 10000);
      server.stdout.on("data", text => { if (String(text).includes("running")) { clearTimeout(deadline); ok(); } });
      server.once("exit", code => { clearTimeout(deadline); fail(Error(`test server exited ${code}`)); });
    });
    browser = await chromium.launch(process.env.DMF_CHROMIUM ? { executablePath: process.env.DMF_CHROMIUM } : {});
    const errors = [];
    const newUser = async (tag) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
      const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
      await p.goto(url);
      await p.click("#ruHomeSignIn");
      await p.getByText("New here? Create an account").click();
      await p.locator("#gName").fill(tag);
      await p.locator("#gEmail").fill(tag + "@example.com");
      await p.locator("#gPass").fill("test123456");
      await p.locator("#gateForm button[type=submit]").click();
      return p;
    };
    const dm = await newUser("mobile-dm");
    await dm.locator("#dmForm [name=campaignEdition]").selectOption("2024");
    await dm.locator("#dmForm [name=campaignMode]").selectOption("mixed");
    await dm.locator("#dCamp").fill("Phone Campaign");
    await dm.locator("#dmForm button[type=submit]").click();
    await dm.waitForFunction(() => window.Portal?.sourceRules()?.edition === "2024" && Portal.isDM());
    await dm.evaluate(() => { location.hash = "party"; });
    const code = (await dm.locator(".join-code").textContent()).trim();
    await dm.evaluate(() => { location.hash = "dm-settings"; });
    const jumps = dm.getByRole("group", { name: "Jump to DM settings" });
    await jumps.waitFor();
    // CLAUDE.md: no <nav> for new bars; the app's bare nav{} rule would push it right.
    assert.equal(await jumps.evaluate(el => el.tagName + "|" + getComputedStyle(el).marginLeft), "DIV|0px");
    for (const btn of await jumps.getByRole("button").all()) assert((await btn.boundingBox()).height >= 44);
    const jump = async (name, heading) => {
      await jumps.getByRole("button", { name, exact: true }).tap();
      await dm.waitForFunction(text => document.activeElement.textContent === text, heading);
      assert.equal(new URL(dm.url()).hash, "#dm-settings");
    };
    await jump("Campaign rules", "Campaign sourcebooks");
    const sources = dm.locator("#campaignSources");
    const approval = sources.locator('details[data-legacy-species] summary');
    assert((await approval.boundingBox()).height >= 44);
    await approval.tap();
    const species = sources.locator('[name=legacySpecies][value="book-toh_catfolk"]');
    await species.check();
    await jump("New campaign defaults", "Defaults for new campaigns");
    const defaults = dm.locator("#campaignCreationDefaults");
    await defaults.locator('[name=campaignEdition]').selectOption("2014");
    await jump("Gestalt rules", "Gestalt rules");
    await dm.setViewportSize({ width: 844, height: 390 });
    assert(await dm.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert(await species.isChecked(), "rotating and jumping retain unsaved live form");
    assert.equal(await defaults.locator('[name=campaignEdition]').inputValue(), "2014");
    assert.equal(await dm.evaluate(() => Portal.sourceRules().edition), "2024", "draft defaults do not apply live");
    await sources.getByRole("button", { name: "Save campaign rules" }).tap();
    await dm.waitForFunction(() => Portal.sourceRules()?.legacySpecies?.includes("book-toh_catfolk"));
    console.log("PASS DM shortcuts, touch controls, rotation and separate active/default draft state");

    const player = await newUser("mobile-player");
    await player.locator("#jCode").fill(code);
    await player.locator("#joinForm button[type=submit]").tap(); await player.click('#partyPick [data-pick="later"]');
    await player.waitForFunction(() => window.Portal?.sourceRules()?.legacySpecies?.includes("book-toh_catfolk"));
    await player.evaluate(() => { location.hash = "dm-settings"; });
    await player.waitForFunction(() => !document.getElementById("view-dm-settings").classList.contains("active"));
    assert.equal(await player.locator("#dmSettingsMain form").count(), 0);
    assert.deepEqual(errors, []);
    console.log("PASS player receives live rules but cannot open DM-only controls");
  } finally { await browser?.close(); server.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

// Signed-in phone routes and rotation, against the real API and the fake Identity/PGlite fixture.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const ROOT = path.join(__dirname, "../..");
const PORT = Number(process.env.DMF_MOBILE_RESUME_PORT) || 8808;
const URL = "http://localhost:" + PORT + "/";
const AB = ["str", "dex", "con", "int", "wis", "cha"];
const gestalt = (id, variant = "balanced") => ({
  id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: 5, race: "Dwarf", bg: "Acolyte", align: "Lawful good",
  classTracks: [["A", "Cleric", "Life Domain"], ["B", "Paladin", "Oath of Devotion"]].map(([t, cls, s]) => ({ id: t, classes: [{ classId: cls, level: 5, subclassId: `2024|phb-2024|${cls}|${s}` }] })),
  gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
  gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), wis: 2, cha: 1 } },
    saves: ["wis", "cha"], skills: variant === "heroic" ? ["Medicine", "Persuasion", "Athletics", "Insight"] : ["Medicine", "Persuasion", "Athletics"], hp: { method: "fixed" } },
});
const pcFixture = gestalt("pc-mobile-gestalt");
const baseline = process.env.DMF_MOBILE_RESUME_BASELINE === "1";

(async () => {
  require("esbuild").buildSync({
    absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm",
    alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-mobile-resume.js",
  });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-mobile-resume.js", String(PORT)], { cwd: ROOT });
  let browser;
  try {
    await new Promise((resolve, reject) => {
      srv.stdout.on("data", d => { if (/running/.test(String(d))) resolve(); });
      srv.on("exit", c => reject(Error("server exited " + c)));
      setTimeout(() => reject(Error("server didn't start")), 20000).unref();
    });
    browser = await chromium.launch();
    const ctx = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce", serviceWorkers: "block" });
    const page = await ctx.newPage(), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(URL);
    await page.locator("#ruHomeSignIn").tap();
    await page.getByText("New here? Create an account").tap();
    await page.fill("#gName", "Mobile DM");
    await page.fill("#gEmail", "mobile@example.com");
    await page.fill("#gPass", "password123");
    await page.locator("#gateForm button[type=submit]").tap();
    await page.fill("#dCamp", "Mobile Party");
    await page.locator("#dmForm button[type=submit]").tap();
    await page.waitForFunction(() => Portal.cloud && Portal.isDM() && /Characters saved/.test($("#storeBadge").textContent));
    const camp = (await page.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0])).id;
    const records = await page.evaluate(gestalt => [
      pcEnsure(generateCharacter({ cls: "Fighter", race: "Human", level: 2, ed: "2024", name: "First Standard", seed: "mobile-first" })),
      { ...gestalt, name: "Chosen Gestalt" },
    ], pcFixture);
    for (const record of records) {
      const res = await page.request.post(URL + "api/campaigns/" + camp + "/characters", { data: { data: record } });
      assert.equal(res.status(), 201, await res.text());
    }

    await page.goto(URL + "?run=1#roster");
    await page.waitForFunction(() => Portal.cloud && PCS.roster.length === 2);
    const select = async name => {
      const toggle = page.getByRole("button", { name: "Switch character", exact: true });
      if (await toggle.isVisible()) await toggle.tap();
      else {
        const roster = page.locator("#rosterBox");
        if (!await roster.getAttribute("open")) {
          if (!await roster.evaluate(el => el.open)) await roster.locator("summary").tap();
        }
      }
      await page.locator("#rosterList [data-rc]").filter({ hasText: name }).tap();
    };
    const ordered = await page.evaluate(() => PCS.roster.map(c => c.name));
    assert.equal(ordered[1], "Chosen Gestalt", "resume test must select a non-first sheet");
    await select("Chosen Gestalt");
    assert.equal(await page.evaluate(() => rosterCur()?.id), pcFixture.id);
    // Simulate a device with a previously saved local character and a recent campaign sheet selected.
    await page.evaluate(c => {
      const offline = { ...c, id: "pc-device-only", name: "Device only" };
      localStorage.setItem("dmforge.pcs.v1", JSON.stringify({ cur: null, roster: [offline], updated: Date.now() }));
    }, records[0]);
    await page.evaluate(async () => {
      const me = await (await fetch("/api/me")).json();
      localStorage.setItem("dmforge.uploadOffered." + me.campaigns[0].id + "." + me.user.id, "1");
    });
    await page.reload();
    await page.waitForFunction(() => Portal.cloud && PCS.roster.length === 2);
    if (baseline) {
      assert.notEqual(await page.evaluate(() => rosterCur()?.id), pcFixture.id, "production falls off the selected sheet");
      console.log("REPRO: device roster overwrites the selected account character during refresh.");
    } else {
      assert.equal(await page.evaluate(() => rosterCur()?.id), pcFixture.id);
      assert.equal(await page.locator("#rosterMain .gb-sheet").isVisible(), true);
      console.log("PASS a phone refresh restores the exact signed-in Gestalt sheet, not a different character.");
    }

    await select("First Standard");
    const preferred = await page.evaluate(() => rosterCur().id);
    await page.getByRole("tab", { name: "Play", exact: true }).tap();
    const vitalsDisclosure=page.locator('details[data-table-details="vitals"]');
    if(await vitalsDisclosure.count()&&!await vitalsDisclosure.evaluate(el=>el.open)&&!await page.locator("[data-rs=str]").isVisible()){
      await vitalsDisclosure.locator("summary").tap();
    }
    const ability = page.locator("[data-rs=str]");
    const changed = Number(await ability.inputValue()) === 19 ? 18 : 19;
    await ability.fill(String(changed));
    assert.equal(await ability.evaluate(el => document.activeElement === el), true);
    await page.evaluate(() => { window.__rotationStillHere = true; });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => !matchMedia("(max-width:600px)").matches);
    if (baseline) {
      await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
      assert.notEqual(await ability.inputValue(), String(changed));
      console.log("REPRO: rotating across the phone breakpoint discards a change-only score edit without reloading.");
    } else {
      assert.equal(await ability.inputValue(), String(changed));
      assert.equal(await ability.evaluate(el => document.activeElement === el), true);
      await ability.blur();
      await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
      assert.equal(await ability.inputValue(), String(changed));
      assert.equal(await page.evaluate(() => rosterCur().scores.str), changed);
      assert.equal(await page.evaluate(() => window.__rotationStillHere && rosterCur().id), preferred);
      await page.setViewportSize({ width: 390, height: 664 });
      await page.waitForFunction(() => document.body.classList.contains("phone-table"));
      assert.equal(await ability.inputValue(), String(changed));
      console.log("PASS rotation preserves the focused edit, commits it on blur, and keeps the same page and character.");

      await page.getByRole("tab", { name: "More", exact: true }).tap();
      const notes = page.locator('details[data-table-details="notes"]');
      await notes.locator("summary").tap();
      assert.equal(await notes.evaluate(el => el.open), true);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
      await page.setViewportSize({ width: 390, height: 664 });
      await page.waitForFunction(() => document.body.classList.contains("phone-table"));
      assert.equal(await page.getByRole("tab", { name: "More", exact: true }).getAttribute("aria-selected"), "true");
      assert.equal(await notes.evaluate(el => el.open), true);
      console.log("PASS rotating back restores the selected tab and expanded section.");
    }

    // Older mobile bookmarks use #character. Use no local sheets to force the empty pre-hydration render.
    await select("Chosen Gestalt");
    await page.evaluate(() => localStorage.removeItem("dmforge.pcs.v1"));
    await page.goto(URL + "?run=2#character");
    await page.waitForFunction(() => Portal.cloud && PCS.roster.length === 2);
    assert.equal(await page.locator("#forgeBox").evaluate(el => el.open), baseline, "a resumed roster must not be covered by the automatically opened Forge");
    if (!baseline) assert.equal(await page.locator("#rosterMain .gb-sheet").isVisible(), true);
    console.log(baseline ? "REPRO: the legacy phone route opens Forge before hydration and then keeps the Gestalt sheet covered." : "PASS older mobile sheet links resume the saved sheet without opening Forge over it.");
    if (!baseline) {
      const endpoint = URL + "api/campaigns/" + camp + "/characters";
      const savedIds = async () => (await (await page.request.get(endpoint)).json()).characters.map(c => c.id);
      await page.getByRole("tab", { name: "More", exact: true }).tap();
      const remove = page.locator("#sheet-panel-more").getByRole("button", { name: "Delete character", exact: true });
      await remove.tap();
      assert.match(await page.locator("#modalMsg").textContent(), /Chosen Gestalt/);
      await page.locator("#modalNo").tap();
      assert.ok((await savedIds()).includes(pcFixture.id));
      await remove.tap();
      await page.locator("#modalYes").tap();
      await page.waitForFunction(() => !PCS.roster.some(c => c.id === "pc-mobile-gestalt") && /Characters saved/.test($("#storeBadge").textContent));
      assert.deepEqual(await savedIds(), [preferred]);
      await page.reload();
      await page.waitForFunction(id => Portal.cloud && PCS.roster.length === 1 && rosterCur()?.id === id, preferred);
      console.log("PASS confirmed mobile deletion is saved to the account and leaves the other character intact.");
    }
    assert.deepEqual(errs, []);
  } finally {
    await browser?.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });

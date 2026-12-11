// Focused personal sheet layout coverage. Build first, then run with node.
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve, extname } = require("node:path");
const { chromium, devices } = require("playwright");
const root = resolve(__dirname, "../../public");
const type = { ".css": "text/css", ".js": "application/javascript", ".json": "application/json", ".html": "text/html" };
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  const file = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  try {
    if (!file.startsWith(root + "/")) throw new Error("outside public");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": type[extname(file)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/#character";
  const browser = await chromium.launch();
  const errors = [];
  try {
    const desktop = await browser.newContext({ viewport: { width: 1350, height: 900 }, serviceWorkers: "block" });
    const phone = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
    const fakePortal = require("esbuild").buildSync({ absWorkingDir: resolve(__dirname, "../.."), entryPoints: ["src/portal.js"],
      bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, write: false }).outputFiles[0].text;
    const me = { id: "layout-user", name: "Layout User", email: "layout@example.test" };
    async function configureAccount(context, privateMode = false) {
      await context.route("**/portal.js", r => r.fulfill({contentType:"text/javascript", body:fakePortal}));
      const writes = [];
      await context.route("**/api/**", r => {
        const u = new URL(r.request().url());
        if (r.request().method() !== "GET") writes.push(u.pathname);
        return r.fulfill({json:u.pathname === "/api/me" ? {user:me,campaigns:[]} : {docs:[],deleted:[]}});
      });
      await context.addInitScript(({ user, privateMode }) => {
        localStorage.setItem("fakeUser", JSON.stringify(user));
        localStorage.setItem((privateMode ? "dmforge.privateCharacters." : "dmforge.setupLater.") + user.id, "1");
      }, {user:me,privateMode});
      return writes;
    }
    await configureAccount(desktop);
    async function open(context) {
      await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      page.on("pageerror", err => errors.push(err.message));
      await page.goto(url);
      await page.waitForFunction(() => typeof renderRosterTab === "function");
      return page;
    }
    async function seed(page) {
      await page.evaluate(() => {
        const standard = pcEnsure(generateCharacter({ cls: "Fighter", race: "Human", bg: "Soldier", level: 2, ed: "2024", name: "Standard Layout Test", seed: "layout" }));
        const gestalt = {
          id: "layout-gestalt", name: "Gestalt Layout Test", ed: "2024", ruleset: "gestalt", rulesVersion: 1,
          gestaltVariant: "balanced", characterLevel: 6, race: "Dwarf", bg: "Acolyte", align: "True neutral",
          classTracks: [
            { id: "A", classes: [{ classId: "Cleric", level: 6, subclassId: "2024|phb-2024|Cleric|Life Domain" }] },
            { id: "B", classes: [{ classId: "Paladin", level: 6, subclassId: "2024|phb-2024|Paladin|Oath of Devotion" }] },
          ],
          gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
          gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 },
            bonus: { str: 0, dex: 0, con: 0, int: 0, wis: 2, cha: 1 } }, saves: ["wis", "cha"],
            skills: ["Medicine", "Persuasion", "Athletics"], hp: { method: "fixed" } },
        };
        const error = CharacterProgression.gestaltRecordError(gestalt);
        if (error) throw new Error(error);
        PCS.roster = [standard, gestalt]; currentPC = null; RC.id = standard.id;
        forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab();
      });
    }
    const page = await open(desktop);
    await page.waitForFunction(() => window.Portal?.signedIn?.() && document.querySelector("#acctBtn") && !document.documentElement.classList.contains("gate-wait"));
    await seed(page);
    const appearance = page.getByRole("dialog", { name: "Appearance & Layout" });
    const editor = appearance.locator("[data-sheet-layout-editor]");
    const accountButton = page.locator("#acctBtn");
    const openLayout = async () => {
      await accountButton.click();
      await page.locator("#gate.open").getByRole("button", {name:"Appearance & Layout"}).click();
    };
    const resize = appearance.getByRole("button", { name: "Resize directly on sheet" });
    const closeLayout = async () => {
      await appearance.getByRole("button", {name:"Back to Account"}).click();
      await page.locator("#gate.open").getByRole("button", {name:"Close",exact:true}).click();
    };
    const done = page.getByRole("button", { name: "Done resizing" });
    const standardBox = page.locator("#sec-magic-items"), gestaltBox = page.locator("#sec-gbgear");
    const editorRow = key => editor.locator(`[data-layout-panel="${key}"]`);
    const char = pg => pg.evaluate(() => JSON.stringify(rosterCur()));
    assert.equal(await page.locator("#rosterMain [data-sheet-layout-editor]").count(), 0, "the sheet has no inline editor");
    await page.locator("#acctBtn").click();
    const gate = page.locator("#gate");
    const appearanceEntry = gate.getByRole("button", { name: "Appearance & Layout" });
    await appearanceEntry.click();
    assert.equal(await editor.getAttribute("data-sheet-layout-editor"), "standard");
    await appearance.getByRole("button", { name: "Back to Account" }).click();
    await appearanceEntry.waitFor();
    assert.equal(await appearanceEntry.evaluate(el => el === document.activeElement), true);
    await gate.getByRole("button", { name: "Close", exact: true }).click();
    assert.equal(await page.getByRole("button", {name:"Customize layout"}).count(), 0);
    await openLayout();
    await resize.click();
    assert.equal(await appearance.isVisible(), false);
    assert.equal(await done.isVisible(), true);
    console.log("PASS signed-in Account is the only settings entry, with focus return and direct resizing");
    const standardBefore = await char(page), full = (await standardBox.boundingBox()).width;
    const oldOrder = await page.locator(".sheet-boxes > [data-box]").evaluateAll(els => els.map(e => e.dataset.box));
    const defaultHalf = page.locator('.sheet-boxes > [data-box].box-half').first();
    const halfBefore = (await defaultHalf.boundingBox()).width;
    const width = editorRow("magic-items").locator("[data-layout-width]");
    const grip = standardBox.getByRole("slider", { name: "Resize Magic Item Abilities panel" });
    await grip.scrollIntoViewIfNeeded();
    const origin = await grip.boundingBox();
    const center = { x: origin.x + origin.width / 2, y: origin.y + origin.height / 2 };
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x - full * 5 / 12, center.y, { steps: 5 });
    assert.equal(await standardBox.getAttribute("data-custom-width"), "7");
    assert.ok((await standardBox.boundingBox()).width < full * .63, "the card resizes before mouseup");
    assert.equal(await page.evaluate(() => localStorage.getItem("dmforge.sheetWidths.v1")), null, "a drag preview does not commit preferences");
    await page.mouse.up();
    assert.equal(await standardBox.locator(".sheet-section-width").inputValue(), "span-7");
    assert.equal(await grip.getAttribute("aria-valuenow"), "58");
    await grip.press("ArrowRight");
    assert.equal(await standardBox.locator(".sheet-section-width").inputValue(), "span-8");
    assert.ok((await standardBox.boundingBox()).width > full * .63);
    const newGrip = await grip.boundingBox();
    await page.mouse.move(newGrip.x + newGrip.width / 2, newGrip.y + newGrip.height / 2);
    await page.mouse.down();
    await page.mouse.move(newGrip.x + newGrip.width / 2 - full / 4, newGrip.y + newGrip.height / 2, { steps: 3 });
    assert.equal(await standardBox.getAttribute("data-custom-width"), "5");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.equal(await standardBox.getAttribute("data-custom-width"), "8");
    assert.equal(await standardBox.locator(".sheet-section-width").inputValue(), "span-8");
    await done.click();
    assert.equal(await grip.isVisible(), false);
    await page.reload();
    await openLayout();
    assert.equal(await width.inputValue(), "span-8");
    assert.equal(await standardBox.locator(".sheet-section-width").inputValue(), "span-8");
    assert.equal(await char(page), standardBefore);
    console.log("PASS actual pointer drag, live preview, keyboard resize, cancel and custom width persistence");
    await width.selectOption("quarter");
    assert.ok((await standardBox.boundingBox()).width < full * .3);
    await width.selectOption("three-quarters");
    assert.ok((await standardBox.boundingBox()).width > full * .68);
    assert.ok((await standardBox.boundingBox()).width < full * .78);
    await width.selectOption("full");
    assert.ok(Math.abs((await standardBox.boundingBox()).width - full) < 2);
    await editorRow("magic-items").locator("[data-layout-width]").selectOption("half");
    assert.ok((await standardBox.boundingBox()).width < full * .6);
    assert.equal(await standardBox.locator(".sheet-section-width").inputValue(), "half", "quick width and editor agree");
    await editorRow("magic-items").locator("[data-layout-move=up]").press("Enter");
    assert.equal(await page.locator(".sheet-boxes > [data-box]").evaluateAll(els => els.map(e => e.dataset.box).indexOf("magic-items")), oldOrder.indexOf("magic-items") - 1);
    await editorRow("magic-items").locator("[data-layout-visible]").press("Enter");
    assert.equal(await standardBox.isVisible(), false);
    assert.equal(await page.locator('[data-jump="magic-items"]').isVisible(), false);
    assert.match(await editorRow("magic-items").locator("[data-layout-visible]").getAttribute("aria-label"), /^Show /);
    assert.equal(await char(page), standardBefore);
    await closeLayout();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("tab", { name: "Gear" }).click();
    assert.equal(await appearance.isVisible(), false);
    assert.equal(await page.locator("[data-layout-resize]").count(), 0);
    assert.equal(await page.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    await page.setViewportSize({ width: 1350, height: 900 });
    await accountButton.waitFor();
    assert.equal(await standardBox.isVisible(), false);
    await page.reload();
    await accountButton.waitFor();
    assert.equal(await standardBox.isVisible(), false);
    await openLayout();
    assert.equal(await editorRow("magic-items").locator("[data-layout-width]").inputValue(), "half");
    await editorRow("magic-items").locator("[data-layout-visible]").click();
    assert.equal(await standardBox.isVisible(), true);
    await editor.locator("[data-layout-reset]").click();
    assert.equal(await standardBox.getAttribute("data-section-width"), null);
    assert.ok(Math.abs((await standardBox.boundingBox()).width - full) < 2);
    assert.ok(Math.abs((await defaultHalf.boundingBox()).width - halfBefore) < 2);
    assert.deepEqual(await page.locator(".sheet-boxes > [data-box]").evaluateAll(els => els.map(e => e.dataset.box)), oldOrder);
    assert.equal(await char(page), standardBefore);
    console.log("PASS Standard reorder, widths, visibility, reload, keyboard and reset without saving character changes");

    await closeLayout();
    await page.locator('#rosterList [data-rc="layout-gestalt"]').click();
    await openLayout();
    assert.equal(await editor.getAttribute("data-sheet-layout-editor"), "gestalt");
    const gestaltBefore = await char(page), gestaltFull = (await gestaltBox.boundingBox()).width;
    const originalIndex = await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el));
    await editorRow("gbgear").locator("[data-layout-move=up]").click();
    assert.equal(await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el)), originalIndex - 1);
    await editorRow("gbgear").locator("[data-layout-width]").selectOption("half");
    assert.equal(await gestaltBox.getAttribute("data-section-width"), "half");
    assert.ok((await gestaltBox.boundingBox()).width < gestaltFull * .6);
    await resize.click();
    const gestaltGrip = gestaltBox.getByRole("slider", { name: "Resize Equipment panel" });
    await gestaltGrip.press("ArrowRight");
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), "7");
    assert.ok((await gestaltBox.boundingBox()).width > gestaltFull * .55);
    await done.click();
    await openLayout();
    await editorRow("gbgear").locator("[data-layout-visible]").click();
    assert.equal(await gestaltBox.isVisible(), false);
    assert.equal(await page.locator('[data-jump="gbgear"]').isVisible(), false);
    assert.equal(await page.locator("#sec-gbcombat").isVisible(), true, "keep Gestalt vitals");
    assert.equal(await char(page), gestaltBefore);

    // A wide-sheet preference may not remove the corresponding phone control.
    await closeLayout();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("tab", { name: "Gear" }).click();
    assert.equal(await appearance.isVisible(), false);
    assert.equal(await page.locator("[data-layout-resize]").count(), 0);
    assert.equal(await page.locator("#sheet-panel-gear #sec-gbgear").isVisible(), true);
    const phonePage = await open(phone);
    await phonePage.evaluate(() => { location.hash = "#home"; });
    await phonePage.locator("#view-home.active").waitFor();
    await phonePage.locator("#acctBtn").tap();
    const signedOut = phonePage.locator("#gate.open");
    assert.equal(await signedOut.locator("[data-g=appearance]").count(), 0);
    await signedOut.locator('[data-g="up"]').tap();
    assert.equal(await signedOut.locator("[data-g=appearance]").count(), 0);
    await signedOut.getByRole("button", {name:"Cancel",exact:true}).tap();
    await phonePage.locator('a.ru-feature[href="#roster"]').tap();
    await phonePage.locator("#view-roster.active").waitFor();
    await seed(phonePage);
    await phonePage.getByRole("tab", { name: "Gear" }).tap();
    assert.equal(await phonePage.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    assert.equal(await phonePage.locator("[data-sheet-layout-editor]").count(), 0);
    await page.setViewportSize({ width: 1350, height: 900 });
    await accountButton.waitFor();
    assert.equal(await gestaltBox.isVisible(), false);
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), "7");
    await openLayout();
    await editor.locator("[data-layout-reset]").click();
    assert.equal(await gestaltBox.isVisible(), true);
    assert.ok(Math.abs((await gestaltBox.boundingBox()).width - gestaltFull) < 2);
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), null);
    assert.equal(await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el)), originalIndex);
    assert.equal(await char(page), gestaltBefore);
    console.log("PASS independent Gestalt layout, phone isolation in both modes and restoration on returning to wide view");

    // Exercise the real Account menu with the repository's stand-in Identity and read-only fixture API.
    const account = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
    const writes = await configureAccount(account, true);
    const accountPage = await account.newPage();
    accountPage.on("pageerror", e => errors.push(e.message));
    await accountPage.goto(url.replace(/#character$/, ""));
    await accountPage.waitForFunction(() => window.Portal?.privateMode?.());
    await accountPage.locator("#acctBtn").click();
    const signedEntry = accountPage.locator("#gate [data-g=appearance]");
    await signedEntry.click();
    const signedDialog = accountPage.getByRole("dialog", { name: "Appearance & Layout" });
    assert.equal(await signedDialog.getByRole("heading", { name: "Character Sheet Layout" }).isVisible(), true);
    assert.match(await signedDialog.innerText(), /Open a character sheet on a wider screen to edit its layout/);
    await signedDialog.getByRole("button", { name: "Back to Account" }).click();
    await signedEntry.waitFor();
    assert.equal(await signedEntry.evaluate(el => el === document.activeElement), true);
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    console.log("PASS phone Account pathway, no settings on sign-in or signup, back focus and no account writes");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => server.close());

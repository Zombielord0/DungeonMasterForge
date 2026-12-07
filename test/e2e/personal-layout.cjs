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
    const page = await open(desktop); await seed(page);
    const editor = page.locator("[data-sheet-layout-editor]");
    const standardBox = page.locator("#sec-magic-items"), gestaltBox = page.locator("#sec-gbgear");
    const editorRow = key => editor.locator(`[data-layout-panel="${key}"]`);
    const char = pg => pg.evaluate(() => JSON.stringify(rosterCur()));
    assert.equal(await editor.getAttribute("data-sheet-layout-editor"), "standard");
    await editor.locator("summary").press("Enter");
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
    assert.equal(await width.inputValue(), "", "a drag preview does not commit preferences");
    await page.mouse.up();
    assert.equal(await width.inputValue(), "span-7");
    assert.equal(await grip.getAttribute("aria-valuenow"), "58");
    await grip.press("ArrowRight");
    assert.equal(await width.inputValue(), "span-8");
    assert.ok((await standardBox.boundingBox()).width > full * .63);
    const newGrip = await grip.boundingBox();
    await page.mouse.move(newGrip.x + newGrip.width / 2, newGrip.y + newGrip.height / 2);
    await page.mouse.down();
    await page.mouse.move(newGrip.x + newGrip.width / 2 - full / 4, newGrip.y + newGrip.height / 2, { steps: 3 });
    assert.equal(await standardBox.getAttribute("data-custom-width"), "5");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.equal(await standardBox.getAttribute("data-custom-width"), "8");
    assert.equal(await width.inputValue(), "span-8");
    await page.reload();
    await editor.locator("summary").click();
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
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("tab", { name: "Gear" }).click();
    assert.equal(await editor.count(), 0);
    assert.equal(await page.locator("[data-layout-resize]").count(), 0);
    assert.equal(await page.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    await page.setViewportSize({ width: 1350, height: 900 });
    await editor.waitFor();
    assert.equal(await standardBox.isVisible(), false);
    await page.reload();
    await editor.locator("summary").waitFor();
    assert.equal(await standardBox.isVisible(), false);
    await editor.locator("summary").click();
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

    await page.locator('#rosterList [data-rc="layout-gestalt"]').click();
    await page.locator('[data-sheet-layout-editor="gestalt"]').waitFor();
    await editor.locator("summary").click();
    const gestaltBefore = await char(page), gestaltFull = (await gestaltBox.boundingBox()).width;
    const originalIndex = await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el));
    await editorRow("gbgear").locator("[data-layout-move=up]").click();
    assert.equal(await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el)), originalIndex - 1);
    await editorRow("gbgear").locator("[data-layout-width]").selectOption("half");
    assert.equal(await gestaltBox.getAttribute("data-section-width"), "half");
    assert.ok((await gestaltBox.boundingBox()).width < gestaltFull * .6);
    const gestaltGrip = gestaltBox.getByRole("slider", { name: "Resize Equipment panel" });
    await gestaltGrip.press("ArrowRight");
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), "7");
    assert.ok((await gestaltBox.boundingBox()).width > gestaltFull * .55);
    await editorRow("gbgear").locator("[data-layout-visible]").click();
    assert.equal(await gestaltBox.isVisible(), false);
    assert.equal(await page.locator('[data-jump="gbgear"]').isVisible(), false);
    assert.equal(await page.locator("#sec-gbcombat").isVisible(), true, "keep Gestalt vitals");
    assert.equal(await char(page), gestaltBefore);

    // A wide-sheet preference may not remove the corresponding phone control.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("tab", { name: "Gear" }).click();
    assert.equal(await editor.count(), 0);
    assert.equal(await page.locator("[data-layout-resize]").count(), 0);
    assert.equal(await page.locator("#sheet-panel-gear #sec-gbgear").isVisible(), true);
    const phonePage = await open(phone); await seed(phonePage);
    await phonePage.getByRole("tab", { name: "Gear" }).tap();
    assert.equal(await phonePage.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    assert.equal(await phonePage.locator("[data-sheet-layout-editor]").count(), 0);
    await page.setViewportSize({ width: 1350, height: 900 });
    await editor.waitFor();
    assert.equal(await gestaltBox.isVisible(), false);
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), "7");
    if (await editor.getAttribute("open") == null) await editor.locator("summary").click();
    await editor.locator("[data-layout-reset]").click();
    assert.equal(await gestaltBox.isVisible(), true);
    assert.ok(Math.abs((await gestaltBox.boundingBox()).width - gestaltFull) < 2);
    assert.equal(await gestaltBox.getAttribute("data-custom-width"), null);
    assert.equal(await editorRow("gbgear").evaluate(el => [...el.parentElement.children].indexOf(el)), originalIndex);
    assert.equal(await char(page), gestaltBefore);
    assert.deepEqual(errors, []);
    console.log("PASS independent Gestalt layout, phone isolation in both modes and restoration on returning to wide view");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => server.close());

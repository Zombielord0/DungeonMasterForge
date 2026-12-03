// At-table workflows on a small phone, plus the breakpoint back to the normal sheet.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const PUBLIC = path.resolve(__dirname, "../../public");
const mime = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp" };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = path.join(PUBLIC, url.pathname === "/" ? "index.html" : url.pathname);
  try {
    const body = await fs.readFile(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "text/html" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});

(async () => {
  await new Promise(resolve => server.listen(0, resolve));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce", serviceWorkers: "block" });
    await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await context.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://localhost:" + server.address().port + "/#roster");
    await page.waitForFunction(() => typeof renderRosterMain === "function");
    const install = page.locator("#installBtn");
    const installHelp = page.getByRole("dialog", { name: "Install the Forge" });
    assert.equal(await install.isVisible(), true, "the compact iPhone toolbar offers installation without a browser prompt");
    await install.tap();
    assert.equal(await installHelp.isVisible(), true);
    assert.match(await installHelp.innerText(), /Share[\s\S]*Add to Home Screen[\s\S]*Open as Web App/);
    await installHelp.getByRole("button", { name: "Done" }).tap();
    assert.equal(await installHelp.isVisible(), false);
    assert.equal(await install.evaluate(el => el === document.activeElement), true);
    const installed = await context.newPage();
    await installed.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await installed.goto(page.url());
    await installed.waitForFunction(() => typeof renderRosterMain === "function");
    assert.equal(await installed.locator("#installBtn").isVisible(), false, "an installed iPhone launch hides the help button");
    await installed.close();
    console.log("PASS iPhone installation steps in the compact toolbar and suppression in standalone mode");
    assert.equal(await page.locator("#impCharBtn").isVisible(), true, "first-time character tools are available");
    const fixture = await fs.readFile(path.join(__dirname, "fixtures/companion-zook.json"), "utf8");
    await page.evaluate(text => {
      const imported = compImport(JSON.parse(text), "2014"), { c } = importBuild(imported);
      c.hbPending = imported.homebrew;
      if (!c.prepared.some(p => p.n === "Cure Wounds")) c.prepared.push({ n: "Cure Wounds", l: 1, ed: "2014" });
      c.hpCur = 2; c.hpTemp = 3; c.used = {}; c.conc = { spell: "Hunter’s Mark" };
      const fighter = pcEnsure(generateCharacter({ cls: "Fighter", race: "Human", bg: "Soldier", level: 2, ed: "2024", name: "Bera Test", seed: "phone-bera" }));
      PCS.roster = [c, fighter];
      RC.id = c.id; pcPersist(); renderRosterTab();
    }, fixture);
    const tab = name => page.getByRole("tab", { name, exact: true });
    const switcher = page.getByRole("button", { name: "Switch character", exact: true });
    const activeTab = () => page.getByRole("tab", { selected: true }).textContent();
    assert.equal(await activeTab(), "Play");
    for (const name of ["Play", "Spells", "Skills", "Gear", "More"]) {
      await tab(name).tap();
      const size = await page.evaluate(() => ({
        page: document.documentElement.scrollHeight, viewport: innerHeight,
        horizontal: document.documentElement.scrollWidth - innerWidth,
        targets: [...document.querySelectorAll("#sheetTableTabs button")].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44),
      }));
      assert.equal(size.horizontal, 0, name + " must fit the phone width");
      assert.ok(size.targets, "tabs have 44px touch targets");
      if (name !== "Gear") assert.ok(size.page / size.viewport <= 1.7, name + " height is " + size.page + " for viewport " + size.viewport);
      console.log("PASS " + name + " fits the width at " + size.page + " / " + size.viewport + " px including navigation");
    }
    await tab("Gear").tap();
    assert.equal(await page.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    await page.evaluate(() => scrollTo(0, 700));
    await page.waitForFunction(() => scrollY > 400 && $(".mobile-sheet-quick").getBoundingClientRect().bottom < innerHeight / 2);
    assert.equal(await page.locator("[data-quick-vital=hpTemp]").textContent(), "3");
    assert.equal(await page.locator("#sheet-panel-play").isVisible(), false);

    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.equal(await page.locator("[data-quick-hp]").inputValue(), "1");
    assert.equal(await page.evaluate(() => rosterCur().concCheck), 10);
    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 0 && rosterCur().conds.unconscious));
    await page.getByRole("button", { name: "Increase current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 1 && !rosterCur().conds.unconscious));
    await page.locator('.mobile-sheet-quick [data-jump="conditions"]').tap();
    assert.equal(await activeTab(), "Play");
    assert.equal(await page.locator("#sec-conditions").isVisible(), true);
    console.log("PASS the strip stays visible, adjusts HP through 0, and reveals the condition controls");

    await page.locator(".table-play-actions [data-roll=init]").tap();
    assert.ok(await page.evaluate(() => /Initiative/.test(rosterCur().rollLog[0].label)));
    const rolls = page.locator("#rollDock [data-rdtoggle]");
    const hpPlus = page.getByRole("button", { name: "Increase current HP" });
    await page.evaluate(() => scrollTo(0, 0));
    await rolls.tap();
    assert.equal(await rolls.getAttribute("aria-expanded"), "true");
    await page.evaluate(() => { $("#turnBar").hidden = false; scrollTo(0, 170); });
    await page.waitForFunction(() => scrollY >= 170 && document.documentElement.classList.contains("hdr-away"));
    const overlap = await hpPlus.evaluate(button => {
      const hp = button.getBoundingClientRect(), dock = document.getElementById("rollDock").getBoundingClientRect();
      const left = Math.max(hp.left, dock.left), right = Math.min(hp.right, dock.right);
      const top = Math.max(hp.top, dock.top), bottom = Math.min(hp.bottom, dock.bottom);
      if (left >= right || top >= bottom) return null;
      const x = (left + right) / 2, y = (top + bottom) / 2;
      return { x, y, hpTakesTap: button.contains(document.elementFromPoint(x, y)) };
    });
    assert.ok(overlap, "the open Rolls panel scrolls under the HP button's area");
    assert.ok(overlap.hpTakesTap, "the sticky HP button stays in front of Rolls");
    const beforeHP = Number(await page.locator("[data-quick-hp]").inputValue());
    await page.touchscreen.tap(overlap.x, overlap.y);
    assert.equal(Number(await page.locator("[data-quick-hp]").inputValue()), beforeHP + 1);
    await page.evaluate(() => { $("#turnBar").hidden = true; scrollTo(0, 0); });
    await rolls.tap();
    console.log("PASS the sticky HP controls stay tappable over the open Rolls panel");
    await page.locator('#sec-attacks [data-roll^="atk:"]').first().tap();
    assert.ok(await page.evaluate(() => /attack/.test(rosterCur().rollLog[0].label)));
    await tab("Skills").tap();
    assert.ok(await page.locator("[data-table-passive]").isVisible());
    await page.locator('#sheet-panel-skills [data-roll^="skill:"]').first().tap();
    assert.equal(await page.evaluate(() => rosterCur().rollLog[0].label), "Acrobatics");
    await tab("Spells").tap();
    await page.locator('[data-spell="2014|Cure Wounds"]').tap();
    await page.locator("#actModal [data-castgo]").tap();
    assert.equal(await page.evaluate(() => rosterCur().used.slot1), 1);
    const closeCast = page.locator("#actModal.open [data-actclose]");
    if (await closeCast.count()) await closeCast.last().tap();
    assert.equal(await activeTab(), "Spells");
    console.log("PASS initiative, attack and skill rolls work and casting consumes the selected slot");

    await switcher.tap();
    assert.equal(await page.locator("#impCharBtn").isVisible(), true);
    assert.equal(await page.locator("#forgeBox > summary").isVisible(), true);
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    assert.equal(await activeTab(), "Play");
    await page.locator('[data-act="Action Surge"]').tap();
    assert.equal(await page.evaluate(() => rosterCur().used.surge), 1);
    await tab("Spells").tap();
    await page.getByText("This character has no spells.").waitFor();
    await tab("Gear").tap();
    await switcher.tap();
    await page.getByRole("button", { name: /Zook Hornraven/ }).tap();
    assert.equal(await activeTab(), "Spells");
    await page.reload();
    await tab("Spells").waitFor();
    assert.equal(await activeTab(), "Spells");
    await switcher.tap();
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    assert.equal(await activeTab(), "Gear");
    await tab("Gear").focus();
    await tab("Gear").press("ArrowRight");
    assert.equal(await activeTab(), "More");
    await page.locator('details[data-table-details="setup"] > summary').tap();
    await page.locator("[data-lvup]").waitFor();
    const menu = page.getByRole("button", { name: "Forge tools menu" });
    await menu.tap();
    await page.locator("#fside").getByRole("link", { name: "Characters" }).waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await menu.evaluate(b => document.activeElement === b), true);
    await menu.tap();
    await page.locator("#sideQ").fill("Cure Wounds");
    await page.locator("#sideResults [data-side-hit]").filter({ hasText: "Zook Hornraven" }).first().tap();
    await page.waitForFunction(() => $("#sheet-tab-spells").getAttribute("aria-selected") === "true" &&
      $("#sheet-panel-spells .side-flash")?.textContent.includes("Cure Wounds"));
    await switcher.tap();
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    console.log("PASS ability uses, the switcher, keyboard tabs, app navigation and per-character tab restoration");

    await page.setViewportSize({ width: 601, height: 820 });
    await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
    assert.equal(await page.locator("[data-rf=name]").isVisible(), true);
    assert.equal(await page.locator(".sheet-boxes").isVisible(), true);
    assert.equal(await page.locator("#rollDock").evaluate(dock => getComputedStyle(dock).position), "fixed");
    const cdp = await context.newCDPSession(page);
    for (const width of [600, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
      await tab("More").waitFor();
      assert.equal(await activeTab(), "More");
      await tab("Play").tap();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await tab("More").tap();
    }
    assert.deepEqual(errors, []);
    console.log("PASS the 600px breakpoint, 320px width, and laptop rendering at 601px");
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });

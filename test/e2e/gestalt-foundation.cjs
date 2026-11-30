const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const record = require("./fixtures/gestalt-fighter-wizard.json");

const root = path.join(__dirname, "..", "..");
const port = "8888";
const url = `http://localhost:${port}/`;
const bundle = ".dev/portal-gestalt.js";

async function signUp(page, name) {
  await page.goto(url);
  await page.locator("#gate.open").getByText("New here? Create an account").click();
  await page.fill("#gName", name);
  await page.fill("#gEmail", `${name.toLowerCase()}@example.com`);
  await page.fill("#gPass", "password123");
  await page.click("#gateForm button[type=submit]");
}

const cloudReady = page => page.waitForFunction(() =>
  window.Portal?.cloud && document.querySelector("#storeBadge")?.textContent.includes("Shared with campaign"));

async function run() {
  buildSync({
    absWorkingDir: root, entryPoints: ["src/portal.js"], bundle: true, format: "esm",
    alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: bundle, logLevel: "warning",
  });
  const server = spawn(process.execPath, ["test/e2e/server.mjs", bundle, port], {
    cwd: root, stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, DMFORGE_GESTALT_FOUNDATION: "1" },
  });
  let browser;
  try {
    const [output] = await once(server.stdout, "data", { signal: AbortSignal.timeout(20_000) });
    assert.match(output.toString(), /Forge test copy running/);
    browser = await chromium.launch();
    const errors = [];
    const open = async () => {
      const context = await browser.newContext({ serviceWorkers: "block" });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      return page;
    };

    const local = await open();
    await local.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await local.goto(url + "#roster");
    await local.waitForFunction(() => typeof keepPC === "function" && document.querySelector("#view-roster.active"));
    await local.evaluate(data => {
      currentPC = data;
      keepPC();
    }, record);
    await local.reload();
    await local.locator(`[data-rc="${record.id}"]`).click();
    assert.match(await local.locator("#rosterMain").innerText(), /Gestalt · Lv 5 Fighter \/ Wizard/);
    assert.equal(await local.locator("#rosterMain [data-lvup]").count(), 0);
    assert.equal(await local.locator("#rosterMain [data-gbedit]").count(), 0); // a Phase 1 record has no build to change
    assert.deepEqual(await local.evaluate(id => PCS.roster.find(c => c.id === id), record.id), record);

    await local.evaluate(data => {
      currentPC = { ...data, id: "invalid-gestalt", characterLevel: 10 };
      keepPC();
      currentPC = null;
    }, record);
    assert.equal(await local.evaluate(() => PCS.roster.some(c => c.id === "invalid-gestalt")), false);
    await local.evaluate(() => {
      currentPC = generateCharacter({
        seed: "gestalt-compatibility", name: "Mira", ed: "2014", race: "Human",
        cls: "Fighter", level: 2, multi: [{ cls: "Rogue", lv: 3, subclass: "Thief" }],
      });
      keepPC();
    });
    await local.locator("#rosterList button", { hasText: "Mira" }).click();
    assert.deepEqual(await local.evaluate(() => {
      const c = rosterCur();
      return [c.ed, totalLv(c), clsLv(c, "Fighter"), clsLv(c, "Rogue"), c.ruleset];
    }), ["2014", 5, 2, 3, undefined]);
    assert.deepEqual(await local.evaluate(id => PCS.roster.find(c => c.id === id), record.id), record);
    console.log("PASS offline save, reload, validation, and standard multiclass coexistence");
    await local.context().close();

    const dm = await open();
    await signUp(dm, "Keeper");
    await dm.fill("#dCamp", "Gestalt Foundation");
    await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => window.Portal?.cloud && Portal.isDM());
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);

    const player = await open();
    // This test server accepts Gestalt saves (DMFORGE_GESTALT_FOUNDATION), so lift the browser's "not in campaigns yet" guard.
    await player.addInitScript(() => localStorage.setItem("dmforge.gestaltCampaign", "1"));
    await signUp(player, "Aldric");
    await player.fill("#jCode", code);
    await player.fill("#jName", "Aldric");
    await player.click("#joinForm button[type=submit]");
    await cloudReady(player);
    const [saved] = await Promise.all([
      player.waitForResponse(response => response.request().method() === "POST" &&
        new URL(response.url()).pathname.endsWith("/characters")),
      player.evaluate(data => {
        currentPC = data;
        keepPC();
      }, record),
    ]);
    assert.equal(saved.status(), 201);
    assert.deepEqual((await saved.json()).data, record);
    await player.reload();
    await player.waitForFunction(id => PCS.roster.some(c => c.id === id), record.id);
    assert.deepEqual(await player.evaluate(id => PCS.roster.find(c => c.id === id), record.id), record);

    await dm.bringToFront();
    await dm.waitForFunction(id => PCS.roster.some(c => c.id === id), record.id);
    assert.deepEqual(await dm.evaluate(id => PCS.roster.find(c => c.id === id), record.id), record);
    await dm.goto(url + "#party");
    await dm.locator(`#partyCards [data-open="${record.id}"]`).click();
    assert.match(await dm.locator("#rosterMain").innerText(), /Gestalt · Lv 5 Fighter \/ Wizard/);
    assert.equal(await dm.locator("#rosterMain [data-lvup]").count(), 0);
    console.log("PASS signed-in player save and reload, DM sync, and read-only presentation");

    // Phase 7 (7.16): a full Gestalt sheet opens for its player and for the DM, with the same sections
    const built = {
      id: "pc-gestalt-brann", name: "Brann", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 6,
      race: "Dwarf", bg: "Acolyte", align: "Lawful good",
      classTracks: [["A", "Cleric", "Life Domain"], ["B", "Paladin", "Oath of Devotion"]].map(([id, classId, s]) => ({ id, classes: [{ classId, level: 6, subclassId: `2024|phb-2024|${classId}|${s}` }] })),
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "point-buy-32", base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { str: 0, dex: 0, con: 0, int: 0, wis: 2, cha: 1 } },
        saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"], hp: { method: "fixed" } },
    };
    await player.bringToFront();
    const [savedBuilt] = await Promise.all([
      player.waitForResponse(response => response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/characters")),
      player.evaluate(data => { currentPC = data; keepPC(); }, built),
    ]);
    assert.equal(savedBuilt.status(), 201);
    const sheetParts = page => page.evaluate(() => {
      const t = s => document.querySelector(`#rosterMain ${s}`)?.textContent.replace(/\s+/g, " ").trim() || "";
      return [t("[data-gbhead]"), t("[data-gbresgroup=shared] li"), !!document.querySelector("#rosterMain [data-gbsubfeatures=B]"), !!document.querySelector("#rosterMain #sec-spells")];
    });
    await player.evaluate(id => { RC.id = id; pcShow("sheet"); renderRosterTab(); }, built.id);
    const mine = await sheetParts(player);
    assert.match(mine[0], /Level 6 Cleric \/ Paladin • Life Domain \/ Oath of Devotion • Gestalt \(Balanced\)/);
    assert.match(mine[1], /Hit Dice \(d10\): 6/);
    assert.ok(mine[2] && mine[3]);
    await dm.bringToFront();
    await dm.waitForFunction(id => PCS.roster.some(c => c.id === id), built.id, { timeout: 15000 });
    await dm.goto(url + "#party");
    await dm.locator(`#partyCards [data-open="${built.id}"]`).click();
    assert.deepEqual(await sheetParts(dm), mine);
    assert.deepEqual(errors, []);
    console.log("PASS a full Gestalt sheet for its player and the DM");
  } finally {
    await browser?.close();
    server.kill();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

// The DM setup screen: optional campaign name, "Not now", and renaming from the Account window. Run with:  npm run test:setup
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8897.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = Number(process.env.DMF_SETUP_TEST_PORT) || 8897, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-setup.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-setup.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mk = async tag => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(tag + ": " + e.message)); return p; };
    const signUp = async (p, name, email) => {
      await p.goto(URL); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const acct = p => p.textContent("#acctBtn");
    // 1. the setup screen: name optional
    const dm = await mk("dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    check("the campaign name isn't required and hints 'New Campaign'", await dm.getAttribute("#dCamp", "placeholder") === "New Campaign" && await dm.getAttribute("#dCamp", "required") === null && await dm.getAttribute("#dName", "required") === null);
    // 2. Not now
    check("a new DM sees 'Not now'", await dm.locator("#gLater").count() === 1);
    await dm.click("#gLater"); await dm.waitForSelector("#gate:not(.open)", { state: "attached" });
    check("Not now closes the screen, still signed in", (await acct(dm)).trim() === "kit@example.com", await acct(dm));
    // 3. reload: it stays closed
    await dm.reload(); await dm.waitForTimeout(2500);
    check("after a reload the setup screen stays away", await dm.locator("#gate.open").count() === 0);
    check("Not now makes no Tracker campaign", await dm.evaluate(() => Store.list().length) === 0);
    // 4. start a campaign later, leaving both boxes blank
    await dm.click("#acctBtn"); await dm.click("text=Join or start another campaign"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dName", ""); await dm.click("#dmForm button[type=submit]");
    await dm.waitForSelector("#gate:not(.open)", { state: "attached" }); await dm.waitForTimeout(500);
    check("a blank campaign is 'New Campaign' run by 'DM'", (await acct(dm)).trim() === "DM · New Campaign", await acct(dm));
    await dm.waitForFunction(() => Store.list().some(t => t.name === "New Campaign"), null, { timeout: 5000 }).catch(() => {});
    check("the new campaign is in the Campaign Tracker straight away, before any player joins", await dm.evaluate(() => Store.list().map(t => t.name).join()) === "New Campaign", await dm.evaluate(() => Store.list().map(t => t.name).join()));
    // 5. rename
    await dm.click("#acctBtn"); await dm.waitForSelector("#aCampName");
    check("the Account window offers a rename", await dm.inputValue("#aCampName") === "New Campaign");
    await dm.fill("#aCampName", "Velmor Reborn"); await dm.click("#aRename button[type=submit]"); await dm.waitForTimeout(600);
    check("renaming changes the campaign", (await acct(dm)).trim() === "DM · Velmor Reborn", await acct(dm));
    check("renaming renames its Tracker campaign too", await dm.evaluate(() => Store.list().map(t => t.name).join()) === "Velmor Reborn", await dm.evaluate(() => Store.list().map(t => t.name).join()));
    // 6. reload: the new name comes from the server, and Not now is forgotten
    await dm.reload(); await dm.waitForFunction(() => /Velmor/.test((document.getElementById("acctBtn") || {}).textContent || ""), null, { timeout: 15000 }).catch(() => {});
    check("after a reload the new name is kept", (await acct(dm)).trim() === "DM · Velmor Reborn", await acct(dm));
    check("making a campaign forgets Not now", await dm.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith("dmforge.setupLater."))));
    // 7. a blank rename is refused
    /* right after a reload the first click can land while characters are still loading; wait for the window to be open */
    await dm.waitForFunction(() => !/Loading/.test(document.body.innerText.slice(0, 400)), null, { timeout: 15000 }).catch(() => {});
    for (let i = 0; i < 3 && !(await dm.locator("#gate.open #aCampName").count()); i++) { await dm.click("#acctBtn"); await dm.waitForSelector("#gate.open #aCampName", { timeout: 3000 }).catch(() => {}); }
    await dm.fill("#aCampName", "   "); await dm.click("#aRename button[type=submit]"); await dm.waitForTimeout(300);
    check("a blank rename is refused", /Give the campaign a name/.test(await dm.textContent("#gate .gate-err")) && (await acct(dm)).trim() === "DM · Velmor Reborn");
    await dm.click('#gate [data-g="close"]');
    // 8. a player has no rename
    await dm.goto(URL + "#party"); await dm.waitForSelector(".join-code"); const code = (await dm.textContent(".join-code")).trim();
    const ava = await mk("ava"); await signUp(ava, "Ava", "ava@example.com"); await ava.waitForSelector("#joinForm");
    await ava.fill("#jCode", code); await ava.click("#joinForm button[type=submit]"); await ava.click('#partyPick [data-pick="later"]'); await ava.waitForSelector("#gate:not(.open)", { state: "attached" }); await ava.waitForTimeout(500);
    await ava.click("#acctBtn"); await ava.waitForSelector("#gate.open");
    check("a player's Account window has no rename", await ava.locator("#aRename").count() === 0 && /Velmor Reborn/.test(await ava.textContent("#gate")));
    // 9. Choose both rules up front, and make them available without asking the DM to publish.
    await dm.click("#acctBtn"); await dm.click("text=Join or start another campaign"); await dm.waitForSelector("#dmForm");
    const edition = dm.locator("#dmForm [name=campaignEdition]"), mode = dm.locator("#dmForm [name=campaignMode]");
    await edition.selectOption("2014");
    check("2014 campaigns can't select Gestalt on the creation form", await mode.isDisabled());
    await edition.selectOption("2024"); await mode.selectOption("mixed");
    await edition.selectOption("2014"); await edition.selectOption("2024");
    check("switching to 2014 resets a prior Gestalt selection", await mode.inputValue() === "standard");
    await mode.selectOption("mixed");
    await dm.locator("#dmForm [name=campaignVariant]").selectOption("balanced");
    await dm.fill("#dCamp", "Gestalt Academy"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Store.list().some(t => t.name === "Gestalt Academy" && t.sourceRules?.edition === "2024" && t.gestaltRules?.mode === "mixed"));
    check("the new Tracker has the 2024 edition and Mixed mode before a player joins", true);
    await dm.reload();
    await dm.waitForFunction(() => window.Portal?.sourceRules()?.edition === "2024" && Portal.gestaltRules()?.mode === "mixed" && Portal.gestaltRules()?.variants?.join() === "balanced");
    const code2 = (await dm.locator(".join-code").textContent()).trim();
    const ben = await mk("ben"); await signUp(ben, "Ben", "ben@example.com"); await ben.waitForSelector("#joinForm");
    await ben.fill("#jCode", code2); await ben.click("#joinForm button[type=submit]"); await ben.click('#partyPick [data-pick="later"]');
    await ben.waitForFunction(() => window.Portal?.sourceRules()?.edition === "2024" && Portal.gestaltRules()?.mode === "mixed" && Portal.gestaltRules()?.variants?.join() === "balanced");
    check("a player gets the chosen rules immediately after joining", true);

    // 10. A DM can change the linked active campaign; the player receives it without rejoining.
    await dm.locator('#fside a[data-view="dm-settings"]').click();
    const live = dm.locator("#dmSettingsMain #campaignSources");
    await live.waitFor();
    await live.locator('details[data-legacy-species] summary').click();
    await live.locator('[name=legacySpecies][value="book-toh_catfolk"]').check();
    await live.getByRole("button", { name: "Save campaign rules" }).click();
    await dm.waitForFunction(() => /synced to the party/.test($("#dmSettingsMain [data-source-sync]")?.textContent || ""));
    await ben.waitForFunction(() => Portal.sourceRules()?.strict && Portal.sourceRules().legacySpecies.includes("book-toh_catfolk"), null, { timeout: 24000 });
    check("DM Settings publishes individual legacy species approval live", await ben.evaluate(() => campaignRaceChoices("2024").includes("Catfolk") && !campaignRaceChoices("2024").includes("Gearforged")));
    check("the player does not manage DM Settings", !await ben.locator('#fside a[data-view="dm-settings"]').isVisible());
    await ben.evaluate(() => { location.hash = "spells"; });
    await ben.waitForFunction(() => $("#view-spells").classList.contains("active") && SP.ed === "2024");
    check("a live 2024 lock hides the 2014 spell control", !await ben.locator('#spForm label:has(input[name=spEd][value="2014"])').isVisible());
    await live.locator('select[name=edition]').selectOption("2014");
    await live.getByRole("button", { name: "Save campaign rules" }).click();
    await dm.click("#modalYes");
    await dm.waitForFunction(() => /synced to the party/.test($("#dmSettingsMain [data-source-sync]")?.textContent || ""));
    await ben.waitForFunction(() => Portal.sourceRules()?.edition === "2014" && Portal.gestaltRules()?.mode === "standard" && SP.ed === "2014", null, { timeout: 24000 });
    check("switching to 2014 mid-session changes player options and disables new Gestalt joins", !await ben.locator('#spForm label:has(input[name=spEd][value="2024"])').isVisible());
    await dm.reload();
    await dm.waitForFunction(() => $("#view-dm-settings").classList.contains("active") && $("#dmSettingsMain #campaignSources select")?.value === "2014");
    check("DM Settings restores the saved edition after reload", true);

    // 11. Both local Tracker creation entry points offer the same choices without sign-in.
    const local = await mk("local");
    await local.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await local.goto(URL + "#tracker");
    const empty = local.locator("#campMain [data-newcamp-form]");
    await empty.locator("[name=campaignEdition]").selectOption("2024");
    await empty.locator("[name=campaignMode]").selectOption("gestalt");
    await empty.locator("button[type=submit]").click();
    check("the empty Tracker can start a 2024 Gestalt-only campaign", await local.evaluate(() => curCamp().sourceRules.edition === "2024" && curCamp().gestaltRules.mode === "gestalt"));
    await local.locator("#newCampForm [name=campaignEdition]").selectOption("2014");
    check("the Tracker sidebar also disallows 2014 Gestalt", await local.locator("#newCampForm [name=campaignMode]").isDisabled());
    await local.click("#newCamp");
    check("the Tracker sidebar can start a 2014 Standard campaign", await local.evaluate(() => curCamp().sourceRules.edition === "2014" && curCamp().gestaltRules.mode === "standard"));
    // 12. Defaults are a separate private setting, not edits to the live 2014 game.
    const defaults = dm.locator("#campaignCreationDefaults");
    await defaults.locator("[name=campaignEdition]").selectOption("2024");
    await defaults.locator("[name=campaignMode]").selectOption("gestalt");
    await defaults.locator("[name=campaignVariant]").selectOption("heroic");
    await defaults.getByRole("button", { name: "Save new-campaign defaults" }).click();
    await defaults.getByRole("status").getByText("Saved. These defaults apply to new campaigns only.").waitFor();
    await defaults.getByRole("button",{name:"Copy from current campaign"}).click();
    check("copy current campaign prefills an unsaved edition override",
      (await defaults.locator("[name=campaignEdition]").inputValue()) === "2014"
      && (await defaults.locator("[name=campaignMode]").inputValue()) === "standard"
      && await dm.evaluate(() => Portal.campaignDefaults()?.edition === "2024"));
    check("saving account defaults does not change the existing shared rules", await ben.evaluate(() => Portal.sourceRules()?.edition === "2014" && Portal.gestaltRules()?.mode === "standard"));

    const secondDevice = await mk("defaults second device");
    await secondDevice.goto(URL);
    await secondDevice.click("#ruHomeSignIn");
    await secondDevice.fill("#gEmail", "kit@example.com");
    await secondDevice.fill("#gPass", "password123");
    await secondDevice.click("#gateForm button[type=submit]");
    await secondDevice.waitForFunction(() => window.Portal?.cloud);
    await secondDevice.click("#acctBtn");
    await secondDevice.click("text=Join or start another campaign");
    await secondDevice.waitForSelector("#dmForm");
    check("another device gets the account’s creation defaults", (await secondDevice.inputValue("#dmForm [name=campaignEdition]")) === "2024"
      && (await secondDevice.inputValue("#dmForm [name=campaignMode]")) === "gestalt" && (await secondDevice.inputValue("#dmForm [name=campaignVariant]")) === "heroic");
    await secondDevice.selectOption("#dmForm [name=campaignEdition]", "2014");
    await secondDevice.fill("#dCamp", "One Campaign Override");
    await secondDevice.click("#dmForm button[type=submit]");
    await secondDevice.waitForFunction(() => Store.list().some(t => t.name === "One Campaign Override" && t.sourceRules?.edition === "2014" && t.gestaltRules?.mode === "standard"));
    await secondDevice.click("#acctBtn");
    await secondDevice.click("text=Join or start another campaign");
    check("per-campaign override leaves the next creation defaults unchanged", (await secondDevice.inputValue("#dmForm [name=campaignEdition]")) === "2024"
      && (await secondDevice.inputValue("#dmForm [name=campaignVariant]")) === "heroic");
    await secondDevice.fill("#dCamp", "Defaults Inherited");
    await secondDevice.click("#dmForm button[type=submit]");
    await secondDevice.waitForFunction(() => Store.list().some(t => t.name === "Defaults Inherited" && t.sourceRules?.edition === "2024"
      && t.gestaltRules?.mode === "gestalt" && t.gestaltRules?.variants.join() === "heroic"));
    check("confirmed defaults are copied into the campaign on creation", true);

    // 13. A browser without an account can set separate defaults before creating its first Tracker campaign.
    const offlineDefaults = await mk("offline defaults");
    await offlineDefaults.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await offlineDefaults.goto(URL + "#dm-settings");
    const deviceDefaults = offlineDefaults.locator("#campaignCreationDefaults");
    await deviceDefaults.locator("[name=campaignEdition]").selectOption("2014");
    await deviceDefaults.getByRole("button", { name: "Save new-campaign defaults" }).click();
    await deviceDefaults.getByRole("status").getByText("Saved. These defaults apply to new campaigns only.").waitFor();
    await offlineDefaults.goto(URL + "#tracker");
    const emptyDefaults = offlineDefaults.locator("#campMain [data-newcamp-form]");
    check("the empty Tracker form inherits device defaults", (await emptyDefaults.locator("[name=campaignEdition]").inputValue()) === "2014");
    await emptyDefaults.locator("button[type=submit]").click();
    check("creating a Tracker campaign copies the default edition", await offlineDefaults.evaluate(() => curCamp().sourceRules?.edition === "2014"));
    await offlineDefaults.reload();
    check("the Tracker sidebar still inherits device defaults after reload", (await offlineDefaults.inputValue("#newCampForm [name=campaignEdition]")) === "2014");

    // 14. Renaming another campaign's Tracker campaign renames that campaign too, so the switch list shows the new name (owner, 2026-12-21)
    const kit = secondDevice; /* "Defaults Inherited" is open; "Gestalt Academy" is another campaign this DM runs */
    const switchNames = async () => { for (let i = 0; i < 3 && !(await kit.locator("#gate.open").count()); i++) { await kit.click("#acctBtn"); await kit.waitForSelector("#gate.open", { timeout: 3000 }).catch(() => {}); }
      const n = await kit.evaluate(() => [...document.querySelectorAll("#gate [data-sw] b")].map(b => b.textContent)); await kit.click('#gate [data-g="close"]'); await kit.waitForSelector("#gate:not(.open)", { state: "attached" }); return n; };
    await kit.evaluate(() => { location.hash = "tracker"; });
    await kit.waitForFunction(() => Store.list().some(t => t.name === "Gestalt Academy"));
    await kit.evaluate(() => { const t = Store.list().find(x => x.name === "Gestalt Academy"); document.querySelector(`[data-camp="${t.id}"]`).click(); });
    await kit.evaluate(() => { const i = document.querySelector("#campNameEdit"); i.value = "Gestalt College"; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); });
    await kit.waitForFunction(() => Store.list().some(t => t.name === "Gestalt College"));
    await kit.waitForTimeout(1500);
    let names = await switchNames();
    check("renaming another campaign in the Tracker updates the switch list", names.includes("Gestalt College") && !names.includes("Gestalt Academy"), names.join());
    await kit.reload(); await kit.waitForFunction(() => window.Portal?.cloud);
    names = await switchNames();
    check("…and the new name is kept after a reload", names.includes("Gestalt College") && !names.includes("Gestalt Academy"), names.join());
    check("…and the open campaign keeps its own name", (await acct(kit)).includes("Defaults Inherited"), await acct(kit));
    check("no page errors", !errs.length, errs.join(" | "));
  } catch (e) { console.error(e); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll setup screen checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

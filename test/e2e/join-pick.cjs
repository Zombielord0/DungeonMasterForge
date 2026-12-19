// A player joining a campaign is asked which character to bring: one from their roster, or a new one that joins the party
// once saved (2026-12-18). Builds the portal with the stand-in sign-in and starts the local copy on port 8882.
// Run with:  npm run test:join-pick
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8882, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-joinpick.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-joinpick.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mk = async (tag, phone) => { const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, serviceWorkers: "block" } : { viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(tag + ": " + e.message)); return p; };
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const join = async (p, code, name) => {
      await p.waitForSelector("#jCode"); await p.fill("#jCode", code); await p.fill("#jName", name);
      await p.click("#joinForm button[type=submit]");
    };
    const forge = (p, name) => p.evaluate(name => {
      currentPC = pcEnsure(generateCharacter({ seed: name, ed: "2024", race: "Human", sub: "none", level: 1, cls: "Fighter", subclass: "none", bg: "Sage", name }));
      currentPC.name = name; renderPC();
    }, name);
    const party = (p, id) => p.evaluate(async id => (await (await fetch("/api/campaigns/" + id + "/characters")).json()).characters.filter(c => c.inParty).map(c => c.data.name).sort(), id);

    const dm = await mk("dm"); dm.on("dialog", d => d.accept());
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const camp = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0]);

    // 1. A player with a private character picks it from the prompt
    const ava = await mk("ava");
    await signUp(ava, "Ava", "ava@example.com"); await ava.waitForSelector("#gPrivate"); await ava.click("#gPrivate");
    await ava.waitForFunction(() => Portal.privateMode() && location.hash === "#roster");
    await forge(ava, "Lantern"); await ava.click('[data-draft="keep"]'); await ava.waitForFunction(() => Portal.flushForReload());
    await ava.click("#acctBtn"); await ava.click('#gate [data-g="setup"]');
    await join(ava, camp.code, "Ava");
    await ava.waitForSelector("#partyPick", { timeout: 15000 });
    check("joining opens the character prompt", /Bring a hero to Velmor/.test(await ava.textContent("#partyPick h3")));
    check("the prompt lists the private character", await ava.locator("#partyPick [data-pick-private]").filter({ hasText: "Lantern" }).count() === 1);
    check("the prompt offers a new character and Not now", await ava.locator('#partyPick [data-pick="new"]').count() === 1 && await ava.locator('#partyPick [data-pick="later"]').count() === 1);
    await ava.locator("#partyPick [data-pick-private]").filter({ hasText: "Lantern" }).click();
    await ava.waitForFunction(() => !document.querySelector("#gate")?.classList.contains("open"), null, { timeout: 15000 });
    check("the picked character's copy joins the party", JSON.stringify(await party(dm, camp.id)) === '["Lantern"]', JSON.stringify(await party(dm, camp.id)));
    await ava.waitForFunction(() => location.hash === "#roster" && PCS.roster.some(c => c.name === "Lantern" && Portal.inParty(c.id)), null, { timeout: 15000 });
    check("the player lands on their sheet in the campaign", await ava.evaluate(() => rosterCur()?.name === "Lantern"));
    const privateLeft = await ava.evaluate(async () => (await (await fetch("/api/me/docs?scope=private-characters")).json()).docs.length);
    check("the private original stays", privateLeft === 1);

    // 2. A new player makes a new character from the prompt; saving it adds it to the party
    const ben = await mk("ben", true);
    await signUp(ben, "Ben", "ben@example.com"); await join(ben, camp.code, "Ben");
    await ben.waitForSelector("#partyPick", { timeout: 15000 });
    check("with no characters, the prompt shows only the choices", await ben.locator("#partyPick .camp-item").count() === 0);
    await ben.click('#partyPick [data-pick="new"]');
    await ben.waitForFunction(() => location.hash === "#roster" || location.hash === "#character");
    check("Make a new character closes the prompt", await ben.evaluate(() => !document.querySelector("#gate")?.classList.contains("open")));
    await forge(ben, "Bramble"); await ben.click('[data-draft="keep"]');
    for (let i = 0; i < 30 && !(await party(dm, camp.id)).includes("Bramble"); i++) await dm.waitForTimeout(500);
    check("the new character joins the party once saved", JSON.stringify(await party(dm, camp.id)) === '["Bramble","Lantern"]');
    await forge(ben, "Spare"); await ben.click('[data-draft="keep"]'); await ben.waitForFunction(() => Portal.flushForReload()); await ben.waitForTimeout(800);
    check("only the first saved character joins automatically", JSON.stringify(await party(dm, camp.id)) === '["Bramble","Lantern"]', JSON.stringify(await party(dm, camp.id)));

    // 2b. Make a new character, then leave the campaign and come back: the next save doesn't join by itself
    const dax = await mk("dax");
    await signUp(dax, "Dax", "dax@example.com"); await join(dax, camp.code, "Dax");
    await dax.waitForSelector("#partyPick", { timeout: 15000 }); await dax.click('#partyPick [data-pick="new"]');
    await dax.click("#acctBtn"); await dax.click('#gate [data-g="private"]'); await dax.waitForFunction(() => Portal.privateMode());
    await dax.click("#acctBtn"); await dax.click(`#gate [data-sw="${camp.id}"]`);
    await dax.waitForTimeout(500); await ready(dax); await dax.waitForFunction(() => window.Portal?.cloud && Portal.campName() === "Velmor" && /Characters saved/.test(document.getElementById("storeBadge").textContent), null, { timeout: 15000 });
    await forge(dax, "Wanderer"); await dax.click('[data-draft="keep"]'); await dax.waitForFunction(() => Portal.flushForReload()); await dax.waitForTimeout(800);
    check("leaving the campaign cancels the automatic party join", !(await party(dm, camp.id)).includes("Wanderer"), JSON.stringify(await party(dm, camp.id)));

    // 3. Not now leaves the party alone, and signing in again doesn't ask again
    const cy = await mk("cy");
    await signUp(cy, "Cy", "cy@example.com"); await join(cy, camp.code, "Cy");
    await cy.click('#partyPick [data-pick="later"]');
    await cy.waitForFunction(() => Portal.cloud && !document.querySelector("#gate")?.classList.contains("open"));
    await cy.reload(); await ready(cy); await cy.waitForFunction(() => Portal.cloud && /Characters saved/.test(document.getElementById("storeBadge").textContent), null, { timeout: 15000 });
    await cy.waitForTimeout(600);
    check("a returning player isn't asked again", await cy.locator("#partyPick").count() === 0 || !(await cy.evaluate(() => document.querySelector("#gate")?.classList.contains("open"))));
    check("the DM can't be offered the prompt by joining their own campaign", await dm.evaluate(async code => (await (await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, displayName: "Kit" }) })).json()).joined === false, camp.code));

    check("no page errors", !errs.length, errs.join(" | "));
  } catch (e) { console.error(e); fails++; }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll join-prompt checks passed");
  process.exit(fails ? 1 : 0);
})();

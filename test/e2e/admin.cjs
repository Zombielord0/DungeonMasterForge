// The Administrative tab (2026-12-17).
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8894.
// Run with:  npm run test:admin
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8886, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
// a small real PNG (a 2x2 red square) to attach as a screenshot
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMAAAA0ABAH7Lh0WAAAAAElFTkSuQmCC", "base64");
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-admin.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-admin.js", String(PORT)], { cwd: ROOT, env: { ...process.env, FORGE_OWNER_EMAILS: "kit@example.com" } });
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
    // the owner (a DM) and a player in their campaign
    const dm = await mk("dm"); dm.on("dialog", d => d.accept());
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const pl = await mk("player", true);
    await signUp(pl, "Pia", "pia@example.com"); await pl.waitForSelector("#jCode");
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]"); await pl.click('#partyPick [data-pick="later"]');
    await pl.waitForFunction(() => Portal.cloud && /Characters saved/.test(document.getElementById("storeBadge").textContent), null, { timeout: 15000 });

    const hasLink = p => p.evaluate(() => { const a = document.querySelector('nav a[data-view="admin"]'); return !!a && !a.hidden; });
    check("a player doesn't see the Administrative tab", !(await hasLink(pl)));
    await pl.goto(URL + "#admin"); await pl.waitForTimeout(800);
    check("a player who types #admin lands on home", !/#admin/.test(pl.url()) || !(await pl.evaluate(() => document.querySelector("#view-admin").classList.contains("active"))));
    check("the server refuses a player's admin calls", await pl.evaluate(async () => (await fetch("/api/admin/campaigns")).status === 403));
    check("the owner still plays: they're the DM of their own campaign", await dm.evaluate(() => Portal.isDM()));
    check("the owner sees the Administrative tab", await hasLink(dm));
    await dm.goto(URL + "#admin"); await dm.waitForSelector("#adminMain [data-ad-tab]");
    check("the overview counts the campaign", /Campaigns/.test(await dm.textContent("#adminMain")));
    await dm.click('[data-ad-tab="campaigns"]'); await dm.waitForSelector("[data-ad-camp]");
    check("the campaign list shows Velmor with its DM", /Velmor/.test(await dm.textContent("#adminMain")) && /Kit/.test(await dm.textContent("#adminMain")));
    await dm.click("[data-ad-camp]"); await dm.waitForSelector("text=Pia");
    check("opening a campaign lists its people", /Pia/.test(await dm.textContent("#adminMain")));
    await pl.evaluate(() => fetch("/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Sheet <b>crash</b>", kind: "bug", area: "characters", problem: "The sheet closes when I tap Gear.", idea: "It should stay open." }) }));
    await dm.click('[data-ad-tab="requests"]'); await dm.waitForSelector("#adReqBox .rq-card");
    check("the Bugs & features section lists the bug report, escaped", /Sheet <b>crash<\/b>/.test(await dm.textContent("#adReqBox")) && (await dm.locator("#adReqBox .rq-head b b").count()) === 0);
    await dm.click("#adReqBox .rq-head"); await dm.waitForSelector("#adReqBox select[data-rqstatus]");
    check("it shows the report's details", /closes when I tap Gear/.test(await dm.textContent("#adReqBox")));
    await dm.selectOption("#adReqBox select[data-rqstatus]", "planned");
    await dm.waitForFunction(() => /Planned/.test(document.querySelector("#adReqBox .rq-st").textContent));
    check("the admin sets a status from the Admin tab", true);
    await dm.click('[data-ad-tab="admins"]'); await dm.waitForSelector("#adEmail");
    await dm.fill("#adEmail", "pia@example.com"); await dm.click('#adAddForm button[type=submit]');
    await dm.waitForSelector("[data-ad-remove]");
    check("the owner made Pia an admin", /pia@example.com/.test(await dm.textContent("#adminMain")));
    await pl.goto(URL); await pl.waitForFunction(() => window.Portal && Portal.admin && Portal.admin(), null, { timeout: 15000 });
    check("Pia now sees the tab, and is still a player", await hasLink(pl) && !(await pl.evaluate(() => Portal.isDM())));
    await dm.click('[data-ad-tab="audit"]'); await dm.waitForSelector("text=made admin");
    check("the activity log records it", /viewed campaign/.test(await dm.textContent("#adminMain")));
    await dm.click('[data-ad-tab="admins"]'); await dm.waitForSelector("[data-ad-remove]"); await dm.click("[data-ad-remove]"); await dm.click("#modalYes");
    await dm.waitForFunction(() => !document.querySelector("[data-ad-remove]"));
    check("no page errors", errs.length === 0, errs.join(" | "));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll admin checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

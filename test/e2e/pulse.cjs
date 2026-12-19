// Live updates through the change counter (docs/superpowers/specs/2026-11-29-live-pulse-design.md). Run with:  npm run test:pulse
// Idle pages ask only the cheap counter; changes reach the other side within seconds; tabs share; idle pages stop asking.
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8898. Gestalt Campaign uses 8890 in the same CI shard.
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8898, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-pulse.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-pulse.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  const log = async () => (await (await fetch(URL + "__apilog")).json());
  try {
    const mkCtx = () => browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    const watch = (p, tag) => p.on("pageerror", e => errs.push(tag + ": " + e.message));
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const dmCtx = await mkCtx(), dm = await dmCtx.newPage(); watch(dm, "dm");
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    const dmId = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).user.id);
    const plCtx = await mkCtx(), pl = await plCtx.newPage(); watch(pl, "pia");
    await signUp(pl, "Pia", "pia@example.com"); await pl.waitForSelector("#jCode");
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]"); await pl.click('#partyPick [data-pick="later"]');
    await pl.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
    const cid = await pl.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].id);
    await dm.waitForTimeout(6000); // let the first checks after joining settle

    // ---- idle pages ask only the counter
    const t0 = Date.now(); await dm.waitForTimeout(20000);
    const quiet = (await log()).filter(x => x.at >= t0);
    const other = quiet.filter(x => !/\/pulse$/.test(x.p));
    check("with nothing changing, pages only ask the change counter", other.length === 0 && quiet.length > 0, JSON.stringify(other.slice(0, 8)));
    const perUser = u => quiet.filter(x => x.u === u && /\/pulse$/.test(x.p)).length;
    check("about one counter check every 4 seconds per page", perUser(dmId) >= 3 && perUser(dmId) <= 7, String(perUser(dmId)));

    // ---- changes reach the other side within seconds
    const put = (p, method, url, body) => p.evaluate(async ([method, url, body]) => (await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).status, [method, url, body]);
    let t = Date.now();
    const full = await pl.evaluate(() => { const c = generateCharacter({ seed: "live", name: "Livewire", cls: "Fighter", level: 1, ed: "2024" }); c.id = "pc-live"; pcEnsure(c); return c; });
    await put(pl, "POST", `/api/campaigns/${cid}/characters`, { id: "pc-live", data: full, inParty: true });
    await dm.waitForFunction(() => PCS.roster.some(c => c.name === "Livewire"), null, { timeout: 12000 });
    check("a player's new character reaches the DM within a few seconds", Date.now() - t < 10000, `${Date.now() - t} ms`);
    t = Date.now();
    await put(pl, "PUT", `/api/campaigns/${cid}/hbrequests/hb-live`, { data: { kind: "feat", name: "Quick Feet", ed: "both", desc: "" } });
    await dm.waitForFunction(() => { const n = document.querySelector("#hbN"); return n && !n.hidden && n.textContent === "1"; }, null, { timeout: 12000 });
    check("a player's homebrew request reaches the DM within a few seconds", Date.now() - t < 10000, `${Date.now() - t} ms`);
    t = Date.now();
    await put(dm, "POST", `/api/campaigns/${cid}/whispers`, { to: await pl.evaluate(async () => (await (await fetch("/api/me")).json()).user.id), body: "Roll for initiative" });
    await pl.waitForSelector("#whisperAlert", { timeout: 12000 });
    check("a DM's message reaches the player within a few seconds", Date.now() - t < 10000, `${Date.now() - t} ms`);
    await pl.click('#whisperAlert [data-wa="ok"]');
    const t1 = Date.now(); await dm.waitForTimeout(5000);
    const fetched = (await log()).filter(x => x.at >= t1 && x.m === "GET" && !/\/pulse$/.test(x.p));
    check("after a change, the pages go back to asking only the counter", fetched.filter(x => !/whispers/.test(x.p)).length <= 2, JSON.stringify(fetched));

    // ---- tabs in one browser share the counter
    const dm2 = await dmCtx.newPage(); watch(dm2, "dm2");
    await dm2.goto(URL); await dm2.waitForFunction(() => window.Portal && Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    await dm2.waitForTimeout(4000);
    const t2 = Date.now(); await dm2.waitForTimeout(20000);
    const two = (await log()).filter(x => x.at >= t2 && x.u === dmId && /\/pulse$/.test(x.p)).length;
    check("two DM tabs share one counter check", two <= 7, `${two} checks in 20 s from two tabs`);
    const t3 = Date.now();
    const dmCopy = await dm.evaluate(() => JSON.parse(JSON.stringify(PCS.roster.find(c => c.id === "pc-live"))));
    const saved = await put(pl, "PUT", `/api/campaigns/${cid}/characters/pc-live`, { data: { ...dmCopy, name: "Livewire II" }, force: true });
    check("the player's edit saves", saved === 200, String(saved));
    await Promise.all([dm, dm2].map(p => p.waitForFunction(() => PCS.roster.some(c => c.name === "Livewire II"), null, { timeout: 12000 })));
    check("a change shows in both DM tabs", Date.now() - t3 < 12000);
    await dm2.close(); await dm.bringToFront(); /* the first tab is in the background while the second is open */

    // ---- a sheet open on both sides still gets the other side's changes (owner, 2026-11-29: "a big delay").
    // The database keeps fields in its own order and an open sheet rebuilds some in the app's order; same content
    // must not count as unsaved edits, or every update to that character is held back.
    const joined = await pl.evaluate(async () => {
      const c = pcEnsure(generateCharacter({ seed: "open", name: "Opensheet", cls: "Fighter", level: 3, ed: "2024" }));
      PCS.roster.push(c); RC.id = c.id; pcPersist(); location.hash = "#roster"; renderRosterMain();
      return Portal.changeParty(c, true);
    });
    check("the player adds the open sheet to the party", joined);
    await dm.waitForFunction(() => PCS.roster.some(c => c.name === "Opensheet"), null, { timeout: 15000 });
    const openId = await pl.evaluate(() => PCS.roster.find(c => c.name === "Opensheet").id);
    const tOpen = Date.now();
    await dm.evaluate(id => { RC.id = id; location.hash = "#roster"; renderRosterMain(); }, openId);
    await dm.waitForTimeout(2500);
    const viewSaves = (await log()).filter(x => x.at >= tOpen && x.u === dmId && x.m === "PUT" && x.p.endsWith("/" + openId));
    check("just viewing a sheet doesn't save it again", viewSaves.length === 0, `${viewSaves.length} saves`);
    t = Date.now();
    await pl.evaluate(id => { const c = PCS.roster.find(c => c.id === id); c.hpCur = 7; pcPersist(); renderRosterMain(); }, openId);
    const toDm = await dm.waitForFunction(id => PCS.roster.find(c => c.id === id).hpCur === 7, openId, { timeout: 12000 }).then(() => true).catch(() => false);
    check("a player's HP change reaches the DM with the sheet open on both sides", toDm, `${Date.now() - t} ms`);
    t = Date.now();
    await dm.evaluate(id => { const c = PCS.roster.find(c => c.id === id); c.hpCur = 3; pcPersist(); renderRosterMain(); }, openId);
    const toPl = await pl.waitForFunction(id => PCS.roster.find(c => c.id === id).hpCur === 3, openId, { timeout: 12000 }).then(() => true).catch(() => false);
    check("the DM's HP change reaches the player with the sheet open on both sides", toPl, `${Date.now() - t} ms`);

    // ---- a failed fetch is asked again on the next check (code review, 2026-11-29)
    await dm.evaluate(() => { const f = window.fetch; window.__failedOnce = false; window.fetch = (u, o) => { if (!window.__failedOnce && /\/characters\?/.test(String(u))) { window.__failedOnce = true; return Promise.resolve(new Response("{}", { status: 500, headers: { "content-type": "application/json" } })); } return f(u, o); }; });
    const second = await pl.evaluate(() => { const c = generateCharacter({ seed: "retry", name: "Retrya", cls: "Wizard", level: 1, ed: "2024" }); c.id = "pc-retry"; pcEnsure(c); return c; });
    const made2 = await put(pl, "POST", `/api/campaigns/${cid}/characters`, { id: "pc-retry", data: second, inParty: true });
    await dm.waitForFunction(() => PCS.roster.some(c => c.name === "Retrya"), null, { timeout: 15000 }).catch(() => { });
    check("a change whose fetch failed is fetched again on the next check", await dm.evaluate(() => window.__failedOnce && PCS.roster.some(c => c.name === "Retrya")));

    // ---- an idle page checks only once a minute, still notices changes, and catches up at the first touch
    await pl.evaluate(() => Portal.idleNow());
    await dm.evaluate(() => Portal.idleNow());
    await pl.waitForTimeout(6000);
    const t4 = Date.now(); await pl.waitForTimeout(12000);
    const idle = (await log()).filter(x => x.at >= t4);
    check("pages nobody has touched for 10 minutes check at most once a minute", idle.length <= 2 && idle.every(x => /\/pulse$/.test(x.p)), JSON.stringify(idle.slice(0, 5)));
    const t5 = Date.now();
    await put(dm, "PUT", `/api/campaigns/${cid}/homebrew/hb-idle`, { data: { kind: "feat", name: "Watchful", ed: "both", desc: "" } });
    await pl.waitForFunction(() => HB.list.some(x => x.name === "Watchful"), null, { timeout: 75000 }).catch(() => { });
    check("an untouched page (a phone on the table) still sees a change within about a minute", await pl.evaluate(() => HB.list.some(x => x.name === "Watchful")), `${Date.now() - t5} ms`);
    await put(dm, "PUT", `/api/campaigns/${cid}/homebrew/hb-wake`, { data: { kind: "feat", name: "Wakeful", ed: "both", desc: "" } });
    const t6 = Date.now();
    await pl.mouse.move(200, 200); await pl.mouse.down(); await pl.mouse.up();
    await pl.waitForFunction(() => HB.list.some(x => x.name === "Wakeful"), null, { timeout: 8000 });
    check("the first touch checks straight away and catches up", Date.now() - t6 < 8000);
  } finally {
    check("no page errors", errs.length === 0, errs.join(" | "));
    await browser.close(); srv.kill();
  }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll live update checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

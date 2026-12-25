// The side menu when signed in (2026-11-24): every page a DM and a player can see opens from the menu with no error,
// players' menus and searches hold no DM tabs or campaign notes. Part of:  npm run test:sidebar
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8892.
const { spawn } = require("child_process"), path = require("path");
const { chromium, devices } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = Number(process.env.FORGE_SIDEBAR_TEST_PORT || 8892), URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };

async function walk(p, who, phone) {
  const links = await p.evaluate(() => [...document.querySelectorAll("#fside nav a[data-view]")].filter(a => !a.hidden).map(a => a.dataset.view));
  /* Home stands alone (2026-12-09): a fresh sign-in lands there with no side menu, so step off it first, and check Home by its address */
  const away = links.find(v => v !== "home");
  await p.evaluate(a => { location.hash = a; }, away); await p.waitForTimeout(400);
  for (const v of links) {
    p.__errs.length = 0;
    if (v === "home") {
      await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(600);
      const h = await p.evaluate(() => ({ id: document.querySelector("section.view.active")?.id, menu: getComputedStyle(document.querySelector("#fside")).display }));
      check(`${who}: home opens, without the side menu`, h.id === "view-home" && h.menu === "none" && !p.__errs.length, JSON.stringify(h) + " " + p.__errs.join(" | "));
      await p.evaluate(a => { location.hash = a; }, away); await p.waitForTimeout(400);
      continue;
    }
    if (phone) { await p.click("#mobileMore"); await p.waitForTimeout(250); }
    await p.click(`#fside nav a[data-view="${v}"]`); await p.waitForTimeout(600);
    const st = await p.evaluate(v => { const s = document.querySelector("section.view.active"); return { id: s && s.id, text: s ? s.innerText.trim().length : 0, w: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }; }, v);
    check(`${who}: ${v} opens`, st.id === "view-" + v && st.text > 0 && (!phone || st.w <= st.screen + 1) && !p.__errs.length, JSON.stringify(st) + " " + p.__errs.join(" | "));
    if (v === "live") { await p.click("#liveLeave"); await p.waitForTimeout(300); } /* the table is full screen (like Run): leave by its Back button */
    const secs = await p.evaluate(v => [...document.querySelectorAll(`#fside [data-subs-of="${v}"] [data-side-sec]`)].map(b => b.dataset.sideSec), v);
    for (const s of secs) {
      p.__errs.length = 0;
      if (phone) { await p.click("#mobileMore"); await p.waitForTimeout(250); }
      const arrow = `#fside [data-side-toggle="${v}"]`;
      if (await p.getAttribute(arrow, "aria-expanded") !== "true") await p.click(arrow);
      await p.click(`#fside [data-side-go="${v}"][data-side-sec="${s}"]`); await p.waitForTimeout(450);
      const ok = await p.evaluate(({v,s,phone}) => {
        const selected = document.querySelector(`[data-side-go="${v}"][data-side-sec="${s}"]`);
        return document.querySelector("section.view.active")?.id === "view-" + v &&
          selected?.getAttribute("aria-current") === "true" &&
          (!phone || document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
      }, {v,s,phone});
      check(`${who}: ${v} → ${s} opens`, ok && !p.__errs.length, p.__errs.join(" | "));
    }
  }
  return links;
}

(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: `.dev/portal-sidebar-${PORT}.js`, logLevel: "error" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", `.dev/portal-sidebar-${PORT}.js`, String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch();
  try {
    const mk = async phone => {
      const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, serviceWorkers: "block" } : { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
      const p = await ctx.newPage(); p.__errs = [];
      p.on("pageerror", e => p.__errs.push(e.message));
      p.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.__errs.push(m.text()); });
      return p;
    };
    const ready = p => p.waitForFunction(() => typeof renderTracker === "function" && window.Portal);
    const iphone = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
    try {
      const p = await iphone.newPage();
      await p.goto(URL);
      await ready(p);
      const gate = p.locator("#gate.open"), help = p.getByRole("dialog", { name: "Install the Forge" });
      await p.locator("#ruHomeSignIn").waitFor();
      check("fresh phone opens Home, not a sign-in wall", await p.locator("#view-home.active").isVisible() && await gate.count() === 0);
      await p.locator("#ruHomeSignIn").tap();
      await gate.getByRole("button", {name:"Back to Home"}).tap();
      check("cancel sign-in restores focus to Home's sign-in shortcut", await gate.count() === 0 && await p.locator("#ruHomeSignIn").evaluate(e => e === document.activeElement));
      await p.goto(URL + "#roster");
      await gate.waitFor();
      check("a signed-out sheet bookmark prompts over Home and retains its destination", await p.locator("#view-home.active").isVisible() && p.url().endsWith("#roster"));
      await gate.getByRole("button",{name:"Back to Home"}).tap();
      check("canceling a bookmark prompt does not expose the sheet", p.url().endsWith("#home") && await p.locator("#view-home.active").isVisible());
      await p.locator("#ruHomeSignIn").tap();
      await gate.getByRole("button", { name: "Install app" }).tap();
      check("iPhone: install help opens before sign-in", (await help.innerText()).includes("Add to Home Screen"));
      await help.getByRole("button", { name: "Done" }).tap();
      check("sign-in dialog has an accessible brand and existing offline button", await gate.evaluate(g => g.getAttribute("aria-labelledby") === "ruGateTitle" && g.querySelector("#ruGateTitle").textContent.trim() === "Realms Unbound" && !!g.querySelector(".ru-gate-offline [data-g=offline]")));
      check("sign-in and offline controls meet 44px minimum", await gate.evaluate(g => [g.querySelector("#gateForm button[type=submit]"),g.querySelector("[data-g=offline]")].every(b => b.getBoundingClientRect().height >= 44)));
      await gate.getByRole("button", { name: "Use without an account" }).tap();
      await p.waitForSelector("#acctBtn", {state:"visible"});
      check("offline mobile account icon remains accessible", await p.locator("#acctBtn").evaluate(b => b.getAttribute("aria-label") === "Sign in" && b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44));
      await p.locator(".ru-brand").tap();
      await p.waitForSelector("#view-home.active #ruHomeSignIn", {state:"visible"});
      check("Home: both local-play account shortcuts visible", await p.locator("#ruHomeOffline").isVisible());
      await p.locator("#ruHomeSignIn").tap();
      await p.waitForSelector("#gate.open #gateForm");
      await gate.getByRole("button", { name: "Use without an account" }).tap();
      await p.locator("#ruHomeOffline").tap();
      check("Home: local play retains existing storage mode", await p.evaluate(() => localStorage.getItem("dmforge.offline") === "1" && !document.querySelector("#gate.open")));
      await p.locator("#installBtn").tap();
      check("iPhone: install help remains accessible after leaving sign-in", await help.isVisible());
    } finally { await iphone.close(); }
    const signUp = async (p, name, email) => {
      await p.goto(URL); await ready(p); await p.click("#ruHomeSignIn"); await p.waitForSelector("#gate.open");
      await p.click("text=New here? Create an account");
      await p.fill("#gName", name); await p.fill("#gEmail", email); await p.fill("#gPass", "password123");
      await p.click("#gateForm button[type=submit]");
    };
    const dm = await mk(true);
    await signUp(dm, "Kit", "kit@example.com"); await dm.waitForSelector("#dmForm");
    await dm.fill("#dCamp", "Velmor"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(() => Portal.cloud && Portal.isDM(), null, { timeout: 15000 });
    check("plain sign-in and campaign setup land on Home", await dm.locator("#view-home.active").isVisible());
    check("signed-in DM: local shortcut hidden; account management retained", await dm.evaluate(() => document.querySelector("#ruHomeOffline").hidden && document.querySelector("#ruHomeSignIn span").textContent === "Account & Campaigns"));
    // Show the genuine update UI explicitly; no reload is triggered by the test.
    for (const [width,height] of [[320,568],[390,760],[412,915],[844,390]]) {
      await dm.setViewportSize({width,height});
      if (width === 844) {
        // Short landscape moves update utilities into the tools drawer, not the sticky header.
        await dm.waitForFunction(() => document.querySelector("#ruDrawerUtilities #forgeUpdate"));
        await dm.evaluate(() => { document.querySelector("#forgeUpdate").hidden = false; });
        const hdr = await dm.locator("body > header").boundingBox();
        const reload = dm.locator("#ruDrawerUtilities #forgeReload");
        check("short landscape: update is out of the compact Home header", hdr.height <= 70 && !await reload.isVisible(), JSON.stringify(hdr));
        await dm.locator("#ruMobileMenu").tap();
        await reload.waitFor({state:"visible"});
        const box = await reload.boundingBox();
        check("short landscape: drawer exposes a 44px update control without overflow", box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
        await dm.locator("#fside #sideFoldBtn").tap();
        await dm.waitForFunction(() => !document.documentElement.classList.contains("fside-open"));
        await dm.evaluate(() => { document.querySelector("#forgeUpdate").hidden = true; });
        continue;
      }
      const state = await dm.evaluate(async () => {
        const update = document.querySelector("#forgeUpdate");
        update.hidden = false;
        const hdr = document.querySelector("body > header");
        const settle = () => new Promise(r => setTimeout(r, 270));
        await settle();
        const banner = update.getBoundingClientRect();
        const first = document.querySelector("#homeMain .home-camp").getBoundingClientRect();
        const scrolls = document.documentElement.scrollHeight > innerHeight + 1;
        window.scrollTo(0, document.documentElement.scrollHeight);
        await settle();
        const inFlow = !scrolls || hdr.getBoundingClientRect().top < -1;
        const reload = document.querySelector("#forgeReload").getBoundingClientRect();
        const tap = reload.height >= 44 && banner.right <= innerWidth;
        window.scrollTo(0,0); update.hidden = true;
        return {inFlow,tap,scrolls,overlap:banner.bottom > first.top+1,width:document.documentElement.scrollWidth};
      });
      check(`phone ${width}×${height}: update banner doesn't stay over Home content`,
        state.inFlow && state.tap && !state.overlap && state.width <= width + 1, JSON.stringify(state));
    }
    await dm.setViewportSize({width:320,height:640});

    const code = await dm.evaluate(async () => (await (await fetch("/api/me")).json()).campaigns[0].code);
    await dm.evaluate(() => { const c = Store.list()[0]; if (c) { c.loot = [{ id: "lt1", name: "Secret dragon hoard", notes: "" }]; Store.save(c); } });
    await dm.waitForTimeout(800);

    const dmLinks = await walk(dm, "DM (phone)", true);
    check("DM: the menu has the Tracker and the Party tab", dmLinks.includes("tracker") && dmLinks.includes("party"));
    check("DM: the Players heading shows", await dm.evaluate(() => [...document.querySelectorAll("#fside .fside-grp")].some(h => !h.hidden && h.textContent === "Players")));

    const pl = await mk(true);
    await signUp(pl, "Pia", "pia@example.com"); await pl.waitForSelector("#jCode");
    await pl.fill("#jCode", code); await pl.fill("#jName", "Pia"); await pl.click("#joinForm button[type=submit]"); await pl.click('#partyPick [data-pick="later"]');
    await pl.waitForFunction(() => Portal.cloud && !Portal.isDM(), null, { timeout: 15000 });
    await pl.waitForTimeout(500);
    const plLinks = await walk(pl, "player (phone)", true);
    check("player: Characters, Spells, Journal and Chat; no Tracker, Map or World", ["roster", "spells", "journal", "whispers"].every(v => plLinks.includes(v)) && !["tracker", "map", "world", "npc", "generate"].some(v => plLinks.includes(v)), plLinks.join(","));
    await pl.click("#mobileMore"); await pl.waitForTimeout(250);
    await pl.fill("#sideQ", "dragon hoard"); await pl.waitForTimeout(1200);
    check("player: a search shows no campaign notes", await pl.evaluate(() => !/Secret dragon hoard|Campaign "/.test(document.querySelector("#sideResults").textContent)));
    await pl.fill("#sideQ", "loot"); await pl.waitForTimeout(1200);
    check("player: a search shows no DM tabs", await pl.evaluate(() => ![...document.querySelectorAll("#sideResults [data-side-hit]")].some(b => /Tracker|Loot/.test(b.textContent))));
  } catch (e) { console.error(e); fails++; }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll signed-in side menu checks passed");
  process.exit(fails ? 1 : 0);
})();

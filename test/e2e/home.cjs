// The Realms Unbound shell (2026-12-09): Home is the first page, the top bar's links and drop-downs, and the phone's
// More button on Home. Run with:  npm run test:home
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

async function open(browser, URL, vp, hash = "") {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: "block", hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.__errs = [];
  p.on("pageerror", e => p.__errs.push(e.message));
  await p.goto(URL + hash); await p.waitForFunction(() => typeof route === "function", null, { timeout: 15000 }); await p.waitForTimeout(400);
  return { p, ctx };
}
const active = p => p.evaluate(() => document.querySelector("section.view.active")?.id);

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    /* laptop */
    let { p, ctx } = await open(browser, URL, { width: 1440, height: 900 });
    check("Home is the first page", await active(p) === "view-home");
    check("the page is called Realms Unbound", (await p.title()) === "Realms Unbound");
    check("Home's top-bar link is marked", await p.evaluate(() => document.querySelector('.ru-topnav [data-ru="home"]').classList.contains("active")));
    check("Home is full width, without the side menu", await p.evaluate(() => getComputedStyle(document.querySelector("#fside")).display === "none"));
    check("the hero art is the page background", await p.evaluate(() => /ru-hero-wide\.\w+\.webp/.test(getComputedStyle(document.body).backgroundImage)));
    check("six tool tiles and two roles", await p.evaluate(() => document.querySelectorAll("#view-home .ru-feature").length === 6 && document.querySelectorAll("#view-home .ru-role").length === 2));
    /* offline there is no party: its tabs are hidden in the top bar too */
    check("players' tabs are hidden offline", await p.evaluate(() => ["party", "journal", "whispers"].every(v => { const a = document.querySelector(`.ru-menu a[href="#${v}"]`); return a.hidden && getComputedStyle(a).display === "none"; })));
    check("every other tab is in the Tools or Compendium menus", await p.evaluate(() => [...document.querySelectorAll("#fside nav a[data-view]")].filter(a => !a.hidden).every(a => document.querySelector(`.ru-topnav a[href="#${a.dataset.view}"]`))));
    await p.click(".ru-drop:first-of-type summary"); await p.waitForTimeout(150);
    check("Tools opens its menu", await p.evaluate(() => document.querySelector(".ru-drop").open));
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("Escape closes it and focus goes back to Tools", await p.evaluate(() => !document.querySelector(".ru-drop").open && document.activeElement === document.querySelector(".ru-drop summary")));
    await p.click(".ru-drop:first-of-type summary"); await p.click('.ru-menu a[href="#npc"]'); await p.waitForTimeout(400);
    check("a menu choice opens its tab and closes the menu", await active(p) === "view-npc" && await p.evaluate(() => !document.querySelector(".ru-drop[open]")));
    check("the side menu is back on other tabs", await p.evaluate(() => getComputedStyle(document.querySelector("#fside")).display !== "none"));
    check("Tools is marked while one of its tabs is open", await p.evaluate(() => document.querySelector(".ru-drop summary").classList.contains("active")));
    await p.click(".ru-brand"); await p.waitForTimeout(400);
    check("the logo goes Home", await active(p) === "view-home");
    await p.click('#view-home .ru-feature[href="#spells"]'); await p.waitForTimeout(400);
    check("a Home tile opens its tab", await active(p) === "view-spells");
    check("no page errors on a laptop", !p.__errs.length, p.__errs.join(" | "));
    await ctx.close();

    /* phone: More still opens the side menu on Home */
    ({ p, ctx } = await open(browser, URL, { width: 390, height: 844 }));
    check("phone: Home is the first page", await active(p) === "view-home");
    check("phone: nothing scrolls sideways", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click("#mobileMore"); await p.waitForTimeout(300);
    check("phone: More opens the side menu on Home", await p.evaluate(() => { const r = document.querySelector("#fside").getBoundingClientRect(); return document.documentElement.classList.contains("fside-open") && r.width > 0 && r.left >= 0; }));
    check("no page errors on a phone", !p.__errs.length, p.__errs.join(" | "));
    await ctx.close();
  } catch (e) { console.error(e); fails++; }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Home checks passed");
  process.exit(fails ? 1 : 0);
})();

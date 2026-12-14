// The player tour (2026-12-14): auto-start for a player on first visit, replay from "? How to use", skip, Escape,
// spotlight on a laptop, centred card on a phone, and the "seen" key. Run with:  npm run test:tour
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
async function open(browser, URL, vp) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: "block", hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); window.TOUR_FORCE = true; });
  const p = await ctx.newPage(); p.__errs = [];
  p.on("pageerror", e => p.__errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => typeof route === "function", null, { timeout: 15000 }); await p.waitForTimeout(500);
  return { p, ctx };
}
(async () => {
  await new Promise(r => server.listen(8888, r));
  const URL = "http://localhost:8888/", browser = await chromium.launch();
  /* laptop, offline visitor: no automatic tour, but the button plays it */
  let { p, ctx } = await open(browser, URL, { width: 1280, height: 800 });
  await p.waitForTimeout(1500);
  check("no tour by itself for someone who is not a signed-in player", !(await p.$("#tourLayer")));
  check("the How to use button is hidden from anyone who is not a signed-in player", !(await p.isVisible("#tourBtn")));
  await p.evaluate(() => document.body.classList.add("portal-player"));
  await p.waitForSelector("#tourCard", { timeout: 4000 }).catch(() => {});
  await p.click('[data-tour="skip"]');
  await p.click("#tourBtn");
  check("How to use opens the tour", !!(await p.$("#tourCard")));
  check("it is a labelled dialog", await p.evaluate(() => { const c = document.getElementById("tourCard"); return c.getAttribute("role") === "dialog" && !!document.getElementById(c.getAttribute("aria-labelledby"))?.textContent; }));
  await p.click('[data-tour="next"]');
  const spot = await p.evaluate(() => { const s = document.getElementById("tourSpot"), a = document.querySelector('#fside nav a[data-view="roster"]'); const r = s.getBoundingClientRect(), t = a.getBoundingClientRect(); return { shown: !s.hidden, covers: r.left <= t.left && r.right >= t.right && r.top <= t.top && r.bottom >= t.bottom }; });
  check("step 2 spotlights the Characters link", spot.shown && spot.covers, JSON.stringify(spot));
  await p.keyboard.press("ArrowRight");
  check("arrow keys move on", /Spells/.test(await p.textContent("#tourTitle")));
  await p.click('[data-tour="back"]');
  check("Back goes back", /Characters/.test(await p.textContent("#tourTitle")));
  await p.keyboard.press("Escape");
  check("Escape closes it and marks it seen", !(await p.$("#tourLayer")) && (await p.evaluate(() => localStorage.getItem("dmforge.tour.v1"))) === "1");
  await p.click("#tourBtn");
  for (let i = 0; i < 20 && (await p.$("#tourLayer")); i++) await p.click('[data-tour="next"]');
  check("Next through to Done closes the tour", !(await p.$("#tourLayer")));
  check("no page errors (laptop)", !p.__errs.length, p.__errs.join("; "));
  await ctx.close();
  /* a signed-in player's first visit starts it by itself, once */
  ({ p, ctx } = await open(browser, URL, { width: 1280, height: 800 }));
  await p.evaluate(() => document.body.classList.add("portal-player"));
  await p.waitForSelector("#tourCard", { timeout: 5000 }).catch(() => {});
  check("a signed-in player's first visit starts the tour", !!(await p.$("#tourCard")));
  await p.click('[data-tour="skip"]');
  await p.reload(); await p.waitForFunction(() => typeof route === "function"); await p.evaluate(() => document.body.classList.add("portal-player")); await p.waitForTimeout(1500);
  check("after skipping it does not start again", !(await p.$("#tourLayer")));
  await ctx.close();
  /* phone: centred card, no spotlight over the closed menu */
  ({ p, ctx } = await open(browser, URL, { width: 390, height: 780 }));
  await p.evaluate(() => { localStorage.setItem("dmforge.tour.v1", "1"); document.body.classList.add("portal-player"); document.getElementById("tourBtn").click(); });
  await p.click('[data-tour="next"]');
  const ph = await p.evaluate(() => { const c = document.getElementById("tourCard").getBoundingClientRect(); return { spotHidden: document.getElementById("tourSpot").hidden, inside: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, hint: /☰/.test(document.getElementById("tourCard").textContent) }; });
  check("phone: centred card on screen with the menu hint", ph.spotHidden && ph.inside && ph.hint, JSON.stringify(ph));
  check("no page errors (phone)", !p.__errs.length, p.__errs.join("; "));
  await ctx.close();
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
})();

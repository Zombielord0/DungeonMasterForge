// Roll, spell and fight effects (2026-12-16).
// Run with:  npm run test:fx
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const mk = async reducedMotion => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block", reducedMotion });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(URL + "#tracker"); await p.waitForFunction(() => typeof fxRoll === "function" && $("#storeBadge").textContent !== "Connecting…", null, { timeout: 15000 });
    return p;
  };
  const p = await mk("no-preference");
  await p.evaluate(() => fxRoll({ label: "Attack", d: [20], keep: 20, total: 25, nat20: true }));
  check("a natural 20 shows the gold die", await p.locator(".fx-roll.fx-nat20").count() === 1);
  await p.evaluate(() => { document.getElementById("fxLayer").innerHTML = ""; fxRoll({ label: "Cure Wounds", total: 105 }); });
  check("a healing total over 20 floats a number, not a d20 die", await p.locator(".fx-roll").count() === 0 && await p.locator(".fx-num").count() === 1);
  await p.evaluate(() => fxRoll({ label: "Cast Fire Bolt", school: "Evocation", total: "✦" }));
  check("a cast shows a burst", await p.locator(".fx-cast").count() === 1);
  await p.waitForTimeout(1900);
  check("the effects clean themselves up", await p.locator("#fxLayer > *").count() === 0);
  check("the effect layer never catches clicks", await p.evaluate(() => getComputedStyle(document.getElementById("fxLayer")).pointerEvents === "none"));
  await p.evaluate(() => localStorage.setItem("dmforge.fx.v1", "off"));
  await p.evaluate(() => fxRoll({ label: "Attack", d: [10], keep: 10, total: 15 }));
  check("the ✨ switch (off) stops the effects", await p.locator(".fx-roll").count() === 0);
  check("no page errors", p.errs.length === 0, p.errs.join("; "));
  const q = await mk("reduce");
  await q.evaluate(() => fxRoll({ label: "Attack", d: [20], keep: 20, total: 25, nat20: true }));
  check("reduced motion shows no effects", await q.locator(".fx-roll").count() === 0);
  await browser.close(); server.close();
  console.log(fails ? `${fails} check(s) failed` : "All effects checks passed"); process.exit(fails ? 1 : 0);
})();

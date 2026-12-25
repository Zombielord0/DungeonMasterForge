// The public pages outside the app (discover, advertise and its thank-you page). Run with:  npm run test:pages
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const GOOGLE = /googlesyndication\.com/; // the test never loads real ads
const missing = [];
let posted = "";
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : /^\/(discover|advertise)$/.test(u.pathname) ? u.pathname + ".html" /* as Netlify does */ : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (req.method === "POST") req.on("data", d => { posted += d; });
  fs.readFile(f, (e, b) => { if (e) { if (!/^\/(api\/|portal\.js)/.test(u.pathname)) missing.push(u.pathname); res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL_ = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {});
  try {
    for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1440, 900]]) {
      const p = await browser.newPage({ viewport: { width: w, height: h }, serviceWorkers: "block" });
      await p.route(GOOGLE, r => r.abort());
      for (const name of ["discover", "advertise", "privacy", "advertise-thanks"]) {
        await p.goto(`${URL_}${name}.html`);
        const r = await p.evaluate(async () => {
          for (const i of document.images) { i.loading = "eager"; await i.decode().catch(() => {}); }
          return { over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length, broken: [...document.images].filter(i => !i.naturalWidth).map(i => i.src), alt: [...document.images].every(i => i.hasAttribute("alt")) };
        });
        check(`${name} at ${w}px: fits, one heading, every picture loads`, r.over <= 0 && r.h1 === 1 && !r.broken.length && r.alt, JSON.stringify(r));
      }
      await p.close();
    }
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
    await ctx.route(GOOGLE, r => r.abort());
    await p.goto(URL_ + "discover.html");
    check("discover: the main button opens the app", await p.locator(".hero .btn").getAttribute("href") === "/");
    await p.keyboard.press("Tab");
    check("keyboard: the first stop is Skip to content", await p.evaluate(() => document.activeElement.className === "skip"));
    await p.goto(URL_ + "advertise.html");
    const form = p.locator("form[name=advertise]");
    check("advertise: Netlify can find the form, and its spam trap is hidden", await form.getAttribute("data-netlify") === "true" && await form.getAttribute("netlify-honeypot") === "website-2" && !(await form.locator("[name=website-2]").isVisible()));
    await form.getByRole("button", { name: "Send" }).click();
    check("advertise: an empty form isn't sent", p.url().endsWith("/advertise.html"));
    await form.getByLabel("Your name").fill("Test"); await form.getByLabel("Email").fill("test@example.com"); await form.getByLabel(/promote, and when/).fill("Dice");
    await form.getByRole("button", { name: "Send" }).click(); await p.waitForURL(/advertise-thanks/);
    check("advertise: sending goes to the thank-you page with the form's name", /form-name=advertise/.test(posted) && await p.getByRole("heading", { level: 1 }).innerText() === "Your message is on its way", posted);

    await p.goto(URL_ + "privacy.html");
    check("privacy: says how Google's ad cookies work and has its own form", /Third-party vendors, including Google, use cookies/.test(await p.locator("article").innerText()) && await p.locator("form[name=privacy][data-netlify=true]").count() === 1);
    const id = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "ads.json"), "utf8")).publisher, built = n => fs.readFileSync(path.join(ROOT, n), "utf8");
    const scripts = ["index", "discover", "advertise", "privacy", "advertise-thanks"].filter(n => /adsbygoogle/.test(built(n + ".html"))), tagged = ["index", "discover"].filter(n => built(n + ".html").includes(`<meta name="google-adsense-account" content="ca-${id}">`));
    if (id) check("ads: ads.txt and the ownership tag carry the publisher ID, and only discover loads Google's script", built("ads.txt") === `google.com, ${id}, DIRECT, f08c47fec0942fa0\n` && tagged.length === 2 && scripts.join() === "discover" && built("discover.html").includes(`adsbygoogle.js?client=ca-${id}"`), `${scripts} | ${tagged}`);
    else check("ads are off: no page loads anything from Google", !scripts.length && !/google-adsense/.test(built("index.html") + built("discover.html")) && !fs.existsSync(path.join(ROOT, "ads.txt")));

    // the offline helper keeps each page apart from the app's own page
    await p.goto(URL_); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => navigator.serviceWorker.controller || (location.reload(), false)).catch(() => {});
    await p.goto(URL_ + "discover"); await p.waitForTimeout(400); await p.goto(URL_ + "manifest.webmanifest").catch(() => {}); await p.waitForTimeout(200); // a plain file and the short address must not replace the app's saved page
    await ctx.setOffline(true);
    await p.goto(URL_ + "discover.html"); const page = await p.title();
    await p.goto(URL_); const app = await p.title();
    check("offline: the page and the app each open as themselves", /run your 5e campaign/.test(page) && app === "Realms Unbound", `${page} | ${app}`);
    check("nothing the pages ask for is missing", !missing.length, missing.join(", "));
  } finally { await browser.close(); server.close(); }
  console.log(fails ? `${fails} failed` : "All passed"); process.exit(fails ? 1 : 0);
})();

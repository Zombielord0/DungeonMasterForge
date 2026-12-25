// The bell's older entries (2026-12-21): the newest What's new entries are in the app's code, the rest load when the bell
// is first opened. Run: npm run test:news
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { readFileSync, readdirSync } = require("node:fs");
const { resolve, sep, extname } = require("node:path");
const { chromium } = require("playwright");
const root = resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };
let block = false; /* when true, the archive file can't be fetched (a phone that went offline before opening the bell) */
const plain = createServer(async (req, res) => { try { const p = new URL(req.url, "http://x").pathname; const f = resolve(root, "." + (p === "/" ? "/index.html" : p)); if (!f.startsWith(root + sep)) throw 0; res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" }).end(await readFile(f)); } catch { if (!res.headersSent) res.writeHead(404).end(); else res.end(); } });
const server = createServer((req, res) => { if (block && /\/assets\/news-archive\./.test(req.url)) { res.writeHead(503); res.end(); return; } plain.emit("request", req, res); });
(async () => {
  let browser;
  try {
    // the source keeps every entry; the build splits them
    const src = readFileSync(resolve(__dirname, "../../src/app/18-news.js"), "utf8").replace(/\r\n/g, "\n");
    const from = src.indexOf("const NEWS = [\n"), everything = require("node:vm").runInNewContext("[" + src.slice(from + 15, src.indexOf("\n];", from)) + "\n]");
    const total = everything.length;
    const assets = readdirSync(resolve(root, "assets"));
    const app = readFileSync(resolve(root, "assets", assets.find(f => /^app\.[0-9a-f]+\.js$/.test(f))), "utf8");
    const archive = readFileSync(resolve(root, "assets", assets.find(f => /^news-archive\.[0-9a-f]+\.js$/.test(f))), "utf8");
    const oldest = everything[total - 1].id;
    assert.ok(total > 100, "the source has the whole history");
    assert.ok(!app.includes(oldest) && archive.includes(oldest), "the oldest entry is in the archive file, not the app's code");
    assert.ok(!readFileSync(resolve(root, "sw.js"), "utf8").includes("/assets/news-archive."), "the archive isn't downloaded ahead of time by the offline helper (it's kept once the bell has loaded it)");

    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const open = async (seenAll) => {
      const ctx = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1200, height: 900 } });
      await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const page = await ctx.newPage(); page.errors = [];
      page.on("pageerror", e => page.errors.push(e.message));
      await page.goto("http://127.0.0.1:" + server.address().port + "/#roster");
      await page.waitForFunction(() => typeof newsOpen === "function" && typeof route === "function");
      return page;
    };

    // 1. a first visit: nothing counts as new, the recent entries show at once, the older ones follow
    let page = await open();
    const start = await page.evaluate(() => ({ recent: NEWS.length, badge: document.getElementById("newsN").hidden, loaded: !!newsOld, asked: performance.getEntriesByType("resource").some(r => /news-archive/.test(r.name)) }));
    assert.equal(start.recent, 30, "the app's code holds the 30 newest entries");
    assert.ok(start.badge, "a first visit has no unread count");
    assert.ok(!start.loaded && !start.asked, "the archive isn't fetched before the bell is opened");
    await page.click("#newsBtn");
    assert.ok(await page.locator("#newsList .news-item").count() >= 30, "recent entries show at once");
    await page.waitForFunction(n => document.querySelectorAll("#newsList .news-item").length === n, total, { timeout: 30000 });
    const all = await page.evaluate(() => ({ more: !!document.querySelector("#newsList .news-more"), unread: document.querySelectorAll("#newsList .news-item.unread, #newsList .news-new").length,
      order: [...document.querySelectorAll("#newsList .news-item h4")].slice(28, 32).map(h => h.firstChild.textContent.trim()), want: NEWS.slice(28).concat(newsOld.slice(0, 2)).map(x => x.title),
      dupes: (() => { const ids = NEWS.concat(newsOld).map(x => x.id); return ids.length - new Set(ids).size; })() }));
    assert.ok(!all.more, "the loading line goes away");
    assert.equal(all.unread, 0, "older entries are never marked New on a first visit");
    assert.deepEqual(all.order, all.want, "older entries follow the recent ones in order");
    assert.equal(all.dupes, 0, "no entry is in both lists");
    // opening again uses the loaded copy: no second request, everything there at once
    await page.click("#newsClose"); await page.click("#newsBtn");
    assert.equal(await page.locator("#newsList .news-item").count(), total, "a second opening shows everything at once");
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter(r => /news-archive/.test(r.name)).length), 1, "the archive is fetched once");
    assert.deepEqual(page.errors, []);
    await page.context().close();

    // 2. someone who hasn't seen the two newest: they count and show as New; an old entry they never opened doesn't
    page = await open();
    await page.evaluate(() => { localStorage.setItem("dmforge.newsSeen", JSON.stringify(NEWS.slice(2).map(x => x.id))); newsBadge(); });
    assert.equal(await page.locator("#newsN").textContent(), "2", "the count comes from the recent entries");
    await page.click("#newsBtn");
    await page.waitForFunction(n => document.querySelectorAll("#newsList .news-item").length === n, total, { timeout: 30000 });
    assert.equal(await page.locator("#newsList .news-item.unread").count(), 2, "only the two unseen recent entries are New");
    assert.ok(await page.locator("#newsN").isHidden(), "opening the bell clears the count");
    assert.deepEqual(page.errors, []);
    await page.context().close();

    // 3. the archive can't be fetched: the recent entries still show, with a plain line, and a later opening tries again
    block = true; page = await open();
    await page.click("#newsBtn");
    await page.waitForFunction(() => /couldn't load/.test(document.querySelector("#newsList .news-more")?.textContent || ""), null, { timeout: 30000 });
    assert.equal(await page.locator("#newsList .news-item").count(), 30, "recent entries still show without the archive");
    block = false;
    await page.click("#newsClose"); await page.click("#newsBtn");
    await page.waitForFunction(n => document.querySelectorAll("#newsList .news-item").length === n, total, { timeout: 30000 });
    assert.deepEqual(page.errors, []);
    console.log("news-archive: ok");
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

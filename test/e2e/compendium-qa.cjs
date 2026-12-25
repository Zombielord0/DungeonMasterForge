// Compendium QA (2026-12-20): CR search, book codes, free-rules item source lines. Run: npm run test:compendium-qa
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve, sep, extname } = require("node:path");
const { chromium } = require("playwright");
const root = resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };
const server = createServer(async (req, res) => { try { const p = new URL(req.url, "http://x").pathname; const f = resolve(root, "." + (p === "/" ? "/index.html" : p)); if (!f.startsWith(root + sep)) throw 0; res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" }).end(await readFile(f)); } catch { if (!res.headersSent) res.writeHead(404).end(); else res.end(); } });
(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const ctx = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1200, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://127.0.0.1:" + server.address().port + "/#compendium");
    await page.locator("#compendiumResults [data-compendium-result]").first().waitFor({ timeout: 60000 });
    const r = await page.evaluate(async () => {
      const find = async (query, ed, type) => (await compendiumMatches({ query, ed, type })).rows;
      const cr = await find("cr 1/4", "2014", "Monster");
      const phb = await find("phb", "2014", "");
      const dmg = await find("dmg", "2014", "Item");
      const fire = await find("fire ball", "2014", "Spell");
      const plus = await find("+1", "2014", "Item");
      const lb = (await find("longbow", "2024", "Item")).find(x => x.name === "Longbow");
      const b = document.createElement("button"); document.body.append(b);
      await lb.open(b); await new Promise(r => setTimeout(r, 100));
      const text = document.querySelector("dialog[open]").innerText;
      return { cr: cr.length, crBad: cr.filter(x => !/CR 1\/4/.test(x.group)).map(x => x.name + ":" + x.group).slice(0, 5),
        phb: phb.length, phbBad: phb.filter(x => !/Player/.test(x.source)).length, dmg: dmg.length, dmgBad: dmg.filter(x => !/Dungeon Master/.test(x.source)).length,
        fire: fire.map(x => x.name), plusBad: plus.filter(x => !/\b1\b/.test(x.name + " " + x.source)).length, lbText: /Source: SRD 5\.2/.test(text) };
    });
    assert.ok(r.cr > 10 && r.crBad.length === 0, "cr 1/4 must list only CR 1/4 monsters: " + JSON.stringify(r.crBad));
    assert.ok(r.phb > 100 && r.phbBad === 0, "'phb' finds Player's Handbook entries");
    assert.ok(r.dmg > 50 && r.dmgBad === 0, "'dmg' finds Dungeon Master's Guide items");
    assert.ok(r.fire.includes("Fireball"), "'fire ball' still finds Fireball");
    assert.equal(r.fire[0].includes("Delayed"), false, "'fire ball' ranks Fireball before Delayed Blast Fireball");
    assert.equal(r.plusBad, 0, "a bare number matches only whole numbers (not 'SRD 5.1' or CR 14)");
    assert.ok(r.lbText, "a free-rules item names its SRD source");
    assert.deepEqual(errors, []);
    console.log("compendium-qa: ok");
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

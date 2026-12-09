// npm run test:lorwyn-species: the Lorwyn species that use another species' rules (Boggart, Faerie, Flamekin, Kithkin)
// put those traits on the character sheet (found by the C3 QA hunt, 2026-12-09: they used to give a character nothing).
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    try {
      const body = await readFile(file);
      const type = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(file)];
      if (type) res.setHeader("Content-Type", type);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#compendium`);
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof raceList === "function");
    const r = await page.evaluate(() => {
      const make = (race, level) => {
        const c = generateCharacter({ seed: "lorwyn", ed: "2024", race, sub: "none", cls: "Fighter", level, bonus: "fixed" });
        pcEnsure(c); c.inv = []; pcRecompute(c);
        return { traits: raceInfo("2024", race, null).traits, senses: speciesSenses(c), sadv: c.sadv, res: c.res, spells: (c.prepared || []).map(x => x.n || x.name || x) };
      };
      return { boggart: make("Boggart", 1), flamekin: make("Flamekin", 5), faerie: make("Faerie", 5), kithkin: make("Kithkin", 1) };
    });
    assert.ok(r.boggart.senses.includes("Darkvision 60 ft"), "Boggart darkvision");
    assert.ok(r.boggart.sadv.includes("charmed"), "Boggart Fey Ancestry");
    assert.ok(r.boggart.traits.includes("Fury of the Small"));
    assert.ok(r.flamekin.senses.includes("Darkvision 60 ft"), "Flamekin darkvision");
    assert.ok(r.flamekin.res.includes("fire"));
    assert.deepEqual(r.flamekin.spells, ["Produce Flame", "Burning Hands", "Flame Blade"]);
    assert.deepEqual(r.faerie.spells, ["Druidcraft", "Faerie Fire", "Enlarge/Reduce"]);
    assert.ok(r.kithkin.sadv.includes("frightened"), "Kithkin Brave");
    assert.ok(r.kithkin.traits.includes("Naturally Stealthy"));
    assert.deepEqual(errors, []);
    console.log("PASS lorwyn species traits");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

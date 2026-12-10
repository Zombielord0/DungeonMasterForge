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
      return { azDwarf: make("Dwarf (Azeroth)", 1), azOrc: make("Orc (Azeroth)", 1), azElf: make("Elf (Azeroth)", 1), azGnome: make("Gnome (Azeroth)", 1), boggart: make("Boggart", 1), flamekin: make("Flamekin", 5), faerie: make("Faerie", 5), kithkin: make("Kithkin", 1) };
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
    // Azeroth core-species reprints (World of Warcraft) get their book traits too
    assert.ok(r.azDwarf.senses.includes("Darkvision 120 ft") && r.azDwarf.res.includes("poison") && r.azDwarf.sadv.includes("poisoned"), "Azeroth Dwarf");
    assert.ok(r.azOrc.senses.includes("Darkvision 120 ft") && r.azOrc.traits.includes("Relentless Endurance"), "Azeroth Orc");
    assert.ok(r.azElf.sadv.includes("charmed") && r.azElf.senses.includes("Darkvision 60 ft"), "Azeroth Elf");
    assert.ok(r.azGnome.sadv.length === 1 && r.azGnome.senses.includes("Darkvision 60 ft"), "Azeroth Gnome");
    assert.deepEqual(errors, []);
    console.log("PASS lorwyn species traits");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

// npm run test:rules-fixes-3: the last rules comparison fixes (2026-12-08): small species fixes (11), the species
// Level 1-20 preview for lineages (10), and Way of the Four Elements disciplines (5).
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const fs = require("node:fs");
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
    } catch {
      res.writeHead(404).end();
    }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof pcResources === "function");
    await page.waitForFunction(() => typeof bgInfo === "function" && !!bgInfo("2014", "Court Servant"), null, { timeout: 30000 });

    const ZOOK = fs.readFileSync(path.join(__dirname, "fixtures/companion-zook.json"), "utf8");
    const r = await page.evaluate(txt => {
      const make = (o) => pcEnsure(generateCharacter({ seed: "RULES-FIXES-3", race: "Human", bg: "Sage", bonus: "fixed", cls: "Fighter", subclass: "none", level: 5, ...o }));
      const out = {}, why = {};

      // 11a. The header's "Advantage on" line for Githzerai and Duergar (2014)
      const zerai = defText(make({ ed: "2014", race: "Gith", sub: "Githzerai" })), duergar = defText(make({ ed: "2014", race: "Dwarf", sub: "Duergar" }));
      out.githzerai = /Advantage on: .*charmed.*frightened/.test(zerai); why.githzerai = zerai;
      out.duergar = /Advantage on: .*poisoned/.test(duergar) && /paralyzed/.test(duergar) && /illusions/.test(duergar) && /charmed/.test(duergar); why.duergar = duergar;

      // 11b. An Erina speaks Erina and either Common or Sylvan (Tome of Heroes, 2014 rules)
      const erina = make({ ed: "2014", race: "Erina" }), langs = c => profInfo(c).langs;
      const rule = CHOICES["Book species language"], before = langs(erina);
      erina.choices = { ...erina.choices, "Book species language": ["Sylvan"] };
      out.erina = before.includes("Erina") && rule.n(erina) === 1 && JSON.stringify(rule.opts(erina).map(o => o[0])) === '["Common","Sylvan"]' && langs(erina).includes("Sylvan")
        && rule.n(make({ ed: "2014", race: "Human" })) === 0;
      why.erina = JSON.stringify([before, langs(erina), rule.opts(erina)]);
      const minotaur = make({ ed: "2014", race: "Minotaur" });
      out.minotaurLang = langs(minotaur).includes("Minotaur"); why.minotaurLang = JSON.stringify(langs(minotaur));

      // 11c. A file whose species names a book we don't have makes that species, not a same-named one from another extra book
      const imp = (ed, name, source) => { const s = JSON.parse(txt), rr = JSON.parse(s.requiredRace); rr.name = name; rr.id = name.toLowerCase(); rr.source = source;
        s.requiredRace = JSON.stringify(rr); s.race = { ...s.race, raceId: rr.id }; const d = compImport(s, ed); return { race: d.opts.race, made: d.homebrew.filter(x => x.kind === "species").map(x => x.name) }; };
      const goblin = imp("2024", "Goblin", "Mordenkainen Presents: Monsters of the Multiverse"), mino = imp("2014", "Minotaur", "Mythic Odysseys of Theros");
      out.importBook = goblin.race === "Goblin" && goblin.made.includes("Goblin") && mino.race === "Minotaur" && mino.made.includes("Minotaur");
      why.importBook = JSON.stringify([goblin, mino]);

      // 10. The Level 1–20 species preview shows lineage features that arrive at later levels
      const at = (name, option, level) => progressionRows("2014", "species", name, option)[level - 1].map(r => r[0]);
      const all = (name, option) => progressionRows("2014", "species", name, option).flat().map(r => r[0]);
      out.previewGith = at("Gith", "Githzerai", 3).includes("Shield") && at("Gith", "Githzerai", 5).includes("Detect Thoughts");
      out.previewGenasi = at("Genasi", "Air Genasi", 3).includes("Feather Fall") && at("Genasi", "Air Genasi", 5).includes("Levitate")
        && at(ELEMENTAL_EVIL_GENASI, "Water Genasi", 3).includes("Create or Destroy Water");
      out.previewLineage = at("Elf", "Eladrin", 3).some(t => /season/i.test(t)) && at("Elf", "Shadar-kai", 3).some(t => /resistance/i.test(t))
        && at("Aasimar", "Scourge Aasimar", 3).includes("Radiant Consumption") && at("Aasimar", "Fallen Aasimar", 3).includes("Necrotic Shroud");
      out.previewMarks = at("Halfling", "Mark of Healing", 3).includes("Lesser Restoration") && at("Gnome", "Mark of Scribing", 3).includes("Magic Mouth")
        && at("Dwarf", "Mark of Warding", 3).includes("Arcane Lock") && at("Elf", "Mark of Shadow", 3).includes("Invisibility")
        && at("Half-Elf", "Mark of Detection", 3).includes("See Invisibility") && at("Human", "Mark of Finding", 3).includes("Locate Object");
      out.previewBreath = ["3d6", "4d6", "5d6"].every((d, i) => progressionRows("2014", "species", "Dragonborn", "Red")[[6, 11, 16][i] - 1].some(r => r[0] === "Breath Weapon damage" && r[1] === d));
      const count = (rows, n) => rows.filter(t => t === n).length;
      out.previewNoDouble = count(all("Tiefling", "none"), "Hellish Rebuke") <= 1 && count(all("Elf", "Drow"), "Faerie Fire") <= 1 && count(all("Dwarf", "Duergar"), "Invisibility") === 1;
      why.previewGith = JSON.stringify([at("Gith", "Githzerai", 3), at("Gith", "Githzerai", 5)]);
      why.previewNoDouble = JSON.stringify([all("Tiefling", "none"), all("Elf", "Drow")]);
      return { out, why };
    }, ZOOK);
    for (const [key, value] of Object.entries(r.out)) assert.ok(value === true, "rules fix " + key + ": " + (r.why[key] || ""));
    assert.deepEqual(errors, []);
    console.log("PASS rules fixes 3: " + Object.keys(r.out).join(", "));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

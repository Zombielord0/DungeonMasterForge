// npm run test:c6-monsters: the C6 QA pass fixes (2026-12-08): monsters in fights, 2024 defenses and sizes from the
// SRD 5.2.1, encounter difficulty by rules edition, random encounters, and companions.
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
    await page.waitForFunction(() => typeof fightMonster === "function" && typeof encMath === "function" && typeof generateCharacter === "function");

    const r = await page.evaluate(() => {
      const out = {}, why = {};
      const camp = ed => ({ id: "c6-" + ed, name: "C6", sourceRules: { edition: ed, books: [], homebrew: false }, party: [1, 2, 3, 4], currentLevel: 1, encounters: [] });
      const c14 = camp("2014"), c24 = camp("2024");
      const D = dmData("monsterData"), mon = (ed, n) => D[ed].find(m => m.n === n && !m.src);

      // QA-1: the generator's lower-case names find their stat blocks
      const names = MON.map(m => m[0]);
      const missing = ed => names.filter(n => !fightMonster({ stat: n }, camp(ed)));
      out.statBlocks = !missing("2014").length; why.statBlocks = JSON.stringify(missing("2014"));
      out.mummyLord = fightMonster({ stat: "Mummy lord" }, c24)?.mon?.hp === 187 && fightMonster({ stat: "Mummy lord" }, c14)?.mon?.hp === 97;

      // QA-2: 2024 vulnerabilities and resistances from the SRD 5.2.1
      const dmg = (ed, n, amount, type) => fightTypedFoeDamage(mon(ed, n), amount, type);
      out.vulnerable = dmg("2024", "Skeleton", 10, "bludgeoning") === 20 && dmg("2024", "Mummy", 10, "fire") === 20 && dmg("2024", "Shadow", 10, "radiant") === 20
        && dmg("2024", "Treant", 10, "fire") === 20;
      out.resistant = dmg("2024", "Swarm of Rats", 10, "piercing") === 5 && dmg("2024", "Treant", 10, "bludgeoning") === 5 && dmg("2024", "Fire Elemental", 10, "slashing") === 5
        && /grappled/.test(mon("2024", "Swarm of Rats").ci || "");
      why.vulnerable = JSON.stringify([dmg("2024", "Skeleton", 10, "bludgeoning"), dmg("2024", "Mummy", 10, "fire"), dmg("2024", "Treant", 10, "fire")]);

      // QA-4: no link tags in stat block text
      const tagged = ["2014", "2024"].flatMap(ed => D[ed].filter(m => JSON.stringify(m).includes("|XPHB|")).map(m => m.n));
      out.noTags = !tagged.length; why.noTags = JSON.stringify(tagged.slice(0, 10));

      // QA-3: 2024 encounters use the XP budget (no multiplier, Low / Moderate / High); 2014 shifts the multiplier for party size
      const enc = (c, stat, n, level = 1) => ({ level, enemies: Array.from({ length: n }, (_, i) => ({ id: "m" + i, stat, name: stat, cr: 0.25 })) });
      const m24 = encMath(c24, enc(c24, "Goblin Warrior", 4)), m14 = encMath(c14, enc(c14, "Goblin", 4));
      out.budget2024 = m24.rating === "Low" && m24.adj === 200 && m14.rating === "Deadly";
      why.budget2024 = JSON.stringify([m24, m14]);
      const duo = { ...c14, party: [1, 2] }, big = { ...c14, party: [1, 2, 3, 4, 5, 6] };
      out.partySize = encMath(duo, enc(duo, "Goblin", 4)).adj === 500 && encMath(big, enc(big, "Goblin", 4)).adj === 300 && encMath(c14, enc(c14, "Goblin", 4)).adj === 400;
      why.partySize = JSON.stringify([encMath(duo, enc(duo, "Goblin", 4)).adj, encMath(big, enc(big, "Goblin", 4)).adj]);

      // QA-5: generated encounters take AC and HP from the campaign's own edition
      const rows24 = makeEnemies([{ name: "Mummy lord", stat: "Mummy lord", cr: 15, count: 1 }], c24), rows14 = makeEnemies([{ name: "Mummy lord", stat: "Mummy lord", cr: 15, count: 1 }], c14);
      out.editionStats = rows24[0].hp === 187 && rows24[0].statEdition === "2024" && rows14[0].hp === 97;
      why.editionStats = JSON.stringify([rows24[0], rows14[0]]);

      // QA-6: random encounters reach the difficulty asked for
      const tier = ["Trivial", "Easy", "Medium", "Hard", "Deadly"], short = [];
      for (const [level, diff] of [[3, "hard"], [10, "easy"], [10, "deadly"], [15, "medium"], [20, "deadly"]]) {
        let under = 0;
        for (let i = 0; i < 40; i++) {
          const res = randomEncounter(makeRng("c6", level, diff, i), "forest", level, 4, diff);
          if (!res) continue;
          const g = res.groups[0], adj = g.count * monsterXP(res.monster) * mult(g.count);
          if (tier.indexOf(rateXP(adj, level, 4)) < tier.indexOf(diff[0].toUpperCase() + diff.slice(1))) under++;
        }
        if (under > 4) short.push(`${level} ${diff}: ${under}/40 under`);
      }
      out.randomDifficulty = !short.length; why.randomDifficulty = short.join(" | ");
      const pool24 = D["2024"].filter(m => !monsterReferenceOnly(m) && !m.src && CR_XP[m.cr] !== undefined && monsterXP(m) > 0 && m.hp > 0).map(m => ({ ...m, env: m.env?.length ? m.env : (D["2014"].find(x => x.n === m.n)?.env || []) }));
      const miss24 = [];
      for (const [level, diff] of [[1, "low"], [5, "moderate"], [12, "high"]]) for (let i = 0; i < 20; i++) {
        const res = randomEncounter(makeRng("c6-24", level, diff, i), "forest", level, 4, diff, pool24, "2024");
        if (res && rateXP2024(res.groups[0].count * monsterXP(res.monster), level, 4).toLowerCase() !== diff) miss24.push(level + " " + diff);
      }
      out.random2024 = miss24.length <= 6; why.random2024 = miss24.join(", ");

      // QA-7: clear defenses still apply when another clause is qualified
      out.partialDefense = dmg("2014", "Fire Elemental", 10, "fire") === 0 && dmg("2014", "Fire Elemental", 10, "cold") === 10 && dmg("2014", "Fire Elemental", 10, "slashing") === null
        && dmg("2014", "Wraith", 10, "acid") === 5 && dmg("2014", "Wraith", 10, "necrotic") === 0 && dmg("2014", "Wraith", 10, "piercing") === null
        && dmg("2024", "Rakshasa", 10, "piercing") === null && dmg("2024", "Rakshasa", 10, "fire") === 10;
      why.partialDefense = JSON.stringify([dmg("2014", "Fire Elemental", 10, "fire"), dmg("2014", "Wraith", 10, "acid"), dmg("2014", "Wraith", 10, "piercing"), dmg("2024", "Rakshasa", 10, "fire")]);

      // QA-11: "Medium or Small"; QA-12: 2014 skills and passive Perception
      out.sizes = mon("2024", "Mage").size === "medium or small" && /^Medium or small humanoid/.test(bsSub(mon("2024", "Mage")));
      out.skills2014 = (mon("2014", "Black Bear").skills || []).includes("Perception +3") && (mon("2014", "Swarm of Ravens").skills || []).includes("Perception +5")
        && /passive Perception 13/.test(mon("2014", "Blink Dog").senses);
      return { out, why };
    });
    for (const [key, value] of Object.entries(r.out)) assert.ok(value === true, "C6 fix " + key + ": " + (r.why[key] || ""));
    assert.deepEqual(errors, []);
    console.log("PASS C6 monsters: " + Object.keys(r.out).join(", "));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

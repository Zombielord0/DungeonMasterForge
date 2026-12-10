// npm run test:rules-fixes-2: the second batch of rules comparison fixes (2026-12-08): subclass use counters,
// Blessed Warrior and Druidic Warrior, book backgrounds' gold, and species names in imports.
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
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof pcResources === "function");
    await page.waitForFunction(() => typeof bgInfo === "function" && !!bgInfo("2014", "Court Servant"), null, { timeout: 30000 });

    const r = await page.evaluate(() => {
      const make = (o) => pcEnsure(generateCharacter({ seed: "RULES-FIXES-2", race: "Human", bg: "Sage", bonus: "fixed", ...o }));
      const out = {}, why = {};

      // 2. Use counters for subclass features: [rules, class, subclass, level, counter, recharge, uses (or null)]
      const want = [
        ["2014", "Cleric", "Grave Domain", 6, "Sentinel at Death's Door", "long"], ["2014", "Cleric", "Peace Domain", 1, "Emboldening Bond", "long", 2],
        ["2014", "Cleric", "Twilight Domain", 6, "Steps of Night", "long", 3], ["2014", "Cleric", "Forge Domain", 1, "Blessing of the Forge", "long", 1],
        ["2014", "Cleric", "Knowledge Domain", 17, "Visions of the Past", "short", 1], ["2014", "Sorcerer", "Divine Soul", 1, "Favored by the Gods", "short", 1],
        ["2014", "Sorcerer", "Clockwork Soul", 5, "Restore Balance", "long", 3], ["2014", "Warlock", "The Hexblade", 1, "Hexblade's Curse", "short", 1],
        ["2014", "Warlock", "The Hexblade", 6, "Accursed Specter", "long", 1], ["2014", "Warlock", "The Fathomless", 14, "Fathomless Plunge", "short", 1],
        ["2014", "Warlock", "The Genie", 1, "Bottled Respite", "long", 1], ["2014", "Wizard", "Bladesinging", 2, "Bladesong", "long", 2],
        ["2014", "Wizard", "School of Divination", 10, "The Third Eye", "short", 1], ["2024", "Wizard", "Diviner", 10, "The Third Eye", "short", 1],
        ["2014", "Barbarian", "Path of the Ancestral Guardian", 10, "Consult the Spirits", "short", 1], ["2014", "Barbarian", "Path of Wild Magic", 6, "Bolstering Magic", "long", 3],
        ["2014", "Druid", "Circle of Dreams", 10, "Hidden Paths", "long"], ["2014", "Druid", "Circle of the Shepherd", 14, "Faithful Summons", "long", 1],
        ["2014", "Bard", "College of Whispers", 14, "Shadow Lore", "long", 1], ["2014", "Bard", "College of Eloquence", 6, "Universal Speech", "long", 1],
        ["2014", "Bard", "College of Creation", 6, "Animating Performance", "long", 1], ["2014", "Ranger", "Horizon Walker", 7, "Ethereal Step", "short", 1],
        ["2014", "Ranger", "Monster Slayer", 11, "Magic-User's Nemesis", "short", 1], ["2014", "Ranger", "Swarmkeeper", 15, "Swarming Dispersal", "long", 5],
        ["2014", "Rogue", "Swashbuckler", 17, "Master Duelist", "short", 1]
      ];
      const bad = [];
      for (const [ed, cls, subclass, level, name, recharge, uses] of want) {
        const c = make({ ed, cls, subclass, level }), res = pcResources(c).find(x => x.name === name);
        if (!res || res.recharge !== recharge || uses != null && res.max !== uses || uses == null && !(res.max >= 1)) bad.push(`${subclass} ${name}: ${JSON.stringify(res)}`);
      }
      out.counters = !bad.length; why.counters = bad.join(" | ");
      // 2024 Bladesinger: Intelligence modifier uses (2024 PHB), not the proficiency bonus
      const bs = make({ ed: "2024", cls: "Wizard", subclass: "Bladesinger", level: 3 });
      out.bladesinger = pcResources(bs).find(x => x.name === "Bladesong")?.max === Math.max(1, bs.mods.int);
      // the use counter shows with the feature under Abilities
      out.abilities = pcAbilities(make({ ed: "2014", cls: "Warlock", subclass: "The Genie", level: 1 })).some(a => a.name === "Bottled Respite" && a.res);

      // 15. 2024 Paladin and Ranger: Blessed Warrior and Druidic Warrior instead of a Fighting Style feat, with two cantrips
      const paladin = make({ ed: "2024", cls: "Paladin", subclass: "none", level: 2 }), fighter = make({ ed: "2024", cls: "Fighter", subclass: "none", level: 2 });
      out.styleOptions = fightStyleOptions(paladin, 0).includes("Blessed Warrior") && !fightStyleOptions(paladin, 0).includes("Druidic Warrior") && !fightStyleOptions(fighter, 0).includes("Blessed Warrior");
      paladin.fightStyles = ["Blessed Warrior"]; paladin.choices = { ...paladin.choices, "Blessed Warrior Cantrips": ["Guidance", "Sacred Flame"] }; syncGrantedSpells(paladin);
      const knows = (c, n) => (c.prepared || []).some(s => s.n === n) || JSON.stringify(c.spell || {}).includes(`"${n}"`);
      out.blessed = CHOICES["Blessed Warrior Cantrips"].n(paladin) === 2 && knows(paladin, "Guidance") && knows(paladin, "Sacred Flame");
      why.blessed = JSON.stringify((paladin.prepared || []).map(s => s.n));
      const ranger = make({ ed: "2024", cls: "Ranger", subclass: "none", level: 2 });
      ranger.fightStyles = ["Druidic Warrior"]; ranger.choices = { ...ranger.choices, "Druidic Warrior Cantrips": ["Druidcraft", "Shillelagh"] }; syncGrantedSpells(ranger);
      out.druidic = fightStyleOptions(ranger, 0).includes("Druidic Warrior") && knows(ranger, "Druidcraft") && knows(ranger, "Shillelagh") && fightStyleText("Druidic Warrior").includes("Druid cantrips");
      why.druidic = JSON.stringify((ranger.prepared || []).map(s => s.n));
      out.noStyleNoCantrips = CHOICES["Blessed Warrior Cantrips"].n(make({ ed: "2024", cls: "Paladin", subclass: "none", level: 2 })) === 0;

      // 16. Book backgrounds: the money in the gear line becomes gold, and brackets keep their commas
      const court = bgInfo("2014", "Court Servant"), con = bgInfo("2024", "Con Artist"), scoundrel = bgInfo("2024", "Scoundrel");
      out.bgGold = court.gp === 20 && court.gear.includes("Pouch") && !court.gear.some(g => /gp/i.test(g)) && scoundrel.gp === 10;
      why.bgGold = JSON.stringify([court.gp, court.gear, scoundrel.gp]);
      out.bgBrackets = con.gp === 15 && con.gear.some(g => /^tools for your typical con \(such as .*\)$/i.test(g)) && scoundrel.gear.some(g => /1,000 ball bearings/.test(g));
      why.bgBrackets = JSON.stringify([con.gp, con.gear, scoundrel.gear]);
      // 17. Mulhorandi Tomb Raider: 26 gp, and the Waterskin is a Waterskin
      const tomb = bgInfo("2024", "Mulhorandi Tomb Raider");
      out.tombRaider = tomb.gp === 26 && tomb.gear.includes("Waterskin"); why.tombRaider = JSON.stringify([tomb.gp, tomb.gear]);

      // 7, 8, 9. Species names in imports
      const lin = n => JSON.stringify(impSpeciesLineage("2014", n));
      out.markName = lin("Mark of Sentinel Human") === '{"race":"Human","sub":"Mark of Sentinel"}' && lin("Mark of Healing Halfling") === '{"race":"Halfling","sub":"Mark of Healing"}';
      out.bracketName = lin("Dragonborn (Red)") === '{"race":"Dragonborn","sub":"Red"}';
      out.drowName = lin("Drow") === '{"race":"Elf","sub":"Drow"}' && lin("Human") === "null";
      why.markName = lin("Mark of Sentinel Human") + lin("Mark of Healing Halfling"); why.bracketName = lin("Dragonborn (Red)"); why.drowName = lin("Drow");
      // Owner, 2026-12-08: under 2014 rules a spell from a feat or species counts as "can cast at least one spell" (War Caster);
      // 2024 War Caster still needs the Spellcasting or Pact Magic feature.
      const warCaster = ed => featInfo(ed, "War Caster"), blocked = (ed, c) => !!featBlock(warCaster(ed), c, c.scores, c.level);
      const tiefling = make({ ed: "2014", cls: "Fighter", subclass: "none", level: 4, race: "Tiefling" }), human = make({ ed: "2014", cls: "Fighter", subclass: "none", level: 4 });
      const fey = make({ ed: "2014", cls: "Fighter", subclass: "none", level: 4 }); fey.feats.push({ l: 4, f: "Feat: Fey Touched" }); fey.choices = { ...fey.choices, "Feat casting ability: Fey Touched": ["int"] }; syncGrantedSpells(fey);
      const tiefling24 = make({ ed: "2024", cls: "Fighter", subclass: "none", level: 4, race: "Tiefling" });
      out.warCaster = !blocked("2014", tiefling) && !blocked("2014", fey) && blocked("2014", human) && blocked("2024", tiefling24);
      why.warCaster = JSON.stringify([blocked("2014", tiefling), blocked("2014", fey), blocked("2014", human), blocked("2024", tiefling24), (fey.prepared || []).map(x => x.n)]);
      return { out, why };
    });
    for (const [key, value] of Object.entries(r.out)) assert.ok(value === true, "rules fix " + key + ": " + (r.why[key] || ""));

    // Picking a level 20 Wizard's Spell Mastery spell froze the page for about 8 seconds (2026-12-08): every spell
    // looked up the whole feat list once per Dragonmark, and the feat list compared each book feat with every row.
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "SPELL-AUDIT", ed: "2024", cls: "Wizard", subclass: "", level: 20, race: "Human", sub: "" }));
      c.choices = { "Spell Mastery (1st level)": ["Magic Missile"], "Spell Mastery (2nd level)": ["Misty Step"], "Signature Spells": ["Fireball", "Fly"] };
      syncGrantedSpells(c);
      PCS.roster = [c]; RC.id = c.id; renderRosterTab();
    });
    const started = Date.now();
    await page.locator('[data-choice="Spell Mastery (2nd level)"]').selectOption("Scorching Ray", { timeout: 20000 });
    const took = Date.now() - started;
    assert.ok(took < 3000, "choosing a Spell Mastery spell took " + took + " ms");
    assert.match(await page.locator('#rcPrepared .prep-chip:has([data-spell="2024|Scorching Ray"])').textContent(), /Always prepared.*Spell Mastery/s);
    console.log("PASS a level 20 Wizard's Spell Mastery pick answers at once (" + took + " ms)");
    assert.deepEqual(errors, []);
    console.log("PASS rules fixes 2: " + Object.keys(r.out).join(", "));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

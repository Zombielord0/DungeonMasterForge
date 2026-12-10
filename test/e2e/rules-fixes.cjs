// npm run test:rules-fixes: the rules comparison fixes (QA passes on subclasses, species, backgrounds and feats, 2026-12-08).
// Each check is one bug the QA agents found, named by the owner's list number.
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
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof gestaltStats === "function");

    const r = await page.evaluate(() => {
      const make = (o) => pcEnsure(generateCharacter({ seed: "RULES-FIXES", race: "Human", bg: "Sage", bonus: "fixed", ...o }));
      const out = {};

      // 1. The 2014 Life Domain's level 7 domain spells are Death Ward and Guardian of Faith (PHB p. 60).
      const life = make({ ed: "2014", cls: "Cleric", subclass: "Life Domain", level: 7 });
      const prepared = n => life.prepared.some(p => p.n === n);
      out.life = prepared("Death Ward") && prepared("Guardian of Faith") && !prepared("Freedom of Movement");

      // 3. Bonus armor and weapon training from 2014 subclasses.
      const train = (cls, subclass, level, multi) => armorTraining(make({ ed: "2014", cls, subclass, level, ...(multi ? { multi } : {}) }));
      out.heavy = ["Forge Domain", "Order Domain", "Twilight Domain"].every(s => train("Cleric", s, 1).has("heavy"))
        && !train("Cleric", "Knowledge Domain", 1).has("heavy");
      const hex = train("Warlock", "The Hexblade", 1), swords = train("Bard", "College of Swords", 3), swords2 = train("Bard", "College of Swords", 2);
      out.hexArmor = hex.has("medium") && hex.has("shield");
      out.swordsArmor = swords.has("medium") && !swords2.has("medium");
      const weapon = n => ({ cat: "Martial Melee Weapons", n, st: [] });
      const prof = (o, n) => eqProficient(make({ ed: "2014", ...o }), weapon(n));
      out.martial = prof({ cls: "Warlock", subclass: "The Hexblade", level: 1 }, "Longsword") && prof({ cls: "Cleric", subclass: "Twilight Domain", level: 1 }, "Longsword")
        && prof({ cls: "Cleric", subclass: "Death Domain", level: 1 }, "Longsword") && !prof({ cls: "Cleric", subclass: "Knowledge Domain", level: 1 }, "Longsword");
      out.scimitar = prof({ cls: "Bard", subclass: "College of Swords", level: 3 }, "Scimitar") && !prof({ cls: "Bard", subclass: "College of Swords", level: 3 }, "Greatsword") && !prof({ cls: "Bard", subclass: "College of Lore", level: 3 }, "Scimitar");
      out.multiHeavy = train("Fighter", "none", 2, [{ cls: "Cleric", lv: 1, subclass: "Twilight Domain" }]).has("heavy")
        || train("Wizard", "none", 2, [{ cls: "Cleric", lv: 1, subclass: "Twilight Domain" }]).has("heavy");

      // 4. 2024 rest recharges: War Priest on a Short Rest; Warding Flare on a Long Rest, then a Short one from level 6
      //    (Improved Warding Flare); Misty Escape has no counter of its own (it uses Steps of the Fey). 2014 unchanged.
      const rest = (ed, cls, subclass, level, name) => pcResources(make({ ed, cls, subclass, level })).find(x => x.name === name)?.recharge;
      out.warPriest = rest("2024", "Cleric", "War Domain", 3, "War Priest attacks") === "short" && rest("2014", "Cleric", "War Domain", 1, "War Priest attacks") === "long";
      out.wardingFlare = rest("2024", "Cleric", "Light Domain", 3, "Warding Flare") === "long" && rest("2024", "Cleric", "Light Domain", 6, "Warding Flare") === "short"
        && rest("2014", "Cleric", "Light Domain", 6, "Warding Flare") === "long";
      out.mistyEscape = !rest("2024", "Warlock", "Archfey Patron", 6, "Misty Escape") && rest("2014", "Warlock", "The Archfey", 6, "Misty Escape") === "short";

      // 6. A 2024 Gestalt Dwarf in heavy armor without the Strength loses 10 ft, like every other 2024 species.
      const gestalt = race => { gbStart && gbStart(false); CB.gestalt = true; CB.ed = "2024"; cbStart();
        Object.assign(CB, { race, sub: "", cls: "Fighter", clsB: "Cleric", bg: "Soldier", level: 5, name: "G" });
        return JSON.stringify(gestaltStats(gbRecord()).speed); };
      const aasimar = gestalt("Aasimar"), dwarf = gestalt("Dwarf");
      out.gestaltDwarf = /needs STR/.test(aasimar) && /needs STR/.test(dwarf);

      // 12. A feat from the 2024 background counts as taken in the level-up feat picker.
      const soldier = make({ ed: "2024", cls: "Fighter", subclass: "none", level: 3, bg: "Soldier" });
      out.bgFeat = featTakenNames(soldier, 4).has("Savage Attacker");

      // 13. The 2024 "Ability Score Improvement" feat is the level-up's own Ability Score choice, so the feat picker hides it,
      //     and it's repeatable where it appears (2024 PHB).
      out.asi = !featPickerList("2024").some(F => F[0] === "Ability Score Improvement") && featRepeatable("Ability Score Improvement", "2024");

      // 14. A multiclass Fighter 3 / Paladin 2 has two Fighting Styles (one from each class).
      const fp = make({ ed: "2014", cls: "Fighter", subclass: "none", level: 3, multi: [{ cls: "Paladin", lv: 2, subclass: "none" }] });
      out.styles = fightSlots(fp) === 2 && fightSlots(make({ ed: "2014", cls: "Fighter", subclass: "none", level: 3 })) === 1;

      // 18. Fey Touched and Shadow Touched show once each in the 2024 feat list.
      const names = featList("2024").map(F => F[0]);
      out.touched = !names.includes("Fey-Touched") && !names.includes("Shadow-Touched") && names.includes("Fey Touched") && names.includes("Shadow Touched");

      // 19. The 2024 Boon of Spell Recall needs the Spellcasting or Pact Magic feature.
      const fighter19 = make({ ed: "2024", cls: "Fighter", subclass: "none", level: 19 }), wizard19 = make({ ed: "2024", cls: "Wizard", subclass: "none", level: 19 });
      const recall = featInfo("2024", "Boon of Spell Recall");
      out.recall = !!featBlock(recall, fighter19, fighter19.scores, 19) && !featBlock(recall, wizard19, wizard19.scores, 19);

      // 20. Under the 2014 rules only Elemental Adept repeats; 2024 adds Magic Initiate and Skilled.
      out.repeat = featRepeatable("Elemental Adept", "2014") && !featRepeatable("Skilled", "2014") && !featRepeatable("Magic Initiate", "2014")
        && featRepeatable("Skilled", "2024") && featRepeatable("Magic Initiate", "2024") && !featRepeatable("Alert", "2024");

      // 21. Requirement lines keep the feats' own capitals.
      out.capitals = /Mark of Passage/.test(featReqText(featInfo("2024", "Greater Mark of Passage")));
      return out;
    });
    for (const [key, value] of Object.entries(r)) assert.ok(value, "rules fix " + key);
    assert.deepEqual(errors, []);
    console.log("PASS rules fixes: " + Object.keys(r).join(", "));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});

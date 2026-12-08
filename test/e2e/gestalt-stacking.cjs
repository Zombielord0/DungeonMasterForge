// Gestalt Phase 4, part 2: what two classes share or don't stack (Gestalt Campaign Rules 2024, §§4, 9, 10).
// Expected values from the PDF: Fighter/Paladin attacks 1 / 2 / 3 / 4 at levels 1–4, 5–10, 11–19, 20; Fighter/Rogue 1 has 3 masteries.
// Run with:  npm run test:gestalt-stacking
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
const AB = ["str", "dex", "con", "int", "wis", "cha"];
function rec({ id, A, B, level, subA, subB, race = "Dwarf", bg = "Soldier", base, bonus, saves, skills, feats, variant = "balanced", fightStyles }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), ...bonus } }, saves, skills, hp: { method: "fixed" }, ...(feats ? { feats } : {}) },
    ...(fightStyles ? { fightStyles } : {}),
  };
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  const open = r => p.evaluate(r => { const err = CharacterProgression.gestaltRecordError(r); if (!err) { currentPC = r; renderPC(); } return err; }, r);
  const stack = key => p.evaluate(key => document.querySelector(`#rosterMain [data-gbstack="${key}"]`)?.textContent.replace(/\s+/g, " ").trim() || "", key);
  const notes = () => p.evaluate(() => [...document.querySelectorAll("#rosterMain .gb-note")].map(x => x.textContent).join(" | "));
  const pick = async (sel, value) => { await p.selectOption(`#rosterMain ${sel}`, value); await p.waitForTimeout(50); };

  // Fighter/Paladin: STR 15 + 2 = 17, CHA 14, Dwarf (no extra skill), Soldier.
  const fp = level => rec({ id: "fp" + level, A: "Fighter", B: "Paladin", level, subA: "Champion", subB: "Oath of Devotion",
    base: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 14 }, bonus: { str: 2, con: 1 }, saves: ["con", "str"], skills: ["Insight", "Medicine", "Persuasion"] });
  // PDF §4.2: one attack at 1–4, two at 5–10, three at 11–19, four at 20; the duplicate Extra Attack never adds one.
  const attacks = {};
  for (const level of [1, 4, 5, 10, 11, 19, 20]) {
    const err = await open(fp(level));
    attacks[level] = err || +(await stack("attacks")).match(/Attacks per Attack action: (\d)/)?.[1];
  }
  check("PDF §4.2 Fighter/Paladin attacks: 1, 1, 2, 2, 3, 3, 4 at levels 1, 4, 5, 10, 11, 19, 20", JSON.stringify(Object.values(attacks)) === "[1,1,2,2,3,3,4]", JSON.stringify(attacks));
  await open(fp(5));
  check("at level 5 both Extra Attacks are named, and they don't add", /The strongest Extra Attack applies/.test(await stack("attacks")));

  // §4.5 Fighting Styles: Fighter 1 and Paladin 2 each give one, different; Champion 7 adds a third.
  await open(fp(2));
  check("Fighter/Paladin 2: two Fighting Style choices", (await p.locator("#rosterMain [data-gbstyle]").count()) === 2);
  await pick('[data-gbstyle="0"]', "Defense");
  const second = await p.evaluate(() => [...document.querySelectorAll('#rosterMain [data-gbstyle="1"] option')].map(o => o.value));
  check("the same style can't be taken twice", !second.includes("Defense") && second.includes("Dueling"), JSON.stringify(second));
  // AC: chain mail 16 + Defense 1 = 17 (the 2024 Fighter kit has no shield)
  /* C7: the 2024 Fighter kit (SRD 5.2.1 option A) is Chain Mail, Greatsword, Flail, Javelins: no shield */ check("Defense adds +1 AC in armor: 17", await p.evaluate(() => gestaltStats(currentPC).ac.value === 17));
  check("a hand-edited repeat is ignored", await p.evaluate(() => { currentPC.fightStyles = ["Defense", "Defense"]; return gbStyles(currentPC).join() === "Defense,"; }));
  await open(fp(7));
  check("Champion 7: Additional Fighting Style makes three", (await p.locator("#rosterMain [data-gbstyle]").count()) === 3);

  // §4.4 Weapon Mastery: Fighter/Rogue 1 chooses 3 (the greater), not 3 + 2.
  await open(rec({ id: "fr", A: "Fighter", B: "Rogue", level: 1, base: { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 }, bonus: { dex: 2, con: 1 },
    saves: ["dex", "str"], skills: ["Acrobatics", "Insight", "Perception", "Stealth", "Investigation"] }));
  const mastery = await p.evaluate(() => [...document.querySelectorAll("#rosterMain .choice .lbl")].map(x => x.textContent.replace(/\s+/g, " ").trim()).filter(t => /weapon mastery/i.test(t)));
  check("one Weapon Mastery choice of 3, no separate Fighter and Rogue lists", mastery.length >= 1 && mastery.every(t => /greater count.*0\/3/.test(t)), JSON.stringify(mastery));
  check("the summary says 3 from Fighter 3 and Rogue 2", /Weapon masteries: 3.*Fighter 3, Rogue 2/.test(await stack("mastery")), await stack("mastery"));
  check("masteries offer Martial weapons (Fighter training)", await p.evaluate(() => CHOICES["Weapon Mastery: Gestalt"].opts(gestaltView(currentPC)).some(([n]) => n === "Longsword")));

  // §4.6 Channel Divinity: Cleric/Paladin 3 tie at 2 uses, the player chooses; at 6 the Cleric's 3 supply the pool.
  const cp = level => rec({ id: "cp" + level, A: "Cleric", B: "Paladin", level, subA: "Life Domain", subB: "Oath of Devotion", bg: "Acolyte",
    base: { str: 13, dex: 8, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { wis: 2, cha: 1 }, saves: ["wis", "cha"], skills: ["History", "Medicine", "Athletics"] });
  check("Cleric/Paladin 3 is valid", (await open(cp(3))) === "");
  check("level 3: 2 shared uses, and the player picks whose recovery", /Channel Divinity: 2 uses, shared/.test(await stack("cd")) && (await p.locator("#rosterMain [data-gbcd]").count()) === 1, await stack("cd"));
  await pick("[data-gbcd]", "Paladin");
  check("the choice is kept", await p.evaluate(() => currentPC.gestaltBuild.channelDivinity === "Paladin") && /recovered as a Paladin/.test(await stack("cd")));
  await open(cp(6));
  check("level 6: 3 uses from the Cleric, no tie to choose", /Channel Divinity: 3 uses, shared.*recovered as a Cleric/.test(await stack("cd")) && (await p.locator("#rosterMain [data-gbcd]").count()) === 0, await stack("cd"));

  // §4: Evasion from Monk 7 and Rogue 7 counts once
  await open(rec({ id: "mr", A: "Monk", B: "Rogue", level: 7, subA: "Warrior of the Open Hand", subB: "Thief",
    base: { str: 8, dex: 15, con: 14, int: 8, wis: 15, cha: 8 }, bonus: { dex: 2, con: 1 }, saves: ["dex", "str"], skills: ["Acrobatics", "Stealth", "Insight", "Perception", "Investigation"] }));
  check("Evasion from both classes counts once", /Evasion/.test(await stack("dupes")), await stack("dupes"));
  const mrNotes = await notes();
  check("Monk and Rogue rules notes", /Monk's equipment limits/.test(mrNotes) && /Strength-based Sneak Attack/.test(mrNotes), mrNotes);

  // §10: Rage prohibits spellcasting and Concentration (Barbarian/Wizard)
  await open(rec({ id: "bw", A: "Barbarian", B: "Wizard", level: 5, subA: "Path of the Berserker", subB: "Evoker",
    base: { str: 15, dex: 12, con: 14, int: 13, wis: 10, cha: 8 }, bonus: { con: 2, str: 1 }, saves: ["con", "str"], skills: ["Athletics", "Arcana", "Survival"] }));
  check("Barbarian/Wizard: no casting or Concentration while raging", /can't cast spells or keep Concentration/.test(await notes()));
  // §4.3 and §9: Barbarian/Monk
  await open(rec({ id: "bm", A: "Barbarian", B: "Monk", level: 1, base: { str: 13, dex: 15, con: 14, int: 8, wis: 14, cha: 8 }, bonus: { dex: 2, con: 1 },
    saves: ["dex", "str"], skills: ["Athletics", "Acrobatics", "Perception"] }));
  check("Barbarian/Monk: one Unarmored Defense, and Rage and Flurry compete", /never DEX \+ CON \+ WIS/.test(await stack("ud")) && /Rage and Flurry of Blows/.test(await notes()));

  // §4.2 attack replacements: Eldritch Knight 7's War Magic
  await open(rec({ id: "ek", A: "Fighter", B: "Wizard", level: 7, subA: "Eldritch Knight", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Insight", "Investigation"] }));
  check("War Magic is listed as an attack replacement, one per Attack action", /War Magic \(Eldritch Knight\).*only one class feature/.test(await stack("replace")), await stack("replace"));
  check("the DM adjudicates what the Forge doesn't automate", await p.evaluate(() => /The DM adjudicates unintended interactions/.test(document.querySelector("#rosterMain .gb-sheet").textContent)));

  // ---- branch review, 2026-11-30 ----
  // 1. Change build keeps the Channel Divinity tie choice
  const cdKept = await p.evaluate(rec => {
    PCS.roster.unshift(rec); currentPC = null; RC.id = rec.id; pcPersist(); renderRosterTab();
    gbEdit(rec); const issues = gbIssues(); if (issues.length) return "builder refused: " + issues.join("; ");
    gbCreate(); return PCS.roster.find(x => x.id === rec.id).gestaltBuild.channelDivinity || "lost";
  }, { ...cp(3), gestaltBuild: { ...cp(3).gestaltBuild, channelDivinity: "Paladin" } });
  check("Change build keeps the Channel Divinity choice", cdKept === "Paladin", cdKept);
  // 2. a feat picked earlier counts for a later feat's "requires feat" prerequisite
  await open({ ...fp(8), id: "fp8", gestaltBuild: { ...fp(8).gestaltBuild, feats: [{ level: 4, slot: 0, feat: "Athlete", abilities: { str: 1 } }] } });
  const prereq = await p.evaluate(() => {
    const F = ["Test Feat", "", "", "Needs Athlete.", "g", false, "test-book", [{ feat: ["athlete"] }]];
    return featBlock(F, gestaltView(currentPC), gestaltStats(currentPC).scores, 8);
  });
  check("a feat picked at 4 meets a later feat's prerequisite", prereq === "", prereq);
  // 3. Expertise can't deadlock: the Wizard's Scholar pick never waits on skills the Rogue already took
  const deadlock = await p.evaluate(() => {
    CB.gestalt = true; CB.ed = "2024"; cbStart();
    Object.assign(CB, { race: "Dwarf", sub: "", cls: "Rogue", clsB: "Wizard", bg: "Sage", level: 2, gMethod: "point-buy-32",
      pb: { str: 8, dex: 15, con: 14, int: 15, wis: 10, cha: 8 }, gSaves: ["dex", "int"], skills: new Set(["Stealth", "Perception", "Acrobatics", "Insight", "Investigation"]),
      gExp: { Rogue: ["Arcana", "History"] } });
    CB.step = 4; cbEnter(); renderCB();
    const free = [...document.querySelectorAll('#pcOut [data-gbexp="Wizard"]:not(:disabled)')].map(x => x.dataset.skill);
    return { need: gbExpNeed().Wizard, free };
  });
  check("with Arcana and History taken by the Rogue, the Wizard can still pick Investigation", deadlock.need === 1 && deadlock.free.includes("Investigation"), JSON.stringify(deadlock));
  const deadlock2 = await p.evaluate(() => { CB.skills.delete("Investigation"); gbExpPrune(); renderCB(); return { need: gbExpNeed().Wizard, issues: gbTrainingIssues().filter(x => /Wizard/.test(x)) }; });
  check("…and with no Scholar skill left, the Wizard isn't asked for one", deadlock2.need === 0 && !deadlock2.issues.length, JSON.stringify(deadlock2));
  // 4. Defense: the default base AC is never lower than the best choice (armor + Defense can at most tie)
  // Barbarian/Fighter with Defense: chain mail 16 + Defense 1 = 17; Unarmored Defense 10 + DEX 3 + CON 3 = 16.
  await open({ ...rec({ id: "bf", A: "Barbarian", B: "Fighter", level: 1, base: { str: 13, dex: 15, con: 15, int: 8, wis: 10, cha: 8 }, bonus: { dex: 1, con: 2 },
    saves: ["con", "str"], skills: ["Athletics", "Survival", "Perception"] }), fightStyles: ["Defense"], gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "B" } });
  const def = await p.evaluate(() => { const S = gestaltStats(currentPC); return { ac: S.ac.value, key: S.ac.key, best: Math.max(...S.ac.options.filter(o => o.usable).map(o => o.total + (o.key === "armor" ? 1 : 0))) }; });
  check("the default base AC is the best one, counting Defense: 17 in chain mail", def.ac === 17 && def.key === "armor" && def.ac === def.best, JSON.stringify(def));
  // 5. a picked feat that no longer exists says so
  await open({ ...fp(4), id: "gone", gestaltBuild: { ...fp(4).gestaltBuild, feats: [{ level: 4, slot: 0, feat: "Vanished Homebrew Feat" }] } });
  check("a feat that no longer exists is explained as unavailable", /no longer available/i.test(await p.evaluate(() => document.querySelector('#rosterMain [data-gbfeatrow="4|0"]').textContent)));
  // 7. Paladin and Ranger can take their Fighting Style alternatives
  await open(fp(2));
  const slotOpts = await p.evaluate(() => [0, 1].map(i => [...document.querySelectorAll(`#rosterMain [data-gbstyle="${i}"] option`)].map(o => o.value)));
  check("the Paladin's slot offers Blessed Warrior; the Fighter's doesn't", slotOpts[1].includes("Blessed Warrior") && !slotOpts[0].includes("Blessed Warrior"), JSON.stringify(slotOpts));
  await p.selectOption('#rosterMain [data-gbstyle="1"]', "Blessed Warrior"); await p.waitForTimeout(50);
  check("Blessed Warrior is kept and described", await p.evaluate(() => gbStyles(currentPC)[1] === "Blessed Warrior" && /Cleric cantrips/.test(document.querySelector('#rosterMain [data-gbstack="styles"]').textContent)));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt stacking checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Gestalt Phase 3: the sheet's hit points, Hit Dice, saves, skills, training, AC, speed and their sources.
// Every expected number is worked out by hand in the comments (Gestalt Campaign Rules 2024 PDF, 2024 rules).
// Run with:  npm run test:gestalt-stats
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
const zero = () => Object.fromEntries(AB.map(a => [a, 0]));
// A Gestalt record; scores are given as final values via base + bonus.
function rec({ id, A, B, level, subA, subB, race = "Human", sub, bg = "Soldier", base, bonus, saves, skills, expertise, hp, equip = "A", acBase, variant = "balanced" }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, ...(sub ? { sub } : {}), bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: equip },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...zero(), ...bonus } }, saves, skills, ...(expertise ? { expertise } : {}), hp: hp || { method: "fixed" }, ...(acBase ? { acBase } : {}) },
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
  // show a record on the sheet; return its numbers and what the sheet shows
  const open = r => p.evaluate(r => {
    const err = CharacterProgression.gestaltRecordError(r);
    if (err) return { err };
    currentPC = r; renderPC();
    const S = gestaltStats(r), q = s => document.querySelector(`#rosterMain ${s}`);
    return {
      err, S: { hp: S.hp.max, hd: S.hitDice, prof: S.prof, ac: S.ac.value, acKey: S.ac.key, acOpts: S.ac.options.filter(o => o.usable).map(o => `${o.key}:${o.total}`), speed: S.speed.value, init: S.init.value, passive: S.passive, res: S.res,
        saves: Object.fromEntries(S.saves.map(s => [s.a, [s.v, s.p]])), skill: n => 0, skills: Object.fromEntries(S.skills.map(s => [s.s, [s.v, s.p, s.x, s.src.join("; ")]])),
        training: S.training },
      shown: { hp: q('[data-gbstat="hp"]')?.textContent, hd: q('[data-gbstat="hd"]')?.textContent, ac: q('[data-gbstat="ac"]')?.textContent, text: q(".gb-sheet")?.textContent || "" },
    };
  }, r);

  // 1. PDF §2 example: level 5 Barbarian/Wizard, CON 16, fixed HP, no other modifiers.
  //    Human (no HP trait), Soldier (+2 CON, +1 STR; Savage Attacker, not Tough). Base CON 14 → 16 (+3), DEX 12 (+1).
  //    HP 12 + 3 + 4 × (7 + 3) = 55; Hit Dice 5d12; proficiency +3.
  //    AC: no armor 10 + 1 = 11, Unarmored Defense 10 + 1 + 3 = 14 (Barbarian equipment has no armor) → 14.
  const bw = { id: "bw", A: "Barbarian", B: "Wizard", level: 5, subA: "Path of the Berserker", subB: "Evoker",
    base: { str: 15, dex: 12, con: 14, int: 13, wis: 10, cha: 8 }, bonus: { con: 2, str: 1 }, saves: ["con", "str"], skills: ["Athletics", "Arcana", "Survival"] };
  let r = await open(rec(bw));
  check("Barbarian/Wizard L5 is a valid record", r.err === "", r.err);
  check("PDF §2: 55 hit points and 5d12 Hit Dice", r.S.hp === 55 && r.S.hd === "5d12" && /55/.test(r.shown.hp) && /5d12/.test(r.shown.hd), JSON.stringify([r.S.hp, r.S.hd, r.shown]));
  check("proficiency is +3 at character level 5, not +4 for ten class levels", r.S.prof === 3);
  check("Unarmored Defense (10 + DEX + CON) gives AC 14", r.S.ac === 14 && r.S.acKey === "barbarian", JSON.stringify(r.S.acOpts));
  // saves: CON +3 +3 = 6 and STR (16, +3) +3 = 6 proficient; INT (13, +1) not proficient = +1
  check("the two chosen saves are proficient, the others aren't", r.S.saves.con[0] === 6 && r.S.saves.str[0] === 6 && r.S.saves.int[0] === 1 && !r.S.saves.int[1], JSON.stringify(r.S.saves));
  // Soldier gives Athletics and Intimidation; Athletics is also a class pick here only by the record's choice
  check("skills show their sources", /Class skill \(Wizard\)/.test(r.S.skills.Arcana[3]) && /Background \(Soldier\)/.test(r.S.skills.Intimidation[3]), JSON.stringify([r.S.skills.Arcana, r.S.skills.Intimidation]));
  // speed: Human 30 + Fast Movement 10 at Barbarian 5 = 40
  check("Fast Movement (Barbarian 5) makes speed 40", r.S.speed === 40, r.S.speed);

  // 2. the same character with rolled hit points [1, 12, 6, 3]: 15 + 4 + 15 + 9 + 6 = 49
  r = await open(rec({ ...bw, id: "bw-rolled", hp: { method: "rolled", rolls: [1, 12, 6, 3] } }));
  check("rolled hit points: 49", r.S.hp === 49, r.S.hp);
  r = await open(rec({ ...bw, id: "bw-badroll", hp: { method: "rolled", rolls: [1, 13, 6, 3] } }));
  check("a roll above the d12 is refused", /Roll a d12/.test(r.err || ""), r.err);

  // 3. Barbarian/Monk L1, PDF §4.3: one Unarmored Defense, never CON and WIS together.
  //    DEX 15 + 2 = 17 (+3), CON 14 (+2), WIS 14 + 1 = 15 (+2): Barbarian 15, Monk 15; combined would be 17.
  const bm = { id: "bm", A: "Barbarian", B: "Monk", level: 1, bg: "Soldier", base: { str: 13, dex: 15, con: 14, int: 8, wis: 14, cha: 8 }, bonus: { dex: 2, con: 1 },
    saves: ["dex", "str"], skills: ["Athletics", "Acrobatics", "Perception"] };
  r = await open(rec(bm));
  check("Barbarian/Monk offers both Unarmored Defenses, as separate choices", r.err === "" && r.S.acOpts.includes("barbarian:15") && r.S.acOpts.includes("monk:15") && !r.S.acOpts.some(o => o.endsWith(":17")) && r.S.ac === 15, JSON.stringify(r));
  await p.selectOption("#rosterMain [data-gbac]", "unarmored");
  check("choosing a base AC on the sheet is kept", await p.evaluate(() => currentPC.gestaltBuild.acBase === "unarmored" && /AC 13/.test(document.querySelector('#rosterMain [data-gbstat="ac"]').textContent)));

  // 4. Fighter/Wizard L5 with the Fighter's equipment: chain mail 16 + shield 2 = 18 (Fighter heavy armor training).
  //    With the Wizard's equipment: no armor, 10 + DEX (12, +1) = 11.
  const fw = { id: "fw", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage", base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 },
    saves: ["con", "int"], skills: ["Athletics", "Insight", "Investigation"] };
  r = await open(rec(fw));
  /* C7: the 2024 Fighter kit (SRD 5.2.1 option A) is Chain Mail, Greatsword, Flail, Javelins: no shield */ check("Fighter/Wizard in the Fighter's chain mail: AC 16", r.err === "" && r.S.ac === 16 && r.S.acKey === "armor", JSON.stringify(r.S.acOpts) + r.err);
  check("training combines: heavy armor from Fighter, Simple weapons from both", r.S.training.armor.some(([k]) => k === "Heavy") && JSON.stringify(r.S.training.weapons[0]) === '["Simple",["Fighter","Wizard"]]', JSON.stringify(r.S.training));
  r = await open(rec({ ...fw, id: "fw-b", equip: "B" }));
  check("with the Wizard's equipment instead: AC 11", r.S.ac === 11, r.S.ac);

  // 5. Fighter/Rogue L1: Rogue Expertise twice, Fighter none. DEX 15 + 2 = 17 (+3); Stealth with Expertise = 3 + 2 × 2 = 7.
  //    Athletics (STR 15, +2) with Expertise = 2 + 4 = 6. Perception proficient, no Expertise: WIS 10 → 0 + 2 = 2.
  const fr = { id: "fr", A: "Fighter", B: "Rogue", level: 1, bg: "Soldier", base: { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 }, bonus: { dex: 2, con: 1 },
    saves: ["dex", "str"], skills: ["Stealth", "Perception", "Acrobatics", "Insight", "Investigation"],
    expertise: [{ skill: "Stealth", classId: "Rogue" }, { skill: "Athletics", classId: "Rogue" }] };
  r = await open(rec(fr));
  check("Fighter/Rogue L1 is valid (Balanced class skills: 4 + 1 = 5)", r.err === "", r.err);
  check("Expertise doubles proficiency once: Stealth +7, Athletics +6", r.S.skills.Stealth[0] === 7 && r.S.skills.Athletics[0] === 6 && r.S.skills.Stealth[2], JSON.stringify([r.S.skills.Stealth, r.S.skills.Athletics]));
  check("Expertise names its class", /Expertise \(Rogue\)/.test(r.S.skills.Stealth[3]));
  check("Perception without Expertise is +2", r.S.skills.Perception[0] === 2, JSON.stringify(r.S.skills.Perception));
  check("Rogue brings Thieves' tools; Fighter's Martial covers the Rogue's", r.S.training.tools.some(([k]) => k === "Thieves' tools") && !r.S.training.weapons.some(([k]) => /Finesse/.test(k)), JSON.stringify(r.S.training));

  // 6. Bard/Wizard L2: Jack of All Trades. Not proficient in Nature (INT 15 + 0 = +2), so +2 + floor(2 / 2) = +3.
  const bdw = { id: "bdw", A: "Bard", B: "Wizard", level: 2, bg: "Sage", base: { str: 8, dex: 14, con: 12, int: 15, wis: 10, cha: 15 }, bonus: { int: 2, con: 1 },
    saves: ["dex", "int"], skills: ["Performance", "Persuasion", "Deception", "Medicine"],
    expertise: [{ skill: "Performance", classId: "Bard" }, { skill: "Persuasion", classId: "Bard" }] };
  r = await open(rec(bdw));
  // INT 15 + 2 = 17 → +3: Nature 3 + 1 = 4
  check("Jack of All Trades (Bard 2) adds half proficiency to unproficient skills", r.err === "" && r.S.skills.Nature[0] === 4 && /Jack of All Trades/.test(r.S.skills.Nature[3]), JSON.stringify(r.S.skills.Nature) + r.err);
  // code review: initiative is a DEX check in 2024, so Jack of All Trades adds to it: DEX 14 (+2) + 1 = +3
  check("Jack of All Trades also adds to Initiative: +3", r.S.init === 3, r.S.init);
  // code review: Wizard 2 Scholar gives one more Expertise, from its six skills. Bard/Wizard L2: Bard 2 + Wizard 1.
  r = await open(rec({ ...bdw, id: "bdw-scholar", expertise: [...bdw.expertise, { skill: "Medicine", classId: "Wizard" }] }));
  check("Scholar (Wizard 2): Expertise in Medicine counts, +2 × 2", r.err === "" && r.S.skills.Medicine[2] && /Expertise \(Wizard\)/.test(r.S.skills.Medicine[3]), JSON.stringify(r.S?.skills.Medicine) + r.err);

  // 7. Monk/Rogue L15: Disciplined Survivor (Monk 14) makes every save proficient; proficiency +5.
  const mr = { id: "mr", A: "Monk", B: "Rogue", level: 15, subA: "Warrior of the Open Hand", subB: "Thief", bg: "Soldier", base: { str: 8, dex: 15, con: 14, int: 8, wis: 15, cha: 8 }, bonus: { dex: 2, con: 1 },
    saves: ["dex", "str"], skills: ["Acrobatics", "Stealth", "Insight", "Perception", "Investigation"],
    expertise: [{ skill: "Stealth", classId: "Rogue" }, { skill: "Acrobatics", classId: "Rogue" }, { skill: "Perception", classId: "Rogue" }, { skill: "Insight", classId: "Rogue" }] };
  r = await open(rec(mr));
  check("Monk 14 and Rogue 15 add their saves: all six proficient", r.err === "" && Object.values(r.S.saves).every(([, p]) => p) && r.S.prof === 5, JSON.stringify(r.S.saves) + r.err);
  // Monk 15 speed: 30 + Unarmored Movement 25 = 55 (no armor: Monk equipment)
  check("Unarmored Movement at Monk 15 adds 25 ft", r.S.speed === 55, r.S.speed);

  // 8. Dwarf Sorcerer/Wizard L3, Farmer (Tough), Draconic Sorcery: features add to HP and an AC choice.
  //    d6; CON 14 + 1 = 15 (+2): base 6 + 2 + 2 × (4 + 2) = 20; Dwarven Toughness +3; Tough +6; Draconic Resilience +3 → 32.
  //    AC: Draconic Resilience 10 + DEX (14, +2) + CHA (15 + 2 = 17, +3) = 15. Dwarf resists poison.
  const sw = { id: "sw", A: "Sorcerer", B: "Wizard", level: 3, subA: "Draconic Sorcery", subB: "Evoker", race: "Dwarf", bg: "Farmer",
    base: { str: 8, dex: 14, con: 14, int: 13, wis: 10, cha: 15 }, bonus: { con: 1, wis: 0, str: 2 }, saves: ["con", "int"], skills: ["Arcana", "Insight", "Religion"] };
  // Farmer raises STR, CON, WIS: +2 STR, +1 CON. CHA stays 15 (+2): AC 10 + 2 + 2 = 14.
  r = await open(rec(sw));
  check("Dwarf Sorcerer/Wizard L3 is valid", r.err === "", r.err);
  check("HP adds Dwarven Toughness, Tough and Draconic Resilience: 32", r.S.hp === 32, `${r.S.hp} ${r.shown.text.match(/HP:[^.]*\./)?.[0]}`);
  check("Draconic Resilience is an AC choice: 14", r.S.acOpts.includes("subclass:14") && r.S.ac === 14, JSON.stringify(r.S.acOpts));
  check("Dwarven Resilience: poison resistance", r.S.res.includes("poison"), JSON.stringify(r.S.res));

  // 9. the builder asks for Rogue Expertise and rolled hit points
  await p.evaluate(() => {
    CB.gestalt = true; CB.ed = "2024"; cbStart();
    Object.assign(CB, { race: "Dwarf", sub: "", cls: "Fighter", clsB: "Rogue", bg: "Soldier", level: 3, subA: "Champion", subB: "Thief", gMethod: "point-buy-32",
      pb: { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 }, gSaves: ["dex", "str"], skills: new Set(["Stealth", "Perception", "Acrobatics", "Insight", "Investigation"]) });
    CB.step = 4; cbEnter(); renderCB();
  });
  check("Training asks for 2 Rogue Expertise skills and none for the Fighter", (await p.locator('#pcOut [data-gbexp="Rogue"]').count()) > 0 && (await p.locator('#pcOut [data-gbexp="Fighter"]').count()) === 0);
  check("Next waits for the Expertise picks", await p.locator("#pcOut [data-cbnext]").isDisabled());
  await p.locator('#pcOut [data-gbexp="Rogue"][data-skill="Stealth"]').check();
  await p.locator('#pcOut [data-gbexp="Rogue"][data-skill="Athletics"]').check();
  await p.click('label.opt:has(input[name=gbHp][value="rolled"])');
  check("rolled hit points wait for the roll", await p.locator("#pcOut [data-cbnext]").isDisabled());
  await p.click("#pcOut [data-gbhproll]");
  const rolls = await p.evaluate(() => CB.hpRolls);
  check("the roll is 2d10 for levels 2 and 3", Array.isArray(rolls) && rolls.length === 2 && rolls.every(d => d >= 1 && d <= 10), JSON.stringify(rolls));
  check("all Training choices made: Next is enabled", await p.locator("#pcOut [data-cbnext]").isEnabled());
  const made = await p.evaluate(() => { CB.step = 6; renderCB(); document.querySelector("#pcOut [data-cbcreate]").click(); return { err: CharacterProgression.gestaltRecordError(currentPC), b: currentPC.gestaltBuild }; });
  check("the created record keeps the Expertise and the rolls", made.err === "" && made.b.expertise.map(e => `${e.skill}:${e.classId}`).join() === "Stealth:Rogue,Athletics:Rogue" && made.b.hp.method === "rolled" && made.b.hp.rolls.join() === rolls.join(), JSON.stringify(made));

  // the builder offers Scholar's one pick, only from its six skills (Rogue/Wizard L2, Sage: Arcana and History)
  const scholar = await p.evaluate(() => {
    CB.gestalt = true; CB.ed = "2024"; cbStart();
    Object.assign(CB, { race: "Dwarf", sub: "", cls: "Rogue", clsB: "Wizard", bg: "Sage", level: 2, gMethod: "point-buy-32",
      pb: { str: 8, dex: 15, con: 14, int: 15, wis: 10, cha: 8 }, gSaves: ["dex", "int"], skills: new Set(["Stealth", "Perception", "Acrobatics", "Insight", "Investigation"]) });
    CB.step = 4; cbEnter(); renderCB();
    return { offered: [...document.querySelectorAll('#pcOut [data-gbexp="Wizard"]')].map(x => x.dataset.skill), need: gbExpNeed() };
  });
  check("Scholar offers one Wizard Expertise, from Arcana, History, Investigation, Medicine, Nature or Religion only", scholar.need.Wizard === 1 && scholar.offered.length && scholar.offered.every(s => ["Arcana", "History", "Investigation", "Medicine", "Nature", "Religion"].includes(s)) && scholar.offered.includes("Investigation") && !scholar.offered.includes("Stealth"), JSON.stringify(scholar));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt statistics checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

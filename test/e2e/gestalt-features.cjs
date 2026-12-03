// Gestalt Phase 4: both classes' and subclasses' features with descriptions and choices, feats by variant,
// feat prerequisites from either class, and level 20 capstones. Expected values worked out by hand in comments.
// Run with:  npm run test:gestalt-features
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
function rec({ id, A, B, level, subA, subB, race = "Human", bg = "Soldier", base, bonus, saves, skills, feats, variant = "balanced" }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), ...bonus } }, saves, skills, hp: { method: "fixed" }, ...(feats ? { feats } : {}) },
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
  const sheet = () => p.evaluate(() => document.querySelector("#rosterMain .gb-sheet")?.textContent || "");
  const stats = () => p.evaluate(() => { const S = gestaltStats(currentPC); return { hp: S.hp.max, scores: S.scores, skills: Object.fromEntries(S.skills.map(s => [s.s, [s.v, s.src.join("; ")]])), armor: S.training.armor, weapons: S.training.weapons }; });
  const featOptions = key => p.evaluate(key => [...document.querySelectorAll(`#rosterMain [data-gbfeat="${key}"] option`)].map(o => o.value).filter(Boolean), key);
  const pick = async (sel, value) => { await p.selectOption(`#rosterMain ${sel}`, value); await p.waitForTimeout(50); };

  // 1. Fighter/Rogue L20, Balanced (Battle Master / Thief). STR 15 (+2 Soldier → 17), DEX 13 (+1 → 14), CON 14.
  const fr = { id: "fr", A: "Fighter", B: "Rogue", level: 20, subA: "Battle Master", subB: "Thief",
    base: { str: 15, dex: 13, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { str: 2, dex: 1 }, saves: ["con", "str"], skills: ["Acrobatics", "Insight", "Perception", "Stealth", "Investigation"] };
  check("Fighter/Rogue L20 is a valid record", (await open(rec(fr))) === "");
  let text = await sheet();
  check("both classes' features: Action Surge (Fighter), Sneak Attack (Rogue)", /Action Surge\s*\(Fighter lv 2\)/.test(text) && /Sneak Attack\s*\(Rogue lv 1\)/.test(text), text.slice(0, 300));
  check("both subclasses' features: Combat Superiority (Battle Master), Fast Hands (Thief)", /Combat Superiority\s*\(Battle Master, Fighter lv 3\)/.test(text) && /Fast Hands\s*\(Thief, Rogue lv 3\)/.test(text));
  check("both level 20 capstones: Extra Attack (3) and Stroke of Luck", /Extra Attack \(3\)\s*\(Fighter lv 20\)/.test(text) && /Stroke of Luck\s*\(Rogue lv 20\)/.test(text));
  check("features carry their descriptions", await p.evaluate(() => [...document.querySelectorAll("#rosterMain #sec-features li:not(.gb-note)")].filter(li => /^Action Surge/.test(li.textContent)).every(li => (li.querySelector(".ft-desc")?.textContent || "").length > 20)));
  check("features are grouped by Class A and Class B", /Class A: Fighter 20 · Battle Master/.test(text) && /Class B: Rogue 20 · Thief/.test(text));
  const rows = await p.evaluate(() => [...document.querySelectorAll("#rosterMain [data-gbfeatrow]")].map(x => x.dataset.gbfeatrow));
  check("PDF §6: eight feat opportunities at 4, 6, 8, 10, 12, 14, 16 and 19", rows.join() === "4|0,6|0,8|0,10|0,12|0,14|0,16|0,19|0", rows.join());
  const at4 = await featOptions("4|0"), at19 = await featOptions("19|0");
  check("Epic Boons only at 19", !at4.some(n => n.startsWith("Boon of")) && at19.includes("Boon of Fortitude"), JSON.stringify(at19.slice(-5)));
  // ASI at 4: +2 to the first class's first ability (STR 17 → 19), then split to +1 STR +1 DEX (18, 15).
  await pick('[data-gbfeat="4|0"]', "Ability Score Improvement");
  let s = await stats();
  check("an Ability Score Improvement raises scores: STR 17 → 19", s.scores.str === 19, JSON.stringify(s.scores));
  await pick('[data-gbfeatab="4|0|1"]', "dex");
  s = await stats();
  check("splitting it: +1 STR, +1 DEX", s.scores.str === 18 && s.scores.dex === 15, JSON.stringify(s.scores));
  // Tough at 6: +2 × 20 = +40 hit points
  const hpBefore = s.hp;
  await pick('[data-gbfeat="6|0"]', "Tough");
  s = await stats();
  check("Tough at level 6 adds 2 hit points per level: +40", s.hp === hpBefore + 40, `${hpBefore} → ${s.hp}`);
  check("a feat already taken isn't offered again", !(await featOptions("8|0")).includes("Tough"));
  check("the picks are saved on the record and it stays valid", await p.evaluate(() => CharacterProgression.gestaltRecordError(currentPC) === "" && currentPC.gestaltBuild.feats.length === 2));

  // code review: Change build keeps the feat picks that still fit, and drops those above a lower level
  const kept = await p.evaluate(() => {
    const c = currentPC; c.race = "Dwarf"; /* Humans need one more skill in the builder */
    c.gestaltBuild.expertise = ["Acrobatics", "Insight", "Perception", "Stealth"].map(skill => ({ skill, classId: "Rogue" })); PCS.roster.unshift(c); currentPC = null; RC.id = c.id; pcPersist(); renderRosterTab();
    gbEdit(c); const issues = gbIssues(); if (issues.length) return { same: "builder refused: " + issues.join("; ") };
    gbCreate();
    const same = (PCS.roster.find(x => x.id === c.id).gestaltBuild.feats || []).map(p => p.level + ":" + p.feat).join();
    gbEdit(PCS.roster.find(x => x.id === c.id)); CB.level = 5; CB.step = 4; cbEnter(); /* Training trims Expertise to Rogue 5's two */
    const issues5 = gbIssues(); if (issues5.length) return { same, lower: "builder refused: " + issues5.join("; ") };
    gbCreate();
    const after = PCS.roster.find(x => x.id === c.id);
    return { same, lower: (after.gestaltBuild.feats || []).map(p => p.level + ":" + p.feat).join(), err: CharacterProgression.gestaltRecordError(after) };
  });
  check("Change build keeps the feat picks", kept.same === "4:Ability Score Improvement,6:Tough", kept.same);
  check("…and at level 5 keeps only the level 4 pick, still a valid record", kept.lower === "4:Ability Score Improvement" && kept.err === "", JSON.stringify(kept));

  // 2. Heroic: both feats where the classes overlap (13 picks by 20)
  await open(rec({ ...fr, id: "fr-heroic", variant: "heroic", saves: ["str", "dex", "con", "int"], skills: ["Acrobatics", "Insight", "Perception", "Stealth", "Investigation", "Athletics"] }));
  const hrows = await p.evaluate(() => document.querySelectorAll("#rosterMain [data-gbfeatrow]").length);
  check("Heroic: 13 feat picks (both at 4, 8, 12, 16 and 19)", hrows === 13, hrows);

  // 3. Prerequisites: a feat that needs Spellcasting is open to a Fighter/Wizard (either class qualifies) but not a Fighter/Barbarian.
  const castFeat = await p.evaluate(() => (featList("2024").find(F => F[2] === "cast" && F[4] === "g") || [])[0]);
  const fw = { id: "fw", A: "Fighter", B: "Wizard", level: 4, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Insight", "Investigation"] };
  await open(rec(fw));
  const fwOpts = await featOptions("4|0");
  check(`a Spellcasting feat (${castFeat}) is open to a Fighter/Wizard`, !!castFeat && fwOpts.includes(castFeat), castFeat);
  check("Actor (CHA 13) isn't offered with CHA 8", !fwOpts.includes("Actor"));
  await open(rec({ ...fw, id: "fb", B: "Barbarian", subB: "Path of the Berserker", bg: "Soldier", bonus: { str: 2, con: 1 }, saves: ["con", "str"], skills: ["Athletics", "Survival", "Perception"] }));
  check(`…but not to a Fighter/Barbarian`, !(await featOptions("4|0")).includes(castFeat));

  // 4. Level 20 capstones: Barbarian Primal Champion (STR, CON +4) and Monk Body and Mind (DEX, WIS +4), up to 25.
  //    STR 15 → 19, DEX 15 + 2 = 17 → 21, CON 14 + 1 = 15 → 19, WIS 14 → 18.
  await open(rec({ id: "bm", A: "Barbarian", B: "Monk", level: 20, subA: "Path of the Berserker", subB: "Warrior of the Open Hand",
    base: { str: 15, dex: 15, con: 14, int: 8, wis: 14, cha: 8 }, bonus: { dex: 2, con: 1 }, saves: ["dex", "str"], skills: ["Athletics", "Acrobatics", "Perception"] }));
  s = await stats();
  check("both capstones: STR 19, CON 19, DEX 21, WIS 18", s.scores.str === 19 && s.scores.con === 19 && s.scores.dex === 21 && s.scores.wis === 18, JSON.stringify(s.scores));

  // 5. Feature choices: Cleric/Druid L1, Divine Order and Primal Order
  await open(rec({ id: "cd", A: "Cleric", B: "Druid", level: 1, bg: "Acolyte",
    base: { str: 10, dex: 13, con: 14, int: 12, wis: 15, cha: 10 }, bonus: { wis: 2, int: 1 }, saves: ["wis", "int"], skills: ["Medicine", "Nature", "History"] }));
  check("both orders are offered as choices", (await p.locator('#rosterMain [data-choice="Divine Order"]').count()) === 1 && (await p.locator('#rosterMain [data-choice="Primal Order"]').count()) === 1);
  await pick('[data-choice="Divine Order"]', "Protector");
  await pick('[data-choice="Primal Order"]', "Magician");
  s = await stats();
  check("Protector adds heavy armor and martial weapons", s.armor.some(([k, from]) => k === "Heavy" && from.includes("Divine Order (Protector)")) && s.weapons.some(([k]) => k === "Martial"), JSON.stringify(s.armor));
  // Magician: Arcana (INT 13, +1; not proficient) + WIS (17, +3) = +4
  check("Magician adds WIS to Arcana: +1 + 3 = +4", s.skills.Arcana[0] === 4 && /Primal Order \(Magician\)/.test(s.skills.Arcana[1]), JSON.stringify(s.skills.Arcana));
  check("the choices are stored on the character", await p.evaluate(() => currentPC.choices["Divine Order"][0] === "Protector" && currentPC.choices["Primal Order"][0] === "Magician"));
  await p.click('#rosterMain [data-choicerm="Divine Order|Protector"]');
  check("a choice can be removed", await p.evaluate(() => !(currentPC.choices["Divine Order"] || []).length));

  // 6. Subclass choices count by the track's level: Battle Master 3 knows three maneuvers.
  await open(rec({ ...fw, id: "bm3", level: 3, subA: "Battle Master" }));
  text = await sheet();
  check("Battle Master 3 (Class A of a Gestalt): Maneuvers 0/3", /Maneuvers\s*0\/3/.test(text), (text.match(/Maneuvers[^A-Z]{0,10}/) || [""])[0]);

  // security review: a homebrew feat's ability list is the DM's free text; only the six abilities may reach the page
  const abs = await p.evaluate(() => featAbs(["Forge Blessing", 'str "></select><meta/http-equiv="refresh"content="0;url=https://evil.example"> dex']));
  check("a homebrew feat's ability list keeps only real abilities", JSON.stringify(abs) === '["str","dex"]', JSON.stringify(abs));
  // and the Gestalt feat menu for such a feat holds no markup from it
  const injected = await p.evaluate(() => {
    const name = "Forge Blessing (test)";
    FEATS["2024"].push([name, 'str "><b/data-x>hi</b> dex', "", "A test feat.", "g"]);
    try {
      const c = currentPC; c.gestaltBuild.feats = [{ level: 4, slot: 0, feat: name, abilities: { str: 1 } }]; c.characterLevel = 4;
      c.classTracks.forEach(t => t.classes[0].level = 4); renderRosterMain();
      return document.querySelectorAll("#rosterMain b[data-x]").length + document.querySelectorAll('#rosterMain [data-gbfeatab] option').length * 0;
    } finally { FEATS["2024"].pop(); }
  });
  check("…so the Gestalt feat menu can't carry markup from it", injected === 0, injected);

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt feature checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

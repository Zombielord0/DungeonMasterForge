// Gestalt Phase 16: the browser test matrix. Every pair of the 13 Gestalt classes as a real sheet at levels 1, 5, 11 and 20
// (Extra Attack, Weapon Mastery, AC, hit points, each class's own spellcasting, slots, cantrips), plus Standard regression.  npm run test:gestalt-matrix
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
(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#roster");
  await p.waitForFunction(() => typeof gestaltSheetHTML === "function" && typeof spellDice === "function", null, { timeout: 15000 });
  await p.evaluate(() => { spLoad(); dmData("monsterData"); });
  const M = await p.evaluate(() => {
    const K = GP.GESTALT_CORE_CLASSES, bad = [], seen = { n: 0 };
    /* Extra Attack from the base classes (2024): Fighter 5/11/20, the other martial classes 5 */
    /* expected values from the 2024 rules, not the code: Extra Attack (Fighter 5/11/20, the other martial classes 5, and
       subclasses that give it at 3 or 6), casting abilities, and hit point bonuses from a subclass */
    const subOf = k => subclassList("2024", k)[0][0];
    const SUB_EA = { "College of Valor": 6, "College of Swords": 6, "Armorer": 5, "Battle Smith": 5, "Bladesinger": 6 };
    const EA = (k, L) => k === "Fighter" ? (L >= 20 ? 4 : L >= 11 ? 3 : L >= 5 ? 2 : 1) : (["Barbarian", "Monk", "Paladin", "Ranger"].includes(k) && L >= 5) || (SUB_EA[subOf(k)] && L >= SUB_EA[subOf(k)]) ? 2 : 1;
    const CAST_AB = { Artificer: "int", Wizard: "int", Fighter: "int", Rogue: "int", Cleric: "wis", Druid: "wis", Ranger: "wis", Bard: "cha", Sorcerer: "cha", Warlock: "cha", Paladin: "cha" };
    const HPX = { "Draconic Sorcery": 1 };
    const rec = (A, B, L, v) => {
      const sub = k => L >= 3 ? { subclassId: gbSubclassId(k, subclassList("2024", k)[0][0]) } : {}, o = GP.saveOptions(v, A, B);
      return { id: `mx-${A}-${B}-${L}-${v}`, name: "Matrix", ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: v, characterLevel: L,
        race: "Human", bg: "Soldier", align: "True neutral",
        classTracks: [{ id: "A", classes: [{ classId: A, level: L, ...sub(A) }] }, { id: "B", classes: [{ classId: B, level: L, ...sub(B) }] }],
        gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
        gestaltBuild: { abilities: { method: "manual", base: { str: 14, dex: 14, con: 14, int: 13, wis: 13, cha: 13 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } },
          saves: o.combined || o.groups.map(g => g[0]), skills: ["Perception"], hp: { method: "fixed" } } };
    };
    const pairs = K.flatMap((a, i) => K.slice(i + 1).map(b => [a, b]));
    const variants = ["restrained", "balanced", "heroic"];
    pairs.forEach(([A, B], i) => {
      for (const L of [1, 5, 11, 20]) {
        const v = variants[(i + L) % 3], r = rec(A, B, L, v), who = `${A}/${B} ${L} ${v}`; seen.n++;
        const e = GP.gestaltRecordError(r); if (e) { bad.push(`${who}: ${e}`); continue; }
        try {
          const S = gestaltStats(r), mods = S.mods, die = GP.gestaltHitDie(A, B);
          /* 16.6 */ const hp = GP.baseHitPoints(die, L, mods.con) + (HPX[subOf(A)] || 0) * L + (HPX[subOf(B)] || 0) * L; if (S.hp.max !== hp) bad.push(`${who}: hp ${S.hp.max}, expected ${hp}`);
          /* 16.8 */ if (S.prof !== GP.proficiencyBonus(L)) bad.push(`${who}: proficiency ${S.prof}`);
          /* 16.9 */ if (!(S.ac.value >= 10 && S.ac.value <= 30)) bad.push(`${who}: AC ${S.ac.value}`);
          /* 16.10 */ const box = document.createElement("div"); box.innerHTML = gestaltAttacksHTML(r);
          const tag = box.querySelector("[data-gbatkcount]"), n = tag ? +(tag.textContent.match(/\d+/) || [0])[0] : -1, want = Math.max(EA(A, L), EA(B, L));
          if (n !== want) bad.push(`${who}: ${n} attacks, expected ${want}`);
          /* 16.11 */ if (gbMasteryCount(r) !== Math.max(GP.masteryCount(A, L), GP.masteryCount(B, L))) bad.push(`${who}: mastery ${gbMasteryCount(r)}`);
          /* 16.13, 16.14, 16.16: each casting class its own ability, DC and list; slots as the rules */
          const C = gestaltCasting(r);
          for (const k of C.classes) { const ab = k.ab; if (ab !== CAST_AB[k.cls]) bad.push(`${who}: ${k.cls} casts with ${ab}, expected ${CAST_AB[k.cls]}`); if (k.dc !== 8 + S.prof + mods[ab] || k.atk !== S.prof + mods[ab]) bad.push(`${who}: ${k.cls} DC ${k.dc}`); if (k.maxLevel > 9 || k.prepared < 0) bad.push(`${who}: ${k.cls} prep`); }
          const G = GP.gestaltSpellSlots(v, gbTracks(r).map(t => ({ classId: t.classId, subclass: gbSubclassName(t.subclassId), level: t.level })));
          if (JSON.stringify(G) !== JSON.stringify(C.slots)) bad.push(`${who}: slots differ`);
          /* the whole sheet renders, with no undefined or NaN */
          const sh = document.createElement("div"); sh.innerHTML = gestaltSheetHTML(r);
          if (/undefined|NaN/.test(sh.textContent)) bad.push(`${who}: undefined/NaN on the sheet`);
        } catch (x) { bad.push(`${who}: ${x.message}`); }
      }
    });
    /* 16.8 cantrips grow with the character level, not a class level: Fire Bolt on a Fighter/Wizard */
    const fb = SP.data["2024"].find(s => s.n === "Fire Bolt"), dice = L => { const r = rec("Fighter", "Wizard", L, "balanced"), v = gestaltView(r); return spellDice(v, fb, spellTweak(v, fb, spellPlan(fb)), 0, { ab: "int" }); };
    const cantrips = [1, 5, 11, 17].map(dice);
    /* 16.15 always-prepared spells: a Life Domain Cleric's domain spells at 5 */
    let granted = [];
    try { const r = rec("Cleric", "Fighter", 5, "balanced"); r.classTracks[0].classes[0].subclassId = gbSubclassId("Cleric", "Life Domain"); granted = gbGrantedSpells(r).map(x => x.n || x.name || String(x)); } catch (x) { granted = ["ERR " + x.message]; }
    return { bad, n: seen.n, cantrips, granted };
  });
  check(`16.1–16.3 ${M.n} sheets: all 78 pairs at levels 1, 5, 11, 20 across the three variants`, M.n === 312 && M.bad.length === 0, M.bad.slice(0, 8).join(" | "));
  check("16.8 Fire Bolt grows with the character level: 1d10, 2d10, 3d10, 4d10", M.cantrips.join() === "1d10,2d10,3d10,4d10", M.cantrips.join());
  check("16.15 always-prepared domain spells appear (Life Domain 5: Bless, Cure Wounds…)", M.granted.some(n => /Bless/.test(n)) && M.granted.some(n => /Cure Wounds/.test(n)), M.granted.join());

  // 16.26 backups carry Gestalt characters; 16.27 phone and desktop
  const B = await p.evaluate(async () => {
    const r = { id: "pc-bk", name: "Backed Up", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5, race: "Human", bg: "Soldier", align: "True neutral",
      classTracks: [{ id: "A", classes: [{ classId: "Fighter", level: 5, subclassId: gbSubclassId("Fighter", "Champion") }] }, { id: "B", classes: [{ classId: "Wizard", level: 5, subclassId: gbSubclassId("Wizard", "Evoker") }] }],
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 13, con: 14, int: 14, wis: 10, cha: 8 }, bonus: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 } }, saves: ["con", "int"], skills: ["Perception"], hp: { method: "fixed" } }, hpCur: 20 };
    PCS.roster = [r]; pcPersist();
    const bk = await backupMake(), pcs = JSON.parse(bk.data["dmforge.pcs.v1"]);
    return { ok: (Array.isArray(pcs) ? pcs : pcs.roster || []).some(x => x.id === "pc-bk" && x.ruleset === "gestalt" && x.hpCur === 20 && GP.gestaltRecordError(x) === "") };
  });
  check("16.26 a backup carries the Gestalt character whole", B.ok);
  for (const [name, vp] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1366, height: 860 }]]) {
    await p.setViewportSize(vp);
    await p.evaluate(() => { RC.id = "pc-bk"; location.hash = "#roster"; renderRosterTab(); });
    await p.waitForTimeout(150);
    const w = await p.evaluate(() => ({ sheet: !!document.querySelector("#rosterMain .gb-sheet"), over: document.documentElement.scrollWidth - innerWidth }));
    check(`16.27 the Gestalt sheet on a ${name}: shown, nothing wider than the screen`, w.sheet && w.over <= 1, JSON.stringify(w));
  }

  // 16.28–16.30 Standard 2014, 2024 and multiclass characters: generated, levelled and rendered as before
  const R = await p.evaluate(() => {
    const bad = [];
    for (const ed of ["2014", "2024"]) for (const cls of builtInClasses()) for (const L of [1, 5, 20]) {
      try {
        const c = generateCharacter({ seed: `rg-${ed}-${cls}-${L}`, cls, level: L, ed }); pcEnsure(c);
        if (CharacterProgression.isGestalt(c) || c.classTracks || c.gestaltBuild) bad.push(`${ed} ${cls} ${L}: Gestalt fields`);
        if (totalLv(c) !== L || c.prof !== GP.proficiencyBonus(L)) bad.push(`${ed} ${cls} ${L}: level ${totalLv(c)} prof ${c.prof}`);
        if (L < 20) { pcLevelTo(c, L + 1); if (totalLv(c) !== L + 1) bad.push(`${ed} ${cls}: level up to ${L + 1}`); }
        PCS.roster = [c]; RC.id = c.id; renderRosterMain(); const d = document.querySelector("#rosterMain"); if (/undefined|NaN/.test(d.textContent)) bad.push(`${ed} ${cls} ${L}: undefined/NaN`);
      } catch (x) { bad.push(`${ed} ${cls} ${L}: ${x.message}`); }
    }
    /* ordinary multiclass: Fighter 3 / Wizard 2 is level 5, proficiency +3, both classes' features */
    const m = generateCharacter({ seed: "mc", cls: "Fighter", level: 3, ed: "2024", multi: [{ cls: "Wizard", lv: 2 }] }); pcEnsure(m);
    const mc = { level: totalLv(m), prof: m.prof, gestalt: CharacterProgression.isGestalt(m), wiz: (m.multi || []).some(x => x.cls === "Wizard" && +x.lv === 2) };
    return { bad, mc };
  });
  check("16.28, 16.29 Standard 2014 and 2024 characters of every class at 1, 5 and 20: no Gestalt fields, levels, proficiency, level-up, sheet", R.bad.length === 0, R.bad.slice(0, 6).join(" | "));
  check("16.30 an ordinary multiclass Fighter 3 / Wizard 2 is level 5 with +3, not Gestalt", R.mc.level === 5 && R.mc.prof === 3 && !R.mc.gestalt && R.mc.wiz, JSON.stringify(R.mc));
  check("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Gestalt Phase 12, part 1: the class data audit. Every 2024 class and subclass (the books' too) as a Gestalt character at several levels.
// Run with:  npm run test:gestalt-data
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
  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof gestaltSheetHTML === "function" && typeof renderRosterTab === "function", null, { timeout: 15000 });
  await p.evaluate(() => { spLoad(); dmData("monsterData"); });
  const A = await p.evaluate(() => {
    const bad = [], hand = new Set(), K = GP.GESTALT_CORE_CLASSES; let built = 0;
    // 12.1, 12.4: the Gestalt rules' tables agree with the Forge's 2024 class data
    for (const k of K) {
      const C = classData("2024", k); if (!C) { bad.push(`${k}: no 2024 class data`); continue; }
      if (C.hd !== GP.GESTALT_HIT_DIE[k]) bad.push(`${k}: hit die ${C.hd} vs Gestalt ${GP.GESTALT_HIT_DIE[k]}`);
      if ([...C.saves].sort().join() !== [...GP.GESTALT_CLASS_SAVES[k]].sort().join()) bad.push(`${k}: saves ${C.saves} vs Gestalt ${GP.GESTALT_CLASS_SAVES[k]}`);
      if (!GP.SAVE_GROUPS.every(g => GP.GESTALT_CLASS_SAVES[k].some(a => g.includes(a)))) bad.push(`${k}: no save in one group`);
      if (!GP.GESTALT_TRAINING[k]) bad.push(`${k}: no training`);
      // 12.3: prerequisites are structured (lists of abilities; inner lists are "or")
      const pr = GP.GESTALT_PREREQUISITES[k];
      if (!Array.isArray(pr) || !pr.length || !pr.every(g => Array.isArray(g) && g.length && g.every(a => GP.ABILITIES.includes(a))) || !GP.prerequisiteText(k)) bad.push(`${k}: prerequisites`);
      // 12.2: subclasses from level 3, at least one
      if (subclassLevel("2024", k) !== 3) bad.push(`${k}: subclass level ${subclassLevel("2024", k)}`);
      if (!subclassList("2024", k).length) bad.push(`${k}: no subclasses`);
      // 12.5: the caster kind the Gestalt rules use is the class data's
      const cast = ({ artificer: "half" })[(C.cast || [])[0]] || (C.cast || [])[0] || null, gk = GP.casterKind(k); /* the Artificer's own table matches the 2024 half-caster slots */
      if ((cast || null) !== (gk || null)) bad.push(`${k}: caster ${cast} vs Gestalt ${gk}`);
    }
    if (JSON.stringify(GP.FULL_CASTER_SLOTS) !== JSON.stringify(FULL_SLOTS)) bad.push("spell slot tables differ");
    for (let L = 1; L <= 20; L++) if (GP.proficiencyBonus(L) !== Math.ceil(L / 4) + 1) bad.push(`proficiency at ${L}`);
    // every class and subclass as a Gestalt character
    const rec = (A, B, L, sA, sB) => {
      const track = (id, cls, s) => ({ id, classes: [{ classId: cls, level: L, ...(L >= 3 ? { subclassId: gbSubclassId(cls, s) } : {}) }] });
      return { id: `audit-${built}`, name: "Audit", ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: "balanced", characterLevel: L,
        race: "Dwarf", bg: "Soldier", align: "True neutral", classTracks: [track("A", A, sA), track("B", B, sB)],
        gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
        gestaltBuild: { abilities: { method: "manual", base: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 }, bonus: { str: 2, dex: 1, con: 0, int: 0, wis: 0, cha: 0 } },
          saves: GP.saveOptions("balanced", A, B).groups.map(g => g[0]), skills: ["Perception"], hp: { method: "fixed" } } };
    };
    const RECH = new Set(Object.keys(GB_RECHARGE)), fin = x => Number.isFinite(+x);
    const run = (A, B, L, sA, sB) => {
      const r = rec(A, B, L, sA, sB), who = `${A}${L >= 3 ? ` (${sA})` : ""} / ${B} ${L}`; built++;
      const err = GP.gestaltRecordError(r); if (err) { bad.push(`${who}: ${err}`); return; }
      try {
        const S = gestaltStats(r);
        if (!(S.hp.max > 0) || !fin(S.ac.value) || !fin(S.init.value) || !fin(S.passive)) bad.push(`${who}: stats ${S.hp.max}/${S.ac.value}/${S.init.value}/${S.passive}`);
        const R = gestaltResources(r);
        for (const x of [...R.shared, ...R.classes.flatMap(k => k.list), ...R.other]) {
          if (!x.name) bad.push(`${who}: a resource with no name`);
          if (!x.kind && !RECH.has(x.recharge)) bad.push(`${who}: ${x.name} recovers "${x.recharge}"`); /* 12.8 */
          if (!x.kind && !(x.max === Infinity || (Number.isInteger(+x.max) && +x.max >= 0))) bad.push(`${who}: ${x.name} has ${x.max} uses`);
        }
        const cst = gestaltCasting(r);
        for (const k of cst.classes) if (!(k.dc >= 8) || !fin(k.atk)) bad.push(`${who}: ${k.cls} spell DC ${k.dc}`);
        const rows = gestaltFeatureRows(r);
        if (rows.some(f => !f.f || f.l > L)) bad.push(`${who}: a feature row past level ${L}`);
        const html = gestaltSheetHTML(r), box = document.createElement("div"); box.innerHTML = html;
        box.querySelectorAll("[data-gbhand]").forEach(t => hand.add(t.closest("li")?.querySelector("b")?.textContent));
        if (/undefined|NaN/.test(box.textContent)) bad.push(`${who}: "undefined" or "NaN" on the sheet`);
      } catch (e) { bad.push(`${who}: ${e.message}`); }
    };
    for (const k of K) {
      const B = k === "Fighter" ? "Wizard" : "Fighter", sB = subclassList("2024", B)[0][0];
      run(k, B, 1, "", "");
      for (const [s] of subclassList("2024", k)) for (const L of [3, 11, 20]) run(k, B, L, s, sB);
    }
    return { bad, built, hand: [...hand].sort() };
  });
  check(`12.1–12.5 class data, subclasses, prerequisites, hit dice, saves and spellcasting agree (${A.built} characters built)`, !A.bad.length, A.bad.slice(0, 25).join("\n   "));
  console.log(`  12.16 features with limited uses the sheet doesn't count (${A.hand.length}): ${A.hand.slice(0, 40).join("; ")}${A.hand.length > 40 ? "…" : ""}`);

  // the tags on a sheet: Barbarian / Fighter 5
  const tags = await p.evaluate(() => {
    const r = { id: "tagged", name: "Tagged", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: 5, race: "Dwarf", bg: "Soldier", align: "True neutral",
      classTracks: [["A", "Barbarian", "Path of the Berserker"], ["B", "Fighter", "Champion"]].map(([id, k, s]) => ({ id, classes: [{ classId: k, level: 5, subclassId: gbSubclassId(k, s) }] })),
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 14, con: 14, int: 10, wis: 10, cha: 8 }, bonus: { str: 2, con: 1, dex: 0, int: 0, wis: 0, cha: 0 } }, saves: ["con", "str"], skills: ["Athletics", "Perception", "Survival"], hp: { method: "fixed" } } };
    PCS.roster = [r]; RC.id = r.id; currentPC = null; forgeOpen(false); pcShow("sheet"); renderRosterTab();
    const li = n => [...document.querySelectorAll("#sec-features li")].find(x => x.querySelector("b")?.textContent === n)?.textContent.replace(/\s+/g, " ") || "";
    return { rage: li("Rage"), wind: li("Second Wind"), extra: li("Extra Attack"), surge: li("Action Surge") };
  });
  check("12.6 Rage is marked Bonus Action", /Bonus Action/.test(tags.rage), tags.rage);
  check("12.7 Extra Attack says the stronger one counts", /stronger one counts/.test(tags.extra), tags.extra);
  check("12.16 features the sheet counts (Second Wind, Action Surge) aren't marked for counting by hand", tags.wind && tags.surge && !/by hand/.test(tags.wind + tags.surge), `${tags.wind} | ${tags.surge}`);
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => renderRosterTab());
  // the sheet counts these under other names: never "count its uses by hand"
  const counted = await p.evaluate(() => {
    const mk = (A, sA, B, sB, L) => ({ id: "cnt", name: "Counted", ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: "balanced", characterLevel: L, race: "Dwarf", bg: "Soldier", align: "True neutral",
      classTracks: [["A", A, sA], ["B", B, sB]].map(([id, k, s]) => ({ id, classes: [{ classId: k, level: L, subclassId: gbSubclassId(k, s) }] })),
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 }, bonus: { str: 2, dex: 1, con: 0, int: 0, wis: 0, cha: 0 } }, saves: GP.saveOptions("balanced", A, B).groups.map(g => g[0]), skills: ["Perception"], hp: { method: "fixed" } } });
    const hand = r => { const box = document.createElement("div"); box.innerHTML = gestaltSheetHTML(r); return [...box.querySelectorAll("[data-gbhand]")].map(t => t.closest("li")?.querySelector("b")?.textContent); };
    return [...hand(mk("Monk", "Warrior of the Open Hand", "Paladin", "Oath of Devotion", 6)), ...hand(mk("Fighter", "Battle Master", "Wizard", "Diviner", 6)), ...hand(mk("Sorcerer", "Draconic Sorcery", "Cleric", "Life Domain", 6))];
  });
  const wrong = counted.filter(n => ["Monk's Focus", "Divine Sense", "Spellcasting", "Combat Superiority", "Font of Magic", "Channel Divinity", "Lay on Hands"].includes(n));
  check("12.16 features counted under another name (Monk's Focus, Divine Sense, Spellcasting, Combat Superiority…) aren't marked by hand (Portent is: the Gestalt sheet doesn't keep its dice)", !wrong.length, wrong.join(", "));
  check("on a phone the tags fit the screen", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Gestalt Phase 6: levelling up and down, both classes together, with a summary first (Gestalt Campaign Rules 2024, §§1.2, 2, 5–7).
// Run with:  npm run test:gestalt-level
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
function rec({ id, A, B, level, subA, subB, race = "Dwarf", bg = "Soldier", base, bonus, saves, skills, feats, variant = "balanced", fightStyles, expertise, hp }) {
  const track = (tid, cls, s) => ({ id: tid, classes: [{ classId: cls, level, ...(level >= 3 ? { subclassId: `2024|phb-2024|${cls}|${s}` } : {}) }] });
  return {
    id, name: id, ed: "2024", ruleset: "gestalt", rulesVersion: 1, gestaltVariant: variant, characterLevel: level, race, bg, align: "True neutral",
    classTracks: [track("A", A, subA), track("B", B, subB)],
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "point-buy-32", startingEquipmentTrack: "A" },
    gestaltBuild: { abilities: { method: "point-buy-32", base, bonus: { ...Object.fromEntries(AB.map(a => [a, 0])), ...bonus } }, saves, skills, hp: hp || { method: "fixed" }, ...(feats ? { feats } : {}), ...(expertise ? { expertise } : {}) },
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
  /* Before portal.js has loaded (or if it fails), Gestalt sheets must not throw on the party check. */
  check("party rules don't need the sign-in code to be loaded", await p.evaluate(() => {
    const keep = window.Portal; delete window.Portal;
    try { return gbPartyRules({ id: "x" }) === null; } catch (e) { return e.message; } finally { if (keep) window.Portal = keep; }
  }) === true);
  /* save the record to the roster and open it */
  const save = r => p.evaluate(r => { const err = CharacterProgression.gestaltRecordError(r); if (err) return err; PCS.roster = PCS.roster.filter(x => x.id !== r.id); PCS.roster.unshift(r); currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab(); return ""; }, r);
  const cur = () => p.evaluate(() => rosterCur());
  const txt = sel => p.evaluate(sel => document.querySelector(`#rosterMain ${sel}`)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
  const click = async sel => { await p.click(`#rosterMain ${sel}`); await p.waitForTimeout(60); };
  const okOn = () => p.locator("#rosterMain [data-gblvok]").isEnabled();

  // Fighter/Rogue 4: DEX 15 + 2 = 17, CON 14 + 1 = 15 (+2). d10 fixed, Dwarf: level 5 adds 6 + 2 + 1 (Dwarven Toughness) = 9 hit points.
  const fr = level => rec({ id: "fr", A: "Fighter", B: "Rogue", level, subA: "Champion", subB: "Thief",
    base: { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 }, bonus: { dex: 2, con: 1 }, saves: ["dex", "str"],
    skills: ["Acrobatics", "Stealth", "Perception", "Insight", "Investigation"], expertise: [{ skill: "Stealth", classId: "Rogue" }, { skill: "Acrobatics", classId: "Rogue" }] });
  check("Fighter/Rogue 4 is valid", (await save({ ...fr(4), xp: 6000, inv: [{ id: "i1", n: "Longsword", qty: 1 }], notes: "Keep me" })) === "");
  check("6.13 XP: 500 to level 5 (6,500)", /500 XP to level 5/.test(await txt("[data-gblevel]")), await txt("[data-gblevel]"));
  await p.fill("#rosterMain [data-gbxp]", "6500"); await p.press("#rosterMain [data-gbxp]", "Tab"); await p.waitForTimeout(60);
  check("…and at 6,500 XP the sheet says enough for level 5", /Enough XP for level 5/.test(await txt("[data-gblevel]")));
  // damage taken: 10 below the maximum
  const max4 = await p.evaluate(() => gestaltStats(rosterCur()).hp.max);
  await p.evaluate(m => { rosterCur().hpCur = m - 10; }, max4);
  check("level-up button announces the next character level clearly",await p.locator("[data-gblvup]").evaluate(el=>{
    const current=rosterCur().characterLevel, style=getComputedStyle(el);
    return el.textContent==="Level up to "+(current+1)&&style.textAlign==="center"&&parseFloat(style.lineHeight)>0;
  }));
  await click("[data-gblvup]");
  const sum = await txt("[data-gblevelup]");
  check("6.18 the summary shows hit points +9, proficiency +2 → +3 and both classes' new features", sum.includes(`Hit points: ${max4} → ${max4 + 9}`) && /Proficiency bonus: \+2 → \+3/.test(sum) && /Extra Attack.*Fighter 5/.test(sum) && /Uncanny Dodge.*Rogue 5/.test(sum), sum);
  await click("[data-gblvok]");
  let c = await cur();
  check("6.1 both tracks advance: Fighter 5 / Rogue 5, one character level 5", c.characterLevel === 5 && c.classTracks.every(t => t.classes[0].level === 5));
  check("6.12 damage is kept: still 10 below the new maximum", c.hpCur === max4 + 9 - 10, `${c.hpCur} vs ${max4 + 9 - 10}`);
  check("6.10 / 6.11 scores, Expertise, equipment and notes are kept", c.inv[0].n === "Longsword" && c.notes === "Keep me" && c.gestaltBuild.expertise.length === 2 && c.gestaltBuild.abilities.base.dex === 15);
  check("the history records the level up", c.gestaltHistory.at(-1).kind === "level-up" && c.gestaltHistory.at(-1).to === 5);

  // 5 → 6: Rogue 6 gives two more Expertise (required before confirming); Fighter 6 gives a feat.
  await click("[data-gblvup]");
  check("Rogue 6 Expertise must be chosen first", !(await okOn()) && (await p.locator('#rosterMain [data-gblvexp="Rogue"]').count()) > 0);
  check("the summary mentions the Fighter's level 6 feat", /new feat at level 6 \(Fighter\)/.test(await txt("[data-gblevelup]")));
  for (const s of ["Perception", "Insight"]) { await p.locator(`#rosterMain [data-gblvexp="Rogue"][data-skill="${s}"]`).check(); await p.waitForTimeout(60); }
  check("…then Level up is enabled", await okOn());
  await click("[data-gblvok]");
  c = await cur();
  check("level 6 with four Rogue Expertise skills, still a valid record", c.characterLevel === 6 && c.gestaltBuild.expertise.map(e => e.skill).join() === "Stealth,Acrobatics,Perception,Insight" && (await p.evaluate(() => CharacterProgression.gestaltRecordError(rosterCur()))) === "");

  // 2 → 3: both subclasses must be chosen
  await save(fr(2));
  await click("[data-gblvup]");
  check("6.4 level 3 asks for both subclasses first", !(await okOn()) && (await p.locator("#rosterMain [data-gblvsub]").count()) === 2);
  await p.selectOption('#rosterMain [data-gblvsub="A"]', "Battle Master"); await p.waitForTimeout(60);
  await p.selectOption('#rosterMain [data-gblvsub="B"]', "Thief"); await p.waitForTimeout(60);
  check("…the summary then lists their features (Combat Superiority, Fast Hands)", /Combat Superiority/.test(await txt("[data-gblevelup]")) && /Fast Hands/.test(await txt("[data-gblevelup]")) && await okOn());
  await click("[data-gblvok]");
  c = await cur();
  check("level 3 with Battle Master and Thief", c.characterLevel === 3 && c.classTracks.map(t => t.classes[0].subclassId.split("|")[3]).join() === "Battle Master,Thief");

  // 6.15 level down from 3: confirm, lose the subclasses
  await click("[data-gblvdown]");
  check("level down explains what it removes", /both subclasses/.test(await p.evaluate(() => document.querySelector("#modal")?.textContent || "")));
  await p.click("#modalYes"); await p.waitForTimeout(80);
  c = await cur();
  check("level 2, no subclasses, a valid record", c.characterLevel === 2 && c.classTracks.every(t => !t.classes[0].subclassId) && (await p.evaluate(() => CharacterProgression.gestaltRecordError(rosterCur()))) === "");

  // rolled hit points need a roll of the larger die
  await save({ ...fr(1), gestaltBuild: { ...fr(1).gestaltBuild, hp: { method: "rolled", rolls: [] } } });
  await click("[data-gblvup]");
  check("rolled hit points: a d10 roll is needed", !(await okOn()) && /Roll d10/.test(await txt("[data-gblevelup]")));
  await click("[data-gblvroll]");
  check("the Hit Die is rolled once: no re-roll button afterwards (code review)", (await p.locator("#rosterMain [data-gblvroll]").count()) === 0 && /Rolled \d+/.test(await txt("[data-gblevelup]")));
  await click("[data-gblvok]");
  c = await cur();
  check("…and is kept for level 2", c.characterLevel === 2 && c.gestaltBuild.hp.rolls.length === 1 && c.gestaltBuild.hp.rolls[0] >= 1 && c.gestaltBuild.hp.rolls[0] <= 10, JSON.stringify(c.gestaltBuild.hp));

  // code review: level down names the dropped hit point roll and prepared spells over the new limit
  await click("[data-gblvdown]");
  check("level down names the level 2 hit point roll it drops", /level 2 hit point roll/.test(await p.evaluate(() => document.querySelector("#modal")?.textContent || "")));
  await p.click("#modalNo"); await p.waitForTimeout(60);

  // 6.2 level 20 is the maximum
  await save({ ...fr(20), gestaltBuild: { ...fr(20).gestaltBuild, expertise: ["Stealth", "Acrobatics", "Perception", "Insight"].map(skill => ({ skill, classId: "Rogue" })) } });
  check("level 20: no Level up button", (await p.locator("#rosterMain [data-gblvup]").count()) === 0 && /Level 20: the maximum/.test(await txt("[data-gblevel]")));

  // 6.17 no ordinary multiclassing: the Standard level-up window isn't offered, and a multiclass entry is refused
  check("no Standard level-up control on a Gestalt sheet", (await p.locator("#rosterMain [data-lvup]").count()) === 0);
  check("a record with an ordinary multiclass entry is refused", /multi|tracks/i.test(await p.evaluate(() => CharacterProgression.gestaltRecordError({ ...rosterCur(), multi: [{ cls: "Wizard", lv: 1 }] }))));

  // code review: swapping Class A and Class B isn't retraining
  await save(fr(4));
  const swapped = await p.evaluate(() => { gbEdit(rosterCur()); [CB.cls, CB.clsB] = [CB.clsB, CB.cls]; [CB.subA, CB.subB] = [CB.subB, CB.subA]; const issues = gbIssues(); if (issues.length) return "refused: " + issues.join("; "); gbCreate(); return document.querySelector("#modal.open") ? "asked" : rosterCur().classTracks.map(t => t.classes[0].classId).join(); });
  check("swapping Class A and Class B doesn't ask for retraining", swapped === "Rogue,Fighter", swapped);

  // 6.16 retraining: changing a saved character's classes asks for the DM's approval and records it
  await save({ ...fr(4), prepared: [{ n: "Guidance", ed: "2024", l: 0, cls: "Rogue" }] });
  const retrain = async yes => {
    await p.evaluate(() => { gbEdit(rosterCur()); CB.clsB = "Wizard"; CB.subB = ""; CB.gExp = { Wizard: ["Arcana"] }; CB.skills = new Set(["Acrobatics", "History", "Arcana"]); CB.gSaves = ["con", "int"]; CB.pb = { str: 15, dex: 15, con: 14, int: 13, wis: 8, cha: 8 }; CB.gMethod = "point-buy-32"; CB.pool = null; CB.assignIdx = {}; CB.level = 2; });
    const issues = await p.evaluate(() => gbIssues()); if (issues.length) return "builder refused: " + issues.join("; ");
    await p.evaluate(() => { gbCreate(); });
    await p.waitForSelector("#modal.open"); const text = await p.evaluate(() => document.querySelector("#modal").textContent);
    await p.click(yes ? "#modalYes" : "#modalNo"); await p.waitForTimeout(100);
    return text;
  };
  const askText = await retrain(false);
  check("6.16 changing a class asks whether the DM approved retraining", /DM allows retraining/.test(askText), askText);
  c = await cur();
  check("…declining keeps Fighter / Rogue", c.classTracks.map(t => t.classes[0].classId).join() === "Fighter,Rogue");
  await retrain(true);
  c = await cur();
  check("…approving makes it Fighter / Wizard and records the retraining", c.classTracks.map(t => t.classes[0].classId).join() === "Fighter,Wizard" && c.gestaltHistory.at(-1).kind === "retrain" && /Fighter \/ Rogue/.test(c.gestaltHistory.at(-1).from), JSON.stringify(c.gestaltHistory));
  check("…and drops the old class's prepared spells", !(c.prepared || []).some(p => p.cls === "Rogue"), JSON.stringify(c.prepared));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt level checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

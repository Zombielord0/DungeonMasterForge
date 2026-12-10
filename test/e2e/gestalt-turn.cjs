// Gestalt Phase 8, part 2: the turn (Action, Bonus Action, Reaction, movement, Action Surge, one slot a turn), Rage, Martial Arts, Sneak Attack, Divine Smite, Metamagic, Font of Magic.
// Run with:  npm run test:gestalt-turn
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
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const toasts = [];
  await p.exposeFunction("__toast", t => toasts.push(t));
  await p.goto(URL + "#character");
  await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  await p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toast(String(m)); return t(m); }; });
  const lastToast = async () => { await p.waitForTimeout(80); return toasts[toasts.length - 1] || ""; };
  const save = r => p.evaluate(r => { const err = CharacterProgression.gestaltRecordError(r); if (err) return err; PCS.roster = PCS.roster.filter(x => x.id !== r.id); PCS.roster.unshift(r); currentPC = null; RC.id = r.id; forgeOpen(false); pcShow("sheet"); pcPersist(); renderRosterTab(); return ""; }, r);
  const txt = sel => p.evaluate(sel => document.querySelector(`#rosterMain ${sel}`)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
  const used = () => p.evaluate(() => rosterCur().gestaltUsed || {});
  const click = async sel => { await p.click(`#rosterMain ${sel}`); await p.waitForTimeout(60); };
  const left = sel => p.evaluate(sel => +document.querySelector(`#rosterMain [data-gbpool="${sel}"] b`)?.textContent, sel);

  const spellWin = async (name, cls, slot, meta) => {
    await p.evaluate(n => { document.querySelector("#characterReference")?.close(); gbSpellRef(rosterCur(), n, document.body); }, name);
    await p.waitForSelector(`#characterReference[open] [data-gbcast="${cls}"]`);
    if (slot) await p.selectOption(`#characterReference [data-gbcastslot="${cls}"]`, slot);
    if (meta) await p.selectOption(`#characterReference [data-gbcastmeta="${cls}"]`, meta);
    await p.click(`#characterReference [data-gbcast="${cls}"]`); await p.waitForTimeout(80);
    const msg = await lastToast(); await p.evaluate(() => document.querySelector("#characterReference")?.close()); return msg;
  };
  const turn = () => p.evaluate(() => rosterCur().gestaltTurn);

  // Fighter/Wizard 5: the action economy, Action Surge and one slot a turn
  const fw = { ...rec({ id: "Aldric", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"] }),
    spellbook: [{ n: "Magic Missile", l: 1 }, { n: "Shield", l: 1 }, { n: "Fireball", l: 3 }],
    inv: [{ id: "rod", n: "Rod", qty: 1 }], /* Fireball has a material component: the Arcane Focus replaces it (5.19) */
    prepared: [{ n: "Magic Missile", ed: "2024", l: 1, cls: "Wizard" }, { n: "Shield", ed: "2024", l: 1, cls: "Wizard" }, { n: "Fireball", ed: "2024", l: 3, cls: "Wizard" }] };
  check("Fighter/Wizard 5 is valid", (await save(fw)) === "");
  await click("[data-gbturnstart]");
  check("turn tracking starts at round 1 with everything ready", (await turn()).round === 1 && /Action: ready.*Bonus Action: ready.*Reaction: ready/.test(await txt("[data-gbturnstate]")));
  await click('[data-gbturn="action"]');
  await click('[data-gbturn="surge"]');
  let msg = await spellWin("Fireball", "Wizard", "slot:std:3");
  check("8.5/8.6 Action Surge gives an extra action, but not for the Magic action", /can't be used for the Magic action/.test(msg) && !(await used())["slot:std:3"], msg);
  await click('[data-gbturn="action"]');
  check("…it can Attack instead", (await turn()).extraUsed === 1 && (await used())["Fighter:surge"] === 1);
  await click('[data-gbturn="action"]');
  check("8.1 a single normal Action: a third is refused", /used your action/.test(await lastToast()));
  await click("[data-gbturnnext]");
  msg = await spellWin("Magic Missile", "Wizard", "slot:std:1");
  check("…next turn, Magic Missile with a 1st-level slot", /^Cast Magic Missile as Wizard with a 1st level slot/.test(msg) && (await used())["slot:std:1"] === 1, msg);
  msg = await spellWin("Shield", "Wizard", "slot:std:1");
  check("8.7 one spell slot per turn: Shield (a Reaction) is refused this turn", /Only one spell slot per turn/.test(msg) && (await used())["slot:std:1"] === 1, msg);
  await click('[data-gbturn="reaction"]'); await click('[data-gbturn="reaction"]');
  check("8.3 a single Reaction until refreshed", /start of your next turn/.test(await lastToast()));
  await click('[data-gbturn="bonus"]'); await click('[data-gbturn="bonus"]');
  check("8.2 a single Bonus Action", /used your Bonus Action/.test(await lastToast()));
  await p.fill("#rosterMain [data-gbmove]", "30"); await click("[data-gbmovego]");
  await p.fill("#rosterMain [data-gbmove]", "5"); await click("[data-gbmovego]");
  check("8.4 one movement allowance: 30 ft, then no more", /Only 0 ft/.test(await lastToast()) && (await turn()).moved === 30);
  await click("[data-gbturnnext]");
  const t2 = await turn();
  check("…Next turn brings back the Action, Bonus Action, Reaction, movement and the slot", t2.round === 3 && !t2.action && !t2.bonus && !t2.reaction && !t2.slot && t2.moved === 0);
  await click('[data-gbturn="dash"]');
  check("…Dash takes the Action and adds the speed again", /Movement: 60 of 60 ft left/.test(await txt("[data-gbmoveleft]")));

  // Wizard/Sorcerer 5: Metamagic on the Wizard's spell; Font of Magic both ways, never with Pact slots; created slots cast
  const wsr = { ...rec({ id: "Mira", A: "Wizard", B: "Sorcerer", level: 5, subA: "Evoker", subB: "Draconic Sorcery", bg: "Sage",
    base: { str: 8, dex: 12, con: 14, int: 15, wis: 10, cha: 15 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Investigation", "Insight", "Deception"] }),
    spellbook: [{ n: "Magic Missile", l: 1 }], prepared: [{ n: "Magic Missile", ed: "2024", l: 1, cls: "Wizard" }], choices: { Metamagic: ["quickened", "careful"] } };
  const wsrErr = await save(wsr); check("Wizard/Sorcerer 5 is valid", wsrErr === "", wsrErr);
  await click("[data-gbturnstart]");
  msg = await spellWin("Magic Missile", "Wizard", "slot:std:1", "quickened");
  const t3 = await turn();
  check("8.14 Quickened Spell on the Wizard's Magic Missile: 2 Sorcery Points, a Bonus Action, the Action still free", /Quickened Spell/.test(msg) && (await used())["Sorcerer:sorc"] === 2 && t3.bonus && !t3.action, msg);
  await p.selectOption("#rosterMain [data-gbfontslot]", "2"); await click("[data-gbfontin]");
  check("Font of Magic: a 2nd-level slot becomes 2 Sorcery Points", (await used())["slot:std:2"] === 1 && !(await used())["Sorcerer:sorc"]);
  check("…and the Pact rule is stated", /Pact Magic slots can't become Sorcery Points/.test(await txt("[data-gbfont]")));
  await click("[data-gbturnend]");
  await p.selectOption("#rosterMain [data-gbfontmake]", "2"); await click("[data-gbfontout]");
  check("…3 points create a 2nd-level slot", (await used())["Sorcerer:sorc"] === 3 && (await p.evaluate(() => rosterCur().gestaltCreated?.[2])) === 1);
  msg = await spellWin("Magic Missile", "Wizard", "created:2");
  check("…which Magic Missile can use", /with a 2nd level slot/.test(msg) && !(await p.evaluate(() => rosterCur().gestaltCreated)), msg);

  // Barbarian/Cleric 5: Rage ends Concentration and stops casting
  const bc = { ...rec({ id: "Gor", A: "Barbarian", B: "Cleric", level: 5, subA: "Path of the Berserker", subB: "Life Domain", bg: "Acolyte",
    base: { str: 15, dex: 12, con: 14, int: 8, wis: 15, cha: 8 }, bonus: { str: 2, wis: 1 }, saves: ["str", "wis"], skills: ["Athletics", "Survival", "Medicine"] }) };
  const bcErr = await save(bc); check("Barbarian/Cleric 5 is valid", bcErr === "", bcErr);
  msg = await spellWin("Bless", "Cleric", "slot:std:1");
  await click("[data-gbrage]");
  check("8.10 Rage ends Concentration on Bless", !(await p.evaluate(() => rosterCur().conc)) && /Concentration on Bless ends/.test(await lastToast()) && (await used())["Barbarian:rage"] === 1);
  msg = await spellWin("Bless", "Cleric", "slot:std:1");
  check("8.9 no spells while raging", /can't cast spells while raging/.test(msg) && (await used())["slot:std:1"] === 1, msg);

  // Monk/Fighter 5: Martial Arts needs no armor and no shield
  const mf = { ...rec({ id: "Lin", A: "Fighter", B: "Monk", level: 5, subA: "Champion", subB: "Warrior of the Open Hand", bg: "Soldier",
    base: { str: 14, dex: 15, con: 13, int: 8, wis: 15, cha: 8 }, bonus: { dex: 2, wis: 1 }, saves: ["dex", "str"], skills: ["Acrobatics", "Insight", "Perception"] }) };
  mf.gestaltBuild.acBase = "armor";
  const mfErr = await save(mf); check("Fighter/Monk 5 is valid", mfErr === "", mfErr);
  check("8.11 in armor, Martial Arts is off and says why", await p.isDisabled('#rosterMain [data-gbturn="martial"]') && /no armor and no shield/.test(await txt("[data-gbmonk]")));
  /* take the armor and shield off (Phase 9: AC comes from what is equipped) */
  const worn = await p.evaluate(() => rosterCur().inv.filter(i => i.eq && eqArmorOf(i, "2024")).map(i => i.id));
  for (const id of worn) { await p.uncheck(`#rosterMain [data-gbinv="eq"][data-iid="${id}"]`); await p.waitForTimeout(80); }
  /* C7: the 2024 Fighter kit (SRD 5.2.1 option A) is Chain Mail, Greatsword, Flail, Javelins: no shield */ check("Phase 9: in armor, Unarmored Defense isn't offered", worn.length === 1);
  await p.selectOption("#rosterMain [data-gbac]", "monk"); await p.waitForTimeout(80);
  check("…with Unarmored Defense it works", await p.isEnabled('#rosterMain [data-gbturn="martial"]'));

  // Rogue/Paladin 5: Sneak Attack conditions once a turn; Divine Smite free, then with a slot
  const rp = { ...rec({ id: "Vel", A: "Rogue", B: "Paladin", level: 5, subA: "Thief", subB: "Oath of Devotion", bg: "Soldier",
    base: { str: 14, dex: 15, con: 13, int: 8, wis: 10, cha: 15 }, bonus: { dex: 2, cha: 1 }, saves: ["dex", "cha"], skills: ["Stealth", "Acrobatics", "Insight", "Persuasion"] }) };
  const rpErr = await save(rp);
  check("Rogue/Paladin 5 is valid", rpErr === "", rpErr);
  await click("[data-gbturnstart]");
  await p.evaluate(() => { document.querySelector("#rosterMain [data-gbsneak]").open = true; });
  await click('[data-gbsa="advantage"]'); await click("[data-gbsneakroll]");
  check("8.12 Sneak Attack needs a Finesse or Ranged weapon", /Finesse or Ranged/.test(await lastToast()));
  await click('[data-gbsa="finesseOrRanged"]'); await click("[data-gbsneakroll]");
  check("…with one and Advantage it rolls 3d6", /Sneak Attack: .* \(3d6\), once this turn/.test(await lastToast()), await lastToast());
  await p.evaluate(() => { document.querySelector("#rosterMain [data-gbsneak]").open = true; });
  await click('[data-gbsa="finesseOrRanged"]'); await click('[data-gbsa="advantage"]'); await click("[data-gbsneakroll]");
  check("…only once a turn", /once per turn/.test(await lastToast()), await lastToast());
  msg = await spellWin("Divine Smite", "Paladin", "free:smite");
  check("8.13 Divine Smite with Paladin's Smite: no slot, the Bonus Action, 2d8 radiant", /Paladin's Smite \(no slot\)/.test(msg) && /2d8/.test(msg) && (await used())["Paladin:freeDivineSmite"] === 1 && !(await used())["slot:std:1"] && (await turn()).bonus, msg);
  await click("[data-gbturnnext]");
  msg = await spellWin("Divine Smite", "Paladin", "slot:std:2");
  check("…next turn with a 2nd-level slot: 3d8, and the slot counts as this turn's one", /3d8/.test(msg) && (await used())["slot:std:2"] === 1 && (await turn()).slot, msg);
  check("the record with a turn and Rage still passes the record check", await p.evaluate(() => PCS.roster.every(c => CharacterProgression.gestaltRecordError(c) === "")));

  // 4.8: a Dragonborn's Breath Weapon replaces an attack, once per Attack action
  const dr = { ...fw, id: "Drago", race: "Dragonborn", sub: "Red" };
  check("Dragonborn Fighter/Wizard 5 is valid", (await save(dr)) === "");
  await click("[data-gbturnstart]");
  check("4.8 Replace an attack is offered for a Breath Weapon, and is refused without an Attack action", /Replace an attack \(0 left\)/.test(await txt("[data-gbturn=\"replace\"]")) && /Attack action/.test(await (async () => { await click('[data-gbturn="replace"]'); return lastToast(); })()));
  await click('[data-gbturn="attack"]');
  await click('[data-gbturn="replace"]');
  check("…with an Attack action, one replacement is taken", (await turn()).replaced === 1 && (await txt('[data-gbturn="replace"]')).includes("(0 left)"));
  await click('[data-gbturn="replace"]');
  check("…a second in the same Attack action is refused", /one attack-replacing feature per Attack action/.test(await lastToast()));
  await click('[data-gbturn="attack"]');
  check("…and a second Attack action needs the action again (refused without Action Surge)", /used your action/.test(await lastToast()) && (await turn()).attacks === 1);
  // 5.14: a Wand of Magic Missiles casts from its charges, not a slot; the action is used; charges are spent
  const wm = { ...fw, id: "Wandy", inv: [{ id: "wm1", n: "Wand of Magic Missiles", qty: 1, eq: true }] };
  check("Wandy (Fighter/Wizard 5) with the wand is valid", (await save(wm)) === "");
  await click("[data-gbturnstart]");
  check("5.14 the wand's spell is offered with its charges left", (await p.locator('#rosterMain [data-gbitemcast="wm1"]').count()) === 1 && /7 of 7 left/.test(await txt("[data-gbitemspells]")), await txt("[data-gbitemspells]"));
  await click('[data-gbitemcast="wm1"]');
  const spent = await p.evaluate(() => rosterCur().gbItemSpent?.wm1 || 0);
  check("…casting spends the charges and uses the Action, not a slot", spent > 0 && (await turn()).action === true && !(await used())["slot:std:1"], `spent ${spent} ${JSON.stringify(await turn())}`);
  check("…the sheet shows what's left", new RegExp(`${7 - spent} of 7 left`).test(await txt("[data-gbitemspells]")), await txt("[data-gbitemspells]"));
  await click('[data-gbitemcast="wm1"]');
  check("…a second cast in the same turn needs a second Action", /used your action/.test(await lastToast()));
  await p.evaluate(() => { rosterCur().gbItemSpent = { wm1: 7 }; pcPersist(); renderRosterMain(); });
  await click("[data-gbturnend]"); await click("[data-gbturnstart]");
  await click('[data-gbitemcast="wm1"]');
  check("…with no charges left it's refused", /Not enough charges: 0 left/.test(await lastToast()));
  // review fix: a Concentration spell cast from an item keeps the record valid (the item's name is never a class)
  const ww = { ...fw, id: "Webby", inv: [{ id: "ww1", n: "Wand of Web", qty: 1, eq: true, att: true, attuned: true }] };
  check("Webby (Fighter/Wizard 5) with the Wand of Web is valid", (await save(ww)) === "");
  await click("[data-gbturnstart]");
  await click('[data-gbitemcast="ww1"]');
  const after = await p.evaluate(() => ({ err: CharacterProgression.gestaltRecordError(rosterCur()), conc: rosterCur().conc, spent: rosterCur().gbItemSpent?.ww1 || 0 }));
  check("review fix: casting Web from the wand (Concentration) keeps the character valid and on screen", after.err === "" && after.conc && after.conc.spell === "Web" && after.conc.cls === undefined && after.spent > 0, JSON.stringify(after));
  // review fix: the charges left can be set by hand after a dawn roll
  await p.evaluate(() => { rosterCur().gbItemSpent = { ww1: 5 }; pcPersist(); renderRosterMain(); });
  await p.fill('#rosterMain [data-gbitemleft="ww1"]', "7"); await p.dispatchEvent('#rosterMain [data-gbitemleft="ww1"]', "change");
  check("…the charges left are set by hand (7 of 7)", (await p.evaluate(() => rosterCur().gbItemSpent?.ww1 || 0)) === 0 && /7 of 7 left/.test(await txt("[data-gbitemspells]")), await txt("[data-gbitemspells]"));
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt turn checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

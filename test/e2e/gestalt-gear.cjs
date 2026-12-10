// Gestalt Phase 9: one inventory, AC from equipment, attunement by variant and class, protective items once, carrying, no casting in untrained armor.
// Run with:  npm run test:gestalt-gear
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

  const inv = () => p.evaluate(() => rosterCur().inv);
  const ac = () => p.evaluate(() => gestaltStats(rosterCur()).ac.value);
  const idOf = n => p.evaluate(n => rosterCur().inv.find(i => i.n === n)?.id, n);
  const toggle = async (n, field, on) => { const id = await idOf(n); const sel = `#rosterMain [data-gbinv="${field}"][data-iid="${id}"]`; if (on) await p.check(sel); else await p.uncheck(sel); await p.waitForTimeout(80); };
  const addItem = async n => { await p.evaluate(() => { document.querySelector("#rosterMain [data-gbinvaddbox]").open = true; }); await p.fill("#rosterMain [data-gbinvq]", n); await p.waitForTimeout(60);
    await p.evaluate(n => [...document.querySelectorAll("#rosterMain [data-gbinvadd]")].find(b => b.textContent.trim().startsWith(n + " ") || b.firstChild.textContent.trim() === n)?.click(), n); await p.waitForTimeout(100); };

  // Fighter/Wizard 5 (Fighter's starting equipment, Sage): the kit becomes one inventory
  const fw = rec({ id: "Aldric", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"] });
  check("Fighter/Wizard 5 is valid", (await save(fw)) === "");
  let I = await inv();
  /* C7: the 2024 Fighter kit (SRD 5.2.1 option A) is Chain Mail, Greatsword, Flail, Javelins: no shield */ check("9.4 the starting kit is one inventory: the Fighter's Chain Mail, Greatsword and Flail, and the Sage's gear", I.some(i => i.n === "Chain Mail" && i.eq) && I.some(i => i.n === "Greatsword") && I.some(i => i.n === "Flail") && I.some(i => /Quarterstaff/.test(i.n)) && (await p.evaluate(() => rosterCur().gbKitMoved)), I.map(i => i.n).join(", "));
  check("…saved with the character and still a valid record", await p.evaluate(() => PCS.roster.find(c => c.id === "Aldric").inv.length > 3 && CharacterProgression.gestaltRecordError(rosterCur()) === ""));
  check("9.11 AC from the kit: Chain Mail 16", (await ac()) === 16 && /AC 16 = Chain Mail 16/.test(await txt("[data-gbacsrc]")), await txt("[data-gbacsrc]"));
  await addItem("Shield"); await toggle("Shield", "eq", true);
  check("9.11 AC from what's equipped: Chain Mail 16 + Shield 2 = 18", (await ac()) === 18 && /AC 18 = Chain Mail 16 \+ Shield 2/.test(await txt("[data-gbacsrc]")), await txt("[data-gbacsrc]"));
  await toggle("Shield", "eq", false);
  check("…taking the Shield off: 16", (await ac()) === 16);
  await toggle("Chain Mail", "eq", false);
  check("…and the armor: 10 + DEX 2 = 12, and the no-armor options come back", (await ac()) === 12 && (await p.evaluate(() => gestaltStats(rosterCur()).ac.options.map(o => o.key).join())) === "unarmored");
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-cm1", n: "Chain Mail +1", qty: 1, w: 55, eq: true, att: false, attuned: false, note: "" }); pcPersist(); renderRosterMain(); });
  check("9.12/9.11 magic armor: Chain Mail +1 gives 17", (await ac()) === 17, String(await ac()));
  // attunement (§16): Balanced 3; the same protective item counts once
  for (const n of ["Ring of Protection", "Ring of Protection", "Cloak of Protection", "Amulet of Health"]) await addItem(n);
  const rings = await p.evaluate(() => rosterCur().inv.filter(i => i.n === "Ring of Protection").map(i => i.id));
  check("four magic items added", rings.length === 2 && !!(await idOf("Cloak of Protection")) && !!(await idOf("Amulet of Health")));
  for (const id of rings) { await p.check(`#rosterMain [data-gbinv="eq"][data-iid="${id}"]`); await p.waitForTimeout(60); await p.check(`#rosterMain [data-gbinv="attuned"][data-iid="${id}"]`); await p.waitForTimeout(60); }
  await toggle("Cloak of Protection", "eq", true); await toggle("Cloak of Protection", "attuned", true);
  check("9.8 two Rings of Protection count once: 17 + ring 1 + cloak 1 = 19", (await ac()) === 19, String(await ac()));
  const conSave = await p.evaluate(() => gestaltStats(rosterCur()).saves.find(s => s.a === "con"));
  check("…and saves get +1 from each item once (+2), with the sources shown", conSave.v === 2 + 3 + 2 && conSave.src.filter(x => /Protection \+1/.test(x)).length === 2, JSON.stringify(conSave));
  await toggle("Ring of Protection", "attuned", false);
  await addItem("Luck Blade"); await toggle("Luck Blade", "eq", true); await toggle("Luck Blade", "attuned", true);
  let luckSave = await p.evaluate(() => gestaltStats(rosterCur()).saves.find(s => s.a === "con"));
  check("Luck Blade saving throw bonus applies in Gestalt when equipped and attuned", luckSave.v === 2 + 3 + 3 && luckSave.src.some(x => /Luck Blade/.test(x)), JSON.stringify(luckSave));
  await toggle("Luck Blade", "eq", false);
  luckSave = await p.evaluate(() => gestaltStats(rosterCur()).saves.find(s => s.a === "con"));
  check("Luck Blade saving throw bonus leaves Gestalt totals when unequipped", luckSave.v === 2 + 3 + 2 && !luckSave.src.some(x => /Luck Blade/.test(x)), JSON.stringify(luckSave));
  await toggle("Luck Blade", "eq", true); await toggle("Luck Blade", "attuned", false);
  luckSave = await p.evaluate(() => gestaltStats(rosterCur()).saves.find(s => s.a === "con"));
  check("Luck Blade saving throw bonus leaves Gestalt totals when unattuned", luckSave.v === 2 + 3 + 2 && !luckSave.src.some(x => /Luck Blade/.test(x)), JSON.stringify(luckSave));
  await toggle("Luck Blade", "attuned", true);
  await p.click(`#rosterMain [data-gbinv="attuned"][data-iid="${await idOf("Amulet of Health")}"]`); await p.waitForTimeout(80);
  check("9.6 Balanced attunes to 3: a 4th is refused", /Attunement limit reached: 3/.test(await lastToast()) && !(await p.evaluate(() => rosterCur().inv.find(i => i.n === "Amulet of Health").attuned)) && /3 \/ 3/.test(await txt("[data-gbattune]")));
  await toggle("Luck Blade", "attuned", false);
  await addItem("Boots of the Winterlands"); await toggle("Boots of the Winterlands", "eq", true); await toggle("Boots of the Winterlands", "attuned", true);
  let coldDefense = await p.evaluate(() => ({ defense: pcTypedDamageDefenses(rosterCur(), "cold")?.resistant, shown: defList(rosterCur()).find(x => x[0] === "Resistant")?.[1] }));
  check("Gestalt item resistance appears on the sheet and typed damage defense", coldDefense.defense && coldDefense.shown.includes("cold"), JSON.stringify(coldDefense));
  await toggle("Boots of the Winterlands", "eq", false);
  coldDefense = await p.evaluate(() => ({ defense: pcTypedDamageDefenses(rosterCur(), "cold")?.resistant, shown: defList(rosterCur()).find(x => x[0] === "Resistant")?.[1] || [] }));
  check("Gestalt item resistance leaves sheet and damage defense when unequipped", !coldDefense.defense && !coldDefense.shown.includes("cold"), JSON.stringify(coldDefense));
  check("9.14 carrying capacity: STR 15 × 15 = 225 lb", /of 225 lb/.test(await txt("[data-gbload]")), await txt("[data-gbload]"));
  // 9.3 an item that needs a Wizard: fine for a Fighter/Wizard
  await addItem("Hat of Wizardry");
  check("9.3 the Hat of Wizardry (a Wizard's) can be attuned by a Fighter/Wizard", await p.isEnabled(`#rosterMain [data-gbinv="attuned"][data-iid="${await idOf("Hat of Wizardry")}"]`));
  // item details open for a Gestalt character
  await p.click(`#rosterMain [data-item-details="${await idOf("Cloak of Protection")}"]`); await p.waitForTimeout(150);
  check("the item details window opens", await p.evaluate(() => !!document.querySelector("dialog[open]")));
  await p.keyboard.press("Escape");

  // Fighter/Rogue: the Hat of Wizardry can't be attuned
  const fr = rec({ id: "Vel", A: "Fighter", B: "Rogue", level: 5, subA: "Champion", subB: "Thief", bg: "Soldier",
    base: { str: 15, dex: 15, con: 14, int: 10, wis: 10, cha: 8 }, bonus: { dex: 2, con: 1 }, saves: ["dex", "str"], skills: ["Acrobatics", "Stealth", "Perception", "Insight", "Investigation"] });
  check("Fighter/Rogue 5 is valid", (await save(fr)) === "");
  await addItem("Hat of Wizardry");
  check("9.3 …but a Fighter/Rogue can't attune to it, and is told why", await p.isDisabled(`#rosterMain [data-gbinv="attuned"][data-iid="${await idOf("Hat of Wizardry")}"]`) && /Attunement needs a Wizard/.test(await txt(`[data-gbitem="${await idOf("Hat of Wizardry")}"]`)));

  // Heroic attunes to 4; an Artificer 10 raises it
  const hw = { ...rec({ id: "Hero", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage", variant: "heroic",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["str", "con", "int", "wis"], skills: ["Athletics", "Perception", "Investigation", "Medicine"] }) };
  check("Heroic Fighter/Wizard 5 is valid", (await save(hw)) === "");
  check("9.6 Heroic attunes to 4", /0 \/ 4/.test(await txt("[data-gbattune]")));
  const aw = rec({ id: "Tink", A: "Artificer", B: "Fighter", level: 10, subA: "Artillerist", subB: "Champion", race: "Human", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Investigation", "Perception", "Athletics"] });
  aw.classTracks[0].classes[0].subclassId = "2024|efota|Artificer|Artillerist";
  const awErr = await save(aw);
  check("Artificer/Fighter 10 is valid", awErr === "", awErr);
  check("9.7 an Artificer 10 raises Balanced's 3 to 4", /0 \/ 4/.test(await txt("[data-gbattune]")) && /raised by your features/.test(await txt("[data-gbattune]")));

  // 9.2 armor without training: no spellcasting (a Wizard/Sorcerer in Chain Mail)
  const ws = { ...rec({ id: "Mira", A: "Wizard", B: "Sorcerer", level: 5, subA: "Evoker", subB: "Draconic Sorcery", bg: "Sage",
    base: { str: 8, dex: 12, con: 14, int: 15, wis: 10, cha: 15 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Investigation", "Insight", "Deception"] }),
    spellbook: [{ n: "Magic Missile", l: 1 }], prepared: [{ n: "Magic Missile", ed: "2024", l: 1, cls: "Wizard" }] };
  check("Wizard/Sorcerer 5 is valid", (await save(ws)) === "");
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-cm", n: "Chain Mail", ref: "2024-g34", qty: 1, w: 55, eq: true, att: false, attuned: false, note: "" }); pcPersist(); renderRosterMain(); });
  check("…wearing Chain Mail untrained is flagged", /Not trained with your armor/.test(await txt("#sec-gbcombat")));
  await p.evaluate(() => gbSpellRef(rosterCur(), "Magic Missile", document.body));
  await p.waitForSelector("#characterReference[open] [data-gbcast=Wizard]");
  await p.click("#characterReference [data-gbcast=Wizard]"); await p.waitForTimeout(80);
  check("9.2 casting is refused in armor you aren't trained with", /can't cast spells while wearing armor you aren't trained with/.test(await lastToast()) && !(await used())["slot:std:1"], await lastToast());

  // review fixes: a Monk with a shield, an untrained shield, carrying too much, seeding once and alongside an existing inventory
  const mf = { ...rec({ id: "Lin", A: "Fighter", B: "Monk", level: 5, subA: "Champion", subB: "Warrior of the Open Hand", bg: "Soldier",
    base: { str: 14, dex: 15, con: 13, int: 8, wis: 15, cha: 8 }, bonus: { dex: 2, wis: 1 }, saves: ["dex", "str"], skills: ["Acrobatics", "Insight", "Perception"] }),
    inv: [{ id: "i-ward", n: "Practice ward", qty: 1, w: 1, eq: false, att: false, attuned: false, note: "kept" }] };
  check("Fighter/Monk 5 with an existing item is valid", (await save(mf)) === "");
  I = await inv();
  check("seeding keeps an inventory the character already had", I.some(i => i.id === "i-ward" && i.note === "kept") && I.some(i => i.n === "Chain Mail"));
  const before = I.length;
  await p.reload(); await p.waitForFunction(() => typeof renderRosterTab === "function" && document.querySelector("#view-roster.active"), null, { timeout: 15000 });
  await p.evaluate(() => { const t = window.toast; window.toast = m => { window.__toast(String(m)); return t(m); }; RC.id = "Lin"; pcShow("sheet"); renderRosterTab(); });
  check("…and happens once: a reload adds nothing", (await inv()).length === before, `${(await inv()).length} vs ${before}`);
  await toggle("Chain Mail", "eq", false);
  await addItem("Shield"); await toggle("Shield", "eq", true); /* C7: the 2024 Fighter kit has no shield */
  const monkOpts = await p.evaluate(() => gestaltStats(rosterCur()).ac.options.map(o => o.key).join());
  const sp = await p.evaluate(() => gestaltStats(rosterCur()).speed.parts.map(([l]) => l).join("; "));
  check("a Monk holding a shield gets no Unarmored Defense, no Unarmored Movement and no Martial Arts", !/monk/.test(monkOpts) && !/Unarmored Movement/.test(sp) && await p.isDisabled('#rosterMain [data-gbturn="martial"]'), monkOpts + " | " + sp);
  await toggle("Shield", "eq", false);
  check("…without it, all three come back", /monk/.test(await p.evaluate(() => gestaltStats(rosterCur()).ac.options.map(o => o.key).join())) && /Unarmored Movement/.test(await p.evaluate(() => gestaltStats(rosterCur()).speed.parts.map(([l]) => l).join())) && await p.isEnabled('#rosterMain [data-gbturn="martial"]'));
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-anvil", n: "Anvil", qty: 1, w: 500, eq: false, att: false, attuned: false, note: "" }); pcPersist(); renderRosterMain(); });
  check("carrying more than the capacity: speed 5 ft", (await p.evaluate(() => gestaltStats(rosterCur()).speed.value)) === 5);
  // a Wizard/Sorcerer with a shield: no AC from it, and no casting
  check("Wizard/Sorcerer 5 again", (await save({ ...ws, id: "Mira2" })) === "");
  const ac0 = await ac();
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-sh", n: "Shield", ref: "2024-g146", qty: 1, w: 6, eq: true, att: false, attuned: false, note: "" }); pcPersist(); renderRosterMain(); });
  check("an untrained shield gives no AC and is flagged", (await ac()) === ac0 && /Not trained with your shield/.test(await txt("#sec-gbcombat")));
  await p.evaluate(() => gbSpellRef(rosterCur(), "Magic Missile", document.body));
  await p.waitForSelector("#characterReference[open] [data-gbcast=Wizard]");
  await p.click("#characterReference [data-gbcast=Wizard]"); await p.waitForTimeout(80);
  check("…and stops spellcasting", /while wearing a shield you aren't trained with/.test(await lastToast()), await lastToast());
  await p.evaluate(() => document.querySelector("#characterReference")?.close());
  // 50 gp instead of the background's gear
  const gold = rec({ id: "Gilt", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"] });
  gold.gestaltBuild.bgGold50 = true;
  check("a Sage taking 50 gp is valid", (await save(gold)) === "");
  const g = await p.evaluate(() => ({ gp: rosterCur().coins.gp, staff: rosterCur().inv.some(i => /Quarterstaff/.test(i.n)) }));
  check("…gets 50 gp and not the Sage's gear", g.gp === 50 && !g.staff, JSON.stringify(g));
  // an item handed over from the Tracker's loot ("give to") keeps the record valid
  check("a Standard-shaped item from the Tracker passes the record check", await p.evaluate(() => { const c = { ...rosterCur(), inv: [...rosterCur().inv, { id: "i-loot", ref: "2024-g96", n: "Longsword", qty: "1", w: "3", value: "15 gp", att: false, attuned: false, eq: false, note: "From the hoard", itemRules: { kind: "custom", st: [] } }] }; return CharacterProgression.gestaltRecordError(c) === ""; }));

  // part 2: attacks from equipped weapons (9.12), class weapon features (9.9), homebrew item bonuses (9.10), item spells (9.13)
  const fw2 = rec({ id: "Bran", A: "Fighter", B: "Wizard", level: 5, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"] });
  fw2.choices = { "Weapon Mastery: Gestalt": ["Longsword"] };
  check("Fighter/Wizard 5 for attacks is valid", (await save(fw2)) === "");
  /* C7: the 2024 Fighter kit (SRD 5.2.1 option A) has a Greatsword, not a Longsword: carry one for these checks */
  await p.evaluate(() => { const c = rosterCur(), x = IT.data["2024"].find(y => y.n === "Longsword" && y.kind === "gear"); c.inv.push({ id: "i-ls0", ref: x.id, n: x.n, qty: 1, w: x.w || 0, eq: true, att: false, attuned: false, note: "" }); pcPersist(); renderRosterMain(); });
  const atk = n => p.evaluate(n => gestaltAttacks(rosterCur()).find(a => a.name === n), n);
  let ls = await atk("Longsword");
  check("9.12 the equipped Longsword: STR 15 (+2) + proficiency 3 = +5 to hit, 1d8+2 slashing", ls && ls.hit === 5 && ls.dmg === "1d8+2" && ls.type === "slashing", JSON.stringify(ls));
  check("9.9 its Weapon Mastery from the one Gestalt list (§4.4): Sap", ls.tags.some(t => t === "Mastery: Sap"), ls.tags.join());
  check("…the Attacks section shows 2 attacks per Attack action (Extra Attack)", /2 attacks per Attack action/.test(await txt("[data-gbatkcount]")));
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-ls1", n: "Longsword +1", qty: 1, w: 3, eq: true, att: false, attuned: false, note: "" },
    { id: "i-moon", n: "Moon Longsword", qty: 1, w: 3, eq: true, att: true, attuned: false, note: "", itemRules: { kind: "custom", cat: "Weapon", type: "Weapon (longsword)", att: true, attackBonus: 2, damageBonus: 2, st: [], d: "A homebrew blade." } }); pcPersist(); renderRosterMain(); });
  ls = await atk("Longsword +1");
  check("9.12 a magic weapon: Longsword +1 is +6 to hit and 1d8+3", ls && ls.hit === 6 && ls.dmg === "1d8+3", JSON.stringify(ls));
  let moon = await atk("Moon Longsword");
  check("9.10 a homebrew item's +2 waits for attunement", moon && moon.hit === 5, JSON.stringify(moon));
  await p.check(`#rosterMain [data-gbinv="attuned"][data-iid="i-moon"]`); await p.waitForTimeout(80);
  moon = await atk("Moon Longsword");
  check("…and applies once attuned: +7, 1d8+4", moon && moon.hit === 7 && moon.dmg === "1d8+4", JSON.stringify(moon));
  await p.click('#rosterMain [data-gbatkroll="0"]');
  check("Roll to hit shows a d20 roll", /: d20 .*= \d+/.test(await lastToast()), await lastToast());
  await p.click('#rosterMain [data-gbdmgroll="0"]');
  check("Roll damage shows the dice", /slashing damage/.test(await lastToast()), await lastToast());
  check("Gestalt damage result uses the Realms Unbound toast", await p.evaluate(() => {
    const s=getComputedStyle(document.querySelector("#toast"));
    return s.borderImageSource.includes("ru-home-antique-frame") && s.backgroundImage.includes("rgb(52, 34, 25)");
  }));
  // item spells and effects (9.13)
  await addItem("Wand of Magic Missiles"); await toggle("Wand of Magic Missiles", "eq", true);
  await addItem("Staff of Fire"); await toggle("Staff of Fire", "eq", true);
  const isp = await txt("[data-gbitemspells]");
  check("9.13 spells from equipped items: Magic Missile (wand); the Staff of Fire's spells wait for attunement", /Magic Missile/.test(isp) && !/Burning Hands/.test(isp), isp);
  await toggle("Staff of Fire", "attuned", true);
  check("…attuned, the staff adds Burning Hands (1 charge), Wall of Fire (4) and Fireball (3), and its effects show", /Burning Hands \(Staff of Fire, 1 charge; 10 of 10 left\)/.test(await txt("[data-gbitemspells]")) && /Wall of Fire/.test(await txt("[data-gbitemspells]")) && /Staff of Fire/.test(await txt("#sec-gbitems .inventory-effects")), await txt("[data-gbitemspells]"));
  await p.click("#rosterMain [data-gbitemspells] [data-gbspellref='Fireball']"); await p.waitForSelector("#characterReference[open]");
  check("…and each opens its rules", /Fireball/.test(await p.textContent("#characterReference")));
  await p.evaluate(() => document.querySelector("#characterReference").close());
  // the Monk's Martial Arts only without armor or shield; Rage damage; Sneak Attack
  check("Fighter/Monk again", (await save({ ...mf, id: "Lin2", inv: undefined })) === "");
  let un = await atk("Unarmed strike");
  check("9.9 in armor there's no Martial Arts Unarmed Strike", !un || !/d/.test(un.dmg), JSON.stringify(un));
  for (const id of await p.evaluate(() => rosterCur().inv.filter(i => i.eq && eqArmorOf(i, "2024")).map(i => i.id))) { await p.uncheck(`#rosterMain [data-gbinv="eq"][data-iid="${id}"]`); await p.waitForTimeout(60); }
  un = await atk("Unarmed strike");
  check("…without armor or shield, Martial Arts: 1d8 + DEX", un && /^1d8\+/.test(un.dmg), JSON.stringify(un));
  const bf = rec({ id: "Gor", A: "Barbarian", B: "Rogue", level: 5, subA: "Path of the Berserker", subB: "Thief", bg: "Soldier",
    base: { str: 15, dex: 15, con: 14, int: 8, wis: 10, cha: 8 }, bonus: { str: 2, con: 1 }, saves: ["str", "dex"], skills: ["Athletics", "Survival", "Stealth", "Acrobatics"] });
  const bfErr = await save(bf); check("Barbarian/Rogue 5 is valid", bfErr === "", bfErr);
  const axe = (await p.evaluate(() => gestaltAttacks(rosterCur()).find(a => /Greataxe/.test(a.name))));
  await p.evaluate(() => { rosterCur().gestaltRage = true; renderRosterMain(); });
  const raging = await p.evaluate(() => gestaltAttacks(rosterCur()).find(a => /Greataxe/.test(a.name)));
  check("9.9 Rage adds +2 damage to a Strength weapon", axe && raging && raging.dmg === "1d12+5" && axe.dmg === "1d12+3", `${axe && axe.dmg} → ${raging && raging.dmg}`);
  await p.evaluate(() => { const c = rosterCur(); c.inv.push({ id: "i-rap", n: "Rapier", ref: "2024-g137", qty: 1, w: 2, eq: true, att: false, attuned: false, note: "" }); delete c.gestaltRage; pcPersist(); renderRosterMain(); });
  const rap = await atk("Rapier");
  check("…a Rapier carries the Rogue's Sneak Attack note (3d6)", rap && rap.tags.some(t => /Sneak Attack 3d6/.test(t)), JSON.stringify(rap && rap.tags));

  // review fixes: a Champion's 19–20 on the other track; tags once; critical damage; Tactical Master
  check("Fighter/Monk again, no armor", (await save({ ...mf, id: "Lin3", inv: undefined })) === "");
  for (const id of await p.evaluate(() => rosterCur().inv.filter(i => i.eq && eqArmorOf(i, "2024")).map(i => i.id))) { await p.uncheck(`#rosterMain [data-gbinv="eq"][data-iid="${id}"]`); await p.waitForTimeout(60); }
  const crits = await p.evaluate(() => gestaltAttacks(rosterCur()).map(a => a.crit));
  check("the Fighter's Champion (Improved Critical 19–20) counts while the Monk's Martial Arts is used", crits.length && crits.every(x => x === 19), JSON.stringify(crits));
  const tagCount = await p.evaluate(() => { const li = document.querySelector('#rosterMain [data-gbatk="0"]'); return li ? (li.textContent.match(/crit 19/g) || []).length : -1; });
  check("…each tag is shown once", tagCount === 1, String(tagCount));
  await p.click('#rosterMain [data-gbcritroll="0"]');
  check("Roll critical damage doubles the dice", /critical hit, dice doubled/.test(await lastToast()), await lastToast());
  const f9 = rec({ id: "Tac", A: "Fighter", B: "Wizard", level: 9, subA: "Champion", subB: "Evoker", bg: "Sage",
    base: { str: 15, dex: 14, con: 13, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Perception", "Investigation"] });
  f9.choices = { "Weapon Mastery: Gestalt": ["Greatsword"] }; /* C7: the 2024 Fighter kit's Greatsword */
  check("Fighter/Wizard 9 is valid", (await save(f9)) === "");
  check("a Fighter 9's mastery mentions Tactical Master", (await p.evaluate(() => gestaltAttacks(rosterCur()).find(a => a.name === "Greatsword").tags.join())).includes("Tactical Master"));

  // security: a huge item description with no spaces can't freeze the spell search
  const ms = await p.evaluate(() => { const r = { inv: [{ id: "i-big", n: "Odd", qty: 1, eq: true, attuned: false, itemRules: { kind: "custom", cat: "Wondrous item", d: "A".repeat(100000) } }] }; const t = performance.now(); gbItemSpells(r); return performance.now() - t; });
  check("a 100,000-character item description is searched quickly", ms < 300, `${Math.round(ms)} ms`);

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt gear checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

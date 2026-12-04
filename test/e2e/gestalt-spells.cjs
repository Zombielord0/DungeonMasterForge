// Gestalt Phase 5, part 1: spell slots, each class's spellcasting and its own prepared spells (§§7–8, 16).
// Expected values from the PDF: Wizard/Cleric 5 prepares 9 spells and 4 cantrips per class and shares 4/3/2 slots.
// Run with:  npm run test:gestalt-spells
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
  const txt = sel => p.evaluate(sel => document.querySelector(`#rosterMain ${sel}`)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
  const casting = () => p.evaluate(() => { const C = gestaltCasting(currentPC); return Object.fromEntries(C.classes.map(k => [k.cls, { dc: k.dc, atk: k.atk, cantrips: k.cantrips, prepared: k.prepared, max: k.maxLevel }])); });
  const results = (cls, lv = "") => p.evaluate(([cls, lv]) => { const k = gestaltCasting(currentPC).classes.find(x => x.cls === cls); return gbSpellPool(k).filter(s => lv === "" || s.l === +lv).map(s => s.n); }, [cls, lv]);
  const add = async (cls, name) => { await p.evaluate(cls => { const d = document.querySelector(`#rosterMain [data-gbcaster="${cls}"] details.gb-prep`); if (d) d.open = true; }, cls); await p.fill(`#rosterMain [data-gbspellq="${cls}"]`, name); return p.evaluate(([cls, name]) => { const b = [...document.querySelectorAll("#rosterMain [data-gbspelladd]")].find(x => x.dataset.gbspelladd === cls + "|" + name); if (!b) return false; b.click(); return true; }, [cls, name]); };

  // 1. PDF §7.2: Wizard/Cleric 5 (Sage: +2 INT, +1 WIS). INT 15 + 2 = 17 (+3), WIS 14 + 1 = 15 (+2), proficiency +3.
  //    Wizard DC 8 + 3 + 3 = 14, attack +6; Cleric DC 13, attack +5. 9 prepared and 4 cantrips each; one 4/3/2 pool.
  const wc = { id: "wc", A: "Wizard", B: "Cleric", level: 5, subA: "Evoker", subB: "Life Domain", bg: "Sage",
    base: { str: 8, dex: 12, con: 14, int: 15, wis: 14, cha: 8 }, bonus: { int: 2, wis: 1 }, saves: ["wis", "int"], skills: ["Insight", "Medicine", "Religion"] };
  check("Wizard/Cleric 5 is a valid record", (await open(rec(wc))) === "");
  let k = await casting();
  check("separate save DCs and attacks: Wizard 14 / +6, Cleric 13 / +5", k.Wizard.dc === 14 && k.Wizard.atk === 6 && k.Cleric.dc === 13 && k.Cleric.atk === 5, JSON.stringify(k));
  check("PDF §7.2: 9 prepared spells and 4 cantrips for each class", k.Wizard.prepared === 9 && k.Wizard.cantrips === 4 && k.Cleric.prepared === 9 && k.Cleric.cantrips === 4, JSON.stringify(k));
  check("one shared pool: 1st 4 · 2nd 3 · 3rd 2", /Spell slots: 1st 4 · 2nd 3 · 3rd 2/.test(await txt("[data-gbslots]")) && (await p.locator("#rosterMain [data-gbslots]").count()) === 1, await txt("[data-gbslots]"));
  const wiz = await results("Wizard"), cle = await results("Cleric");
  check("each class prepares from its own list: Fireball for the Wizard, Cure Wounds for the Cleric", wiz.includes("Fireball") && !wiz.includes("Cure Wounds") && cle.includes("Cure Wounds") && !cle.includes("Fireball"));
  check("a spell on both lists is offered to both (Detect Magic)", wiz.includes("Detect Magic") && cle.includes("Detect Magic"));
  await p.evaluate(() => { currentPC.spellbook = [{ n: "Detect Magic", l: 1 }]; renderRosterMain(); }); // the Wizard prepares from the spellbook (part 2)
  const wizPrep=p.locator('[data-gbcaster="Wizard"]');
  await wizPrep.getByText("Prepare Wizard spells",{exact:true}).click();
  await wizPrep.getByRole("searchbox",{name:"Search Wizard spells"}).fill("Detect Magic");
  const info=wizPrep.getByRole("button",{name:"Spell details: Detect Magic",exact:true});
  const beforePreview=await p.evaluate(()=>JSON.stringify(currentPC.prepared));
  await info.click();
  const detail=p.getByRole("dialog",{name:"Detect Magic",exact:true});
  check("Gestalt opens spell details without preparing or casting", /Casting time.*Range.*Components.*Duration/is.test(await detail.textContent()) && await p.evaluate(()=>JSON.stringify(currentPC.prepared))===beforePreview && await detail.getByRole("button",{name:/cast|prepare/i}).count()===0);
  await detail.getByRole("button",{name:"Close",exact:true}).click();
  check("adding Detect Magic as a Wizard", await add("Wizard", "Detect Magic"));
  check("adding Detect Magic as a Cleric", await add("Cleric", "Detect Magic"));
  const dup = await p.evaluate(() => [...document.querySelectorAll("#rosterMain [data-gbcaster]")].map(b => b.dataset.gbcaster + ":" + (b.textContent.match(/Detect Magic[^✕]*/) || [""])[0].replace(/\s+/g, " ").trim()));
  check("§7.3 a spell prepared by both says which class casts it", dup.some(x => /^Wizard:.*as Wizard/.test(x)) && dup.some(x => /^Cleric:.*as Cleric/.test(x)), JSON.stringify(dup));
  check("prepared spells are stored with their class", await p.evaluate(() => currentPC.prepared.map(x => x.cls + ":" + x.n).sort().join() === "Cleric:Detect Magic,Wizard:Detect Magic"));
  // the limit: a tenth Wizard spell is refused
  await p.evaluate(() => { currentPC.prepared = gbSpellPool(gestaltCasting(currentPC).classes[0]).filter(s => s.l > 0).slice(0, 9).map(s => ({ n: s.n, ed: "2024", l: s.l, cls: "Wizard" })); renderRosterMain(); });
  const before = await p.evaluate(() => currentPC.prepared.length);
  const tenth = await p.evaluate(() => { const k = gestaltCasting(currentPC).classes[0], have = new Set(currentPC.prepared.map(x => x.n)); return gbSpellPool(k).find(s => s.l === 1 && !have.has(s.n)).n; });
  await add("Wizard", tenth);
  check("a tenth prepared Wizard spell is refused", (await p.evaluate(() => currentPC.prepared.length)) === before && before === 9, before);

  // 2. Paladin/Wizard 5: the shared 4/3/2 slots don't unlock 3rd-level Paladin spells; Paladins know no cantrips.
  await open(rec({ id: "pw", A: "Paladin", B: "Wizard", level: 5, subA: "Oath of Devotion", subB: "Evoker", bg: "Soldier",
    base: { str: 15, dex: 8, con: 13, int: 13, wis: 8, cha: 13 }, bonus: { str: 2, con: 1 }, saves: ["wis", "int"], skills: ["Arcana", "Insight", "Religion"] }));
  k = await casting();
  check("Paladin prepares up to 2nd level, the Wizard up to 3rd", k.Paladin.max === 2 && k.Wizard.max === 3 && k.Paladin.cantrips === 0, JSON.stringify(k));
  check("no 3rd-level spells in the Paladin's list, none of its cantrips either", (await results("Paladin", 3)).length === 0 && (await results("Paladin", 0)).length === 0);
  check("the slots are the Wizard's 4/3/2", /1st 4 · 2nd 3 · 3rd 2/.test(await txt("[data-gbslots]")));

  // 3. Warlock/Sorcerer 5: standard 4/3/2 and two 3rd-level Pact slots; Restrained, one.
  const ws = v => rec({ id: "ws" + v, A: "Warlock", B: "Sorcerer", level: 5, subA: "Fiend Patron", subB: "Draconic Sorcery", bg: "Noble", variant: v,
    base: { str: 8, dex: 14, con: 14, int: 10, wis: 8, cha: 15 }, bonus: { cha: 2, int: 1 }, saves: v === "heroic" ? ["con", "wis", "cha"] : ["con", "cha"], skills: ["Arcana", "Deception", "Intimidation"] });
  check("Warlock/Sorcerer 5 is valid", (await open(ws("balanced"))) === "", await open(ws("balanced")));
  check("Balanced: 4/3/2 and two 3rd-level Pact slots", /1st 4 · 2nd 3 · 3rd 2/.test(await txt("[data-gbslots]")) && /Pact Magic: 2 slots of 3rd level/.test(await txt("[data-gbpact]")), await txt("[data-gbpact]"));
  check("§8: Pact slots don't convert", /can't become Sorcery Points or standard slots/.test(await txt(".gb-sheet")));
  await open(ws("restrained"));
  check("Restrained: one 3rd-level Pact slot, halved alongside Spellcasting", /Pact Magic: 1 slot of 3rd level.*halved/.test(await txt("[data-gbpact]")), await txt("[data-gbpact]"));

  // 4. Heroic: separate pools
  await open({ ...rec(wc), id: "wc-h", gestaltVariant: "heroic", gestaltBuild: { ...rec(wc).gestaltBuild, saves: ["int", "wis", "cha"], skills: ["Insight", "Medicine", "Religion", "Investigation"] } });
  check("Heroic Wizard/Cleric 5: two separate 4/3/2 pools", (await p.locator("#rosterMain [data-gbslots]").count()) === 2 && /\(Cleric\): 1st 4 · 2nd 3 · 3rd 2/.test(await txt('[data-gbslots="Cleric"]')), await txt('[data-gbslots="Cleric"]'));

  // 5. Eldritch Knight / Arcane Trickster: one-third progression from 3, nothing before
  const ekat = level => rec({ id: "ekat" + level, A: "Fighter", B: "Rogue", level, subA: "Eldritch Knight", subB: "Arcane Trickster", bg: "Sage",
    base: { str: 15, dex: 15, con: 12, int: 14, wis: 8, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["dex", "str"], skills: ["Acrobatics", "Stealth", "Perception", "Insight", "Investigation"] });
  await open(ekat(5));
  check("EK/AT 5: one pool of three 1st-level slots, Wizard lists for both", /Spell slots: 1st 3/.test(await txt("[data-gbslots]")) && (await results("Fighter")).includes("Shield") && (await results("Rogue")).includes("Shield"), await txt("[data-gbslots]"));
  await open(ekat(2));
  check("EK/AT 2: no Spellcasting yet", (await p.locator("#rosterMain [data-gbslots]").count()) === 0 && (await p.locator("#rosterMain [data-gbcaster]").count()) === 0);

  // 6. A non-caster pair has no Spellcasting section
  await open(rec({ id: "fb", A: "Fighter", B: "Barbarian", level: 5, subA: "Champion", subB: "Path of the Berserker",
    base: { str: 15, dex: 13, con: 15, int: 8, wis: 10, cha: 8 }, bonus: { str: 2, con: 1 }, saves: ["con", "str"], skills: ["Athletics", "Survival", "Perception"] }));
  check("Fighter/Barbarian: no Spellcasting section", !/Spellcasting/.test(await p.evaluate(() => [...document.querySelectorAll("#rosterMain .sec-h h3")].map(h => h.textContent).join())));

  // ---- part 2 ----
  const granted = key => p.evaluate(key => document.querySelector(`#rosterMain [data-gbgranted="${key}"]`)?.textContent.replace(/\s+/g, " ") || "", key);
  // 7. Life Domain 5: Aid, Bless, Cure Wounds, Lesser Restoration (3), Mass Healing Word, Revivify (5), always prepared, uncounted
  await open(rec(wc));
  const life = await granted("Cleric");
  check("Life Domain 5's spells are always prepared, under the Cleric", ["Aid", "Bless", "Cure Wounds", "Lesser Restoration", "Mass Healing Word", "Revivify"].every(n => life.includes(n)) && /Always prepared/.test(life), life);
  check("…and don't count against the Cleric's 9", /Prepared 0 \/ 9/.test(await txt('[data-gbcaster="Cleric"]')));
  check("the Cleric's focus is a Holy Symbol", /Focus: a Holy Symbol/.test(await txt('[data-gbcaster="Cleric"]')));
  // 8. the Wizard's spellbook: 14 by Wizard 5; the Wizard prepares levelled spells only from it; Ritual Adept
  check("spellbook: at least 14 by Wizard 5", /at least 14 by Wizard 5/.test(await txt("[data-gbbook]")), await txt("[data-gbbook]"));
  check("with an empty spellbook, the Wizard's levelled search says to fill the spellbook first", await p.evaluate(() => { const k = gestaltCasting(currentPC).classes.find(x => x.cls === "Wizard"); return /Add spells to your spellbook first/.test(gbSpellResults(currentPC, k, "", "1")); }));
  check("with an empty spellbook the Wizard can prepare cantrips but no levelled spells", await p.evaluate(() => { const k = gestaltCasting(currentPC).classes.find(x => x.cls === "Wizard"); const P = gbSpellPool(k, currentPC); return P.some(s => s.l === 0) && !P.some(s => s.l > 0); }));
  await p.evaluate(() => { document.querySelector("#rosterMain [data-gbbook] details").open = true; });
  for (const n of ["Find Familiar", "Magic Missile"]) { await p.fill("#rosterMain [data-gbbookq]", n); await p.evaluate(n => [...document.querySelectorAll("#rosterMain [data-gbbookadd]")].find(b => b.dataset.gbbookadd === n)?.click(), n); }
  check("spells are added to the spellbook", await p.evaluate(() => currentPC.spellbook.map(s => s.n).sort().join() === "Find Familiar,Magic Missile"));
  check("now the Wizard can prepare exactly those", JSON.stringify(await p.evaluate(() => { const k = gestaltCasting(currentPC).classes.find(x => x.cls === "Wizard"); return gbSpellPool(k, currentPC).filter(s => s.l > 0).map(s => s.n).sort(); })) === '["Find Familiar","Magic Missile"]');
  check("Ritual Adept: Find Familiar from the spellbook", /Ritual Adept: cast Find Familiar/.test(await txt("[data-gbbook]")));
  await p.evaluate(() => { currentPC.prepared = [{ n: "Shield", ed: "2024", l: 1, cls: "Wizard" }]; renderRosterMain(); });
  check("a prepared Wizard spell not in the spellbook is flagged", /Not in your spellbook: Shield/.test(await txt("[data-gbbook]")));
  check("Arcane Recovery restores the shared pool up to its maximum", /Arcane Recovery:.*never above its maximum/.test(await txt('[data-gbcaster="Wizard"]')));
  // 9. Warlock/Sorcerer: recovery features and Metamagic on the Warlock's spells
  await open(ws("balanced"));
  const wsText = await txt(".gb-sheet");
  check("Magical Cunning, Font of Magic and Sorcerous Restoration are explained", /Magical Cunning:.*Pact slots only/.test(wsText) && /Font of Magic:.*explicitly creates slots/.test(wsText) && /Sorcerous Restoration:.*Points, not slots/.test(wsText));
  check("Metamagic can change the Warlock's spells too", /Metamagic: eligible Metamagic options can change your Warlock spells/.test(await txt("[data-gbmetamagic]")));
  // 10. Mystic Arcanum (Warlock 11): a chosen 6th-level spell, once per Long Rest
  const arc = { ...ws("balanced"), id: "ws11", characterLevel: 11, choices: { "Mystic Arcanum 6": ["Eyebite"] } };
  arc.classTracks = arc.classTracks.map(t => ({ ...t, classes: [{ ...t.classes[0], level: 11 }] }));
  check("Warlock/Sorcerer 11 is valid", (await open(arc)) === "");
  check("Mystic Arcanum: Eyebite, granted to the Warlock", /Eyebite.*Mystic Arcanum/.test(await granted("Warlock")), await granted("Warlock"));
  // 11. species spells use the one character level: Infernal Tiefling 3 has Hellish Rebuke, not Darkness (5)
  const tf = level => rec({ id: "tf" + level, A: "Fighter", B: "Wizard", level, subA: "Champion", subB: "Evoker", race: "Tiefling", bg: "Sage",
    base: { str: 15, dex: 12, con: 14, int: 15, wis: 10, cha: 8 }, bonus: { int: 2, con: 1 }, saves: ["con", "int"], skills: ["Athletics", "Insight", "Investigation"] });
  await open({ ...tf(3), sub: "Infernal" });
  const t3 = await granted("other");
  check("Infernal Tiefling 3: Thaumaturgy, Fire Bolt, Hellish Rebuke, but not Darkness", ["Thaumaturgy", "Fire Bolt", "Hellish Rebuke"].every(n => t3.includes(n)) && !t3.includes("Darkness"), t3);
  await open({ ...tf(5), sub: "Infernal" });
  check("…and Darkness at character level 5", (await granted("other")).includes("Darkness"));
  // 12. feat spells: Fey Touched at 4 grants Misty Step
  await open({ ...tf(5), sub: "Infernal", gestaltBuild: { ...tf(5).gestaltBuild, feats: [{ level: 4, slot: 0, feat: "Fey Touched", abilities: { int: 1 } }] } });
  check("Fey Touched (feat at 4): Misty Step", /Misty Step.*Fey Touched/.test(await granted("other")), await granted("other"));
  // 13. Arcane Trickster: Mage Hand is always known and isn't one of the counted cantrip picks
  await open(ekat(5));
  check("Mage Hand is granted to the Arcane Trickster and not offered as a counted cantrip", (await granted("Rogue")).includes("Mage Hand") && !(await p.evaluate(() => gbSpellPool(gestaltCasting(currentPC).classes.find(x => x.cls === "Rogue"), currentPC).some(s => s.n === "Mage Hand"))));

  // 5.19: a spellcasting focus or the material component, by the casting class
  await open(rec(wc));
  const compHint = async cls => p.evaluate(cls => { const pc = rosterCur(); pc.prepared = [{ n: "Animate Dead", ed: "2024", l: 3, cls: "Cleric" }]; gbSpellRef(pc, "Animate Dead"); return document.querySelector(`#characterReference [data-gbcomp="${cls}"]`)?.textContent || ""; }, cls);
  const bare = await compHint("Cleric");
  check("5.19 Animate Dead (no cost) with no focus: the material component or a Holy Symbol is needed", /needs its material component/.test(bare) && /Holy Symbol/.test(bare), bare);
  await p.evaluate(() => { currentPC.inv = [{ id: "amu", n: "Amulet", qty: 1 }]; });
  const withFocus = await compHint("Cleric");
  check("…with a Holy Symbol (Amulet) in the inventory, the focus replaces it", !/needs/.test(withFocus) && /its focus or the material component/.test(withFocus), withFocus);
  await p.evaluate(() => { currentPC.inv = [{ id: "wnd", n: "Wand", qty: 1 }]; });
  check("…a Wand doesn't serve a Cleric", /needs its material component/.test(await compHint("Cleric")));
  await p.evaluate(() => { document.querySelector("#characterReference")?.close?.(); });
  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt spellcasting checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

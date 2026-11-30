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

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Gestalt spellcasting checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

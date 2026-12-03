// Gestalt Phase 11: encounter balancing for a party with Gestalt characters (the Tracker's encounter cards).
// Run with:  npm run test:gestalt-encounter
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
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL + "#tracker");
  await p.waitForFunction(() => typeof renderTracker === "function" && typeof gbEncMath === "function", null, { timeout: 15000 });
  const heroes = ["Brann", "Kara", "Olo", "Pim"].map(id => rec({ id, A: "Cleric", B: "Paladin", level: 6, subA: "Life Domain", subB: "Oath of Devotion", bg: "Acolyte",
    base: { str: 15, dex: 10, con: 14, int: 8, wis: 15, cha: 13 }, bonus: { wis: 2, cha: 1 }, saves: ["wis", "cha"], skills: ["Medicine", "Persuasion", "Athletics"] }));
  const ids = await p.evaluate(rs => {
    PCS.roster = rs; pcPersist();
    const c = blankCampaign("Ashfall"), e = newEncounter(null, "Ogre camp", 6, [{ name: "Ogre", stat: "Ogre", cr: monCR("Ogre"), count: 5, boss: false }]);
    c.party = rs.map((r, i) => ({ id: "pt" + i, pcId: r.id, name: r.id })); c.encounters = [e];
    const s = blankCampaign("Plain"), e2 = newEncounter(null, "Ogre camp", 6, [{ name: "Ogre", stat: "Ogre", cr: monCR("Ogre"), count: 5, boss: false }]);
    s.encounters = [e2]; Store.save(s); Store.save(c);
    activeId = c.id; subTab = "encounters"; renderTracker();
    return { cid: c.id, eid: e.id, sid: s.id };
  }, heroes);
  const meta = () => p.evaluate(i => document.querySelector(`#enc-${i.eid} [data-gbenc]`)?.textContent.replace(/\s+/g, " ") || "", ids);
  const card = () => p.evaluate(i => document.querySelector(`#enc-${i.eid}`)?.textContent.replace(/\s+/g, " ") || "", ids);

  // 11.1, 11.2, 11.3, 11.7: both ratings on the card
  const m1 = await meta();
  check("11.7 the card shows the Gestalt party's rating and the Standard one", /^Medium for this Gestalt party \(4 Gestalt of 4\) · Standard rating Hard/.test(m1), m1);
  check("11.3 the budget counts level 5–10 Gestalt characters as ×1.5, PDF §12 (Hard 5,400 at level 6)", m1.includes("Hard 5,400") && m1.includes("Medium 3,600"), m1);
  // 11.8–11.10 suggestions
  check("11.8, 11.10 the card says what keeps it Hard: one more Ogre or +20% HP", m1.includes("To keep it Hard: +1 Ogre or +20% monster HP"), m1);
  await p.click(`#enc-${ids.eid} details.guide summary`);
  const guide = await p.evaluate(i => document.querySelector(`#enc-${i.eid} details.guide`).textContent.replace(/\s+/g, " "), ids);
  check("11.9 damage is raised cautiously (at most +10%)", guide.includes("at most +10%"), guide);
  check("11.12 hazards and a second goal are suggested", /hazard that hits each round/.test(guide) && /second goal/.test(guide));
  check("11.13 XP to award stays the monsters' own (2,250)", guide.includes("XP to award stays the monsters' own: 2,250 XP") && (await card()).includes("Award 2,250 XP"));
  // 11.11 a lone boss with legendary actions, and one without
  await p.evaluate(i => { const c = Store.get(i.cid); c.encounters.push(newEncounter(null, "Dragon", 6, [{ name: "Adult red dragon", stat: "Adult red dragon", cr: 17, count: 1, boss: false }]), newEncounter(null, "Ogre boss", 6, [{ name: "Grukk", stat: "Ogre", cr: 2, count: 1, boss: true }])); Store.save(c); renderTracker(); }, ids);
  const lg = await p.evaluate(i => { const c = Store.get(i.cid); return c.encounters.slice(1).map(e => gbEncGuide(c, e, encMath(c, e))[1].join(" ")); }, ids);
  check("11.11 a boss with legendary actions: use every one", /legendary actions and resistances: use every one/.test(lg[0]), lg[0]);
  check("11.11 a boss without: add legendary or lair actions, or minions", /Give it 1 to 3 legendary actions/.test(lg[1]) && /lair actions on initiative 20/.test(lg[1]), lg[1]);
  // 11.4 random encounters are sized for the party
  check("11.4 a random Hard roll is sized for 6 normal characters (4 Gestalt level 6 ×1.5)", await p.evaluate(i => gbEncPartySize(Store.get(i.cid), 6, "hard") === 6, ids));
  // 11.5 different levels: a character without a sheet counts at the encounter's level, a Standard one at its own
  const mixed = await p.evaluate(i => {
    const c = Store.get(i.cid), std = generateCharacter({ seed: "m1", name: "Mira", cls: "Fighter", level: 3, ed: "2024" }); pcEnsure(std); PCS.roster.push(std);
    c.party = [c.party[0], { id: "px", pcId: std.id, name: "Mira" }, { id: "py", name: "Hireling" }]; Store.save(c);
    const G = gbEncMath(c, c.encounters[0]); c.party = PCS.roster.filter(r => r.ruleset === "gestalt").map((r, k) => ({ id: "pt" + k, pcId: r.id, name: r.id }));
    PCS.roster = PCS.roster.filter(r => r.id !== std.id); Store.save(c); renderTracker(); return G;
  }, ids);
  check("11.5 a mixed party: Gestalt 6 ×1.5, Standard 3, an unsaved hero at the encounter's level 6", mixed.thr.medium === 900 + 150 + 600 && mixed.gestalt === 1, JSON.stringify(mixed.thr));
  // 11.6 the DM's weights on the Sources tab
  await p.evaluate(() => { subTab = "sources"; renderTracker(); });
  await p.fill("#campaignGestalt [name=gweight-t2]", "1");
  await p.click("#campaignGestalt button[type=submit]"); await p.waitForTimeout(150);
  const W = await p.evaluate(i => Store.get(i.cid).gestaltEncounter, ids);
  check("11.6 the DM's weight is saved on the campaign", W && W.t2 === 1 && W.t4 === 2, JSON.stringify(W));
  check("…and logged", await p.evaluate(i => (Store.get(i.cid).gestaltRulesLog || []).some(x => /Encounter weights: ×1.25 \(levels 1–4\), ×1 \(levels 5–10\), ×1.75 \(levels 11–16\), ×2 \(levels 17–20\)/.test(x.text)), ids));
  check("…and never shared with players (not in the journal)", await p.evaluate(i => !("gestaltEncounter" in journalFor(Store.get(i.cid))), ids));
  await p.evaluate(() => { subTab = "encounters"; renderTracker(); });
  const m2 = await meta();
  check("…a weight of 1 rates it as for a Standard party, with no changes suggested", /^Hard for this Gestalt party/.test(m2) && !m2.includes("To keep it"), m2);
  // a tampered weight falls back to the starting value
  check("a tampered weight falls back to the starting value", await p.evaluate(i => { const c = Store.get(i.cid); c.gestaltEncounter = { t2: "<b>9</b>" }; return GP.encounterThresholds([{ level: 6, gestalt: true, variant: "balanced" }], THR, c.gestaltEncounter).hard === 1350; }, ids));
  // a party with no Gestalt character: nothing changes
  await p.evaluate(i => { activeId = i.sid; renderTracker(); }, ids);
  check("a Standard party's encounter card is unchanged (no Gestalt line)", await p.evaluate(() => !document.querySelector("[data-gbenc]") && !!document.querySelector(".encard .enc-meta")));
  // phones
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(i => { activeId = i.cid; renderTracker(); }, ids);
  check("on a phone the Gestalt line fits the screen", await p.evaluate(i => { const el = document.querySelector(`#enc-${i.eid} [data-gbenc]`); return !!el && el.getBoundingClientRect().right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }, ids));

  check("no page errors", !errs.length, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

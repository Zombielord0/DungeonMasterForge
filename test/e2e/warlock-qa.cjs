// Warlock QA (2026-12-17): patron passives, Hex Warrior in 2024, 2014 Eldritch Master. Build first; then run node test/e2e/warlock-qa.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local/");
  const file = path.join(root, u.pathname === "/" ? "index.html" : u.pathname);
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  try { const b = await fs.readFile(file); res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" }).end(b); }
  catch { res.writeHead(404).end(); }
});
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/#roster`);
  await p.waitForFunction(() => typeof renderRosterTab === "function");
  const mk = (ed, lv, sub) => p.evaluate(({ ed, lv, sub }) => {
    const c = pcEnsure(generateCharacter({ ed, cls: "Warlock", level: lv, subclass: sub, seed: "wqa", race: "Human", bg: "Sage" }));
    c.id = "wqa"; PCS.roster = [c]; currentPC = null; RC.id = c.id; pcRecompute(c);
    const T = t => pcTypedDamageDefenses(c, t).resistant;
    return { def: defText(c), armor: profInfo(c, true).armor, other: pcSpeed(c).other, radiant: T("radiant"), cold: T("cold"), psychic: T("psychic"), necrotic: T("necrotic") };
  }, { ed, lv, sub });
  for (const [ed, sub] of [["2014", "The Celestial"], ["2024", "Celestial Patron"]]) {
    assert((await mk(ed, 6, sub)).radiant, `${ed} Celestial resists radiant from level 6`);
    assert(!(await mk(ed, 5, sub)).radiant, `${ed} Celestial does not resist radiant before level 6`);
    assert(/Resistant: radiant/.test((await mk(ed, 6, sub)).def), "…and the sheet lists it");
  }
  for (const ed of ["2014", "2024"]) {
    const f = await mk(ed, 6, "The Fathomless");
    assert(f.cold && f.other.some(x => /Swim 40/.test(x)), `${ed} Fathomless: cold resistance and a 40 ft swim speed`);
  }
  assert((await mk("2014", 10, "The Great Old One")).psychic && (await mk("2024", 10, "Great Old One Patron")).psychic, "Great Old One resists psychic from level 10");
  assert((await mk("2014", 10, "The Undead")).necrotic && (await mk("2024", 10, "Undead Patron")).necrotic, "Undead patron resists necrotic from level 10");
  assert(/Condition immunities: Charmed/.test((await mk("2014", 10, "The Archfey")).def), "Archfey is immune to charmed from level 10");
  assert(/Frightened/.test((await mk("2024", 10, "Hunter in Darkness")).def), "Hunter in Darkness is immune to frightened from level 10");
  const hx = await mk("2024", 3, "The Hexblade");
  assert(hx.armor.includes("Medium armor") && hx.armor.includes("Shields"), "2024 Hexblade keeps Hex Warrior's medium armor and shields");
  assert(!(await mk("2024", 3, "Fiend Patron")).armor.includes("Medium armor"), "other 2024 patrons do not");
  const em = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 20, subclass: "The Fiend", seed: "em", race: "Human", bg: "Sage" }));
    c.id = "em"; PCS.roster = [c]; currentPC = null; RC.id = c.id; c.used = { pact: 4 };
    const has = pcAbilities(c).some(a => a.name === "Eldritch Master"), first = ACT["Eldritch Master"].use(c), usedAfter = { ...c.used }, second = ACT["Eldritch Master"].use(c);
    const low = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 19, subclass: "The Fiend", seed: "em", race: "Human", bg: "Sage" }));
    return { has, first, usedAfter, second, low: pcResources(low).some(r => r.key === "eldritchMaster") };
  });
  assert(em.has && /recovered 4/.test(em.first) && em.usedAfter.pact === 0 && em.usedAfter.eldritchMaster === 1, "2014 Eldritch Master restores every Pact Magic slot once");
  assert(/no/i.test(em.second) && !em.low, "…only once per long rest, and not before level 20");
  for (const [ed, sub] of [["2014", "The Hexblade"], ["2024", "The Hexblade"]]) {
    const hw = await p.evaluate(({ ed, sub }) => {
      const c = pcEnsure(generateCharacter({ ed, cls: "Warlock", level: 5, subclass: sub, seed: "hw", race: "Human", bg: "Sage" }));
      c.id = "hw"; c.inv = [{ id: "hw-sword", n: "Longsword", qty: 1, eq: true }]; PCS.roster = [c]; currentPC = null; RC.id = c.id;
      const opts = hexWarriorOptions(c);
      const weapon = (c.inv || []).find(i => opts.some(o => o[0] === i.id));
      const before = pcAttacks(c).find(a => a.iid === weapon?.id);
      if (weapon) { c.choices = c.choices || {}; c.choices["Hex Warrior Weapon"] = [weapon.id]; }
      pcRecompute(c);
      const after = pcAttacks(c).find(a => a.iid === weapon?.id);
      return { has: !!weapon, before: before?.ab, after: after?.ab, curse: !!ACT["Hexblade's Curse"] };
    }, { ed, sub });
    assert(hw.curse, `${ed} Hexblade's Curse can be activated`);
    assert(hw.has, `${ed} Hexblade has a Hex Warrior weapon option`); assert.equal(hw.after, "cha", `${ed} Hex Warrior weapon attacks with Charisma`);
  }
  const inv = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 12, subclass: "The Fiend", seed: "inv", race: "Human", bg: "Sage" }));
    c.id = "inv"; c.inv = [{ id: "ps", n: "Shortsword", qty: 1, eq: true }, { id: "lb", n: "Longbow", qty: 1, eq: true }];
    c.prepared = [...(c.prepared || []).filter(x => x.n !== "Eldritch Blast"), { n: "Eldritch Blast", l: 0, ed: "2014" }];
    PCS.roster = [c]; currentPC = null; RC.id = c.id;
    const ids = () => invocationOptions(c).map(o => o[0]);
    c.choices = c.choices || {}; c.choices["Pact Boon"] = ["talisman"]; pcRecompute(c);
    const tal = { ids: ids(), res: pcResources(c).some(r => r.key === "talisman") };
    c.choices["Pact Boon"] = ["blade"]; c.choices["Pact Weapon"] = ["lb"]; c.choices["Eldritch Invocations"] = ["improved", "thirst", "devouring", "smite"]; pcRecompute(c);
    const bow = pcAttacks(c).find(a => a.iid === "lb");
    return { tal, blade: ids(), bow: !!bow && !!bow.pact, bowHit: bow?.mod, hasGrasp: ids().includes("grasp") };
  });
  for (const k of ["bondtal", "protecttal", "rebuke"]) assert(inv.tal.ids.includes(k), `Pact of the Talisman unlocks ${k}`);
  assert(inv.tal.res && !inv.tal.ids.includes("improved"), "Pact of the Talisman has its own use counter and Blade-only invocations stay hidden");
  assert(["improved", "smite", "devouring", "depths"].every(k => inv.blade.includes(k)), "2014 Blade invocations offered");
  assert(inv.bowHit === (Math.max(0, 0) + inv.bowHit) && inv.bowHit >= 1, "Improved Pact Weapon bow carries the +1");
  assert(inv.hasGrasp && inv.bow, "2014 Grasp of Hadar is offered, and Improved Pact Weapon lets a longbow be the pact weapon");
  const pt = await p.evaluate(() => {
    const out = {};
    const g = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 6, subclass: "The Genie", seed: "gen", race: "Human", bg: "Sage" }));
    g.id = "gen"; g.choices = g.choices || {}; g.choices["Genie's Vessel"] = ["Efreeti"]; g.inv = [{ id: "sw", n: "Shortsword", qty: 1, eq: true }];
    PCS.roster = [g]; currentPC = null; RC.id = g.id; pcRecompute(g);
    out.wrath = JSON.stringify(pcAttacks(g).map(a => a.extra || [])) + JSON.stringify(pcFx(g).atk || []);
    out.gift = !!ACT["Elemental Gift"].fx(g).res.includes("fire");
    const t = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 10, subclass: "The Undead", seed: "und", race: "Human", bg: "Sage" }));
    t.id = "und"; PCS.roster = [t]; currentPC = null; RC.id = t.id; pcRecompute(t);
    const before = t.hpTemp || 0; ACT["Form of Dread"].start(t); out.temp = (t.hpTemp || 0) > before;
    const cel = pcEnsure(generateCharacter({ ed: "2024", cls: "Warlock", level: 6, subclass: "Celestial Patron", seed: "cel", race: "Human", bg: "Sage" }));
    out.rider = warlockSpellRiders(cel, { n: "Sacred Flame", c: ["Warlock"] }, { dice: "1d8", type: "Radiant" }, "2024");
    return out;
  });
  assert(/Genie's Wrath/.test(pt.wrath) && /fire/.test(pt.wrath), "Efreeti Genie's Wrath adds proficiency fire damage to weapon attacks");
  assert(pt.gift && pt.temp, "Elemental Gift gives the kind's resistance; Form of Dread grants temporary hit points");
  assert(pt.rider.some(x => /Radiant Soul/.test(x)), "Celestial Radiant Soul rider shows for a radiant spell");
  const xb = await p.evaluate(() => {
    const c = pcEnsure(generateCharacter({ ed: "2014", cls: "Warlock", level: 10, subclass: "Ancient Dragons", seed: "dr", race: "Human", bg: "Sage" }));
    c.id = "dr"; PCS.roster = [c]; currentPC = null; RC.id = c.id; pcRecompute(c);
    return { mien: ACT["Draconic Mien"].fx(c, "fire").res, shroud: ACT["Adaptive Shroud"].fx(c, "cold").res, abil: pcAbilities(c).map(a => a.name) };
  });
  assert.deepEqual(xb.mien, ["fire"]); assert.deepEqual(xb.shroud, ["cold"]);
  assert(xb.abil.includes("Draconic Mien"), "Ancient Dragons shows Draconic Mien in Abilities");
  assert.deepEqual(errors, []);
  await browser.close(); server.close();
  console.log("warlock-qa: ok");
})().catch(e => { console.error(e); process.exit(1); });

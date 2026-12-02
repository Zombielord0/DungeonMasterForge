// Gestalt Phase 12, part 2: homebrew classes, subclasses, feats and spellcasting in Gestalt tracks, and the DM approving them.
// Run with:  npm run test:gestalt-homebrew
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
  await p.goto(URL + "#tracker");
  await p.waitForFunction(() => typeof gestaltSheetHTML === "function" && typeof gbClassDef === "function" && typeof renderTracker === "function", null, { timeout: 15000 });
  await p.evaluate(() => {
    spLoad();
    hbSet([...HB.list,
      { id: "hb-bh", kind: "class", name: "Blood Hunter", ed: "both", desc: "Hunts monsters with blood magic.", hd: 10, pri: ["dex"], saves: ["dex", "int"], skills: { n: 3, any: true, from: [] },
        armor: ["light", "medium"], weapons: "Simple, Martial", tools: "Alchemist's supplies", kit: "", wpn: { n: "Longsword", d: "1d8", ab: "str" }, cast: "pact", castAb: "int",
        subName: "Blood Hunter Order", subLv: 3, features: [{ l: 1, n: "Hunter's Bane", d: "You have Advantage on Wisdom (Survival) checks to track fey, fiends or undead." }, { l: 2, n: "Crimson Rite", d: "As a Bonus Action, imbue a weapon. Once per Short Rest." }] },
      { id: "hb-bhs", kind: "subclass", name: "Order of the Lycan", ed: "both", cls: "Blood Hunter", desc: "Werewolf hunters.", features: [{ l: 3, n: "Heightened Senses", d: "Advantage on Perception checks that rely on hearing or smell." }] },
      { id: "hb-fs", kind: "subclass", name: "Order of Hats", ed: "both", cls: "Fighter", desc: "Fighters with hats.", features: [{ l: 3, n: "Hat Trick", d: "You pull a hat from nowhere." }] },
      { id: "hb-ft", kind: "feat", name: "Keen Hunter", ed: "both", desc: "You gain +1 Wisdom and a keen eye.", fx: [] },
      { id: "hb-bad", kind: "class", name: "Odd One", ed: "both", desc: "One save only.", hd: 8, pri: ["cha"], saves: ["cha"], skills: { n: 2, any: true, from: [] }, armor: [], kit: "", wpn: {}, cast: "none", subName: "Path", subLv: 3, features: [] }]);
    renderHomebrew?.();
  });
  const B = await p.evaluate(() => {
    const choices = gbClassChoices();
    const rec = L => ({ id: "hb-gestalt", name: "Vex", ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: "balanced", characterLevel: L,
      race: "Human", bg: "Soldier", align: "True neutral",
      classTracks: [{ id: "A", classes: [{ classId: "Fighter", level: L, ...(L >= 3 ? { subclassId: gbSubclassId("Fighter", "Order of Hats") } : {}) }] },
        { id: "B", classes: [{ classId: "Blood Hunter", level: L, ...(L >= 3 ? { subclassId: gbSubclassId("Blood Hunter", "Order of the Lycan") } : {}) }] }],
      gestaltClasses: gbRecordDefs(["Fighter", "Blood Hunter"]),
      gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: "manual", startingEquipmentTrack: "A" },
      gestaltBuild: { abilities: { method: "manual", base: { str: 15, dex: 14, con: 14, int: 13, wis: 10, cha: 8 }, bonus: { str: 2, dex: 1, con: 0, int: 0, wis: 0, cha: 0 } },
        saves: ["con", "int"], skills: ["Perception", "Survival", "Athletics", "Insight"], hp: { method: "fixed" } } });
    const r = rec(5), err = GP.gestaltRecordError(r), html = gestaltSheetHTML(r), box = document.createElement("div"); box.innerHTML = html;
    const S = gestaltStats(r), cst = gestaltCasting(r);
    const feats = gbFeatOptions(gestaltView(r), gestaltView(r), 4, 0) || [];
    /* the homebrew is deleted from this device: the record's own copy still gives its rules */
    const saved = HB.list; hbSet(HB.list.filter(x => x.id !== "hb-bh")); gbRegisterDefs();
    const gone = { fight: (() => { const P = gbFightPC(structuredClone(r)); return [P.hp, P.ac, P.spell]; })(), err: GP.gestaltRecordError(r), hd: (() => { gbRegisterDefs(r); return GP.gestaltHitDie("Fighter", "Blood Hunter"); })() };
    let html2 = ""; try { html2 = gestaltSheetHTML(r); } catch (e) { html2 = "ERR " + e.message; }
    hbSet(saved);
    return { choices, err, text: box.textContent, defs: r.gestaltClasses, hp: S.hp.max, pact: JSON.stringify(cst.pact || cst.slots?.pact || null), castCls: cst.classes.map(k => k.cls),
      feats: JSON.stringify(feats).includes("Keen Hunter"), gone, html2: html2.slice(0, 400), odd: gbClassDefIssue("Odd One"), sub: r.classTracks[1].classes[0].subclassId };
  });
  check("12.14 an approved homebrew class is offered as a Gestalt class", B.choices.includes("Blood Hunter"), B.choices.join());
  check("…one that can't be adapted isn't (one saving throw), and says why", !B.choices.includes("Odd One") && /two different saving throws/.test(B.odd), B.odd);
  check("12.9 a Fighter / Blood Hunter 5 is a valid Gestalt record carrying the class's rules", B.err === "" && B.defs?.["Blood Hunter"]?.hd === 10 && B.defs["Blood Hunter"].caster === "pact", B.err + JSON.stringify(B.defs));
  check("12.9 the homebrew class's features are on the sheet", /Hunter's Bane/.test(B.text) && /Crimson Rite/.test(B.text));
  check("12.10 homebrew subclasses for a homebrew class and for a core class are on the sheet", /Heightened Senses/.test(B.text) && /Hat Trick/.test(B.text) && B.sub === "2024|homebrew|Blood Hunter|Order of the Lycan", B.sub);
  check("12.10 hit points use the larger hit die (d10): 10 + 4×6 + 5×CON 2", B.hp === 10 + 24 + 10, String(B.hp));
  check("12.12 the homebrew Pact Magic progression gives Pact slots, cast with INT", /Pact/.test(B.text) && B.castCls.includes("Blood Hunter"), B.pact + B.castCls);
  check("12.11 homebrew feats are offered at Gestalt feat levels", B.feats);
  check("a homebrew class deleted from this device: the record still checks, the sheet says what is missing, the fight window gets safe numbers", B.gone.err === "" && B.gone.hd === 10 && B.gone.fight.join() === "1,10," && /data-gbmissing/.test(B.html2) && /Blood Hunter/.test(B.html2), JSON.stringify(B.gone) + B.html2);

  // 12.13, 12.14 a player in a shared campaign: only the classes and subclasses the DM approved
  const P = await p.evaluate(() => {
    /* the DM's limits are for party characters (owner, 2026-12-02); a character of the player's own has none */
    const real = window.Portal, out = {}, pc = { id: "pc-party" };
    const as = rules => { window.Portal = { cloud: true, isDM: () => false, gestaltRules: () => rules, inParty: id => id === "pc-party" }; };
    as({ mode: "mixed" }); out.unapproved = gbClassChoices(pc).includes("Blood Hunter"); out.own = gbClassChoices().includes("Blood Hunter");
    as({ mode: "mixed", classes: ["Blood Hunter"] }); out.approved = gbClassChoices(pc).includes("Blood Hunter");
    as({ mode: "mixed", approval: true }); out.withApproval = gbClassChoices(pc).includes("Blood Hunter");
    const legacy = campaignSubclassChoices("2024", "Fighter").filter(e => GP.LEGACY_SUBCLASS_SOURCES.includes(e[3])).map(e => e[0]);
    as({ mode: "mixed" }); out.legacyOn = gbSubclassChoices("Fighter", pc).filter(e => legacy.includes(e[0])).length;
    as({ mode: "mixed", legacy: false }); out.legacyOff = gbSubclassChoices("Fighter", pc).filter(e => legacy.includes(e[0])).length;
    out.legacyOwn = gbSubclassChoices("Fighter").filter(e => legacy.includes(e[0])).length;
    out.hatsOff = gbSubclassChoices("Fighter", pc).some(e => e[0] === "Order of Hats");
    out.legacy = legacy.length;
    window.Portal = real; return out;
  });
  check("12.14 a party character can't take a homebrew class the DM hasn't approved", P.unapproved === false && P.approved === true, JSON.stringify(P));
  check("…a character of the player's own (not in the party) can", P.own === true && P.legacyOwn === P.legacy, JSON.stringify(P));
  check("…unless new Gestalt characters wait for the DM's approval anyway", P.withApproval === true);
  check("12.13 2014 subclasses are offered unless the DM turns them off", P.legacy > 0 && P.legacyOn === P.legacy && P.legacyOff === 0 && P.hatsOff, JSON.stringify(P));

  // the DM's form on the Sources tab
  const cid = await p.evaluate(() => { const c = blankCampaign("Hunters"); Store.save(c); activeId = c.id; subTab = "sources"; renderTracker(); return c.id; });
  check("the Gestalt rules form lists homebrew classes; one that can't be adapted is greyed out with the reason",
    await p.evaluate(() => !!document.querySelector('#campaignGestalt input[name=gclass][value="Blood Hunter"]:not([disabled])') && !!document.querySelector('#campaignGestalt input[name=gclass][value="Odd One"][disabled]') && /two different saving throws/.test(document.querySelector("#campaignGestalt").textContent)));
  await p.check('#campaignGestalt input[name=gclass][value="Blood Hunter"]');
  await p.uncheck("#campaignGestalt input[name=glegacy]");
  await p.click("#campaignGestalt button[type=submit]"); await p.waitForTimeout(150);
  const R = await p.evaluate(id => ({ rules: Store.get(id).gestaltRules, log: (Store.get(id).gestaltRulesLog || []).map(x => x.text), journal: journalFor(Store.get(id)).gestaltRules }), cid);
  check("12.14 the DM approves Blood Hunter and turns off 2014 subclasses", R.rules.classes.join() === "Blood Hunter" && R.rules.legacy === false, JSON.stringify(R.rules));
  check("…logged and shared with players in the journal", R.log.includes("Gestalt class approved: Blood Hunter") && R.log.includes("No 2014 subclasses for Gestalt characters") && R.journal?.classes?.[0] === "Blood Hunter" && R.journal.legacy === false, JSON.stringify(R));

  // the builder: pick Blood Hunter as Class B (desktop)
  await p.evaluate(() => { location.hash = "#character"; });
  await p.waitForTimeout(200);
  const built = await p.evaluate(() => {
    CB.ed = "2024"; gbStart(true); gbReset(); CB.cls = "Fighter"; CB.clsB = "Blood Hunter"; CB.level = 1; CB.step = 1;
    const html = cbBody(); return { pick: /data-gbcls="Blood Hunter"/.test(html), rec: gbRecord().gestaltClasses };
  });
  check("the builder offers Blood Hunter and the record it makes carries its rules", built.pick && built.rec?.["Blood Hunter"]?.saves?.join() === "dex,int", JSON.stringify(built));
  // 12.15 the Gestalt rules in the Compendium
  const comp = await p.evaluate(async () => {
    const r = await compendiumMatches({ query: "gestalt", ed: "2024", type: "Other rules" });
    const r14 = await compendiumMatches({ query: "gestalt", ed: "2014", type: "Other rules" });
    const rows = r.rows.filter(x => x.group === "Gestalt rules");
    const html = gbCompendiumEntries().map(g => g.html).join(" ");
    return { names: rows.map(x => x.name), source: rows[0]?.source, r14: r14.rows.filter(x => x.group === "Gestalt rules").length, html };
  });
  check("12.15 the Compendium lists five Gestalt rules entries with the 2024 rules", comp.names.length === 5 && comp.names.includes("Gestalt variants") && comp.source === "Gestalt Campaign Rules", JSON.stringify(comp.names));
  check("…not with the 2014 rules", comp.r14 === 0);
  check("…and they use the Forge's own numbers (encounter weights, variants)", /×1\.5 \(levels 5–10\)/.test(comp.html) && /Heroic/.test(comp.html) && !/undefined/.test(comp.html));
  check("security review: the shared list of 2014 subclass names matches the Forge's own", await p.evaluate(() => GP.GESTALT_CORE_CLASSES.every(k => JSON.stringify([...new Set(legacySubclassEntries(k).map(x => x.name))].sort()) === JSON.stringify(GP.LEGACY_SUBCLASS_NAMES[k] || []))));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

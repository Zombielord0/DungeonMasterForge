/* Cleric QA checks (2026-12-17): run with npm run test:c1-cleric. Uses the built Forge, no database. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const body = await readFile(file); if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]); res.end(body); }
    catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");

    const r = await page.evaluate(async () => {
      await spLoad?.();
      const mk = (ed, sub, lv) => { const c = pcEnsure(generateCharacter({ seed:"CQA", ed, cls:"Cleric", level:lv, race:"Human", bg:"Acolyte", subclass:sub })); pcInvUpgrade(c); pcSubSync(c); pcSubNumbers(c); pcRecompute(c); return c; };
      const out = {};
      const ls = c => eqAttack(c, { id:"x", n:"Longsword", ref:eqGear(edOf(c), "Longsword").id, qty:1, eq:true }, eqGear(edOf(c), "Longsword"));
      out.war14 = eqProficient(mk("2014","War Domain",3), eqGear("2014","Longsword"));
      out.war24 = eqProficient(mk("2024","War Domain",3), eqGear("2024","Longsword"));
      out.tempest14 = eqProficient(mk("2014","Tempest Domain",3), eqGear("2014","Longsword"));
      out.avatar14 = [...pcFx(mk("2014","War Domain",17)).res].sort().join();
      out.avatar24 = [...pcFx(mk("2024","War Domain",17)).res].sort().join();
      out.noAvatar = [...pcFx(mk("2014","War Domain",16)).res].join();
      const life = (ed, lv) => revisedLifeHealing(mk(ed,"Life Domain",lv), { heal:true, dice:"1d8" }, 2, "slot2");
      out.life14 = life("2014",1); out.life14b = life("2014",6); out.life14c = life("2014",17); out.life24 = life("2024",3);
      out.divination = ["Cleric","Druid","Wizard"].map(k => (SP.data["2014"].find(s => s.n === "Divination" && !s.hb) || { c:[] }).c.includes(k));
      const strikeAtk = (ed, sub, lv, ch) => { const c = mk(ed, sub, lv); if (ch) { c.choices = Object.assign(c.choices || {}, ch); pcRecompute(c); } return (c.attacks || []).map(a => (a.extra || []).join(";")).join("|"); };
      out.ds14 = strikeAtk("2014", "Life Domain", 8); out.ds14b = strikeAtk("2014", "Life Domain", 7); out.ds14c = strikeAtk("2014", "Life Domain", 14);
      out.ds24 = strikeAtk("2024", "Life Domain", 7, { "Blessed Strikes": ["Divine Strike"] }); out.ds24none = strikeAtk("2024", "Life Domain", 7, { "Blessed Strikes": ["Potent Spellcasting"] });
      const flame = (ed, sub, lv, ch) => { const c = mk(ed, sub, lv); if (ch) c.choices = Object.assign(c.choices || {}, ch); return castPreview(c, spellOf(ed, "Sacred Flame"), "cantrip", ed); };
      out.potent14 = flame("2014", "Light Domain", 8); out.potent14no = flame("2014", "Life Domain", 8); out.potent24 = flame("2024", "Life Domain", 7, { "Blessed Strikes": ["Potent Spellcasting"] });
      const turn = (ed, lv) => { const c = mk(ed, "Life Domain", lv); c.used = {}; return actRun(c, "Channel Divinity", "turn"); };
      out.turn4 = turn("2014", 4); out.turn5 = turn("2014", 5); out.turn17 = turn("2014", 17);
      const names = c => pcAbilities(c).map(a => a.name);
      const one = (c, n) => names(c).filter(x => x === n).length;
      const l17 = (ed, sub) => mk(ed, sub, 17);
      out.light14 = [one(l17("2014","Light Domain"), "Corona of Light"), names(l17("2014","Light Domain")).includes("Improved Flare")];
      out.light24 = [one(l17("2024","Light Domain"), "Corona of Light"), pcResources(l17("2024","Light Domain")).some(x => x.key === "coronaOfLight")];
      out.storm = [one(l17("2014","Tempest Domain"), "Stormborn"), one(mk("2014","Tempest Domain",6), "Thunderbolt Strike")];
      out.nature = one(l17("2014","Nature Domain"), "Master of Nature");
      out.trick = [names(l17("2014","Trickery Domain")).includes("Improved Duplicity"), names(mk("2024","Trickery Domain",6)).includes("Trickster's Transposition")];
      const di = mk("2014", "Life Domain", 10); out.di1 = JSON.stringify(actRun(di, "Divine Intervention", "roll")); out.di2 = JSON.stringify(actRun(di, "Divine Intervention", "roll"));
      const k = mk("2014", "Knowledge Domain", 3); k.choices = { "Knowledge Skills": ["Arcana", "History"], "Knowledge Languages": ["Elvish", "Dwarvish"] }; pcRecompute(k);
      out.know = k.skills.filter(s => ["Arcana", "History"].includes(s.s)).map(s => s.p && s.x); out.knowLang = profInfo(k, true).langs.join();
      const nat = mk("2014", "Nature Domain", 3); nat.choices = { "Nature Skill": ["Survival"], "Acolyte of Nature Cantrip": ["Druidcraft"] }; pcRecompute(nat); syncGrantedSpells(nat);
      out.nat = [nat.skills.find(s => s.s === "Survival").p, (nat.prepared || []).some(p => p.n === "Druidcraft")];
      const wf = mk("2024", "Light Domain", 6); out.wf = JSON.stringify(actRun(wf, "Warding Flare"));
      /* batch 2: the book domains */
      const abNames = (sub, lv) => pcAbilities(mk("2014", sub, lv)).map(a => a.name);
      out.b2 = { forge: abNames("Forge Domain", 6), grave: abNames("Grave Domain", 17), order: abNames("Order Domain", 6), peace: abNames("Peace Domain", 17), twilight: abNames("Twilight Domain", 17), arcana: abNames("Arcana Domain", 2), death: abNames("Death Domain", 17) };
      out.forgeRes = [...pcFx(mk("2014", "Forge Domain", 6)).res].join();
      out.forge17 = [...pcFx(mk("2014", "Forge Domain", 17)).notes].some(n => /Saint of Forge and Fire/.test(n));
      out.graveRes = pcResources(mk("2014", "Grave Domain", 3)).map(r => r.name || r.n);
      out.potentGrave = clericPotentSpellcasting(mk("2014", "Grave Domain", 8));
      out.strikeTwilight = clericDivineStrike(mk("2014", "Twilight Domain", 8))?.type; out.strikeOrder = clericDivineStrike(mk("2014", "Order Domain", 8))?.type; out.strikeDeath = clericDivineStrike(mk("2014", "Death Domain", 8))?.type; out.strikeGrave = clericDivineStrike(mk("2014", "Grave Domain", 8));
      out.touch = JSON.stringify(actRun(mk("2014", "Death Domain", 5), "Channel Divinity: Touch of Death"));
      out.balm = JSON.stringify(actRun(mk("2014", "Peace Domain", 5), "Channel Divinity: Balm of Peace"));
      return out;
    });
    assert.deepEqual(r.light14, [1, true]); assert.deepEqual(r.light24, [1, true]); assert.deepEqual(r.storm, [1, 1]); assert.equal(r.nature, 1); assert.deepEqual(r.trick, [true, true]);
    assert.match(r.di1, /Divine Intervention: rolled/); assert.match(r.di2, /isn't available/);
    assert.deepEqual(r.know, [true, true]); assert.match(r.knowLang, /Elvish.*Dwarvish/); assert.deepEqual(r.nat, [true, true]);
    assert.match(r.wf, /Temporary Hit Points/);
    assert.doesNotMatch(r.turn4, /Destroy Undead/); assert.match(r.turn5, /CR 1\/2/); assert.match(r.turn17, /CR 4/);
    assert.match(r.ds14, /1d8 radiant \(Divine Strike/); assert.doesNotMatch(r.ds14b, /Divine Strike/); assert.match(r.ds14c, /2d8 radiant \(Divine Strike/);
    assert.match(r.ds24, /1d8 radiant or necrotic \(Divine Strike/); assert.doesNotMatch(r.ds24none, /Divine Strike/);
    assert.match(r.potent14, /2d8\+\d radiant/); assert.doesNotMatch(r.potent14no, /2d8\+/); assert.match(r.potent24, /2d8\+\d radiant/);
    assert.equal(r.war14, true, "2014 War Domain grants martial weapons");
    assert.equal(r.tempest14, true);
    assert.equal(r.war24, false, "2024 War Domain has no martial weapon proficiency");
    assert.equal(r.avatar14, "bludgeoning,piercing,slashing");
    assert.equal(r.avatar24, "bludgeoning,piercing,slashing");
    assert.equal(r.noAvatar, "");
    assert.equal(r.life14.bonus, 4, "2014 Disciple of Life: 2 + slot level");
    assert.equal(r.life14.blessed, 0); assert.equal(r.life14b.blessed, 4); assert.equal(r.life14b.maximum, false); assert.equal(r.life14c.maximum, true);
    assert.equal(r.life24.bonus, 4);
    assert.deepEqual(r.divination, [true, true, true]);
    const has = (list, ...n) => n.every(x => list.includes(x));
    assert.ok(has(r.b2.forge, "Channel Divinity: Artisan's Blessing"), "Forge Artisan's Blessing: " + r.b2.forge);
    assert.ok(has(r.b2.grave, "Channel Divinity: Path to the Grave", "Eyes of the Grave", "Keeper of Souls"), "Grave: " + r.b2.grave);
    assert.ok(has(r.b2.order, "Channel Divinity: Order's Demand", "Voice of Authority", "Embodiment of the Law"), "Order: " + r.b2.order);
    assert.ok(has(r.b2.peace, "Channel Divinity: Balm of Peace", "Protective Bond"), "Peace: " + r.b2.peace);
    assert.ok(has(r.b2.twilight, "Channel Divinity: Twilight Sanctuary", "Eyes of Night", "Vigilant Blessing"), "Twilight: " + r.b2.twilight);
    assert.ok(has(r.b2.arcana, "Channel Divinity: Arcane Abjuration"), "Arcana: " + r.b2.arcana);
    assert.ok(has(r.b2.death, "Channel Divinity: Touch of Death", "Reaper", "Improved Reaper"), "Death: " + r.b2.death);
    assert.match(r.forgeRes, /fire/); assert.equal(r.forge17, true);
    assert.ok(r.graveRes.some(n => /Eyes of the Grave/.test(n)), "Eyes of the Grave counter: " + r.graveRes);
    assert.equal(r.potentGrave, true); assert.equal(r.strikeGrave, null, "Grave has Potent Spellcasting, not Divine Strike");
    assert.equal(r.strikeTwilight, "radiant"); assert.equal(r.strikeOrder, "psychic"); assert.equal(r.strikeDeath, "necrotic");
    assert.match(r.touch, /15 necrotic/); assert.match(r.balm, /2d6/);
    assert.deepEqual(errors, []);
    console.log("PASS Cleric QA: War Domain proficiency by edition, Avatar of Battle, 2014 Life Domain healing, Divine Strike and Potent Spellcasting, Divination list");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

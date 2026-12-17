/* Monk QA (2026-12-17): Martial Arts die on Monk weapons, Martial Arts only without armor or a shield,
   and Monk levels from a multiclass. Build first; run with node test/e2e/monk-qa.cjs. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");
(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const p = new URL(req.url, "http://x").pathname, f = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(f); if (types[path.extname(f)]) res.setHeader("Content-Type", types[path.extname(f)]); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof pcAttacks === "function" && typeof generateCharacter === "function");
    const r = await page.evaluate(() => {
      const atk = c => { pcInvUpgrade(c); pcRecompute(c); return Object.fromEntries(pcAttacks(c).map(a => [a.name, a])); };
      const mk = (ed, lv) => pcEnsure(generateCharacter({ seed: "mq" + ed + lv, ed, cls: "Monk", level: lv, race: "Human", bg: "Sage", subclass: "none" }));
      const out = {};
      // 2014 L11: shortsword uses the d8 Martial Arts die; darts (ranged) don't
      let c = mk("2014", 11), a = atk(c); out.sw14 = a.Shortsword.dmg.split("+")[0]; out.dart14 = a.Dart.dmg.split("+")[0];
      // 2024 L17: spear and dagger use d12
      c = mk("2024", 17); a = atk(c); out.spear24 = a.Spear.dmg.split("+")[0]; out.dag24 = a.Dagger.dmg.split("+")[0];
      // armor: no Martial Arts die or DEX on unarmed strikes or Monk weapons
      c = mk("2014", 11); pcInvUpgrade(c); const ch = eqGear("2014", "Chain Mail"); c.inv.push({ id: "cm", n: ch.n, ref: ch.id, qty: 1, eq: true });
      a = atk(c); out.armUn = a["Unarmed strike"].dmg; out.armUnAb = a["Unarmed strike"].ab; out.armSw = a.Shortsword.dmg.split("+")[0];
      // shield also stops it (2024)
      c = mk("2024", 11); pcInvUpgrade(c); const sh = eqGear("2024", "Shield"); c.inv.push({ id: "sh", n: sh.n, ref: sh.id, qty: 1, eq: true });
      a = atk(c); out.shUn = a["Unarmed strike"].dmg.split("+")[0];
      // multiclass: Monk levels give the martial arts strike when unarmored
      c = pcEnsure(generateCharacter({ seed: "mqmc", ed: "2014", cls: "Fighter", level: 5, race: "Human", bg: "Sage", subclass: "none", multi: [{ cls: "Monk", lv: 5, subclass: null }] }));
      pcInvUpgrade(c); c.inv.forEach(i => { i.eq = false; }); pcRecompute(c); a = Object.fromEntries(pcAttacks(c).map(x => [x.name, x]));
      out.mc = a["Unarmed strike"].dmg.split("+")[0]; out.mcAb = a["Unarmed strike"].ab;
      // 2014 Deflect Missiles says ranged only; 2024 L13 says any damage type
      c = mk("2024", 13); out.def24 = /any damage type/.test(pcAbilities(c).find(x => x.name === "Deflect Attacks").text);
      c = mk("2014", 13); out.def14 = /ranged weapon attack/.test(pcAbilities(c).find(x => x.name === "Deflect Missiles").text);
      c = mk("2014", 11); pcInvUpgrade(c); const ch2 = eqGear("2014", "Chain Mail"); c.inv.push({ id: "cm2", n: ch2.n, ref: ch2.id, qty: 1, eq: true }); pcRecompute(c);
      out.maArmored = /Not active/.test(pcAbilities(c).find(x => x.name === "Martial Arts").text);
      for (const ed of ["2014", "2024"]) {
        c = mk(ed, 11); pcInvUpgrade(c); const gc = eqGear(ed, "Greatclub");
        if (gc) { c.inv.push({ id: "gc", n: gc.n, ref: gc.id, qty: 1, eq: true }); out["gc" + ed] = atk(c)[gc.n].dmg.split("+")[0]; }
      }

      // Monk features built after QA (13n-monk-extras.js)
      const mk2 = (ed, sub, lv) => { const x = pcEnsure(generateCharacter({ seed: "mqx" + sub, ed, cls: "Monk", level: lv, race: "Human", bg: "Sage", subclass: sub })); pcInvUpgrade(x); pcRecompute(x); x.used = {}; x.active = {}; return x; };
      const ki = x => +(x.used.ki || 0);
      c = mk2("2014", "Way of the Open Hand", 20);
      actRun(c, "Empty Body"); out.eb = ki(c); c.used = {}; actRun(c, "Empty Body: Astral Projection"); out.astro = ki(c);
      c.used.ki = 20; actRun(c, "Perfect Self"); out.perfect = ki(c);
      c = mk2("2014", "Way of Mercy", 17); actRun(c, "Hand of Ultimate Mercy"); out.mercyKi = ki(c);
      c = mk2("2014", "Way of the Kensei", 17); actRun(c, "Sharpen the Blade", "3"); out.sharp = ki(c);
      c = mk2("2014", "Way of Shadow", 17); actRun(c, "Shadow Arts", "silence"); out.shadow14 = ki(c);
      c = mk2("2024", "Warrior of Shadow", 17); actRun(c, "Cloak of Shadows"); out.cloak24 = ki(c);
      c = mk2("2014", "Way of Shadow", 17); c.used.ki = 99; actRun(c, "Cloak of Shadows"); out.cloak14 = !!c.active["Cloak of Shadows"];
      c = mk2("2014", "Way of the Four Elements", 17); c.choices = c.choices || {}; c.choices["Disciple of the Elements"] = ["Fangs of the Fire Snake", "Fist of Four Thunders", "Water Whip"]; pcRecompute(c);
      actRun(c, "Disciple of the Elements", "Fist of Four Thunders|2"); out.fet = ki(c); c.used = {};
      out.waterWhipHigh = String(actRun(c, "Disciple of the Elements", "Water Whip|3").msg || "").includes("6d10");
      c = mk2("2024", "Warrior of the Mystic Arts", 13); out.maSlots = JSON.stringify(c.spell.slots); out.maList = c.spell.list;
      c.used.ki = 5; actRun(c, "Mystic Focus", "to2"); out.mfTo = JSON.stringify([ki(c), c.used.slot2]);
      actRun(c, "Mystic Focus", "from2"); out.mfFrom = JSON.stringify([ki(c), c.used.slot2]);
      c = mk2("2014", "Way of the Still Waters", 17); actRun(c, "Turbulent Waters", "gain"); actRun(c, "Turbulent Waters", "gain"); out.turb = c.used.turbulence; actRun(c, "Turbulent Waters", "2"); out.turbAfter = c.used.turbulence;
      c = mk2("2014", "Way of the Unerring Arrow", 17); actRun(c, "Steel Rain Blossom", "3"); out.srb = ki(c);
      c = mk2("2014", "Way of the Dragon", 17); actRun(c, "Scales of the Wyrm"); out.scales = [ki(c), c.hpTemp];
      c = mk2("2014", "Way of the Wildcat", 17); out.wc = JSON.stringify(["Feline Reflexes", "Springing Pounce"].map(n => pcAbilities(c).some(a => a.name === n)));
      c = mk2("2024", "Warrior of Mystic Brews", 17); out.brewBefore = String(actRun(c, "Mystic Brew: Refreshing Dip")).includes("first");
      actRun(c, "Mystic Brew", "dip"); out.brewDip = String(actRun(c, "Mystic Brew: Refreshing Dip")).includes("dice left"); actRun(c, "Enhancing a Magical Beverage"); out.brewKi = ki(c);
      return out;
    });
    assert.ok(r.brewBefore && r.brewDip); assert.equal(r.brewKi, 1);
    assert.equal(r.turb, 2); assert.ok(r.turbAfter >= 0 && r.turbAfter <= 2); assert.equal(r.srb, 3); assert.equal(r.scales[0], 4); assert.ok(r.scales[1] >= 17); assert.equal(r.wc, "[true,true]");
    assert.equal(r.maSlots, "[4,3,2]"); assert.equal(r.maList, "Sorcerer"); assert.equal(r.mfTo, "[3,1]"); assert.equal(r.mfFrom, "[6,0]");
    assert.equal(r.sw14, "1d8"); assert.equal(r.dart14, "1d4");
    assert.equal(r.spear24, "1d12"); assert.equal(r.dag24, "1d12");
    assert.match(r.armUn, /^2$|^\d+$/); assert.equal(r.armUnAb, "str"); assert.equal(r.armSw, "1d6");
    assert.equal(r.shUn, "2");
    assert.equal(r.mc, "1d6");
    assert.ok(r.def24 && r.def14); assert.ok(r.maArmored); assert.equal(r.gc2014, "1d8"); assert.equal(r.gc2024, "1d10");
    assert.equal(r.eb, 4); assert.equal(r.astro, 8); assert.equal(r.perfect, 16); assert.equal(r.mercyKi, 5); assert.equal(r.sharp, 3);
    assert.equal(r.shadow14, 2); assert.equal(r.cloak24, 3); assert.ok(r.cloak14); assert.equal(r.fet, 4); assert.ok(r.waterWhipHigh);
    assert.deepEqual(errors, []);
    console.log("PASS monk-qa");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

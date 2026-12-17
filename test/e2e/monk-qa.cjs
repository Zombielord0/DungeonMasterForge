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
      return out;
    });
    assert.equal(r.sw14, "1d8"); assert.equal(r.dart14, "1d4");
    assert.equal(r.spear24, "1d12"); assert.equal(r.dag24, "1d12");
    assert.match(r.armUn, /^2$|^\d+$/); assert.equal(r.armUnAb, "str"); assert.equal(r.armSw, "1d6");
    assert.equal(r.shUn, "2");
    assert.equal(r.mc, "1d6");
    assert.ok(r.def24 && r.def14); assert.ok(r.maArmored); assert.equal(r.gc2014, "1d8"); assert.equal(r.gc2024, "1d10");
    assert.deepEqual(errors, []);
    console.log("PASS monk-qa");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

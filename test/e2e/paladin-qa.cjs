/* Paladin QA checks (2026-12-17). Run after npm run build. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const p = new URL(req.url, "http://x").pathname;
    const f = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(f); if (types[path.extname(f)]) res.setHeader("Content-Type", types[path.extname(f)]); res.end(b); } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{ width:1440, height:1000 } });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof generateCharacter === "function" && typeof pcAbilities === "function");

    const r = await page.evaluate(() => {
      const mk = (ed, lv, sub = "Oath of Devotion") => { const c = pcEnsure(generateCharacter({ seed:"PQA"+ed+lv, ed, cls:"Paladin", level:lv, race:"Human", bg:"Soldier", subclass:lv >= 3 ? sub : "none" })); pcRecompute(c); return c; };
      const out = {};
      for (const ed of ["2014", "2024"]) {
        const lo = mk(ed, 5), hi = mk(ed, 6);
        const dead = mk(ed, 6); dead.hpCur = 0;
        out["aura" + ed] = { lo: pcSaveBonus(lo, "wis") - (lo.mods.wis + lo.prof), hi: pcSaveBonus(hi, "wis") - (hi.mods.wis + hi.prof), cha: Math.max(1, hi.mods.cha), down: pcSaveBonus(dead, "wis") - (dead.mods.wis + dead.prof) };
        const l13 = mk(ed, 13), l14 = mk(ed, 14);
        out["loh" + ed] = [l13, l14].map(c => actChoices(c, ACT["Lay on Hands"]).map(x => x[0]).join(","));
      }
      const dl = (ed, lv, sub) => { const c = mk(ed, lv, sub); return Object.fromEntries(defList(c)); };
      out.def = { dev14: dl("2014", 10, "Oath of Devotion"), dev24: dl("2024", 10, "Oath of Devotion"), anc14: dl("2014", 7, "Oath of the Ancients"), anc24: dl("2024", 7, "Oath of the Ancients"), low: dl("2014", 5, "Oath of Devotion"), ob: dl("2014", 15, "Oathbreaker") };
      const imp = ed => { const c = mk(ed, 11); pcInvUpgrade(c); pcRecompute(c); return pcAttacks(c).map(a => (a.extra || []).join("|")).join("~"); };
      out.imp = { y14: imp("2014"), y24: imp("2024") };
      return out;
    });
    for (const ed of ["2014", "2024"]) {
      const a = r["aura" + ed];
      assert.equal(a.lo, 0, ed + " no Aura of Protection before level 6");
      assert.equal(a.hi, a.cha, ed + " Aura of Protection adds CHA (min +1) to the Paladin's own saves");
      assert.equal(a.down, 0, ed + " an unconscious Paladin gets no aura bonus");
    }
    assert.ok(!/restore/.test(r.loh2024[0]) && /restore/.test(r.loh2024[1]), "2024 Restoring Touch option from level 14");
    assert.ok(!/restore/.test(r.loh2014[1]), "2014 has no Restoring Touch");
    assert.ok(/Improved Divine Smite/.test(r.imp.y14) || console.log('imp14', r.imp.y14), '2014 Improved Divine Smite on melee attack');
    assert.ok(!/Improved Divine Smite/.test(r.imp.y24));
    const D = r.def;
    assert.deepEqual(D.dev14["Condition immunities"], ["charmed", "disease", "frightened"]);
    assert.deepEqual(D.dev24["Condition immunities"], ["charmed", "frightened"]);
    assert.deepEqual(D.anc14.Resistant, ["damage from spells"]);
    assert.deepEqual(D.anc24.Resistant, ["necrotic", "psychic", "radiant"]);
    assert.deepEqual(D.low["Condition immunities"], ["disease"]);
    assert.ok(D.ob.Resistant.some(x => /nonmagical/.test(x)));
    assert.deepEqual(errors, []);
    console.log("PASS paladin-qa");
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

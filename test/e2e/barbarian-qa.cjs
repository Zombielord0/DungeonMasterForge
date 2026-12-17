/* Barbarian QA fixes (2026-12-17): heavy armor and Rage, 2014 Brutal Critical on critical hits, edition-correct feature text. */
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
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");
    const r = await page.evaluate(async () => {
      await itLoad();
      const mk = (ed, lv, sub = "none") => { const c = pcEnsure(generateCharacter({ ed, cls:"Barbarian", level:lv, seed:"bqa", race:"Human", bg:"Soldier", method:"array", bonus:"fixed", subclass:sub })); c.id = "bq" + Math.random().toString(36).slice(2); PCS.roster.push(c); RC.id = c.id; renderRosterMain(); return c; };
      const give = (c, name) => { const x = IT.data[edOf(c)].find(y => y.n === name); c.inv.push({ id:uid("i"), ref:x.id, itemRules:inventoryRulesSnapshot(x), n:x.n, qty:1, w:x.w || 0, eq:true }); };
      const out = {};
      for (const ed of ["2014", "2024"]) {
        const c = mk(ed, 9); give(c, "Plate Armor"); pcRecompute(c);
        const msg = actRun(c, "Rage"); pcRecompute(c);
        out["plate" + ed] = { msg, active: !!c.active?.Rage, rageAtk: c.attacks.some(a => /Rage/.test(a.dmg + (a.label || ""))) || c.attacks.some(a => /\+8/.test(a.dmg)) };
        const d = mk(ed, 9); actRun(d, "Rage"); pcRecompute(d);
        out["free" + ed] = d.attacks.some(a => /\+8/.test(a.dmg));
      }
      const b = mk("2014", 17), atk = b.attacks.find(a => a.name === "Greataxe");
      const origRoll = window.rollDice, logs = [];
      const orig = rollLog; window.rollLog = (c, e) => { logs.push(e.note); };
      const total = rollDamage(b, "Greataxe", atk, true);
      window.rollLog = orig;
      out.brutal17 = logs[0];
      const lo = mk("2014", 5), l2 = []; window.rollLog = (c, e) => { l2.push(e.note); }; rollDamage(lo, "Greataxe", lo.attacks.find(a => a.name === "Greataxe"), true); window.rollLog = orig;
      out.brutal5 = l2[0];
      out.feat13 = mk("2014", 13).feats.map(f => f.f).filter(f => /Brutal Critical/.test(f));
      const t24 = mk("2024", 11); out.rel24 = featDesc("Relentless Rage", t24); out.feral24 = featDesc("Feral Instinct", t24);
      const names = (sub, lv, ed = "2014") => pcAbilities(pcEnsure(generateCharacter({ ed, cls:"Barbarian", level:lv, seed:"bqa", race:"Human", bg:"Soldier", subclass:sub }))).map(a => a.name);
      out.zealot = names("Path of the Zealot", 14); out.ancestral = names("Path of the Ancestral Guardian", 14); out.totem = names("Path of the Totem Warrior", 10);
      const ds = mk("2014", 5); out.ds14 = rollState(ds, "save", "dex", {}).adv.includes("Danger Sense");
      ds.conds = { blinded: true }; out.ds14blind = rollState(ds, "save", "dex", {}).adv.includes("Danger Sense");
      const fz = mk("2014", 8, "Path of the Berserker"); out.frenzyNoRage = actRun(fz, "Frenzy"); actRun(fz, "Rage"); actRun(fz, "Frenzy"); actRun(fz, "Rage");
      out.frenzyEnd = { active: Object.keys(fz.active || {}), exh: fz.exh };
      return out;
    });
    for (const ed of ["2014", "2024"]) {
      assert.equal(r["free" + ed], true, ed + " Rage adds damage without armor");
      assert.equal(r["plate" + ed].rageAtk, false, ed + " heavy armor gives no Rage damage");
    }
    assert.match(r.plate2024.msg, /can't enter a Rage/i); assert.equal(r.plate2024.active, false);
    assert.match(r.plate2014.msg, /heavy armor blocks/i);
    assert.match(r.brutal17, /Brutal Critical/); assert.doesNotMatch(r.brutal5, /Brutal Critical/);
    assert.deepEqual(r.feat13, ["Brutal Critical", "Brutal Critical (2 dice)"]);
    assert.match(r.rel24, /twice your Barbarian level/); assert.match(r.feral24, /Advantage on Initiative/);
    for (const n of ["Divine Fury", "Fanatical Focus", "Rage beyond Death"]) assert.ok(r.zealot.includes(n), n);
    for (const n of ["Ancestral Protectors", "Spirit Shield", "Vengeful Ancestors"]) assert.ok(r.ancestral.includes(n), n);
    for (const n of ["Spirit Seeker", "Spirit Walker"]) assert.ok(r.totem.includes(n), n);
    assert.equal(r.ds14, true); assert.equal(r.ds14blind, false);
    assert.match(r.frenzyNoRage, /raging/); assert.deepEqual(r.frenzyEnd, { active: [], exh: 1 });
    assert.deepEqual(errors, []);
    console.log("PASS Barbarian QA fixes");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

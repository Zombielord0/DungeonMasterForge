/* Sorcerer QA sweep (2026-12-17): checks fixed during the Sorcerer passes. Run after npm run build. */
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
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof actRun === "function" && typeof rosterCur === "function");

    const r = await page.evaluate(() => {
      const left = (c, k) => { const x = pcResources(c).find(y => y.key === k); return x ? resLeft(c, x) : null; };
      const mk = (ed, level, subclass) => { const c = pcEnsure(generateCharacter({ seed:"sq", ed, cls:"Sorcerer", level, race:"Human", bg:"Sage", subclass })); PCS.roster = [c]; currentPC = null; RC.id = c.id; c.used = c.used || {}; return c; };
      const out = {};
      // 2014 Sorcerous Restoration: +4 Sorcery Points on every short rest at Sorcerer 20 (not before)
      let c = mk("2014", 20, "Draconic Bloodline"); c.used.sorc = 12; ACTX.c = c; ACTX.log = []; shortRestFinish();
      out.restored2014 = left(c, "sorc");
      c.used.sorc = 2; ACTX.c = c; ACTX.log = []; shortRestFinish(); out.cappedAtMax = left(c, "sorc");
      out.listed2014 = pcAbilities(c).some(a => a.name === "Sorcerous Restoration");
      c = mk("2014", 19, "Draconic Bloodline"); c.used.sorc = 12; ACTX.c = c; ACTX.log = []; shortRestFinish(); out.noRestore19 = left(c, "sorc");
      // 2024 keeps its once-per-long-rest, half-level rule
      c = mk("2024", 20, "Draconic Sorcery"); c.used.sorc = 15; out.restored2024 = sorcerousRestoration(c); out.second2024 = sorcerousRestoration(c);
      // Clockwork Soul (2014 book subclass) tracks its Clockwork Cavalcade use
      c = mk("2014", 18, "Clockwork Soul"); out.cavalcade2014 = left(c, "sub:clockwork-cavalcade");
      // Metamagic: readable use message and an option description in the picker
      c = mk("2014", 20, "Draconic Bloodline"); c.choices = { Metamagic: ["twinned", "quickened"] };
      out.twinMsg = actRun(c, "Metamagic", "twinned:3"); out.quickMsg = actRun(c, "Metamagic", "quickened");
      out.blurbs = ["2014", "2024"].every(ed => CHOICES.Metamagic.opts({ ...c, ed }).every(o => o[2] && o[2].length > 20));
      return out;
    });
    assert.equal(r.restored2014, 12, "2014 short rest restores 4 Sorcery Points at level 20");
    assert.equal(r.cappedAtMax, 20, "restoration stops at the maximum");
    assert.ok(r.listed2014, "2014 level 20 lists Sorcerous Restoration");
    assert.equal(r.noRestore19, 7, "no restoration before level 20 in 2014");
    assert.equal(r.restored2024, 10);
    assert.equal(r.second2024, 0);
    assert.equal(r.cavalcade2014, 1);
    assert.match(r.twinMsg, /Twinned Spell \(level 3 spell\); 3 Sorcery Points spent/);
    assert.match(r.quickMsg, /Quickened Spell; 2 Sorcery Points spent/);
    assert.ok(r.blurbs, "every Metamagic option has a description");
    console.log("PASS Sorcerer pass 1: Sorcerous Restoration (2014), Cavalcade counter, Metamagic text");
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

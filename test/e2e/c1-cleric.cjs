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
      return out;
    });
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
    assert.deepEqual(errors, []);
    console.log("PASS Cleric QA: War Domain proficiency by edition, Avatar of Battle resistance, 2014 Life Domain healing, Divination list");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

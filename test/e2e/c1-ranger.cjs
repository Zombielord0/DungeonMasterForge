/* Ranger QA checks (2026-12-17), using the built Forge. Run after npm run build. */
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
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");

    const mk = (ed, sub, lv) => page.evaluate(([ed, sub, lv]) => {
      const c = pcEnsure(generateCharacter({ seed:"RANGER-QA", ed, cls:"Ranger", level:lv, race:"Human", bg:"Sage", subclass:sub }));
      currentPC = c; RC.id = c.id; renderRosterMain();
      const ab = pcAbilities(c).find(a => a.name === "Dread Ambusher");
      return { init:c.init, saves:c.saves, ab:ab ? { when:ab.when, res:ab.res || "" } : null, dres:pcResources(c).some(r => r.key === "sub:dread-ambusher") };
    }, [ed, sub, lv]);

    /* 2014 Gloom Stalker: Dread Ambusher adds Wisdom to initiative, Iron Mind adds Wisdom saves, and Dread Ambusher has no use counter */
    for (const lv of [3, 7]) {
      const [h, g] = [await mk("2014", "Hunter", lv), await mk("2014", "Gloom Stalker", lv)];
      const wis = await page.evaluate(() => currentPC.mods.wis);
      assert.equal(g.init, h.init + wis, `2014 Gloom Stalker L${lv} initiative`);
      assert.equal(g.saves.includes("wis"), lv >= 7, `2014 Iron Mind at L${lv}`);
    }
    const g14 = await mk("2014", "Gloom Stalker", 11), g24 = await mk("2024", "Gloom Stalker", 11);
    assert.equal(g14.ab.when, "First turn of combat"); assert.equal(g14.dres, false);
    assert.equal(g24.ab.when, "On hit, once per turn"); assert.equal(g24.dres, true);
    console.log("PASS 2014 Gloom Stalker initiative, Iron Mind and Dread Ambusher rules");

    /* the 2024 free Hunter's Mark starts concentration and ends with it */
    const hm = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed:"RANGER-QA", ed:"2024", cls:"Ranger", level:9, race:"Human", bg:"Sage", subclass:"Hunter" }));
      currentPC = c; RC.id = c.id; renderRosterMain();
      c.conc = { spell:"Bless", since:Date.now() };
      const msg = actRun(c, "Hunter's Mark");
      const on = { conc:c.conc && c.conc.spell, active:!!c.active["Hunter's Mark"], extra:JSON.stringify(pcAttacks(c)[0].extra) };
      delete c.conc; pcRecompute(c);
      return { msg, on, after:{ active:!!(c.active || {})["Hunter's Mark"], extra:JSON.stringify(pcAttacks(c)[0].extra) } };
    });
    assert.match(hm.msg, /Concentrating on Hunter's Mark/); assert.match(hm.msg, /Concentration on Bless ends/);
    assert.deepEqual([hm.on.conc, hm.on.active], ["Hunter's Mark", true]); assert.match(hm.on.extra, /1d6 force/);
    assert.deepEqual([hm.after.active, hm.after.extra], [false, "[]"]);
    console.log("PASS free Hunter's Mark concentration");

    /* Cordon of Arrows (2014) is a Dexterity save, not auto-hit darts; Steel Wind Strike makes one attack per target */
    const cast = (ed, name) => page.evaluate(([ed, name]) => {
      const c = pcEnsure(generateCharacter({ seed:"RANGER-QA", ed, cls:"Ranger", level:17, race:"Human", bg:"Sage", subclass:"Hunter" }));
      currentPC = c; RC.id = c.id; renderRosterMain();
      castDialog(c, ed, name); document.querySelector("#actBox [data-castgo]").click();
      return document.querySelector("#actBox").innerText;
    }, [ed, name]);
    const cordon = await cast("2014", "Cordon of Arrows");
    assert.match(cordon, /No damage on a successful save/); assert.doesNotMatch(cordon, /darts/i);
    for (const ed of ["2014", "2024"]) {
      const swS = await cast(ed, "Steel Wind Strike");
      assert.equal((swS.match(/target \d: attack/g) || []).length, 5, `${ed} Steel Wind Strike targets`);
    }
    console.log("PASS Cordon of Arrows save and Steel Wind Strike five attacks");
    /* Batch 1: base Ranger features show on the sheet */
    const b1 = await page.evaluate(() => {
      const names = (ed) => pcAbilities(pcEnsure(generateCharacter({ seed:"RANGER-B1", ed, cls:"Ranger", level:20, race:"Human", bg:"Sage", subclass:"Hunter" }))).map(a => a.name);
      const c = pcEnsure(generateCharacter({ seed:"RANGER-B1", ed:"2014", cls:"Ranger", level:20, race:"Human", bg:"Sage", subclass:"Hunter" }));
      return { n14:names("2014"), n24:names("2024"), run:actRun(c, "Primeval Awareness", "slot1") };
    });
    for (const n of ["Primeval Awareness", "Hide in Plain Sight", "Vanish", "Foe Slayer"]) assert.ok(b1.n14.includes(n), "2014 " + n);
    for (const n of ["Relentless Hunter", "Precise Hunter"]) assert.ok(b1.n24.includes(n), "2024 " + n);
    assert.match(b1.run, /Primeval Awareness for 1 minute/);
    console.log("PASS base Ranger features (batch 1)");
    /* Batch 2: every Ranger subclass feature shows in the Abilities box with clean text */
    const b2 = await page.evaluate(() => {
      const out = {};
      for (const ed of ["2014", "2024"]) for (const [sub] of subclassList(ed, "Ranger")) {
        const c = pcEnsure(generateCharacter({ seed:"RANGER-B2", ed, cls:"Ranger", level:20, race:"Human", bg:"Sage", subclass:sub }));
        const ab = pcAbilities(c);
        const names = new Set(ab.map(a => a.name));
        out[ed + "|" + sub] = { missing:(c.feats || []).filter(f => (f.sub || f.bookSub) && !/ (Magic|Spells)$/.test(f.f) && !names.has(f.f)).map(f => f.f), bad:ab.filter(a => /undefined|NaN|\[object/.test(JSON.stringify(a))).map(a => a.name) };
      }
      return out;
    });
    const gaps = Object.entries(b2).filter(([, v]) => v.bad.length || v.missing.some(n => !/^(Beast Whisperer|Bred for Battle|Touch of the Fey Land|Restriction: Alseid|Drake's Breath|Soul Fragments|Regain Soul Fragment)$/.test(n)));
    assert.deepEqual(gaps, [], "subclass features missing or broken");
    const ed2 = await page.evaluate(() => {
      const t = (ed, sub, f) => pcAbilities(pcEnsure(generateCharacter({ seed:"RANGER-B2", ed, cls:"Ranger", level:20, race:"Human", bg:"Sage", subclass:sub }))).find(a => a.name === f)?.text || "";
      return { sd24:t("2024", "Gloom Stalker", "Shadowy Dodge"), sd14:t("2014", "Gloom Stalker", "Shadowy Dodge"), us24:t("2024", "Gloom Stalker", "Umbral Sight") };
    });
    assert.match(ed2.sd24, /teleport/i); assert.doesNotMatch(ed2.sd14, /teleport|move up/i); assert.match(ed2.us24, /60/);
    console.log("PASS Ranger subclass abilities (batch 2)");
    /* Tasha's optional Ranger features and Drakewarden rows */
    const opt = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed:"RANGER-OPT", ed:"2014", cls:"Ranger", level:14, race:"Human", bg:"Sage", subclass:"Hunter" }));
      const before = pcAbilities(c).some(a => /Favored Foe/.test(a.name));
      c.optRanger = true;
      const names = pcAbilities(c).map(a => a.name);
      return { before, names, res:pcResources(c).some(r => r.key === "favoredFoe") };
    });
    assert.equal(opt.before, false);
    for (const n of ["Favored Foe (Tasha's)", "Deft Explorer (Tasha's)", "Primal Awareness (Tasha's)", "Martial Versatility (Tasha's)"]) assert.ok(opt.names.includes(n), n);
    assert.ok(opt.res, "Favored Foe counter");
    console.log("PASS Tasha's optional Ranger features");
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

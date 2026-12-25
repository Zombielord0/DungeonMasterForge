// npm run test:feat-prereqs: Tome of Heroes feats whose prerequisite is printed in words are enforced (QA 2026-12-20):
// Boundless Reserves, Sorcerous Vigor, Floriographer, Part of the Pack and Giant Foe.
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const root = path.join(__dirname, "../../public");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    try {
      const body = await readFile(file);
      const type = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html" }[path.extname(file)];
      if (type) res.setHeader("Content-Type", type);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await page.waitForFunction(() => typeof featBlock === "function" && typeof generateCharacter === "function");
    const r = await page.evaluate(() => {
      const out = {};
      for (const ed of ["2014", "2024"]) {
        const mk = o => { const c = generateCharacter({ seed: "t", level: 8, ed, sub: "none", bg: "Soldier", ...o }); pcEnsure(c); return c; };
        const block = (c, name) => featBlock(featList(ed).find(F => F[0] === name), c, c.scores, 8);
        const monk = mk({ cls: "Monk", race: "Human", base: { str: 8, dex: 15, con: 12, int: 8, wis: 15, cha: 8 } });
        const weakMonk = mk({ cls: "Monk", race: "Human", base: { str: 8, dex: 15, con: 12, int: 8, wis: 10, cha: 8 } });
        const fighter = mk({ cls: "Fighter", subclass: "Champion", race: "Human", base: { str: 15, dex: 8, con: 12, int: 8, wis: 8, cha: 8 } });
        const sorc = mk({ cls: "Sorcerer", race: "Human", base: { str: 8, dex: 8, con: 12, int: 8, wis: 8, cha: 15 } });
        const halfling = mk({ cls: "Fighter", race: "Halfling", sub: "Lightfoot" });
        out[ed] = {
          monkOk: block(monk, "Boundless Reserves"), weakMonk: block(weakMonk, "Boundless Reserves"), fighterKi: block(fighter, "Boundless Reserves"),
          sorcOk: block(sorc, "Sorcerous Vigor"), fighterSv: block(fighter, "Sorcerous Vigor"),
          floNo: block(mk({ cls: "Fighter", race: "Human", bg: "Soldier", skills: [] }), "Floriographer") && block(fighter, "Floriographer"), floYes: block(mk({ cls: "Wizard", race: "Human", bg: "Sage" }), "Floriographer"),
          harrierNo: block(fighter, "Harrier"), harrierYes: block(Object.assign(mk({ cls: "Wizard", race: "Human" }), { prepared: ["Misty Step"] }), "Harrier"), rimeNo: block(fighter, "Rimecaster"), rimeYes: block(sorc, "Rimecaster"),
          packNo: block(fighter, "Part of the Pack"), giantNo: block(fighter, "Giant Foe"), giantYes: block(halfling, "Giant Foe"),
        };
      }
      return out;
    });
    for (const ed of ["2014", "2024"]) {
      const o = r[ed];
      assert.equal(o.monkOk, "", `${ed}: a Wisdom 15 Monk may take Boundless Reserves`);
      assert.match(o.weakMonk, /Requires/, `${ed}: Wisdom 10 Monk is blocked`);
      assert.match(o.fighterKi, /Requires/, `${ed}: no Ki, blocked`);
      assert.equal(o.sorcOk, "", `${ed}: Charisma 15 Sorcerer may take Sorcerous Vigor`);
      assert.match(o.fighterSv, /Requires/, `${ed}: no Sorcery Points, blocked`);
      assert.equal(o.floYes, "", `${ed}: a Sage Wizard (Arcana) may take Floriographer`);
      assert.match(o.harrierNo, /Requires/, `${ed}: no misty step, blocked`);
      assert.equal(o.harrierYes, "", `${ed}: misty step caster may take Harrier`);
      assert.match(o.rimeNo, /Requires/, `${ed}: non-caster blocked from Rimecaster`);
      assert.equal(o.rimeYes, "", `${ed}: a caster may take Rimecaster`);
      assert.match(o.packNo, /Requires/, `${ed}: no Animal Handling, blocked`);
      assert.match(o.giantNo, /Requires/, `${ed}: Medium race blocked from Giant Foe`);
      assert.equal(o.giantYes, "", `${ed}: a Halfling may take Giant Foe`);
    }
    /* 2014 Dual Wielder: +1 AC with two melee weapons in hand, none with a shield or one weapon */
    const ac = await page.evaluate(() => {
      const mk = feat => { const c = generateCharacter({ seed: "d", level: 4, cls: "Fighter", ed: "2014", race: "Human", sub: "none", bg: "Soldier", asiPicks: feat ? { 4: { feat: "Dual Wielder", str: 1 } } : { 4: { str: 1 } } }); pcEnsure(c); pcInvUpgrade(c); c.inv.forEach(i => { if (i.n === "Shield") i.eq = false; }); const l = c.inv.find(i => i.n === "Longsword"); c.inv.push({ ...l, id: "second-sword" }); pcRecompute(c); return pcAC(c).ac; };
      const one = (() => { const c = generateCharacter({ seed: "d", level: 4, cls: "Fighter", ed: "2014", race: "Human", sub: "none", bg: "Soldier", asiPicks: { 4: { feat: "Dual Wielder", str: 1 } } }); pcEnsure(c); pcInvUpgrade(c); c.inv.forEach(i => { if (i.n === "Shield") i.eq = false; }); pcRecompute(c); return pcAC(c).ac; })();
      return { without: mk(false), withFeat: mk(true), one };
    });
    assert.equal(ac.withFeat, ac.without + 1, "Dual Wielder adds 1 AC with two melee weapons");
    assert.equal(ac.one, ac.without, "one weapon: no bonus");
    assert.deepEqual(errors, []);
    console.log("feat-prereqs: ok");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

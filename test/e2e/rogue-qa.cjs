/* Rogue QA checks (Rogue QA passes, 2026-12-17), using the built Forge. Run after npm run build. */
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
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof rosterCur === "function" && typeof generateCharacter === "function");

    const r = await page.evaluate(() => {
      const make = (ed, lv, sub) => pcEnsure(generateCharacter({seed:"rogue-qa"+ed+lv+sub, ed, cls:"Rogue", level:lv, race:"Human", bg:"Criminal", subclass:sub}));
      const out = {empty:[], sneak:[], steady:{}, stroke:{}, poison:{}};
      for (const lv of [3,5,11,14]) {
        const c = make("2024", lv, "Thief");
        for (const f of c.feats) if (["Steady Aim","Cunning Strike","Improved Cunning Strike","Devious Strikes"].includes(f.f) && !(featDesc(f.f, c, f) || "").trim()) out.empty.push(lv+":"+f.f);
      }
      for (const lv of [1,2,3,4,5,9,10,11,19,20]) for (const ed of ["2014","2024"]) {
        const c = make(ed, lv, lv >= 3 ? "Thief" : undefined);
        if (!(c.extras || []).includes("Sneak Attack " + Math.ceil(lv/2) + "d6")) out.sneak.push(ed+lv);
      }
      out.steady.new = pcAbilities(make("2024", 3, "Thief")).some(a => a.name === "Steady Aim");
      out.steady.old = pcAbilities(make("2014", 3, "Thief")).some(a => a.name === "Steady Aim");
      out.stroke.revised = featDesc("Slippery Mind", make("2024", 15, "Thief"), {f:"Slippery Mind"});
      out.stroke.card24 = pcAbilities(make("2024", 20, "Thief")).find(a => a.name === "Stroke of Luck").text || "";
      out.stroke.card14 = pcAbilities(make("2014", 20, "Thief")).find(a => a.name === "Stroke of Luck").text || "";
      const hasPoison = c => cunningStrikeOptions(c).some(o => /Poison/.test(o[1]));
      out.poison.assassin24 = hasPoison(make("2024", 9, "Assassin"));
      out.poison.thief24 = hasPoison(make("2024", 9, "Thief"));
      const mc = pcEnsure(generateCharacter({seed:"rogue-mc", ed:"2024", cls:"Wizard", level:5, race:"Human", bg:"Sage", subclass:"Evoker", multi:[{cls:"Rogue", lv:7, subclass:"Thief"}], method:"array", bonus:"fixed"}));
      out.mcSneak = mc.extras;
      return out;
    });
    assert.ok(r.mcSneak.includes("Sneak Attack 4d6"), "Rogue as an added class shows its Sneak Attack dice");
    assert.deepEqual(r.empty, [], "2024 Rogue features have text in Features & Traits");
    assert.deepEqual(r.sneak, [], "Sneak Attack dice are half the Rogue level, rounded up");
    assert.equal(r.steady.new, true, "2024 Rogue has a Steady Aim card");
    assert.equal(r.steady.old, false, "2014 Rogue has no Steady Aim");
    assert.match(r.stroke.revised, /Wisdom and Charisma/);
    assert.match(r.stroke.card24, /D20 Test/);
    assert.match(r.stroke.card14, /missed attack into a hit/);
    assert.equal(r.poison.assassin24, true, "2024 Assassin's Tools grants the Poisoner's Kit Cunning Strike needs");
    assert.equal(r.poison.thief24, false, "a Thief without a kit has no Poison option");
    assert.deepEqual(errors, []);
    console.log("PASS Rogue QA: feature text, Steady Aim, Stroke of Luck wording, Assassin's Poisoner's Kit");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

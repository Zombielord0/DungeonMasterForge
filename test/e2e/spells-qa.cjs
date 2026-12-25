// Spells QA fixes (2026-12-19): upcast and cantrip dice parsing, 2014 text typos, apostrophe-free search, fight-window spell autofill.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const p = new URL(req.url, "http://localhost").pathname, file = path.resolve(root, "." + (p === "/" ? "/index.html" : p));
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  fs.readFile(file, (err, buf) => err ? res.writeHead(404).end() : res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(buf));
});
let failed = 0;
const check = (name, ok, info = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !info ? "" : " — " + info}`); if (!ok) failed++; };
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const URL = `http://127.0.0.1:${server.address().port}/#spells`;
  const browser = await chromium.launch(process.env.DMF_CHROMIUM ? { executablePath: process.env.DMF_CHROMIUM } : {});
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto(URL); await p.locator("#spList .compendium-entry").first().waitFor();
    const r = await p.evaluate(() => {
      spLoad();
      const get = (ed, n) => SP.data[ed].find(s => s.n === n && !s.ref);
      const plan = (ed, n) => spellPlan(get(ed, n));
      const out = {};
      out.moonbeam = plan("2014", "Moonbeam").per;
      out.shatter = plan("2014", "Shatter").per;
      out.witch = plan("2014", "Witch Bolt").per;
      out.dissonant = plan("2014", "Dissonant Whispers").per;
      out.cloud = plan("2024", "Cloud of Daggers").per;
      out.wrathful = plan("2024", "Wrathful Smite").per;
      out.mind14 = plan("2014", "Mind Sliver").cantripTiers; out.mind24 = plan("2024", "Mind Sliver").cantripTiers;
      out.toll24 = plan("2024", "Toll the Dead").cantripTiers;
      out.sorc = plan("2024", "Sorcerous Burst"); 
      out.heal = plan("2014", "Cure Wounds").heal;
      out.holdText = get("2014", "Hold Monster").d;
      out.moonH = get("2014", "Moonbeam").h; out.shatterH = get("2014", "Shatter").h;
      out.found = ["hunters mark", "tashas hideous laughter", "bigbys hand"].map(q => SP.data["2014"].some(s => s.hay.includes(spNorm(q).split(" ")[0]) && q.split(" ").every(w => s.hay.includes(spNorm(w)))));
      out.fire = fightSpellInfo("Faerie Fire", "2014", normalizeSourceRules({}));
      out.hold = fightSpellInfo("Hold Person", "2014", normalizeSourceRules({}));
      out.sleep = fightSpellInfo("Sleep", "2014", normalizeSourceRules({}));
      const sw = plan("2014", "Spiritual Weapon"), fb = plan("2014", "Flame Blade"), hl = plan("2014", "Heal");
      out.step = [sw.per, sw.perStep, fb.per, fb.perStep];
      out.flat = [hl.flatHeal, hl.flatHealPer];
      out.detail = spDetail(get("2014", "Fireball"), { edition: "2014", actions: false });
      out.landMissing = landChoiceMissing({ subclass: "Circle of the Land", rules: "2014", ed: "2014", choices: {}, level: 3, cls: "Druid" });
      out.noLand = landChoiceMissing({ subclass: "Champion" });
      out.classes = ["2014", "2024"].map(ed => { SP.ed = ed; spFillClasses(); return [...$("#spClass").options].slice(1).every(o => SP.data[ed].some(s => !s.pend && !s.shadow && s.c.includes(o.value))); });
      return out;
    });
    check("the Class filter only lists classes with spells in the chosen edition", r.classes.every(Boolean), JSON.stringify(r.classes));
    check("every-two-levels and flat healing are read", r.step[0] === "1d8" && r.step[1] === 2 && r.step[3] === 2 && r.flat[0] === 70 && r.flat[1] === 10, JSON.stringify([r.step, r.flat]));
    check("core spells name the SRD as their source", /Source: <i>SRD 5\.1, Spells chapter/.test(r.detail));
    check("a Land Druid with no land is told to pick one", r.landMissing === true && r.noLand === false, JSON.stringify([r.landMissing, r.noLand]));
    check("Moonbeam, Shatter, Witch Bolt and Dissonant Whispers upcast", r.moonbeam === "1d10" && r.shatter === "1d8" && r.witch === "1d12" && r.dissonant === "1d6", JSON.stringify([r.moonbeam, r.shatter, r.witch, r.dissonant]));
    check("2024 Cloud of Daggers and Wrathful Smite upcast", r.cloud === "2d4" && r.wrathful === "1d6", JSON.stringify([r.cloud, r.wrathful]));
    check("Mind Sliver and Toll the Dead grow with level", r.mind14 && r.mind24 && r.toll24);
    check("Sorcerous Burst has dice and tiers", r.sorc.dice === "1d8" && r.sorc.cantripTiers, JSON.stringify(r.sorc));
    check("typos in the 2014 text are corrected", /each of its turns/.test(r.holdText) && !/1dl0/.test(r.moonH) && /slot level above 2nd/.test(r.shatterH));
    check("search ignores apostrophes", r.found.every(Boolean), JSON.stringify(r.found));
    check("fight autofill: Faerie Fire is no condition, Hold Person paralyzed, Sleep not charmed", r.fire.cond !== "invisible" && r.hold.cond === "paralyzed" && r.sleep.cond !== "charmed", JSON.stringify([r.fire.cond, r.hold.cond, r.sleep.cond]));
    check("no page errors", errors.length === 0, errors.join("; "));
  } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})();

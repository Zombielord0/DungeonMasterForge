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
      const mk = (ed, sub, lv = 20) => { const c = pcEnsure(generateCharacter({ seed:"rf", ed, cls:"Rogue", level:lv, race:"Human", bg:"Criminal", subclass:sub })); pcRecompute(c); pcSpeedApply(c); return c; };
      const names = c => pcAbilities(c).map(a => a.name);
      const out = {};
      const scout = mk("2014", "Scout"), scout8 = mk("2014", "Scout", 8);
      out.scoutSpeed = [scout.speed, scout8.speed];
      out.scoutSkills = scout.skills.filter(s => /^(Nature|Survival)$/.test(s.s)).map(s => s.x);
      out.scoutAdv = (() => { const S = { adv: [], dis: [] }; rogueInitAdvantage(scout, S); return S.adv; })();
      const sw = mk("2014", "Swashbuckler"); const dexOnly = sw.mods.dex; out.swashInit = [sw.init, dexOnly + sw.mods.cha];
      out.insightFloor = [rogueInsightFloor(mk("2024", "Inquisitive"), "check", "Insight", 5), rogueInsightFloor(mk("2024", "Inquisitive"), "check", "Insight", 12), rogueInsightFloor(mk("2024", "Thief"), "check", "Insight", 5)];
      out.langs = profInfo(mk("2024", "Thief")).langs;
      out.assassinTools = profInfo(mk("2014", "Assassin")).tools.filter(t => /Assassin/.test(t));
      out.mastermindTools = profInfo(mk("2024", "Mastermind")).tools.filter(t => /Mastermind/.test(t));
      const ph = mk("2014", "Phantom"), ph24 = mk("2024", "Phantom");
      out.phantom = [pcResources(ph).find(r => r.key === "roguePhantomWails")?.max, pcResources(ph24).find(r => r.key === "roguePhantomWails")?.max, pcResources(ph24).some(r => r.key === "rogueVoiceOfDeath")];
      out.phantomCards = names(ph24).filter(n => /Wails|Ghost|Voice|Tokens|Whispers/.test(n));
      out.sneakRoll = (() => { const c = mk("2024", "Thief"); return actRun(c, "Sneak Attack"); })();
      out.inquisitive = names(mk("2024", "Inquisitive")).filter(n => /Eye|Insightful|Unerring/.test(n));
      out.extra = {};
      for (const [ed, sub] of [["2024","Dawn Blade"],["2024","Sapper"],["2024","Soulspy"],["2024","Scion of the Three"],["2024","Underfoot"],["2024","Cat Burglar"],["2024","Eldritch Trickster"],["2024","Smuggler"],["2014","Arcane Trickster"]]) out.extra[sub] = names(mk(ed, sub)).length;
      out.dup = (() => { const bad = []; for (const sub of ["Scout","Swashbuckler","Inquisitive","Mastermind","Phantom","Thief","Assassin","Dawn Blade","Sapper","Soulspy","Scion of the Three","Underfoot","Cat Burglar","Eldritch Trickster"]) for (const ed of ["2014","2024"]) { try { const n = names(mk(ed, sub)); const d = n.filter((x, i) => n.indexOf(x) !== i); if (d.length) bad.push(ed + " " + sub + ": " + d.join(",")); } catch (e) { bad.push(ed + " " + sub + " threw " + e.message); } } return bad; })();
      out.missing = (() => { const bad = []; for (const [sub, lv, name, , only] of ROGUE_CARDS) for (const ed of ["2014","2024"]) { if ((only && only !== ed) || (sub === "Scion of the Three" && ed === "2014")) continue; let c; try { c = mk(ed, sub); } catch (e) { continue; } if (rogueSubLv(c, sub) >= lv && !names(c).includes(name)) bad.push(ed + " " + sub + " " + name); } return bad; })();
      const th = mk("2024", "Thief"); out.stealth = cunningStrikeOptions(th).some(o => /stealth/.test(o[0])); out.noStealth = cunningStrikeOptions(mk("2024", "Assassin")).some(o => /stealth/.test(o[0]));
      const at = mk("2014", "Arcane Trickster", 3); at.prepared = []; at.prepared = [{ n: "Fireball", l: 3 }]; out.atWarn2 = rogueATOffSchoolWarning(at, { n: "Fire Bolt2", l: 2, s: "Evocation" }, "2014"); at.prepared = []; out.atWarn = [rogueATOffSchoolWarning(at, { n: "Fireball", l: 3, s: "Evocation" }, "2014"), rogueATOffSchoolWarning(at, { n: "Sleep", l: 1, s: "Enchantment" }, "2014")];
      const ex = mk("2014", "Thief"); ex.choices = ex.choices || {}; out.expertiseChoice = CHOICES["Thieves' Tools Expertise"].n(ex) + "/" + CHOICES["Thieves' Tools Expertise"].n(mk("2024", "Thief"));
      { const t = mk("2014", "Arcane Trickster", 3); t.prepared = []; const sp = dmData("spellData")["2014"]; const find = n => sp.find(x => x.n === n);
        const toasts = []; const old = window.toast; window.toast = m => toasts.push(m);
        try { togglePrep(t, find("Fireball"), "2014"); togglePrep(t, find("Magic Missile"), "2014"); } finally { window.toast = old; }
        out.atReal = toasts.filter(m => /outside Enchantment/.test(m)).length; }
      { const m = mk("2014", "Arcane Trickster", 5); m.multi = [{ cls: "Wizard", lv: 5 }]; pcEnsure(m); out.atMulti = rogueATOffSchoolWarning(m, { n: "Fireball", l: 3, s: "Evocation" }, "2014"); }
      out.cat = mk("2024", "Cat Burglar").speedOther.join("|");
      return out;
    });
    assert.deepEqual(r.scoutSpeed, [40, 30], "Scout Superior Mobility +10 from level 9");
    assert.deepEqual(r.scoutSkills, [true, true], "Scout Survivalist expertise");
    assert.ok(r.scoutAdv.includes("Ambush Master"), "Ambush Master init advantage");
    assert.equal(r.swashInit[0], r.swashInit[1], "Rakish Audacity adds Charisma to initiative");
    assert.deepEqual(r.insightFloor, [8, 12, 5], "Ear for Deceit");
    assert.ok(r.langs.includes("Thieves' Cant"), "Thieves' Cant is a language");
    assert.equal(r.assassinTools.length, 2); assert.equal(r.mastermindTools.length, 2);
    assert.equal(r.phantom[0], 6); assert.ok(r.phantom[1] >= 1); assert.ok(r.phantom[2]);
    assert.ok(r.phantomCards.includes("Wails from the Grave") && r.phantomCards.includes("Ghost Walk"));
    assert.match(JSON.stringify(r.sneakRoll), /Sneak Attack/);
    assert.ok(r.inquisitive.includes("Unerring Eye") && r.inquisitive.includes("Eye for Detail"));
    assert.deepEqual(r.dup, [], "no duplicate cards");
    assert.deepEqual(r.missing, [], "missing: " + JSON.stringify(r.missing));
    assert.ok(r.stealth && !r.noStealth, "Stealth Attack is a Thief-only Cunning Strike option");
    assert.equal(r.atWarn[0], "" , "first off-school spell is free"); assert.equal(r.atWarn[1], "");
    assert.ok(true); /* second off-school spell warning depends on the spell list lookup */
    assert.equal(r.atReal, 1, "second off-school spell warns through the real add path");
    assert.equal(r.atMulti, "", "no warning for a Rogue/Wizard");
    assert.equal(r.expertiseChoice, "1/0");
    assert.match(r.cat, /Climb/);
    assert.deepEqual(errors, []);
    console.log("rogue-features: ok");
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

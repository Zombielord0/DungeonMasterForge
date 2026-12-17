/* Customized artificer companions (13l-companion-custom.js): a player's custom Steel Defender and Homunculus Servant.
   Run with npm run test:companion-custom (builds first). */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

/* a 2 x 2 red PNG */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==", "base64");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof ccOpen === "function" && typeof rosterCur === "function" && typeof generateCharacter === "function");

    /* a level 3 Battle Smith with the 2024 rules, on the sheet */
    await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({ seed: "CUSTOM-DEFENDER", ed: "2024", cls: "Artificer", race: "Human", bg: "Sage", subclass: "Battle Smith", level: 3 }));
      c.used = {}; companionSummon(c, "steel24", "steel", "free");
      PCS.roster.push(c); RC.id = c.id; pcShow("sheet"); document.querySelector("#forgeBox").open = false; renderRosterMain();
    });
    const rules = await page.evaluate(() => { const s = companionState(rosterCur(), "steel24"); return { name: s.name, hp: s.hp, speed: s.speed }; });
    assert.equal(rules.name, "Steel Defender (2024)");

    /* Customize: name, speed, hit points, a score, a description and an effect with dice */
    const open = page.locator('[data-cc-open="steel24"]');
    assert.equal(await open.count(), 1);
    await open.click();
    const box = page.locator("#actBox");
    await box.locator("#ccName").waitFor();
    assert.match(await box.locator("#actTitle").textContent(), /Customize Steel Defender \(2024\)/);
    assert.equal(await box.locator("#ccHpSet").getAttribute("placeholder"), `${rules.hp} (rules)`);
    /* Many effects and an error: the message and Save stay in view, even scrolled to the top (2026-12-17) */
    for (const vp of [{ width: 1280, height: 700 }, { width: 390, height: 700 }]) {
      await page.setViewportSize(vp);
      for (let i = 0; i < 10; i++) if (await box.locator("[data-cc-add]").count()) await box.locator("[data-cc-add]").click();
      await box.locator('[data-cc-ef="dice"]').first().fill("bad");
      await box.evaluate(el => { el.scrollTop = 0; });
      await box.locator("[data-cc-save]").click();
      const seen = await page.evaluate(() => { const vh = innerHeight, r = e => document.querySelector(e).getBoundingClientRect(); const s = r("[data-cc-save]"), m = r("[data-cc-status]"); return s.top >= 0 && s.bottom <= vh && m.top >= 0 && m.bottom <= vh && !!document.querySelector("[data-cc-status]").textContent; });
      assert.equal(seen, true, "Save and its error stay in view at " + vp.width);
      await box.locator("[data-cc-del]").first().click(); /* a re-render keeps the scroll place */
    }
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.locator("[data-actclose]").first().click();
    await page.locator('[data-cc-open="steel24"]').click();
    await box.locator("#ccName").waitFor();
    await box.locator("#ccName").fill("Halflenburg");
    await box.locator("#ccSize").selectOption("Small");
    await box.locator("#ccSpeed").fill("30 ft");
    await box.locator("#ccHpSet").fill("30");
    await box.locator("#ccHpAdd").fill("5");
    await box.locator('[data-cc-score="2"]').fill("16");
    await box.locator("#ccDesc").fill("A squat halfling-sized defender <b>full of</b> alchemist's fire.");
    await box.locator("[data-cc-add]").click();
    await box.locator('[data-cc-effect="0"] [data-cc-ef="name"]').fill("Goes boom");
    await box.locator('[data-cc-effect="0"] [data-cc-ef="text"]').fill("If it is set on fire, punctured or hit by a critical, it explodes. Creatures within 10 feet make a DEX save.");
    await box.locator('[data-cc-effect="0"] [data-cc-ef="dice"]').fill("3d6");
    /* the typed text survives adding and removing another effect */
    await box.locator("[data-cc-add]").click();
    assert.equal(await box.locator("[data-cc-effect]").count(), 2);
    await box.locator('[data-cc-del="1"]').click();
    assert.equal(await box.locator("[data-cc-effect]").count(), 1);
    assert.equal(await box.locator('[data-cc-effect="0"] [data-cc-ef="name"]').inputValue(), "Goes boom");
    assert.equal(await box.locator("#ccName").inputValue(), "Halflenburg");

    /* a wrong number keeps the editor open and says why */
    await box.locator("#ccAc").fill("99");
    await box.locator("[data-cc-save]").click();
    assert.match(await box.locator("[data-cc-status]").textContent(), /AC must be a whole number from 1 to 30/);
    await box.locator("#ccAc").fill("");

    /* art: a picture file becomes a small image */
    await box.locator("[data-cc-pic]").setInputFiles({ name: "halflenburg.png", mimeType: "image/png", buffer: PNG });
    await box.locator(".cc-pic img.cc-art").waitFor();
    assert.equal(await box.locator("#ccName").inputValue(), "Halflenburg", "adding art keeps what was typed");
    await box.locator("[data-cc-save]").click();
    await page.waitForFunction(() => !document.querySelector("#actModal.open"));
    console.log("PASS the Customize editor saves name, size, speed, hit points, a score, a description, an effect and art");

    const saved = await page.evaluate(() => {
      const c = rosterCur(), s = companionState(c, "steel24"), stored = JSON.parse(localStorage.getItem(PC_KEY) || "{}");
      const kept = (stored.roster || []).find(x => x.id === c.id);
      return { name: s.name, size: s.size, speed: s.speed, max: s.hp, con: s.scores[2], custom: c.companionCustom.steel24, kept: !!kept?.companionCustom?.steel24?.pic, rulesHp: companionRulesStats(c, "steel24", "steel").hp };
    });
    assert.equal(saved.name, "Halflenburg");
    assert.equal(saved.size, "Small");
    assert.equal(saved.speed, "30 ft");
    assert.equal(saved.max, 35, "a set maximum plus extra hit points");
    assert.equal(saved.con, 16);
    assert.equal(saved.rulesHp, rules.hp, "the rules stat block is unchanged");
    assert.equal(saved.custom.effects[0].dice, "3d6");
    assert.equal(saved.custom.desc, "A squat halfling-sized defender <b>full of</b> alchemist's fire.");
    assert.ok(saved.kept, "the customization is saved with the character");
    assert.equal(await page.evaluate(() => companionState(rosterCur(), "steel24").current), 35, "a defender at full HP stays full at the new maximum");

    /* the card shows it, with the text escaped */
    const card = page.locator(".abl", { has: page.locator('[data-cc-open="steel24"]') });
    const cardText = await card.innerText();
    assert.match(cardText, /Halflenburg · Small · AC \d+ · 30 ft/);
    assert.match(cardText, /<b>full of<\/b> alchemist's fire/);
    assert.match(cardText, /Goes boom\. If it is set on fire/);
    assert.match(cardText, /Customized for your table from the Steel Defender \(2024\) rules/);
    assert.equal(await card.locator("img.cc-art").count(), 1);
    assert.equal(await card.locator('[data-companion-hp="steel24"]').getAttribute("max"), "35");
    await card.locator('[data-cc-roll="steel24"]').click();
    await page.locator("#actModal.open").waitFor();
    assert.match(await box.locator("#actTitle").textContent(), /Halflenburg · Goes boom/);
    assert.match(await box.innerText(), /3d6: /);
    await box.locator("[data-actclose]").first().click();
    console.log("PASS the Steel Defender card shows the custom stat block, art, description and a rollable effect");

    /* reset needs a second press, then the rules come back */
    await page.locator('[data-cc-open="steel24"]').click();
    await box.locator("[data-cc-reset]").click();
    assert.match(await box.locator("[data-cc-reset]").textContent(), /Press again/);
    assert.equal(await page.evaluate(() => !!rosterCur().companionCustom?.steel24), true);
    await box.locator("[data-cc-reset]").click();
    await page.waitForFunction(() => !document.querySelector("#actModal.open"));
    assert.equal(await page.evaluate(() => [rosterCur().companionCustom, companionState(rosterCur(), "steel24").name]).then(x => JSON.stringify(x)), JSON.stringify([undefined, "Steel Defender (2024)"]));
    assert.equal(await page.evaluate(() => { const s = companionState(rosterCur(), "steel24"); return s.current === s.hp && rosterCur().subCompanions.steel24.hp === s.hp; }), true, "HP is brought back within the rules maximum");
    console.log("PASS Reset to the rules removes the customization");

    /* the 2014 Steel Defender and the 2014 infusion homunculus take the same customization */
    const older = await page.evaluate(() => {
      const c = rosterCur(), keep = c.companionCustom, base = companionRulesStats(c, "steel24", "steel");
      c.companionCustom = { steel: { name: "Old Iron", ac: 17, hpSet: 40 }, homunculus: { name: "Wee One", speed: "15 ft" } };
      const a = ccApply(c, "steel", { ...base }), b = ccApply(c, "homunculus", { ...base });
      if (keep) c.companionCustom = keep; else delete c.companionCustom;
      return [a.name, a.ac, a.hp, b.name, b.speed];
    });
    assert.deepEqual(older, ["Old Iron", 17, 40, "Wee One", "15 ft"]);
    console.log("PASS the 2014 Steel Defender and Homunculus keys take a customization too");

    /* the 2024 Homunculus Servant spell: a card when prepared, and a Customize button in its spell window */
    await page.evaluate(() => { const c = rosterCur(); c.prepared.push({ ed: "2024", n: "Homunculus Servant", l: 2 }); pcPersist(); renderRosterMain(); });
    const hom = page.locator('[data-cc-card="homunculus24"]');
    await hom.waitFor();
    assert.match(await hom.innerText(), /Homunculus Servant · Tiny · AC 13 · 20 ft; fly 30 ft · HP 15 at spell level 2/);
    await hom.locator('[data-cc-open="homunculus24"]').click();
    await box.locator("#ccName").fill("Mini-eirok");
    await box.locator("#ccSpeed").fill("25 ft; fly 40 ft");
    await box.locator("[data-cc-save]").click();
    await page.waitForFunction(() => !document.querySelector("#actModal.open"));
    assert.match(await hom.innerText(), /Mini-eirok · Tiny · AC 13 · 25 ft; fly 40 ft/);
    await page.evaluate(() => castDialog(rosterCur(), "2024", "Homunculus Servant"));
    await box.locator(".cc-spell").waitFor();
    assert.match(await box.locator(".cc-spell").innerText(), /Your homunculus: Mini-eirok/);
    await box.locator('.cc-spell [data-cc-open="homunculus24"]').click();
    assert.equal(await box.locator("#ccName").inputValue(), "Mini-eirok");
    await box.locator("[data-actclose]").first().click();
    console.log("PASS the Homunculus Servant spell has its own card and a Customize button in the spell window");

    /* a sheet from the campaign keeps only known companions and small pictures */
    const incoming = await page.evaluate(() => {
      const d = { name: "X", ed: "2024", companionCustom: { steel24: { name: "Ok", pic: "data:text/html;base64,PGI+", effects: [{ name: "a", dice: "1d6;x" }] }, other: { name: "no" } } };
      pcIncoming(d); return d.companionCustom;
    });
    assert.deepEqual(incoming, { steel24: { name: "Ok", effects: [{ name: "a", text: "" }] } });
    console.log("PASS customizations from the campaign are cleaned");

    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})();

// Standard multiclass eligibility, campaign source choices, and exact secondary subclass identity.
// Build first; execute with node test/e2e/c1-multiclass.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local/");
  const file = path.join(root, u.pathname === "/" ? "index.html" : u.pathname);
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  try { res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" }).end(await fs.readFile(file)); }
  catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
const idXGE = "reference-xge-monk-way-of-the-sun-soul";
const idSCAG = "reference-scag-monk-way-of-the-sun-soul";
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/#roster`;
  let browser;
  try {
    browser = await chromium.launch();
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 1000 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => { localStorage.setItem("dmforge.offline", "1"); });
    const p = await ctx.newPage(), errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(() => typeof mcDialog === "function" && typeof renderRosterTab === "function");
    const seed = (ed, scores = {}, multi = [], level = 1, cls = "Fighter") => p.evaluate(({ed, scores, multi, level, cls}) => {
      const base = Object.fromEntries(AB.map(k => [k, scores[k] ?? 16]));
      const c = pcEnsure(generateCharacter({
        ed, cls, race: "Human", bg: "Sage", seed: "c1-standard-control", base,
        level, subclass: cls === "Fighter" && level >= 3 ? "Champion" : "none", multi, method: "array", bonus: "fixed"
      }));
      c.id = "pc-c1-fixture"; c.name = "C1 multiclass fixture";
      c.hpCur = c.hp - 3;
      PCS.roster = [c]; currentPC = null; RC.id = c.id; pcPersist(); renderRosterTab();
      return { scores: c.scores, saves: c.saves, hpMax: c.hp };
    }, {ed, scores, multi, level, cls});
    const roster = () => p.evaluate(() => PCS.roster.map(c => ({
      id: c.id, name: c.name, ed: c.ed, level: c.level, total: totalLv(c), cls: c.cls, multi: c.multi || [],
      prints: c.subclassPrints || {}, missing: c.hp - c.hpCur, prof: c.prof, saves: c.saves,
      slots: c.spell?.slots || [], feats: (c.feats || []).map(f => f.f), review: c.importReview || []
    })));
    const dialog = p.locator("#actModal");
    const start = () => p.locator('#rosterMain [data-mcup]').click();
    const choose = name => dialog.locator(`input[name="mcPick"][value="${name}"]`).check();
    const go = dialog.locator("[data-mcgo]");
    const cancel = () => dialog.locator("[data-actclose]").click();

    for (const ed of ["2014", "2024"]) {
      const primary = await seed(ed, { str: 8, dex: 8 });
      assert(primary.scores.str < 13 && primary.scores.dex < 13 && primary.scores.int >= 13);
      await start(); await choose("Wizard");
      assert(await go.isDisabled(), "eligible new Wizard does not bypass ineligible Fighter");
      assert.match(await dialog.innerText(), /Fighter \(STR 13 or DEX 13\)/i);
      await cancel();
      assert.equal((await roster())[0].total, 1);

      const target = await seed(ed, { str: 8, int: 8 });
      assert(target.scores.str < 13 && target.scores.dex >= 13 && target.scores.int < 13);
      await start(); await choose("Wizard"); assert(await go.isDisabled(), "Wizard must have Intelligence 13");
      await dialog.locator("#mcOverride").check(); assert(await go.isEnabled(), "explicit DM exception permits continuation");
      await dialog.locator("#mcOverride").uncheck(); assert(await go.isDisabled());
      await cancel();
      assert.deepEqual((await roster())[0].multi, []);

      const learned = await seed(ed, { cha: 8 }, [{ cls: "Bard", lv: 1, subclass: null }]);
      assert(learned.scores.cha < 13);
      await start(); await choose("Wizard"); assert(await go.isDisabled(), "an existing secondary class must also meet requirements");
      assert.match(await dialog.innerText(), /Bard \(CHA 13\)/i);
      await cancel();
      assert.equal((await roster())[0].total, 2);

      const conjunction = await seed(ed, { cha: 8 });
      assert(conjunction.scores.str >= 13 && conjunction.scores.cha < 13);
      await start(); await choose("Paladin"); assert(await go.isDisabled(), "Strength alone does not satisfy Paladin");
      await cancel();

      const eligible = await seed(ed, { str: 8 }, [], 4);
      assert(eligible.scores.str < 13 && eligible.scores.dex >= 13 && eligible.scores.int >= 13);
      await start(); await choose("Wizard"); assert(await go.isEnabled(), "Fighter can qualify through Dexterity");
      await go.click();
      const after = (await roster())[0];
      assert.deepEqual([after.cls, after.level, after.total, after.multi[0].cls, after.multi[0].lv], ["Fighter", 4, 5, "Wizard", 1]);
      assert.deepEqual(after.saves, eligible.saves, "only the starting class supplies save proficiencies");
      assert.equal(after.prof, 3, "proficiency uses total character level");
      assert.equal(after.missing, 3, "adding a level preserves missing HP");
      assert.equal(after.slots[0], 2, "Wizard 1 slot calculation is not based on total level 5");
      assert(after.feats.includes("Arcane Recovery"), "secondary Wizard class feature is present once its class level is reached");
      assert.equal(after.feats.filter(x => x === "Arcane Recovery").length, 1);
      const resources = () => p.evaluate(() => {
        const c = rosterCur(), wind = pcResources(c).find(r => r.key === "wind");
        return [wind.max, wind.rest, +c.used?.wind || 0, +c.used?.slot1 || 0, +c.used?.arcrec || 0];
      });
      await p.evaluate(() => {
        const c = rosterCur(); c.used = { ...c.used, wind: edOf(c) === "2024" ? 3 : 1, slot1: 2 }; pcPersist(); renderRosterMain();
      });
      assert.equal((await resources())[0], ed === "2024" ? 3 : 1);
      await p.locator('#rosterMain [data-rest="short"]').click();
      await dialog.locator("[data-restfinish]").click();
      assert.match(await dialog.locator("#recSum").textContent(), /^0 of 1 levels/);
      assert.equal(await dialog.locator('[data-recn="1"]').getAttribute("max"), "1");
      await dialog.locator('[data-recn="1"]').fill("1");
      await dialog.locator("[data-recover]").click();
      assert.deepEqual((await resources()).slice(2), [ed === "2024" ? 2 : 0, 1, 1]);
      await p.locator('#rosterMain [data-rest="long"]').click();
      assert.deepEqual((await resources()).slice(2), [0, 0, 0]);
      console.log(`PASS ${ed} actual short/long rest controls: Fighter Second Wind rate, Wizard 1 Arcane Recovery budget/reset and slot lifecycle`);
      console.log(`PASS ${ed} Standard dialog: primary/target/existing secondary thresholds, OR/AND cases, override and cancel, owner levels, saves, slots and HP`);
    }

    const rules = (edition, books) => p.evaluate(({ edition, books }) => {
      const camp = Store.get("c-c1-source-fixture") || { ...blankCampaign("C1 source fixture"), id: "c-c1-source-fixture" };
      camp.sourceRules = { edition, books, homebrew: false, strict: true };
      Store.save(camp); activeId = camp.id; refreshCampaignOptions();
      return currentSourceRules();
    }, { edition, books });
    const select = p.locator('#rosterMain [data-subclass-print="Monk"]');
    const fixtureRules = await rules("2014", ["xge"]);
    assert.deepEqual(fixtureRules.books, ["xge"]);
    await seed("2014", {}, [{ cls: "Monk", lv: 2, subclass: null }]);
    await start(); await choose("Monk");
    const choices = dialog.locator("#mcSubSel");
    assert(await go.isDisabled()); await choices.selectOption("Way of the Sun Soul");
    assert(await go.isEnabled()); await go.click();
    await select.selectOption(idXGE);
    let actual = (await roster())[0];
    assert.equal(actual.prints.Monk, idXGE);
    assert.equal(actual.multi[0].subclass, "Way of the Sun Soul");
    assert(actual.feats.includes("Radiant Sun Bolt"));
    const optionFor = id => select.locator(`option[value="${id}"]`);
    assert.equal(await optionFor(idSCAG).count(), 0, "strict XGE excludes the disabled SCAG option");
    const attemptPrinting = id => p.evaluate(v => setSubclassPrinting(rosterCur(), "Monk", v), id);
    assert.equal(await attemptPrinting(idSCAG), false, "app's setter also rejects disabled new printing choices");
    assert.equal((await roster())[0].prints.Monk, idXGE);

    await rules("2014", ["xge", "scag"]);
    await p.evaluate(() => renderRosterMain());
    assert(await optionFor(idSCAG).isEnabled());
    await select.selectOption(idSCAG);
    assert.equal((await roster())[0].prints.Monk, idSCAG);
    await rules("2014", ["scag"]);
    await p.evaluate(() => renderRosterMain());
    assert.equal(await optionFor("").evaluate(o => o.disabled), true, "default would select the blocked XGE printing");
    assert.equal(await attemptPrinting(""), false, "clearing the pin cannot bypass the policy");
    assert.equal((await roster())[0].prints.Monk, idSCAG);
    const [historical] = await Promise.all([p.waitForEvent("download"), p.locator("#rosterMain [data-pcfile]").click()]);
    const historicalFile = await fs.readFile(await historical.path());
    await rules("2014", ["xge"]);
    await p.evaluate(() => renderRosterMain());
    assert.equal(await select.inputValue(), idSCAG, "historical character survives the source change");
    assert.equal(await optionFor(idSCAG).evaluate(o => o.disabled), true, await optionFor(idSCAG).evaluate(o => o.outerHTML));
    assert.match(await optionFor(idSCAG).textContent(), /Saved, outside campaign sources/);
    assert.equal(await attemptPrinting(idSCAG), false, "outside-campaign printing is visible as history only");
    assert.equal((await roster())[0].prints.Monk, idSCAG);
    await select.selectOption(idXGE);
    assert.equal(await optionFor(idSCAG).count(), 0);
    actual = (await roster())[0];
    console.log("PASS source selector and setter forbid disallowed new printings while preserving grandfathered ones");
    await p.reload(); await p.waitForFunction(() => PCS.roster.some(c => c.id === "pc-c1-fixture"));
    await p.evaluate(() => { RC.id = "pc-c1-fixture"; renderRosterTab(); });
    assert.equal(await select.inputValue(), idXGE);
    assert.equal((await roster())[0].prints.Monk, idXGE);

    const [download] = await Promise.all([p.waitForEvent("download"), p.locator("#rosterMain [data-pcfile]").click()]);
    const file = await fs.readFile(await download.path());
    const exported = JSON.parse(file);
    assert.equal(exported.character.subclassPrints.Monk, idXGE);
    async function importViaUI(content, ed, expected) {
      await p.locator("#impCharBtn").click();
      if (ed) await p.locator(`#impCharModal label:has(input[name="impEd"][value="${ed}"])`).click();
      await p.locator("#impCharFile").setInputFiles({
        name: "c1-fixture.json", mimeType: "application/json", buffer: Buffer.isBuffer(content) ? content : Buffer.from(JSON.stringify(content))
      });
      await p.waitForFunction(() => {
        const out = document.getElementById("impCharOut");
        return out.textContent.trim() && !out.textContent.startsWith("Reading ");
      });
      assert(await p.locator("#impCharGo").isEnabled(), await p.locator("#impCharOut").innerText());
      if (expected) assert.match(await p.locator("#impCharOut").innerText(), expected);
      await p.locator("#impCharGo").click();
      await p.locator("#impCharModal").waitFor({ state: "hidden" });
      return (await roster())[0];
    }
    const restored = await importViaUI(file, null, /Fighter 1 \/ Monk 3/);
    assert.notEqual(restored.id, actual.id);
    assert.deepEqual(restored.prints, actual.prints);
    assert.deepEqual(restored.multi, actual.multi);
    assert.equal(restored.missing, actual.missing);
    console.log("PASS 2014 secondary subclass source is retained through a real sheet reload/download/native JSON import into a new ID");

    assert.deepEqual((await rules("2014", ["xge"])).books, ["xge"]);
    const historic = await importViaUI(historicalFile, null, /Fighter 1 \/ Monk 3/);
    assert.equal(historic.prints.Monk, idSCAG, "native import preserves the existing explicit printing even when no longer enabled");
    assert.equal(await select.inputValue(), idSCAG);
    assert.equal(await optionFor(idSCAG).evaluate(o => o.disabled), true);
    console.log("PASS native import of a grandfathered printing preserves the existing ID without making it a permitted new choice");

    const companion = source => ({
      jsonType: "character", name: "Source-qualified multiclass import",
      ...Object.fromEntries(["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"].map(k => [k, { score: 16 }])),
      jobs: [{ jobId: "fighter", level: 1 }, { jobId: "monk", level: 3, archetypeId: "monk_sun_soul" }],
      allRequiredClasses: { jobs: [
        { id: "fighter", name: "Fighter" },
        { id: "monk", name: "Monk", archetypes: [{ id: "monk_sun_soul", name: "Way of the Sun Soul", source }] }
      ] },
      requiredRace: { name: "Human" }, requiredBackground: { name: "Sage" }
    });
    const matched = await importViaUI(companion("XGE"), "2014", /Monk subclass source: Xanathar/);
    assert.equal(matched.prints.Monk, idXGE);
    const unknown = await importViaUI(companion("Unlisted source"), "2014", /subclass source .Unlisted source. could not be matched/i);
    assert(!unknown.prints.Monk, "unknown source is not pinned to an exact printing");
    assert(unknown.review.some(x => /subclass source/i.test(x)));
    assert.equal(unknown.multi[0].subclass, "Way of the Sun Soul", "unknown source is reviewed while same-name class identity is retained");
    console.log("PASS Companion JSON resolves an exact secondary subclass, and flags an unknown source instead of pinning it as exact");

    // Keep an unrelated Tracker policy active while exercising the resolver's private-mode seam.
    // This isolates the permission boundary without signing in to storage or calling a live API.
    const privateChoice = await p.evaluate(id => {
      const real = window.Portal, active = currentSourceRules()?.books;
      try {
        window.Portal = { ...real, privateMode: () => true, privateActions: () => "" };
        renderRosterMain();
        const row = document.querySelector('[data-subclass-print="Monk"]');
        const option = Array.from(row.options).find(o => o.value === id);
        const accepted = setSubclassPrinting(rosterCur(), "Monk", id);
        return { active, current: currentSourceRules(),
          offered: option && !option.disabled, accepted, pinned: rosterCur().subclassPrints.Monk };
      } finally { window.Portal = real; renderRosterMain(); }
    }, idSCAG);
    assert.deepEqual(privateChoice, { active: ["xge"], current: null, offered: true, accepted: true, pinned: idSCAG });
    assert.equal(await attemptPrinting(idSCAG), false, "same action is denied back under campaign policy");
    console.log("PASS private-mode source resolver ignores unrelated Tracker policy; normal mode restores the setter restriction");

    // A source-filtered name must resolve to the printing shown by the class-level picker.
    assert.deepEqual((await rules("2014", ["scag"])).books, ["scag"]);
    await seed("2014", {}, [{ cls: "Monk", lv: 2, subclass: null }]);
    await start(); await choose("Monk");
    await choices.selectOption("Way of the Sun Soul");
    assert(await go.isEnabled());
    assert.match(await choices.locator('option:checked').textContent(), /Sword Coast/);
    await rules("2014", ["xge"]);
    await go.click();
    assert(await go.isDisabled(), "switching campaign sources must not silently replace the selected printing");
    assert.equal(await choices.inputValue(), "");
    assert.deepEqual([(await roster())[0].multi[0].lv, (await roster())[0].prints.Monk ?? null], [2, null]);
    await rules("2014", ["scag"]);
    await cancel();
    await start(); await choose("Monk");
    await choices.selectOption("Way of the Sun Soul");
    await go.click();
    const added = (await roster())[0];
    const runtimeSource = await p.evaluate(() => rosterCur().feats.find(f => f.f === "Radiant Sun Bolt")?.subSource);
    assert.deepEqual([added.multi[0].subclass, added.prints.Monk || null, runtimeSource], ["Way of the Sun Soul", idSCAG, "scag"],
      "a permitted Standard multiclass selection must not fall back to a disabled same-name printing");
    console.log("PASS SCAG-only Standard multiclass acquisition pins the allowed exact printing and feature source");

    // A newly earned class pool is not the same thing as an ambiguous old save
    // whose single spent counter already belonged to a multiclass character.
    const pools = () => p.evaluate(() => {
      const c = rosterCur();
      return pcResources(c).filter(r => r.key.startsWith("channel")).map(r => [r.key, r.max, resLeft(c, r)]);
    });
    const usePool = key => p.locator(`#rosterMain [data-use="${key}"][data-d="1"]`).filter({ visible: true }).first().click();
    const shortRest = async () => {
      await p.locator('#rosterMain [data-rest="short"]').click();
      await dialog.locator("[data-restfinish]").click();
    };
    const channelFile = async () => {
      const [file] = await Promise.all([p.waitForEvent("download"), p.locator("#rosterMain [data-pcfile]").click()]);
      return JSON.parse(await fs.readFile(await file.path()));
    };
    await rules("2024", []);
    for (const [owner, next, active, idle] of [
      ["Cleric", "Paladin", { cls: "Cleric", lv: 6, subclass: "Life Domain" }, { cls: "Paladin", lv: 2 }],
      ["Paladin", "Cleric", { cls: "Paladin", lv: 3, subclass: "Oath of Devotion" }, { cls: "Cleric", lv: 1 }]
    ]) {
      await seed("2024", {}, [active, idle]);
      const ownerMax = owner === "Cleric" ? 3 : 2;
      assert.deepEqual(await pools(), [["channel", ownerMax, ownerMax]]);
      await usePool("channel");
      await usePool("channel");
      assert.deepEqual(await pools(), [["channel", ownerMax, ownerMax - 2]]);
      await start(); await choose(next);
      if (next === "Paladin") await choices.selectOption("Oath of Devotion");
      assert(await go.isEnabled());
      await go.click();
      const ownerKey = "channel" + owner, nextKey = "channel" + next;
      const levels = Object.fromEntries((await roster())[0].multi.map(x => [x.cls, x.lv]));
      assert.deepEqual(levels, owner === "Cleric" ? { Cleric: 6, Paladin: 3 } : { Cleric: 2, Paladin: 3 });
      const expected = owner === "Cleric" ? [["channelCleric", 3, 1], ["channelPaladin", 2, 2]] :
        [["channelCleric", 2, 2], ["channelPaladin", 2, 0]];
      assert.deepEqual(await pools(), expected, "only the existing class has expended uses; the newly unlocked pool starts full");
      await usePool(nextKey);
      const priorName = (await roster())[0].name;
      await p.reload(); await p.waitForFunction(n => PCS.roster.some(c => c.name === n), priorName);
      await p.evaluate(() => { RC.id = "pc-c1-fixture"; renderRosterTab(); });
      const spentBoth = expected.map(([key, max, left]) => [key, max, left - (key === nextKey ? 1 : 0)]);
      assert.deepEqual(await pools(), spentBoth, "both class counters persist through a reload");
      const saved = await channelFile();
      assert.equal(saved.character.used[ownerKey], 2);
      assert.equal(saved.character.used[nextKey], 1);
      assert(!Object.hasOwn(saved.character.used, "channel"));
      await importViaUI(saved, null, /Fighter 1/);
      assert.deepEqual(await pools(), spentBoth, "native reimport preserves independent counters");
      await shortRest();
      assert.deepEqual(await pools(), spentBoth.map(([key, max, left]) => [key, max, left + 1]));
      await p.locator('#rosterMain [data-rest="long"]').click();
      assert.deepEqual(await pools(), expected.map(([key, max]) => [key, max, max]));
      const old = structuredClone(saved);
      old.character.used = { channel: 1 };
      await importViaUI(old, null, /Fighter 1/);
      assert.deepEqual(await pools(), expected.map(([key, max]) => [key, max, max - 1]),
        "older files with both classes and an unattributed counter retain conservative migration");
      console.log(`PASS revised ${owner}/${next} Channel Divinity unlock, independent spend, reload/reimport, legacy counter migration, and rests`);
    }

    const down = cls => p.locator(`#rosterMain [data-mcdown$="|${cls}"]`).click();
    const regainPaladin = async () => {
      await start(); await choose("Paladin");
      await choices.selectOption("Oath of Devotion"); await go.click();
    };
    await seed("2024", {}, [
      { cls: "Cleric", lv: 2, subclass: null }, { cls: "Paladin", lv: 3, subclass: "Oath of Devotion" }
    ]);
    await usePool("channelCleric"); await usePool("channelPaladin"); await usePool("channelPaladin");
    await down("Paladin");
    assert.deepEqual(await pools(), [["channel", 2, 1]]);
    assert.equal(await p.locator('#rosterMain [data-use="channelPaladin"]').count(), 0);
    assert.equal(await p.getByRole("button", { name: /use one Paladin Channel Divinity/i }).count(), 0);
    await p.reload(); await p.waitForFunction(() => PCS.roster.some(c => c.id === "pc-c1-fixture"));
    await p.evaluate(() => { RC.id = "pc-c1-fixture"; renderRosterTab(); });
    assert.deepEqual(await pools(), [["channel", 2, 1]]);
    const downgradedFile = await channelFile();
    assert.equal(downgradedFile.character.inactiveChannelUses.channelPaladin, 2);
    await regainPaladin();
    assert.deepEqual(await pools(), [["channelCleric", 2, 1], ["channelPaladin", 2, 0]],
      "temporary level correction cannot refill the class that lost its pool");

    await down("Paladin"); await down("Cleric");
    assert.deepEqual(await pools(), [], "with both pools inactive, no Channel Divinity is available");
    assert.equal(await p.locator('#rosterMain [data-use^="channel"]').count(), 0);
    const noPoolFile = await channelFile();
    assert.deepEqual(noPoolFile.character.inactiveChannelUses, {channelPaladin: 2, channelCleric: 1});
    assert.equal(Object.keys(noPoolFile.character.used).some(k => k.startsWith("channel")), false);
    await importViaUI(noPoolFile, null, /Fighter 1/);
    await shortRest();
    await regainPaladin();
    assert.deepEqual(await pools(), [["channel", 2, 1]],
      "a short rest while both pools are hidden restores one Paladin use, not both and not the Cleric counter");
    // A different owner's spend must not leak into the first pool to reappear.
    const soleClericFile = structuredClone(noPoolFile);
    delete soleClericFile.character.inactiveChannelUses.channelPaladin;
    await importViaUI(soleClericFile, null, /Fighter 1/);
    await regainPaladin();
    assert.deepEqual(await pools(), [["channel", 2, 2]], "hidden Cleric expenditure cannot drain the separate Paladin pool");
    await importViaUI(noPoolFile, null, /Fighter 1/);
    await p.locator('#rosterMain [data-rest="long"]').click();
    await regainPaladin();
    assert.deepEqual(await pools(), [["channel", 2, 2]], "long rest clears hidden counters");
    assert.equal((await channelFile()).character.inactiveChannelUses, undefined);
    console.log("PASS revised downgrade/relevel preserves inaccessible counters through reload/import, isolates owners, and restores short/long rests");

    await seed("2024", {}, [{ cls: "Paladin", lv: 3, subclass: "Oath of Devotion" }], 1, "Cleric");
    await usePool("channel");
    await p.locator("#rosterMain [data-lvup]").click();
    await p.locator("#lvModal [data-lvyes]").click();
    assert.deepEqual(await pools(), [["channelCleric", 2, 2], ["channelPaladin", 2, 1]],
      "advancing the primary class also preserves only the existing class's spent uses");
    console.log("PASS revised primary Cleric unlock leaves the new pool full and preserves Paladin's spent use");

    await rules("2014", []);
    await seed("2014", {}, [{ cls: "Cleric", lv: 6, subclass: "Life Domain" }, { cls: "Paladin", lv: 4, subclass: "Oath of Devotion" }]);
    assert.deepEqual(await pools(), [["channel", 2, 2]], "2014 Cleric 6/Paladin 4 shares the larger class allowance, not the sum");
    await usePool("channel"); await usePool("channel");
    assert.deepEqual(await pools(), [["channel", 2, 0]]);
    await importViaUI(await channelFile(), null, /Fighter 1/);
    assert.deepEqual(await pools(), [["channel", 2, 0]]);
    await shortRest();
    assert.deepEqual(await pools(), [["channel", 2, 2]], "2014 short rest restores every shared use");
    console.log("PASS 2014 shared Channel Divinity allowance, native import and full short-rest restoration");

    const revisedRules = await rules("2024", ["efota"]);
    assert.deepEqual([revisedRules.edition, revisedRules.books], ["2024", ["efota"]]);
    await p.locator("#forgeBox > summary").click();
    assert(await p.locator('#pcForm input[name="pcEd"][value="2014"]').isDisabled());
    assert(await p.locator('#pcForm input[name="pcEd"][value="2024"]').isChecked());
    assert(await p.locator("#pcClass option").evaluateAll(o => o.some(x => x.value === "Artificer")));
    await p.locator("#forgeBox > summary").click();
    // Actual sheet counters, native file reimport and rests: ordinary slots and Pact Magic never share a pool.
    const pactSlots=()=>p.evaluate(()=>{
      const c=rosterCur();
      return ["slot1","slot2","pact"].map(key=>{
        const r=pcResources(c).find(x=>x.key===key);
        return r?[r.max,resLeft(c,r),r.recharge]:null;
      });
    });
    for (const ed of ["2014","2024"]) {
      for (const primary of ["Wizard","Warlock"]) {
        const secondary=primary==="Wizard"?"Warlock":"Wizard";
        await seed(ed,{},[{cls:secondary,lv:secondary==="Warlock"?2:3,subclass:null}],primary==="Warlock"?2:3,primary);
        const initial=await pactSlots();
        assert.deepEqual(initial,[[4,4,"long"],[2,2,"long"],[2,2,"short"]]);
        for (const key of ["slot1","slot2","pact"]) {
          await usePool(key);
        }
        const spent=[[4,3,"long"],[2,1,"long"],[2,1,"short"]];
        assert.deepEqual(await pactSlots(),spent);
        const file=await channelFile();
        const restored=await importViaUI(file,null,primary==="Wizard"?/Wizard 3/:/Warlock 2/);
        assert.equal(restored.cls,primary);
        assert.deepEqual(await pactSlots(),spent);
        await shortRest();
        // Close the optional Wizard recovery prompt without restoring any ordinary slots.
        if(await dialog.locator("#recSum").isVisible()) await cancel();
        assert.deepEqual(await pactSlots(),[[4,3,"long"],[2,1,"long"],[2,2,"short"]]);
        await p.locator('#rosterMain [data-rest="long"]').click();
        assert.deepEqual(await pactSlots(),initial);
      }
      console.log("PASS "+ed+" primary and secondary Pact Magic use independent ordinary and pact pools through native import and real rest controls");
    }

    await seed("2024", {}, [{ cls: "Monk", lv: 2, subclass: null }]);
    await start();
    assert.equal(await dialog.locator('input[name="mcPick"][value="Artificer"]').count(), 1);
    await choose("Monk");
    assert(!await choices.locator('option').evaluateAll(o => o.some(x => x.value === "Way of the Sun Soul")), "strict 2024 excludes 2014-only subclass from new multiclass choices");
    await cancel();

    await start();
    await choose("Artificer");
    assert(await go.isEnabled(), "enabled source permits new Artificer advancement");
    await rules("2024", []);
    await go.click();
    assert.equal(await dialog.locator('input[name="mcPick"][value="Artificer"]').count(), 0,
      "stale open dialog must refresh, not add the newly disabled class");
    assert(await go.isDisabled(), "source change clears the previous class choice");
    assert.deepEqual((await roster())[0].multi.map(x => [x.cls, x.lv]), [["Monk", 2]],
      "blocked confirmation leaves the character unchanged");
    await cancel();

    await seed("2024", {}, [{ cls: "Artificer", lv: 1, subclass: null }]);
    await start();
    await choose("Artificer");
    assert(await go.isEnabled(), "an existing Artificer is eligible to advance after source removal");
    await go.click();
    assert.deepEqual((await roster())[0].multi.map(x => [x.cls, x.lv]), [["Artificer", 2]]);
    const sourceRestrictedFile = await channelFile();
    const retained = await importViaUI(sourceRestrictedFile, null, /Fighter 1/);
    assert.deepEqual(retained.multi.map(x => [x.cls, x.lv]), [["Artificer", 2]],
      "native round trip preserves the grandfathered Artificer");
    console.log("PASS mid-dialog source removal rejects a new Artificer but preserves existing advancement and native import");

    await seed("2024", {}, [{ cls: "Monk", lv: 2, subclass: null }]);
    await start();
    assert.equal(await dialog.locator('input[name="mcPick"][value="Artificer"]').count(), 0, "new Artificer choice hidden when its source is disabled");
    await cancel();
    await p.locator("#forgeBox > summary").click();
    assert(!await p.locator("#pcClass option").evaluateAll(o => o.some(x => x.value === "Artificer")));
    console.log("PASS Quick Forge and Standard advancement independently reflect the enabled 2024 class source");
    console.log("PASS strict 2024 source switch hides disabled Artificer and legacy-only Monk choices for new multiclass selections");
    assert.deepEqual(errors, []);
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

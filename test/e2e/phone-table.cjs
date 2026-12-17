// At-table workflows on a small phone, plus the breakpoint back to the normal sheet.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const PUBLIC = path.resolve(__dirname, "../../public");
const mime = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp" };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = path.join(PUBLIC, url.pathname === "/" ? "index.html" : url.pathname);
  try {
    const body = await fs.readFile(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "text/html" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});

(async () => {
  await new Promise(resolve => server.listen(0, resolve));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce", serviceWorkers: "block" });
    await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    const page = await context.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://localhost:" + server.address().port + "/#roster");
    await page.waitForFunction(() => typeof renderRosterMain === "function");
    const install = page.locator("#installBtn");
    const installHelp = page.getByRole("dialog", { name: "Install the Forge" });
    assert.equal(await install.isVisible(), true, "the compact iPhone toolbar offers installation without a browser prompt");
    await install.tap();
    assert.equal(await installHelp.isVisible(), true);
    assert.match(await installHelp.innerText(), /Share[\s\S]*Add to Home Screen[\s\S]*Open as Web App/);
    await installHelp.getByRole("button", { name: "Done" }).tap();
    assert.equal(await installHelp.isVisible(), false);
    assert.equal(await install.evaluate(el => el === document.activeElement), true);
    const installed = await context.newPage();
    await installed.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await installed.goto(page.url());
    await installed.waitForFunction(() => typeof renderRosterMain === "function");
    assert.equal(await installed.locator("#installBtn").isVisible(), false, "an installed iPhone launch hides the help button");
    await installed.close();
    console.log("PASS iPhone installation steps in the compact toolbar and suppression in standalone mode");
    assert.equal(await page.locator("#impCharBtn").isVisible(), true, "first-time character tools are available");
    const fixture = await fs.readFile(path.join(__dirname, "fixtures/companion-zook.json"), "utf8");
    await page.evaluate(text => {
      const imported = compImport(JSON.parse(text), "2014"), { c } = importBuild(imported);
      c.hbPending = imported.homebrew;
      if (!c.prepared.some(p => p.n === "Cure Wounds")) c.prepared.push({ n: "Cure Wounds", l: 1, ed: "2014" });
      c.hpCur = 2; c.hpTemp = 3; c.used = {}; c.conc = { spell: "Hunter’s Mark" };
      const fighter = pcEnsure(generateCharacter({ cls: "Fighter", race: "Human", bg: "Soldier", level: 2, ed: "2024", name: "Bera Test", seed: "phone-bera" }));
      PCS.roster = [c, fighter];
      RC.id = c.id; pcPersist(); renderRosterTab();
    }, fixture);
    const tab = name => page.getByRole("tab", { name, exact: true });
    const switcher = page.getByRole("button", { name: "Switch character", exact: true });
    const activeTab = () => page.getByRole("tab", { selected: true }).textContent();
    async function assertSheetPalette(name) {
      const colors=await page.locator("#sheet-panel-"+name.toLowerCase()).evaluate(panel=>{
        const css=el=>getComputedStyle(el);
        const surfaces=[...panel.querySelectorAll(":is(.sec,.card):not(.ru-compact-vitals)")]
          .filter(el=>el.getBoundingClientRect().height>0)
          .map(el=>css(el).backgroundImage);
        const options=[...panel.querySelectorAll("button.btn,button.icon-btn,details[data-table-details]>summary"),
          ...document.querySelectorAll("#sheetTableTabs [role=tab]")]
          .filter(el=>el.getClientRects().length && !el.hidden);
        return {canvas:css(panel).backgroundColor,surfaces,
          options:options.length, missed:options.filter(el=>css(el).borderImageSource!=="none" || css(el).borderTopWidth!=="1px" || parseFloat(css(el).borderTopLeftRadius)<(el.matches("#rcAtk [data-roll]") ? 5 : 12))
            .map(el=>el.getAttribute("aria-label")||el.textContent.trim()).slice(0,8)};
      });
      assert.ok(colors.options >= 5, name+" has visible options and tabs");
      assert.deepEqual(colors.missed, [], name+" uses shared borders on tabs and actions, with framed attack rolls");
      assert.equal(colors.canvas,"rgb(24, 17, 12)",name+" uses the shared warm canvas");
      assert.ok(colors.surfaces.every(c=>c.includes("rgb(48, 34, 24)")&&c.includes("rgb(28, 20, 14)")),name+" has no old cool card gradients: "+JSON.stringify(colors.surfaces));
    }

    assert.equal(await activeTab(), "Play");
    for (const name of ["Play", "Spells", "Skills", "Gear", "More"]) {
      await tab(name).tap();
      await assertSheetPalette(name);
      const size = await page.evaluate(() => ({
        page: document.documentElement.scrollHeight, viewport: innerHeight,
        horizontal: document.documentElement.scrollWidth - innerWidth,
        targets: [...document.querySelectorAll("#sheetTableTabs button")].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44),
      }));
      assert.equal(size.horizontal, 0, name + " must fit the phone width");
      assert.ok(size.targets, "tabs have 44px touch targets");
      /* Play and Spells allow 2.1 screens since 2026-12-08: the imported Mark of Sentinel Human now has its real Vigilant Guardian reaction and mark spells */
      /* Play allows 3.7 since 2026-12-17: it opens on the laptop's full header card (scores, vitals, rests) */
      /* Play allows 4.6 since later on 2026-12-17: the imported Ranger now has its base and subclass ability cards */
      if (name !== "Gear") assert.ok(size.page / size.viewport <= ({ Play: 4.6, Spells: 2.2 }[name] || 1.7), name + " height is " + size.page + " for viewport " + size.viewport);
      console.log("PASS " + name + " fits the width at " + size.page + " / " + size.viewport + " px including navigation");
    }
    await tab("Play").tap();
    /* Phones open Play on the laptop's header card (owner, 2026-12-17): overview, scores, vitals and rests, no fold. */
    assert.equal(await page.locator('details[data-table-details="vitals"]').count(), 0);
    assert.equal(await page.locator('#sheet-panel-play .sheet-head #ruSheetSummary').isVisible(), true);
    assert.equal(await page.locator('#sheet-panel-play .sheet-head input[data-rs="str"]').isVisible(), true);
    assert.equal(await page.locator('#sheet-panel-play .sheet-head [data-rest="long"]').isVisible(), true);
    assert.ok(await page.locator("#ruSheetSummary :is([data-ru-edit],[data-ru-initiative])").evaluateAll(ns=>ns.length===3&&ns.every(n=>n.getClientRects().length&&parseFloat(getComputedStyle(n).borderTopLeftRadius)<=6)), "square HP, AC and Roll initiative plates on phones");
    console.log("PASS Play opens on the header card, as on laptops");
    await tab("Gear").tap();
    assert.equal(await page.locator("#sheet-panel-gear #sec-magic-items").isVisible(), true);
    await page.evaluate(() => scrollTo(0, 700));
    await page.waitForFunction(() => scrollY > 400 && $(".mobile-sheet-quick").getBoundingClientRect().bottom < innerHeight / 2);
    assert.equal(await page.locator("[data-quick-vital=hpTemp]").textContent(), "3");
    assert.equal(await page.locator("#sheet-panel-play").isVisible(), false);

    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.equal(await page.locator("[data-quick-hp]").inputValue(), "1");
    assert.equal(await page.evaluate(() => rosterCur().concCheck), 10);
    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 0 && rosterCur().conds.unconscious));
    await page.getByRole("button", { name: "Increase current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 1 && !rosterCur().conds.unconscious));
    /* The strip's status (Conditions button) shows only on Play; other tabs hide it on purpose. */
    assert.equal(await page.locator('.mobile-sheet-quick [data-jump="conditions"]').isVisible(), false);
    await tab("Play").tap();
    await page.locator('.mobile-sheet-quick [data-jump="conditions"]').tap();
    assert.equal(await activeTab(), "Play");
    assert.equal(await page.locator("#sec-conditions").isVisible(), true);
    console.log("PASS the strip stays visible, adjusts HP through 0, and reveals the condition controls");

    await page.locator("#ruSheetSummary [data-ru-initiative]").tap();
    assert.ok(await page.evaluate(() => /Initiative/.test(rosterCur().rollLog[0].label)));
    const rolls = page.locator("#rollDock [data-rdtoggle]");
    const hpPlus = page.getByRole("button", { name: "Increase current HP" });
    await page.evaluate(() => scrollTo(0, 0));
    await rolls.tap();
    assert.equal(await rolls.getAttribute("aria-expanded"), "true");
    await page.evaluate(() => { $("#turnBar").hidden = false; });
    const overlap = await hpPlus.evaluate(async button => {
      // Find the physical overlap after the header compacts; keep the real hit-test.
      for(let offset=80;offset<=2400;offset+=20){ /* the Rolls dock sits under the header card since 2026-12-17 */
        scrollTo(0,offset);
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        if(!document.documentElement.classList.contains("hdr-away"))continue;
        const hp=button.getBoundingClientRect(),dock=document.getElementById("rollDock").getBoundingClientRect();
        const left=Math.max(hp.left,dock.left),right=Math.min(hp.right,dock.right);
        const top=Math.max(hp.top,dock.top),bottom=Math.min(hp.bottom,dock.bottom);
        if(left>=right||top>=bottom)continue;
        const x=(left+right)/2,y=(top+bottom)/2;
        return {x,y,hpTakesTap:button.contains(document.elementFromPoint(x,y))};
      }
      return null;
    });
    assert.ok(overlap, "the open Rolls panel scrolls under the HP button's area");
    assert.ok(overlap.hpTakesTap, "the sticky HP button stays in front of Rolls");
    const beforeHP = Number(await page.locator("[data-quick-hp]").inputValue());
    await page.touchscreen.tap(overlap.x, overlap.y);
    assert.equal(Number(await page.locator("[data-quick-hp]").inputValue()), beforeHP + 1);
    await page.evaluate(() => { $("#turnBar").hidden = true; scrollTo(0, 0); });
    await rolls.tap();
    console.log("PASS the sticky HP controls stay tappable over the open Rolls panel");
    await page.locator('#sec-attacks [data-roll^="atk:"]').first().tap();
    assert.ok(await page.evaluate(() => /attack/.test(rosterCur().rollLog[0].label)));
    /* Passive Perception stays in the header card on Play, as on laptops (2026-12-17) */
    assert.ok(await page.locator("#sheet-panel-play .sheet-head [data-table-passive]").isVisible());
    await tab("Skills").tap();
    await page.locator('#sheet-panel-skills [data-roll^="skill:"]').first().tap();
    assert.equal(await page.evaluate(() => rosterCur().rollLog[0].label), "Acrobatics");
    await tab("Spells").tap();
    await page.locator('[data-spell="2014|Cure Wounds"]').tap();
    await page.locator("#actModal [data-castgo]").tap();
    assert.equal(await page.evaluate(() => rosterCur().used.slot1), 1);
    const closeCast = page.locator("#actModal.open [data-actclose]");
    if (await closeCast.count()) await closeCast.last().tap();
    assert.equal(await activeTab(), "Spells");
    console.log("PASS initiative, attack and skill rolls work and casting consumes the selected slot");

    await switcher.tap();
    assert.equal(await page.locator("#impCharBtn").isVisible(), true);
    assert.equal(await page.locator("#forgeBox > summary").isVisible(), true);
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    assert.equal(await activeTab(), "Play");
    await page.locator('[data-act="Action Surge"]').tap();
    assert.equal(await page.evaluate(() => rosterCur().used.surge), 1);
    await tab("Spells").tap();
    await page.getByText("This character has no spells.").waitFor();
    await tab("Gear").tap();
    await switcher.tap();
    await page.getByRole("button", { name: /Zook Hornraven/ }).tap();
    assert.equal(await activeTab(), "Spells");
    await page.reload();
    await tab("Spells").waitFor();
    assert.equal(await activeTab(), "Spells");
    await switcher.tap();
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    assert.equal(await activeTab(), "Gear");
    await tab("Gear").focus();
    await tab("Gear").press("ArrowRight");
    assert.equal(await activeTab(), "More");
    await page.locator('details[data-table-details="setup"] > summary').tap();
    await page.locator("[data-lvup]").waitFor();
    const menu = page.getByRole("button", { name: "Realms Unbound tools menu" });
    await menu.tap();
    await page.locator("#fside").getByRole("link", { name: "Characters" }).waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await menu.evaluate(b => document.activeElement === b), true);
    await menu.tap();
    await page.locator("#sideQ").fill("Cure Wounds");
    await page.locator("#sideResults [data-side-hit]").filter({ hasText: "Zook Hornraven" }).first().tap();
    await page.waitForFunction(() => $("#sheet-tab-spells").getAttribute("aria-selected") === "true" &&
      $("#sheet-panel-spells .side-flash")?.textContent.includes("Cure Wounds"));
    await switcher.tap();
    await page.getByRole("button", { name: /Bera Test/ }).tap();
    console.log("PASS ability uses, the switcher, keyboard tabs, app navigation and per-character tab restoration");

    // A wide custom name and rules paragraph wrap without shrinking text or modifying the character.
    await page.setViewportSize({ width: 1100, height: 850 });
    await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
    const longRules = ("CrystalGlyph".repeat(30) + " The next paragraph stays readable. ").repeat(3);
    await page.evaluate(d => {
      const c = rosterCur();
      c.inv.push({ id:"sheet-sizing-item", n:"Crystal of Reflow", qty:1, eq:true,
        itemRules:{ kind:"custom", cat:"Wondrous Item", d } });
      c.featNotes = d;
      pcPersist(); renderRosterMain();
    }, longRules);
    const magic = page.locator("#sec-magic-items"), abilities = page.locator("[data-table-abilities]");
    const choose = (section, width) => section.locator(".sheet-section-width").selectOption(width);
    const widthOf = section => section.evaluate(el => el.getBoundingClientRect().width);
    const charBefore = await page.evaluate(() => JSON.stringify(rosterCur()));
    const fullWidth = await widthOf(magic);
    await choose(abilities, "half");
    await choose(magic, "half");
    assert.ok(await widthOf(abilities) < fullWidth * 0.6);
    assert.ok(await widthOf(magic) < fullWidth * 0.6);
    assert.ok(Math.abs((await abilities.boundingBox()).y - (await magic.boundingBox()).y) < 2, "two compact boxes share a row");
    await magic.locator("summary").filter({hasText:"Crystal of Reflow"}).press("Enter");
    const ruleText = magic.locator("details[open] p").first();
    const textHalf = await ruleText.boundingBox();
    assert.match(await ruleText.textContent(), /The next paragraph stays readable/);
    assert.equal(await ruleText.evaluate(el => el.clientWidth === el.scrollWidth), true, "long rules wrap without horizontal overflow");
    const textSize = await ruleText.evaluate(el => getComputedStyle(el).fontSize);
    await choose(magic, "full");
    assert.ok((await ruleText.boundingBox()).height < textHalf.height, "text reflows vertically when widened");
    assert.equal(await ruleText.evaluate(el => getComputedStyle(el).fontSize), textSize);
    const featuresNotes = page.locator("#sec-features"), textarea = featuresNotes.locator("textarea");
    const noteHeight = (await textarea.boundingBox()).height;
    await choose(featuresNotes, "full");
    assert.ok((await textarea.boundingBox()).height < noteHeight, "notes grow or shrink to fit a changed section width");
    assert.equal(await textarea.inputValue(), longRules);
    assert.equal(await page.evaluate(() => JSON.stringify(rosterCur())), charBefore);
    await page.reload();
    await abilities.locator(".sheet-section-width").waitFor();
    assert.equal(await abilities.locator(".sheet-section-width").inputValue(), "half");
    assert.equal(await magic.locator(".sheet-section-width").inputValue(), "full");
    await choose(magic, "");
    assert.equal(await magic.getAttribute("data-section-width"), null, "Auto restores the default");
    console.log("PASS adjustable Standard widths, reflow, remembered settings and unchanged character data");

    await page.setViewportSize({ width: 601, height: 820 });
    await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
    /* the name field sits behind the header card's pencil since 2026-12-16; the card shows the name */
    assert.equal(await page.locator("#ruSheetSummary h2").isVisible(), true);
    assert.equal(await page.locator(".sheet-boxes").isVisible(), true);
    assert.equal(await page.locator("#rollDock").evaluate(dock => getComputedStyle(dock).position), "fixed");
    const cdp = await context.newCDPSession(page);
    for (const width of [600, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
      await tab("More").waitFor();
      assert.equal(await activeTab(), "More");
      await tab("Play").tap();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await tab("More").tap();
    }
    await tab("Gear").tap();
    assert.equal(await magic.locator(".sheet-section-width").isVisible(), false);
    await magic.locator("summary").filter({hasText:"Crystal of Reflow"}).tap();
    assert.equal(await magic.locator("details[open] p").first().evaluate(el => el.clientWidth === el.scrollWidth), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await tab("More").tap();
    console.log("PASS the 600px breakpoint, 320px width, and laptop rendering at 601px");

    // A saved Gestalt sheet uses the same phone navigation, but its own controls and rules.
    await page.evaluate(() => {
      const g = { id: "phone-gestalt", name: "Aldric Gestalt", ed: "2024", ruleset: "gestalt", rulesVersion: 1,
        gestaltVariant: "balanced", characterLevel: 5, race: "Dwarf", bg: "Sage", align: "True neutral",
        classTracks: [{id:"A",classes:[{classId:"Wizard",level:5,subclassId:"2024|phb-2024|Wizard|Evoker"}]},
          {id:"B",classes:[{classId:"Cleric",level:5,subclassId:"2024|phb-2024|Cleric|Life Domain"}]}],
        gestaltOptions: {allowMulticlassing:false,abilityScoreMethod:"point-buy-32",startingEquipmentTrack:"A"},
        gestaltBuild: {abilities:{method:"point-buy-32",base:{str:8,dex:12,con:14,int:15,wis:14,cha:8},bonus:{str:0,dex:0,con:0,int:2,wis:1,cha:0}},
          saves:["wis","int"],skills:["Insight","Medicine","Religion"],hp:{method:"fixed"}},
        hpCur:2,hpTemp:3,conds:{poisoned:true},conc:{spell:"Bless",cls:"Cleric"},
        inv:[{id:"i-gestalt-mace",n:"Mace",qty:1,note:"",equip:true}],
        prepared:[{n:"Bless",l:1,ed:"2024",cls:"Cleric"}]};
      const error = CharacterProgression.gestaltRecordError(g);
      if (error) throw new Error(error);
      PCS.roster.push(g); RC.id = g.id; pcPersist(); renderRosterTab();
    });
    assert.equal(await activeTab(), "Play");
    assert.match(await page.locator(".mobile-sheet-quick").innerText(), /Aldric Gestalt.*Poisoned.*Bless/s);
    assert.equal(await page.locator("#sheet-panel-play #sec-gbatk").isVisible(), true);
    await page.locator("#sheet-panel-play [data-gbturnstart]").tap();
    assert.equal(await page.locator("#sheet-panel-play [data-gbturnnext]").isVisible(), true);
    await tab("Gear").tap();
    assert.equal(await page.locator("#sheet-panel-gear #sec-gbgear").isVisible(), true);
    assert.equal(await page.locator("[data-quick-vital=hpTemp]").textContent(), "3");
    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.equal(await activeTab(), "Gear");
    assert.equal(await page.locator("[data-quick-hp]").inputValue(), "1");
    await page.getByRole("button", { name: "Decrease current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 0 && !rosterCur().conc && rosterCur().death.s === 0));
    await tab("Play").tap(); /* the strip's status buttons show only on Play */
    await page.locator('.mobile-sheet-quick [data-jump="gbturn"]').tap();
    assert.equal(await activeTab(), "Play");
    assert.equal(await page.locator("[data-gbdeathstate]").isVisible(), true);
    await page.getByRole("button", { name: "Increase current HP" }).tap();
    assert.ok(await page.evaluate(() => rosterCur().hpCur === 1 && !rosterCur().death));
    await page.locator('[data-table-details="vitals"] > summary').tap();
    if (!(await page.locator("#sec-gbres").isVisible())) await page.locator('[data-table-details="vitals"] > summary').tap();
    assert.equal(await page.locator('#sec-gbres [data-gbrest="short"]').isVisible(), true);

    for (const name of ["Play", "Spells", "Skills", "Gear", "More"]) {
      await tab(name).tap();
      await assertSheetPalette(name);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, "Gestalt " + name + " fits 320px");
    }
    await tab("Skills").tap();
    assert.equal(await page.locator("#sheet-panel-skills [data-gbskill]").count(), 18);
    assert.equal(await page.locator("#sheet-panel-skills [data-gbsave]").count(), 0);
    await page.getByRole("button",{name:"Saving throws in Character setup"}).tap();
    assert.equal(await activeTab(),"Play");
    assert.equal(await page.locator("#sec-gbscores [data-gbsave]:visible").count(), 6);
    assert.equal(await page.locator("#sec-gbscores button[data-gbsaveroll]:visible").count(),6);
    assert.equal(await page.locator("#rollDock").evaluate(dock=>getComputedStyle(dock).position),"fixed");
    for (const name of ["Skills","Spells","Gear","More","Play"]) {
      await tab(name).tap();
      assert.equal(await page.locator("#rollDock [data-rdtoggle]").isVisible(),true,`Gestalt Rolls floats on ${name}`);
    }
    await tab("More").tap();
    await page.getByRole("button",{name:"Character setup on Play"}).tap();
    assert.equal(await activeTab(),"Play");
    assert.equal(await page.locator("#sec-gbscores [data-gbedit]").isVisible(), true);
    assert.equal(await page.locator("#sheet-panel-more [data-gbedit]").count(), 0);
    await tab("More").tap();
    await page.locator('[data-table-details="features"] > summary').tap();
    assert.equal(await page.locator("#sheet-panel-more #sec-features").isVisible(), true);
    await tab("Spells").tap();
    assert.equal(await page.locator("#sheet-panel-spells [data-gbcaster]").count(), 2);
    await page.locator('#sheet-panel-spells [data-gbcaster="Cleric"] [data-gbspellref="Bless"]').first().tap();
    assert.equal(await page.getByRole("dialog", {name:"Bless"}).isVisible(), true);
    await page.getByRole("dialog", {name:"Bless"}).getByRole("button", {name:"Close",exact:true}).tap();
    await switcher.tap();
    await page.getByRole("button", {name:/Bera Test/}).tap();
    assert.equal(await activeTab(), "More");
    await switcher.tap();
    await page.getByRole("button", {name:/Aldric Gestalt/}).tap();
    assert.equal(await activeTab(), "Spells");
    await page.reload();
    await tab("Spells").waitFor();
    assert.equal(await activeTab(), "Spells");
    await page.setViewportSize({width:1100,height:850});
    await page.waitForFunction(() => !document.body.classList.contains("phone-table"));
    await page.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])").waitFor();
    assert.match(await page.locator("#ruSheetSummary .ru-sheet-identity-meta").textContent(), /Wizard \/ Cleric/);
    assert.equal(await page.locator("#rosterMain > .gb-sheet [data-gbprogressions]").isVisible(), true);
    assert.equal(await page.locator("#rosterMain > .gb-sheet #sec-spells").isVisible(), true);
    assert.equal(await page.locator("#rosterMain > .gb-sheet #sec-gbgear").isVisible(), true);
    assert.equal(await page.locator("#sheetTablePanels").count(), 0);
    const features = page.locator("#sec-features"), gbWidth = features.locator(".sheet-section-width");
    assert.equal(await gbWidth.inputValue(), "", "Standard choices don't carry over to Gestalt");
    const gestaltFull = await widthOf(features);
    await gbWidth.selectOption("half");
    assert.ok(await widthOf(features) < gestaltFull * 0.6);
    await gbWidth.selectOption("full");
    assert.equal(await widthOf(features), gestaltFull);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("dmforge.sheetWidths.v1"))["standard|abilities"]), "half");

    async function checkLongStatusLabels(name) {
      await page.setViewportSize({width:320,height:800});
      await page.evaluate(() => {
        const c=rosterCur();
        c.conds={blinded:true,charmed:true,deafened:true,frightened:true,grappled:true,poisoned:true,prone:true,restrained:true};
        c.conc={spell:"Protection from Evil and Good",cls:"Cleric"};
        renderRosterMain();
      });
      await tab("Play").tap(); /* the strip's status bubbles show only on Play */
      const fit=await page.locator(".table-strip-status button").evaluateAll(buttons=>buttons.map(el=>{
        const range=document.createRange();range.selectNodeContents(el);
        const box=el.getBoundingClientRect(), fragments=[...range.getClientRects()];
        return {label:el.textContent,wrap:getComputedStyle(el).whiteSpace,lines:fragments.length,
          fits:box.height>=44 && fragments.every(rect=>rect.left>=box.left-.5 && rect.right<=box.right+.5 && rect.top>=box.top-.5 && rect.bottom<=box.bottom+.5)};
      }));
      assert.equal(fit.length,2);
      assert.match(fit[0].label,/Blinded.*Poisoned.*Restrained/);
      assert.match(fit[1].label,/Protection from Evil and Good/);
      assert.ok(fit.every(x=>x.fits&&x.wrap==="normal"&&x.lines>1),name+" "+JSON.stringify(fit));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
      console.log("PASS "+name+" long condition and concentration labels wrap inside their bubbles at 320px");
      await page.setViewportSize({width:390,height:844});
    }
    await checkLongStatusLabels("Gestalt");
    // Both saved character types expose the same deliberate delete action.
    await page.setViewportSize({width:390,height:844});
    await tab("More").tap();
    const deleteButton = page.locator("#sheet-panel-more").getByRole("button",{name:"Delete character",exact:true});
    await deleteButton.tap();
    assert.match(await page.locator("#modalMsg").textContent(),/Aldric Gestalt/);
    await page.locator("#modalNo").tap();
    assert.ok(await page.evaluate(() => PCS.roster.some(x => x.name === "Aldric Gestalt")));
    await deleteButton.tap();
    await page.locator("#modalYes").tap();
    await page.waitForFunction(() => !PCS.roster.some(x => x.name === "Aldric Gestalt"));
    await switcher.tap();
    await page.getByRole("button",{name:/Bera Test/}).tap();
    await checkLongStatusLabels("Standard");
    await tab("More").tap();
    await deleteButton.tap();
    assert.match(await page.locator("#modalMsg").textContent(),/Bera Test/);
    await page.locator("#modalYes").tap();
    await page.waitForFunction(() => !PCS.roster.some(x => x.name === "Bera Test"));
    await page.reload();
    await page.waitForFunction(() => PCS.roster.length === 1);
    assert.ok(await page.evaluate(() => PCS.roster.every(x => !["Aldric Gestalt","Bera Test"].includes(x.name))));
    console.log("PASS Standard and Gestalt deletion on mobile, cancellation and reload persistence");

    assert.deepEqual(errors, []);
    console.log("PASS Gestalt phone tabs, sticky HP, turn controls, spell details, 320px layout, and desktop sheet");

  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });

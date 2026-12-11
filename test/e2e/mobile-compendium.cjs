// Build with npm run build, then run node test/e2e/mobile-compendium.cjs.
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve, sep, extname } = require("node:path");
const { chromium, devices } = require("playwright");

const publicRoot = resolve(__dirname, "../../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = resolve(publicRoot, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(publicRoot + sep)) throw new Error("outside public");
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(data);
  } catch { res.writeHead(404).end(); }
});
const size = async (loc, n = 44) => assert.ok((await loc.boundingBox()).height >= n);
const noHorizontalOverflow = async page => assert.equal(await page.evaluate(() =>
  document.documentElement.scrollWidth <= innerWidth), true);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    const url = "http://127.0.0.1:" + server.address().port + "/#compendium";
    browser = await chromium.launch();
    const errors = [];
    async function open(options) {
      const context = await browser.newContext({ ...options, reducedMotion: "reduce", serviceWorkers: "block" });
      await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(url);
      await page.locator("#compendiumResults [data-compendium-result]").first().waitFor();
      return page;
    }

    const mobile = await open(devices["iPhone 13"]);
    const results = mobile.locator("#compendiumResults [data-compendium-result]");
    const count = mobile.locator("#compendiumCount"), query = mobile.locator("#compendiumQuery");
    const filters = mobile.locator("#compendiumForm :is(input,select)");
    const bottom = mobile.locator("#compendiumPhonePages");
    const mainFrame = pg => pg.evaluate(() => ["#view-compendium > .card",".compendium-filters",".compendium-entry"].map(selector=>{
      const frame = getComputedStyle(document.querySelector(selector),"::after");
      return frame.borderImageSource.includes("ru-home-antique-frame") && frame.pointerEvents==="none" && frame.opacity==="1" && frame.mixBlendMode==="normal";
    }));
    assert.deepEqual(await mainFrame(mobile),[true,true,true],"outer frames are visible before the first click");

    assert.equal(await results.count(), 20);
    assert.match(await count.textContent(), /^Showing 1–20/);
    for (const filter of await filters.all()) await size(filter);
    await size(results.first());
    assert.equal(await bottom.getByRole("button", { name: "Previous page" }).isDisabled(), true);
    const first = await results.first().textContent();
    await bottom.getByRole("button", { name: "Next page" }).tap();
    assert.match(await count.textContent(), /^Showing 21–40/);
    assert.equal(await count.evaluate(el => document.activeElement === el), true);
    assert.notEqual(await results.first().textContent(), first);
    assert.ok((await count.boundingBox()).y < 250, "pager moves the viewport back to the results");
    await bottom.getByRole("button", { name: "Previous page" }).focus();
    await mobile.keyboard.press("Enter");
    assert.equal(await results.first().textContent(), first);

    // Search the whole catalog independently of page boundaries and do not scroll or blur while typing.
    await mobile.locator("#compendiumType").selectOption("Spell");
    await query.fill("fireb");
    const fireball = mobile.getByRole("button", { name: /Fireball.*Spell/ }).first();
    await fireball.waitFor();
    assert.equal(await query.evaluate(el => document.activeElement === el), true);
    assert.equal(await bottom.isVisible(), false);
    await mobile.setViewportSize({ width: 320, height: 690 });
    await noHorizontalOverflow(mobile);
    await fireball.tap();
    const reference = mobile.locator("#characterReference[open]");
    assert.equal(await reference.getAttribute("data-compendium-reader"),"modal");
    assert.equal(await reference.evaluate(el=>el.matches(":modal")),true);
    const rules = reference.getByRole("tab", { name: "Rules" });
    assert.ok(await reference.evaluate(el=>getComputedStyle(el).borderImageSource.includes("ru-home-antique-frame")));
    assert.ok(await rules.evaluate(el=>parseFloat(getComputedStyle(el).borderTopLeftRadius)>10 && getComputedStyle(el).borderImageSource==="none"));

    assert.equal(await rules.getAttribute("aria-selected"), "true", "spells open on Rules by default");
    await size(rules);
    const overview = reference.getByRole("tab", { name: "Overview" });
    await overview.tap();
    assert.equal(await overview.getAttribute("aria-selected"), "true");
    await rules.tap();
    assert.equal(await reference.getByText("Casting time").isVisible(), true);
    assert.equal(await reference.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await reference.getByRole("button", { name: "Close" }).tap();
    await mobile.waitForFunction(() => document.activeElement.matches("[data-compendium-result]"));

    // Rotate while staying on the same page and with the same controls/text.
    await mobile.setViewportSize({ width: 844, height: 390 });
    assert.equal(await query.inputValue(), "fireb");
    await fireball.tap();
    assert.equal(await reference.evaluate(el => Math.abs(el.getBoundingClientRect().width - innerWidth) <= 1), true);
    await size(reference.getByRole("button", { name: "Close" }));
    await mobile.keyboard.press("Escape");
    assert.equal(await reference.isVisible(), false);
    await query.fill("");
    await mobile.waitForFunction(() => /^Showing 1–20/.test(document.getElementById("compendiumCount").textContent));
    await noHorizontalOverflow(mobile);
    assert.equal(await bottom.isVisible(), true);

    // An edition-locked campaign keeps its restrictions on the phone. Tasha-only Rune Knight stays excluded.
    await mobile.evaluate(() => {
      const campaign = { ...blankCampaign(), sourceRules: { edition: "2014", books: [], homebrew: false, strict: true } };
      Store.save(campaign);
      activeId = campaign.id;
    });
    await mobile.locator("#compendiumType").selectOption("Subclass");
    await query.fill("Rune Knight");
    await mobile.waitForFunction(() => document.getElementById("compendiumCount").textContent.startsWith("0 matches"));
    assert.equal(await mobile.locator("#compendiumEdition").isDisabled(), true);
    assert.equal(await mobile.locator("#compendiumEdition").inputValue(), "2014");
    assert.equal(await results.count(), 0);

    const desktop = await open({ viewport: { width: 1280, height: 900 } });
    assert.equal(await desktop.locator("#compendiumResults [data-compendium-result]").count(), 60);
    assert.deepEqual(await mainFrame(desktop),[true,true,true],"desktop list uses the same frame");

    assert.equal(await desktop.locator("#compendiumPhonePages").isVisible(), false);
    await desktop.getByRole("button", { name: "Next page" }).click();
    assert.match(await desktop.locator("#compendiumCount").textContent(), /^Showing 61–120/);
    // The desktop list stays live beside the reader, while the same phone result is full-screen.
    await desktop.locator("#compendiumType").selectOption("Spell");
    const dQuery = desktop.locator("#compendiumQuery");
    const dReader = desktop.locator("#characterReference[open]");
    await dQuery.fill("fireball");
    const dSpell = desktop.getByRole("button",{name:/Fireball.*Spell/}).first();
    assert.match(await dSpell.locator(".compendium-result-meta").textContent(),/Level 3.*Action/i);
    await dSpell.click();
    assert.equal(await dReader.getAttribute("data-compendium-reader"),"inline");
    const spellRow = await dSpell.boundingBox(), spellReader = await dReader.boundingBox();
    assert.ok(spellRow.x+spellRow.width < spellReader.x,"the spell list sits beside the reader");
    assert.equal(await dReader.getByRole("tab",{name:"Rules",exact:true}).getAttribute("aria-selected"),"true");
    assert.equal(await dReader.locator("[data-sp]").count(),0,"Compendium stays read-only");
    await dReader.getByRole("tab",{name:"Overview",exact:true}).click();
    assert.equal(await dReader.getByRole("tabpanel").getByRole("link",{name:"2024 Basic Rules: Fireball"}).isVisible(),true);
    await dQuery.fill("bless");
    await dReader.waitFor({state:"hidden"});
    const bless = desktop.locator("#compendiumResults [data-compendium-result]").filter({has:desktop.getByText("Bless",{exact:true})}).first();
    assert.match(await bless.locator(".compendium-result-meta").textContent(),/Level 1.*Concentration/i);
    await bless.click();
    assert.equal(await dReader.locator("h2").textContent(),"Bless");
    assert.equal(await dReader.getByText("Casting time",{exact:true}).isVisible(),true);
    await desktop.locator("#compendiumType").selectOption("Monster");
    await dReader.waitFor({state:"hidden"});
    console.log("PASS Spell reader: casting labels, Rules default, sourced Overview, read-only details, live desktop search.");
    const featPhone = await open(devices["iPhone 13"]);
    await featPhone.setViewportSize({ width: 320, height: 690 });
    for (const [pg, wide] of [[desktop, true], [featPhone, false]]) {
      await pg.locator("#compendiumEdition").selectOption("2024");
      await pg.locator("#compendiumType").selectOption("Feat");
      const search = pg.locator("#compendiumQuery");
      await search.fill("grappler");
      const rows = pg.locator("#compendiumResults [data-compendium-result]");
      const book = rows.filter({ hasText: /Grappler.*Book reference/ }).first();
      assert.match(await book.locator(".compendium-result-meta").textContent(), /General.*Level 4.*Strength or Dexterity 13/);
      await book.click();
      const reader = pg.locator("#characterReference[open]");
      assert.equal(await reader.getAttribute("data-compendium-reader"), wide ? "inline" : "modal");
      assert.equal(await reader.evaluate(el => el.matches(":modal")), !wide);
      assert.equal(await reader.getByRole("tab", {name:"Overview"}).getAttribute("aria-selected"), "true");
      assert.match(await reader.getByRole("tabpanel").innerText(), /Level 4.*Strength or Dexterity 13/);
      await reader.getByRole("tab", {name:"Rules"}).click();
      assert.match(await reader.getByRole("tabpanel").innerText(), /Source:.*p\. ?204/);
      assert.equal(await reader.locator("[data-ftadd]").count(), 0, "Compendium is read-only");
      assert.equal(await reader.evaluate(el => el.scrollWidth <= el.clientWidth), true);
      if (wide) {
        const rowBox = await book.boundingBox(), readerBox = await reader.boundingBox();
        assert.ok(rowBox.x + rowBox.width < readerBox.x, "the feat list sits beside the reader");
        await pg.locator("#compendiumEdition").selectOption("2014");
        await reader.waitFor({state:"hidden"});
        const legacy = rows.filter({hasText:/Grappler.*2014/}).first();
        assert.match(await legacy.locator(".compendium-result-meta").textContent(),/(?:STR|Strength) 13/);
        assert.doesNotMatch(await legacy.textContent(),/Level 4/);
      } else {
        await size(reader.getByRole("button", {name:"Close",exact:true}));
        await reader.getByRole("button", {name:"Close",exact:true}).tap();
        await pg.waitForFunction(() => document.activeElement.matches("[data-compendium-result]"));
        assert.equal(await book.evaluate(el => el === document.activeElement), true);
      }
      assert.equal(await search.inputValue(), "grappler");
      await search.fill("alert");
      const alert = rows.filter({hasText:/Alert.*SRD/}).first();
      await alert.click();
      assert.equal(await reader.getByRole("tab", {name:"Overview"}).getAttribute("aria-selected"),"true");
      await reader.getByRole("tab", {name:"Rules"}).click();
      assert.equal(await reader.locator("[data-feat-source]").isVisible(),true);
      await reader.getByRole("button",{name:"Close",exact:true}).click();
      await reader.waitFor({state:"hidden"});
      await pg.locator("#compendiumType").selectOption("");
      await rows.filter({has:pg.getByText("Alert",{exact:true})}).first().click();
      assert.equal(await reader.getAttribute("data-compendium-reader"),wide ? "inline" : "modal","mixed results use the shared reader");
      await reader.getByRole("button",{name:"Close",exact:true}).click();
      await noHorizontalOverflow(pg);
    }
    await featPhone.context().close();
    await desktop.goto(url.replace("#compendium", "#feats"));
    await desktop.locator("#ftQ").fill("Grappler");
    const standalone = desktop.locator("#ftList .ft-card").filter({has:desktop.locator("b").filter({hasText:/^Grappler$/})});
    assert.ok(await standalone.first().isVisible(), "standalone Feats retains its own catalog");
    assert.equal(await desktop.locator("#ftOk").isVisible(), true, "standalone eligibility filter is unchanged");
    await desktop.goto(url);
    console.log("PASS Feat reader: prerequisites from each printing, Overview default, full Rules, read-only, phone focus and mixed-search reader.");
    const itemPhone = await open(devices["iPhone 13"]);
    await itemPhone.setViewportSize({ width: 320, height: 690 });
    for (const [pg, wide] of [[desktop, true], [itemPhone, false]]) {
      await pg.locator("#compendiumEdition").selectOption("2024");
      await pg.locator("#compendiumType").selectOption("Item");
      const search = pg.locator("#compendiumQuery");
      const rows = pg.locator("#compendiumResults [data-compendium-result]");
      const find = name => rows.filter({has:pg.getByText(name, {exact:true})}).first();
      const reader = pg.locator("#characterReference[open]");
      await search.fill("wand of fireballs");
      const wand = find("Wand of Fireballs");
      assert.match(await wand.locator(".compendium-result-meta").textContent(),/Wand.*Rare.*Requires attunement/i);
      await wand.click();
      assert.equal(await reader.getAttribute("data-compendium-reader"),wide ? "inline" : "modal");
      assert.equal(await reader.evaluate(el=>el.matches(":modal")), !wide);
      assert.match(await reader.innerText(),/spellcaster/i);
      assert.equal(await reader.locator("[data-it]").count(),0,"the Compendium offers no acquisition controls");
      assert.equal(await wand.getAttribute("aria-current"),"true");
      assert.equal(await reader.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      const close = reader.getByRole("button",{name:"Close",exact:true});
      if (wide) {
        const result = await wand.boundingBox(), details = await reader.boundingBox();
        assert.ok(result.x + result.width < details.x,"the item list stays beside the reader");
        await search.fill("backpack");
        await reader.waitFor({state:"hidden"});
      } else {
        await size(close);
        await close.tap();
        await pg.waitForFunction(()=>document.activeElement.matches("[data-compendium-result]"));
        assert.equal(await wand.evaluate(el=>el===document.activeElement),true);
        assert.equal(await search.inputValue(),"wand of fireballs");
        await search.fill("backpack");
      }
      await find("Backpack").click();
      assert.equal(await reader.getByRole("tab",{name:"Overview"}).getAttribute("aria-selected"),"true");
      await reader.getByRole("tab",{name:"Rules"}).click();
      assert.match(await reader.getByRole("tabpanel").innerText(),/Adventuring Gear/i);
      assert.equal(await reader.locator("[data-it]").count(),0);
      await close.click();
      await reader.waitFor({state:"hidden"});
      await search.fill("potion of healing");
      const potion = find("Potion of Healing");
      assert.match(await potion.locator(".compendium-result-meta").textContent(), /\bCommon\b/i,
        "equipment with a magic rarity shows it");
      await pg.locator("#compendiumEdition").selectOption("2014");
      await search.fill("silvered weapon");
      const book = rows.filter({hasText:/Silvered Weapon.*Book reference/}).first();
      await book.click();
      assert.equal(await reader.getAttribute("data-compendium-reader"),wide ? "inline" : "modal");
      assert.match(await reader.innerText(),/Reference only.*sourcebook|short summary.*sourcebook/i);
      assert.match(await reader.innerText(),/Rarity · none/);
      await close.click();
      await noHorizontalOverflow(pg);
    }
    await itemPhone.context().close();
    await desktop.goto(url.replace("#compendium","#items"));
    await desktop.locator("#itQ").fill("Wand of Fireballs");
    await desktop.locator('#itList [data-it="toggle"]').filter({hasText:"Wand of Fireballs"}).first().click();
    if(await desktop.locator("#characterReference[open]").getByRole("tab",{name:"Rules"}).count()) await desktop.locator("#characterReference[open]").getByRole("tab",{name:"Rules"}).click();
    assert.equal(await desktop.locator('#characterReference[open] [data-it="give"]').first().isVisible(),true);
    assert.equal(await desktop.locator('#characterReference[open] [data-it="loot"]').first().isVisible(),true);
    await desktop.goto(url);
    console.log("PASS Item reader: edition and source, attunement, equipment Overview/Rules, reference-only status, phone focus, standalone item actions.");
    const guidePhone = await open(devices["iPhone 13"]);
    for (const [pg, wide] of [[desktop, true], [guidePhone, false]]) {
      await pg.locator("#compendiumEdition").selectOption("2024");
      await pg.locator("#compendiumType").selectOption("Monster");
      const filter = pg.locator("#compendiumQuery");
      await filter.fill("wolf");
      const wolf = pg.locator("#compendiumResults [data-compendium-result]").filter({has:pg.getByText("Wolf",{exact:true})}).first();
      await wolf.click();
      const reader = pg.locator("#characterReference[open]");
      assert.equal(await reader.getAttribute("data-compendium-reader"), wide ? "inline" : "modal");
      assert.equal(await reader.evaluate(el=>el.matches(":modal")), !wide);
      assert.equal(await wolf.getAttribute("aria-current"),"true");
      assert.equal(await reader.getByRole("tab",{name:"Stat block"}).getAttribute("aria-selected"),"true");
      assert.match(await reader.locator(".statblock").innerText(),/Armor Class.*Hit Points/s);
      await reader.getByRole("tab",{name:"Stat block"}).focus();
      await pg.keyboard.press("ArrowRight");
      assert.equal(await reader.getByRole("tab",{name:"Overview"}).getAttribute("aria-selected"),"true");
      assert.equal(await reader.locator(".statblock").isVisible(),false);
      assert.match(await reader.getByRole("tabpanel").innerText(),/Appearance|Creature at a glance/);
      if (wide) {
        const rowBox=await wolf.boundingBox(), readerBox=await reader.boundingBox();
        assert.ok(rowBox.x+rowBox.width<readerBox.x,"the selected result sits left of the reader");
        await pg.locator("#compendiumResults [data-compendium-result]").filter({has:pg.getByText("Dire Wolf",{exact:true})}).first().click();
        assert.equal(await reader.locator("h2").textContent(),"Dire Wolf");
        assert.equal(await reader.getByRole("tab",{name:"Stat block"}).getAttribute("aria-selected"),"true","a new monster opens on Stat Block");
      } else {
        const box=await reader.boundingBox();
        assert.equal(Math.round(box.width),await pg.evaluate(()=>innerWidth));
        assert.equal(Math.round(box.height),await pg.evaluate(()=>innerHeight));
        await size(reader.getByRole("button",{name:"Close",exact:true}));
      }
      await reader.getByRole("button",{name:"Close",exact:true}).click();
      await reader.waitFor({state:"hidden"});
      if (!wide) assert.equal(await wolf.evaluate(el=>el === document.activeElement),true,"closing restores focus to the result");
      assert.equal(await filter.inputValue(),"wolf");
      await noHorizontalOverflow(pg);
    }
    await desktop.locator("#compendiumType").selectOption("");
    await guidePhone.context().close();
    console.log("PASS Monster field guide: independent desktop list, phone full screen, Stat Block first, keyboard Overview, selection and focus.");
    // A source-specific monster image is a personal overlay; rules and other entries never gain edit controls.
    const ref = pg => pg.locator("#characterReference[open]");
    const artwork = pg => ref(pg).locator(".compendium-monster-art");
    const chooseMonster = async (pg, ed, source) => {
      await pg.locator("#compendiumEdition").selectOption(ed);
      await pg.locator("#compendiumType").selectOption("Monster");
      await pg.locator("#compendiumQuery").fill("Owlbear");
      await pg.locator("#compendiumResults [data-compendium-result]").filter({hasText:source}).first().click();
      await artwork(pg).locator("button:not([hidden])").first().waitFor();
    };
    const picture = async (pg, w, h) => Buffer.from(await pg.evaluate(([w,h])=>{
      const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#451e17";ctx.fillRect(0,0,w,h);
      return canvas.toDataURL("image/png").split(",")[1];
    },[w,h]),"base64");
    const file = (pg,buffer,mimeType="image/png") => artwork(pg).locator("input").setInputFiles({name:"creature",mimeType,buffer});
    const artPage = await open({ viewport: { width: 1280, height: 900 } });
    await chooseMonster(artPage,"2024","SRD 5.2");
    const statsBefore = await ref(artPage).locator(".statblock").innerText();
    assert.ok(await artwork(artPage).evaluate(el=>getComputedStyle(el).borderImageSource.includes("ru-home-antique-frame")));
    assert.ok(await ref(artPage).evaluate(el=>getComputedStyle(el).borderImageSource.includes("ru-home-antique-frame")));

    await file(artPage,Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"));
    await artwork(artPage).getByText("Choose a PNG").waitFor();
    assert.equal(await artwork(artPage).locator("img").isVisible(),false);
    await file(artPage,await picture(artPage,1200,600));
    await artwork(artPage).getByText("Image saved.",{exact:true}).waitFor();
    await artPage.waitForFunction(()=>document.querySelector(".compendium-monster-art img").naturalWidth===768);
    assert.equal(await artwork(artPage).locator("img").evaluate(el=>el.naturalHeight),384);
    assert.equal(await ref(artPage).locator(".statblock").innerText(),statsBefore);
    await ref(artPage).getByRole("button",{name:"Close"}).click();
    await chooseMonster(artPage,"2014","SRD 5.1");
    await artwork(artPage).getByRole("button",{name:"Add image",exact:true}).waitFor();
    assert.equal(await artwork(artPage).locator("img").isVisible(),false);
    await ref(artPage).getByRole("button",{name:"Close"}).click();
    await artPage.reload();
    await chooseMonster(artPage,"2024","SRD 5.2");
    await artwork(artPage).getByRole("button",{name:"Replace image",exact:true}).waitFor();
    await artPage.setViewportSize({width:390,height:800});
    await size(artwork(artPage).getByRole("button",{name:"Replace image",exact:true}));
    assert.equal(await ref(artPage).evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    await file(artPage,await picture(artPage,400,800));
    await artwork(artPage).getByText("Image saved.",{exact:true}).waitFor();
    await artPage.waitForFunction(()=>document.querySelector(".compendium-monster-art img").naturalHeight===768);
    assert.equal(await artwork(artPage).locator("img").evaluate(el=>el.naturalWidth),384);
    await artwork(artPage).getByRole("button",{name:"Remove image",exact:true}).click();
    await artwork(artPage).getByText("Image removed.",{exact:true}).waitFor();
    assert.equal(await artwork(artPage).locator("img").isVisible(),false);
    await ref(artPage).getByRole("button",{name:"Close"}).click();
    // A previously signed-in user and the local browser roster do not share artwork.
    await artPage.evaluate(()=>{ Portal.characterScope=()=>"private:art-test-user-a"; });
    await chooseMonster(artPage,"2024","SRD 5.2");
    await file(artPage,await picture(artPage,80,80));
    await artwork(artPage).getByText("Image saved.",{exact:true}).waitFor();
    await ref(artPage).getByRole("button",{name:"Close"}).click();
    await artPage.evaluate(()=>{ Portal.characterScope=()=>"campaign:art-test-user-b:test-campaign"; });
    await chooseMonster(artPage,"2024","SRD 5.2");
    await artwork(artPage).getByRole("button",{name:"Add image",exact:true}).waitFor();
    assert.equal(await artwork(artPage).locator("img").isVisible(),false);
    await ref(artPage).getByRole("button",{name:"Close"}).click();
    await artPage.evaluate(()=>{ Portal.characterScope=()=>"campaign:art-test-user-a:test-campaign"; });
    await chooseMonster(artPage,"2024","SRD 5.2");
    await artwork(artPage).getByRole("button",{name:"Replace image",exact:true}).waitFor();
    assert.equal(await artwork(artPage).locator("img").isVisible(),true);
    console.log("PASS monster art upload, validation, resize, replace, delete, reload, phone layout, source and account isolation.");
    // The common frame must cover real entries from every category, not just monsters.
    const representative=[["Class","Wizard"],["Subclass","Evoker"],["Species","Elf"],["Background","Acolyte"],
      ["Feat","Alert"],["Spell","Fireball"],["Item","Longsword"],["Monster","Owlbear"],["Other rules","Concentration"]];
    for (const pg of [desktop,artPage]) {
      if (await ref(pg).isVisible()) await ref(pg).getByRole("button",{name:"Close",exact:true}).click();
      for(const [type, query] of representative){
        await pg.locator("#compendiumType").selectOption(type);
        await pg.locator("#compendiumQuery").fill(query);
        await pg.locator("#compendiumResults [data-compendium-result]").filter({hasText:new RegExp(query,"i")}).first().click();
        const dialog=ref(pg);
        const wide = pg === desktop;
        assert.equal(await dialog.getAttribute("data-compendium-reader"), wide ? "inline" : "modal", type);
        assert.equal(await dialog.evaluate(el=>el.matches(":modal")), !wide, type);
        if (wide) assert.equal(await dialog.evaluate(el=>el.parentElement.id),"compendiumFieldReader",type);
        assert.ok(await dialog.evaluate(el=>getComputedStyle(el).borderImageSource.includes("ru-home-antique-frame")),type);
        assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),type+" has no horizontal dialog overflow");
        assert.ok(await dialog.evaluate(el=>{
          const rim=el.getBoundingClientRect(), title=el.querySelector(".character-reference-heading").getBoundingClientRect();
          const css=getComputedStyle(el);
          return parseFloat(css.borderTopWidth)>=10 && title.top>=rim.top+parseFloat(css.borderTopWidth)-1
            && title.left>=rim.left+parseFloat(css.borderLeftWidth) && title.right<=rim.right-parseFloat(css.borderRightWidth);
        }),type+" title and its sticky surface sit inside the frame");
        assert.ok(await pg.locator("#compendiumResults .camp-item").evaluateAll(rows=>rows.every(row=>{
          const art=getComputedStyle(row,"::before");
          return ["none","normal"].includes(art.content) && art.backgroundImage==="none";
        })),type+" result rows do not have artwork strips");
        await dialog.getByRole("button",{name:"Close",exact:true}).click();
      }
    }
    for (const [pg,wide] of [[desktop,true],[artPage,false]]) {
      await pg.locator("#compendiumType").selectOption("");
      await pg.locator("#compendiumQuery").fill("wizard");
      const wizard = pg.locator("#compendiumResults [data-compendium-result]").filter({hasText:/Wizard.*Class/}).first();
      await wizard.click();
      assert.equal(await ref(pg).getAttribute("data-compendium-reader"), wide ? "inline" : "modal");
      assert.equal(await wizard.getAttribute("aria-current"),"true");
      await ref(pg).getByRole("tab",{name:"Progression",exact:true}).click();
      await ref(pg).locator("[data-progression-rows] tbody th").getByText("20",{exact:true}).waitFor();
      if (wide) {
        await pg.setViewportSize({width:920,height:850});
        await pg.waitForFunction(()=>document.getElementById("characterReference").matches(":modal"));
        assert.equal(await ref(pg).getByRole("tab",{name:"Progression",exact:true}).getAttribute("aria-selected"),"true");
        await pg.setViewportSize({width:1280,height:900});
        await pg.waitForFunction(()=>document.getElementById("characterReference").dataset.compendiumReader==="inline");
      }
      await ref(pg).getByRole("button",{name:"Close",exact:true}).click();
      await pg.waitForFunction(()=>document.activeElement.matches("[data-compendium-result]"));
      assert.equal(await pg.locator("#compendiumQuery").inputValue(),"wizard");
    }
    await desktop.setViewportSize({width:1284,height:1046});
    await desktop.locator("#compendiumType").selectOption("Feat");
    await desktop.locator("#compendiumQuery").fill("Aberrant Anatomy");
    await desktop.locator("#compendiumResults .camp-item").filter({hasText:"Aberrant Anatomy"}).first().click();
    const annotated = ref(desktop);
    assert.match(await annotated.locator("h2").textContent(),/Aberrant Anatomy/);
    await annotated.getByRole("tab",{name:"Overview",exact:true}).waitFor();
    if (process.env.COMPENDIUM_REVIEW_SHOT) await desktop.screenshot({path:process.env.COMPENDIUM_REVIEW_SHOT});
    console.log("PASS all nine Compendium categories and mixed search use the shared reader; resize retains progression.");
    assert.deepEqual(errors, []);
    console.log("PASS mobile Compendium paging, filter and reference touch targets, keyboard focus, rotation, campaign filtering, and desktop control.");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

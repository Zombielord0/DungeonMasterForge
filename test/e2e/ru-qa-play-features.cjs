const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const mime = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".webp":"image/webp" };
const server = http.createServer((req,res) => {
  const name = new URL(req.url,"http://test").pathname, file = path.join(root,name === "/" ? "index.html" : name);
  if (!file.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
  fs.readFile(file,(err,body) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200,{"content-type":mime[path.extname(file)] || "application/octet-stream"}).end(body);
  });
});
(async () => {
  await new Promise(r=>server.listen(0,r));
  const url = "http://localhost:" + server.address().port;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block"});
    // Serve the exact build through two isolated host aliases. This checks the
    // browser hostname gates without contacting either real remote site.
    const gates = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block"});
    for (const [host, available] of [["deploy-preview-41--realmsunbound-rpg.netlify.app",true],["realmsunbound-rpg.netlify.app",false]]) {
      const gate = await gates.newPage();
      await gate.route("**/*", async r => {
        const target = new URL(r.request().url());
        const response = await r.fetch({url:url+target.pathname+target.search});
        await r.fulfill({response});
      });
      await gate.goto("https://"+host+(available ? "/" : "/?demo=1"));
      await gate.waitForFunction(()=>typeof ruDemoAllowed==="function");
      assert.equal(await gate.evaluate(()=>ruDemoAllowed()),available);
      assert.equal(await gate.evaluate(()=>window.ruDemoActive),false);
      const firstMenu = gate.locator("#ruTopnav .ru-drop").first();
      await firstMenu.locator("summary").click();
      assert.equal(await firstMenu.locator("[data-ru-play-feature=demo]").isVisible(),available);
      await gate.close();
    }
    await gates.close();
    const normal = await ctx.newPage();
    // Existing local campaign/roster and preferences must not leak into a demo.
    await normal.goto(url);
    await normal.evaluate(() => {
      localStorage.setItem("dmforge.offline","1");
      localStorage.setItem("dmforge.campaigns.v1",'[{"id":"c-qa-existing","name":"Existing local campaign"}]');
      localStorage.setItem("dmforge.ru.phoneActions.v1",'["hp"]');
    });
    await normal.reload();
    await normal.locator("#ruMobileMenu").click();
    await normal.locator("#ruPlayFeatureDrawer [data-ru-play-feature=demo]").waitFor();
    await normal.keyboard.press("Escape");
    const requests = [], errors=[];
    const demo = await ctx.newPage();
    demo.on("request",r=>{ if(new URL(r.url()).pathname.startsWith("/api/") || new URL(r.url()).pathname.startsWith("/.netlify/identity")) requests.push(r.url()); });
    demo.on("pageerror",err=>errors.push(String(err)));
    await demo.goto(url+"/?demo=1#tracker");
    await demo.locator("[data-ru-demo]").waitFor();
    assert.deepEqual(await demo.evaluate(()=>Store.list().map(c=>c.id)),["c-ru-demo-lanternwatch"]);
    assert.equal(await demo.evaluate(()=>PCS.roster.length),2);
    assert.equal(await demo.evaluate(()=>PCS.roster.filter(c=>CharacterProgression.isGestalt(c)).length),1);
    await demo.locator("[data-ru-demo-map]").click();
    await demo.locator("#view-map.active").waitFor();
    assert.equal(await demo.evaluate(()=>currentMap.params.name),"Lanternwatch Vault");
    assert.ok(await demo.evaluate(()=>currentMap.rooms.length>=2));
    await demo.locator("[data-ru-demo] summary").click();
    await demo.getByRole("button",{name:"Approve demo request"}).click();
    assert.match(await demo.locator("[data-ru-demo-status]").textContent(),/Approved/);
    await demo.locator("[data-ru-demo] a[href='#roster']").click();
    await demo.locator("#view-roster.active").waitFor();
    for (const [id,gestalt] of [["pc-demo-iona",false],["pc-demo-rowan",true]]) {
      await demo.evaluate(id=>{RC.id=id; forgeOpen(false); pcShow("sheet"); renderRosterTab();},id);
      const strip = demo.locator("#rosterMain .mobile-sheet-quick");
      await strip.waitFor();
      assert.equal(await strip.locator("[data-quick-hp]").getAttribute("data-gbhpcur")!==null,gestalt);
      await strip.locator("[data-ru-open-pins]").click();
      const pinEditor = demo.locator("[data-ru-pins-dialog][open]");
      for (const key of ["hp","initiative"]) {
        if (await pinEditor.locator(`[data-ru-pin=${key}]`).count()) await pinEditor.locator(`[data-ru-pin=${key}]`).click();
      }
      if (await pinEditor.locator("[data-ru-move='initiative:up']").isEnabled()) await pinEditor.locator("[data-ru-move='initiative:up']").click();
      assert.deepEqual(await demo.evaluate(()=>ruPhoneActions()),["initiative","hp"]);
      await pinEditor.locator("button[data-ru-pins-done]").click();
      await strip.locator("[data-ru-phone-action=hp]").click();
      assert.equal(await strip.locator("[data-quick-hp]").evaluate(el=>document.activeElement===el),true);
      const before = await demo.evaluate(()=>rosterCur().rollLog?.length||0);
      await strip.locator("[data-ru-phone-action=initiative]").click();
      assert.equal(await demo.evaluate(()=>rosterCur().rollLog?.length||0),before+1);
    }
    await demo.evaluate(()=>location.hash="home");
    await demo.locator("#ruMobileMenu").click();
    await demo.locator("#ruPlayFeatureDrawer [data-ru-play-feature=check]").click();
    const check = demo.locator("[data-ru-session-check]");
    assert.match(await check.locator("dl").textContent(),/Lanternwatch.*2024.*Standard and Gestalt.*No display.*No fight/s);
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    assert.equal(await normal.evaluate(()=>localStorage.getItem("dmforge.ru.phoneActions.v1")),'["hp"]');
    assert.match(await normal.evaluate(()=>localStorage.getItem("dmforge.campaigns.v1")),/Existing local campaign/);
    assert.ok(!(await normal.evaluate(()=>localStorage.getItem("dmforge.campaigns.v1"))).includes("Lanternwatch"));
    console.log("PASS disposable demo, two live sheets, reordered HP and initiative, DM preflight, no identity/API or persisted data writes");
  } finally { await browser.close(); server.close(); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});

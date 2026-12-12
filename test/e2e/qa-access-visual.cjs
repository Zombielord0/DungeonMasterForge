// Build first. Use --visual to compare approved snapshots; --update-visual
// deliberately regenerates them and is never used by a check run.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..", "public");
const BASE = path.join(__dirname, "..", "visual", "screens");
const actualDir = process.env.RU_VISUAL_ACTUALS || path.join(__dirname, "..", "..", ".dev", "qa-visual");
const fingerprints = process.argv.includes("--visual") || process.argv.includes("--update-visual");
const update = process.argv.includes("--update-visual");
const TYPES = {".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".css":"text/css",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".webmanifest":"application/manifest+json"};

const srv = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  const file = path.resolve(ROOT, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"content-type": TYPES[path.extname(file)] || "application/octet-stream"}).end(data);
  });
});
const test = (name, condition) => { assert.ok(condition, name); console.log("PASS " + name); };
const scope = page => page.locator(".view.active");
async function route(page, hash, view) {
  await page.evaluate(h => { location.hash = h; }, hash);
  await page.locator("#view-" + (view || hash) + ".active").waitFor();
}
async function heading(page, level, name) {
  const h = scope(page).getByRole("heading", {level, name, exact:true});
  await h.waitFor();
  test("level " + level + " heading: " + name, await h.count() === 1);
  test("one active level-one heading", await scope(page).getByRole("heading", {level:1}).count() === 1);
}
async function localPage(browser, url, spec) {
  const context = await browser.newContext({
    viewport:{width:spec.width,height:spec.height}, deviceScaleFactor:1,
    serviceWorkers:"block", reducedMotion:"reduce", locale:"en-US", timezoneId:"UTC",
    hasTouch:spec.touch, isMobile:spec.touch
  });
  await context.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
  await page.goto(url);
  await page.waitForFunction(() => typeof route === "function");
  return {context, page};
}
async function shot(page, file) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(x=>x.getClientRects().length).map(img => img.decode().catch(()=>{})));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.mouse.move(0,0);
  const data = await page.screenshot({type:"jpeg", quality:82, animations:"disabled", caret:"hide"});
  const baseline = path.join(BASE, file + ".jpg");
  if (update) {
    fs.mkdirSync(BASE, {recursive:true});
    fs.writeFileSync(baseline, data);
    console.log("UPDATED " + file);
    return;
  }
  assert.ok(fs.existsSync(baseline), "Missing visual baseline: " + baseline);
  const comparePage = await page.context().newPage();
  try {
    const delta = await comparePage.evaluate(async ([ref,newshot]) => {
      const decode = async data => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + data;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width=img.naturalWidth; canvas.height=img.naturalHeight;
        const ctx=canvas.getContext("2d");
        ctx.drawImage(img,0,0);
        return {width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
      };
      const [a,b] = await Promise.all([decode(ref),decode(newshot)]);
      if (a.width !== b.width || a.height !== b.height) return 1;
      let changed = 0;
      for (let i=0;i<a.pixels.length;i+=4) {
        if (Math.abs(a.pixels[i]-b.pixels[i]) > 37 || Math.abs(a.pixels[i+1]-b.pixels[i+1]) > 37 || Math.abs(a.pixels[i+2]-b.pixels[i+2]) > 37) changed++;
      }
      return changed/(a.width*a.height);
    }, [fs.readFileSync(baseline).toString("base64"),data.toString("base64")]);
    if (delta > 0.012) {
      fs.mkdirSync(actualDir, {recursive:true});
      fs.writeFileSync(path.join(actualDir,file+".jpg"),data);
    }
    test(file + ": " + (delta*100).toFixed(2) + "% of pixels changed materially (limit 1.20%)", delta <= 0.012);
  } finally { await comparePage.close(); }
}
async function visual(browser, url) {
  for (const [name,spec] of Object.entries({
    "short-desktop":{width:874,height:420,touch:false},
    "phone-320":{width:320,height:568,touch:true},
    "phone-landscape":{width:844,height:390,touch:true}
  })) {
    const {context,page} = await localPage(browser,url,spec);
    try {
      await page.locator("#ruWelcome").waitFor();
      await shot(page,name+"-home");
      await route(page,"roster");
      await page.evaluate(() => {
        const c = pcEnsure(generateCharacter({seed:"qa-ornate-layout",name:"Alora Vale",cls:"Wizard",level:5,ed:"2014"}));
        PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
      });
      const hero = page.locator("#ruRosterCards button").filter({hasText:"Alora Vale"}).first();
      if (await hero.isVisible()) await hero.click();
      await page.locator("#rosterMain").waitFor();
      await shot(page,name+"-sheet");
      await route(page,"compendium");
      await page.locator("#compendiumQuery").fill("Owlbear");
      await page.locator("#compendiumResults .camp-item").filter({hasText:"Owlbear"}).first().click();
      await page.getByRole("heading",{name:/Owlbear/}).first().waitFor();
      await shot(page,name+"-reader");
      await route(page,"map");
      await page.locator("#mapSeed").evaluate(el=>{el.value="qa-map-visual-01";el.dispatchEvent(new Event("change"));});
      await page.evaluate(()=>mapMode("run"));
      await page.locator("#view-map.map-run #mapWrap canvas").first().waitFor();
      await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
      await shot(page,name+"-map");
    } finally { await context.close(); }
  }
}
(async () => {
  await new Promise(resolve => srv.listen(0, resolve));
  const url = "http://localhost:" + srv.address().port + "/";
  const browser = await chromium.launch();
  try {
    const {context,page} = await localPage(browser,url,{width:320,height:568,touch:true});
    await heading(page,1,"Well met, adventurer!");
    await page.locator('#view-home .ru-feature[href="#roster"]').tap();
    await page.locator("#ruRosterGallery").waitFor();
    await heading(page,1,"Characters");
    await route(page,"character","roster");
    test("sheet or roster has one active primary heading", await scope(page).getByRole("heading",{level:1}).count() === 1);
    await route(page,"map");
    await heading(page,1,"Dungeon Map");
    await heading(page,2,"Room Key");
    await page.locator("#mapToRun").click();
    await heading(page,1,"Dungeon Map");
    await route(page,"tracker");
    await heading(page,2,"Campaigns");
    await route(page,"homebrew");
    await heading(page,2,"Classes");
    await page.goto(url+"player.html");
    const fullscreen = page.getByRole("button",{name:"Full screen",exact:true});
    test("phone Player Display has a named main landmark", await page.getByRole("main",{name:"Player display"}).count() === 1);
    test("phone Player Display has a full screen button with a 44px target", (await fullscreen.boundingBox()).height >= 44);
    await fullscreen.focus();
    await fullscreen.press("Enter");
    await page.getByRole("button",{name:"Exit full screen",exact:true}).waitFor();
    test("keyboard toggles fullscreen", await page.evaluate(()=>!!document.fullscreenElement));
    await page.getByRole("button",{name:"Exit full screen",exact:true}).tap();
    await fullscreen.waitFor();
    test("touch exits fullscreen", await page.evaluate(()=>!document.fullscreenElement));
    const unavailable = await context.newPage();
    await unavailable.addInitScript(()=>Object.defineProperty(document,"fullscreenEnabled",{configurable:true,value:false}));
    await unavailable.goto(url+"player.html");
    test("unsupported fullscreen does not advertise an unusable action", await unavailable.locator("#playerFullscreen").isHidden());
    await context.close();
    if (fingerprints) await visual(browser,url);
  } finally { await browser.close(); srv.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });

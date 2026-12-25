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
const visualFailures = [];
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
    const label = file + ": " + (delta*100).toFixed(2) + "% of pixels changed materially (limit 1.20%)";
    // Keep going after a changed screen, so one run saves the picture of every screen that changed.
    if (delta <= 0.012) console.log("PASS " + label);
    else { console.log("FAIL " + label); visualFailures.push(label); }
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
      if (name === "phone-320") {
        // The approved phone Play layout keeps Pins/Switch in the sticky strip and
        // the full character header below it (30f82a1, d28d181).
        const strip = page.locator("#rosterMain .mobile-sheet-quick");
        const header = page.locator("#sheet-panel-play .sheet-head #ruSheetSummary:not([hidden])");
        await header.waitFor();
        const stripBox = await strip.boundingBox(), cardBox = await header.boundingBox();
        test("phone-320: sticky controls remain above and do not overlap the header", !!stripBox && !!cardBox && stripBox.y+stripBox.height <= cardBox.y+1);
        test("phone-320: Pins, Switch, and the header initiative control remain available",
          await strip.locator("[data-ru-open-pins]").isVisible() && await strip.locator("[data-sheet-switch]").isVisible() &&
          await header.getByRole("button", { name: /Roll initiative/i }).isVisible());
      }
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
/* The 2026-12-12 design audit (docs/production-design-audit.md): one computed-style check per finding where it's
   practical. Each reads the result of that finding's CSS rule, so removing the rule fails its check. */
const lum = rgb => { const [r,g,b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126*r + 0.7152*g + 0.0722*b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const rgbOf = css => (css.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
const smallText = page => page.evaluate(() => {
        const roots = [...document.querySelectorAll("#view-home, #mobileNavLinks, #mobileMore")], out = [];
        for (const root of roots) for (const el of [root, ...root.querySelectorAll("*")]) {
          if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          if (r.width < 2 || r.height < 2 || cs.visibility !== "visible" || !el.checkVisibility({ opacityProperty: true })) continue;
          const px = parseFloat(cs.fontSize);
          if (px < 12) out.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")) + " " + px + "px");
        }
        return out;
      });
async function auditChecks(browser, url) {
  {
    /* finding 1: two columns of Home cards below 375px on a tall phone (short phones keep three compact ones) */
    const {context,page} = await localPage(browser,url,{width:320,height:740,touch:true});
    try {
      await page.locator("#ruWelcome").waitFor();
      const cols = await page.locator("#view-home .ru-features").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      test("audit 1: Home feature cards use two columns on a tall 320px phone (" + cols + ")", cols === 2);
      const small = await smallText(page);
      test("audit 2: no visible Home text under 12px on a tall 320px phone" + (small.length ? " (" + small.slice(0, 6).join(", ") + ")" : ""), small.length === 0);
    } finally { await context.close(); }
  }
  {
    const {context,page} = await localPage(browser,url,{width:320,height:568,touch:true});
    try {
      await page.locator("#ruWelcome").waitFor();
      /* findings 2 and 4: no visible Home or quick-navigation text under 12px at 320px */
      const small = await smallText(page);
      test("audit 2 and 4: no visible Home or quick-navigation text under 12px on a short 320px phone" + (small.length ? " (" + small.slice(0, 6).join(", ") + ")" : ""), small.length === 0);
      const nav = await page.evaluate(() => [...document.querySelectorAll("#mobileNavLinks a, #mobileMore")].map(a => parseFloat(getComputedStyle(a).fontSize)));
      test("audit 4: quick navigation is at least 12px at 320px (" + nav.join(",") + ")", nav.length > 0 && nav.every(px => px >= 12));
      /* finding 8: short phones keep 48px for the artwork above the welcome */
      const art = await page.locator("#view-home .ru-hero-art").evaluate(el => el.getBoundingClientRect().height);
      test("audit 8: a short phone keeps at least 48px of hero art (" + art + "px)", art >= 47.5);
      /* finding 10: no entrance animation with reduced motion (this context asks for it) */
      await route(page,"tracker");
      const anim = await page.locator("section.view.active").evaluate(el => getComputedStyle(el).animationName);
      test("audit 10: with reduced motion the route section has no entrance animation (" + anim + ")", anim === "none");
      /* finding 3: workspace text fields are 16px on phones, so editing doesn't zoom */
      const fields = [];
      for (const view of ["tracker","map","npc","generate"]) {
        await route(page,view);
        fields.push(...await page.evaluate(() => [...document.querySelectorAll("section.view.active[data-ru-workspace] :is(input:not([type]),input[type=text],input[type=search],textarea,select)")]
          .filter(el => el.getClientRects().length).map(el => (el.id || el.tagName.toLowerCase()) + ":" + parseFloat(getComputedStyle(el).fontSize))));
      }
      const tiny = fields.filter(f => +f.split(":").pop() < 16);
      test("audit 3: " + fields.length + " visible workspace text fields are 16px on a phone" + (tiny.length ? " (" + tiny.slice(0, 6).join(", ") + ")" : ""), fields.length >= 3 && tiny.length === 0);
      /* finding 9: the Items subtitle matches the other catalogs (14px) */
      await route(page,"items");
      const sub = await page.locator("#view-items .ru-collection-hero p").first().evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      test("audit 9: the Items subtitle is 14px on a phone (" + sub + "px)", sub === 14);
      /* finding 7: placeholders use the full-opacity muted theme colour */
      /* a plain text field or text box (search fields already had this colour; the audit brought the rest in line) */
      await route(page,"generate");
      const ph = await page.locator("#customTheme").evaluate(el => {
        const p = getComputedStyle(el, "::placeholder"), probe = document.createElement("span");
        probe.style.color = "var(--muted)"; el.closest(".view").append(probe);
        const muted = getComputedStyle(probe).color; probe.remove();
        return { color: p.color, opacity: p.opacity, muted };
      });
      test("audit 7: placeholders use the muted theme colour at full opacity (" + JSON.stringify(ph) + ")", ph.color === ph.muted && ph.opacity === "1");
    } finally { await context.close(); }
  }
  {
    /* finding 7: the TV's waiting instructions stand out against black (7:1 or more) */
    const {context,page} = await localPage(browser,url,{width:1280,height:720,touch:false});
    try {
      await page.goto(url+"player.html");
      const tv = await page.locator("#wait p").first().evaluate(el => getComputedStyle(el).color);
      const ratio = contrast(rgbOf(tv), [13,9,7]);
      test("audit 7: the TV waiting text has at least 7:1 contrast on black (" + ratio.toFixed(1) + ":1)", ratio >= 7);
    } finally { await context.close(); }
  }
  {
    /* finding 6: a keyboard-focused Home card and side-menu button get the inset bright outline */
    const {context,page} = await localPage(browser,url,{width:1280,height:800,touch:false});
    try {
      await page.locator("#ruWelcome").waitFor();
      const ring = async sel => { await page.keyboard.press("Shift"); await page.locator(sel).first().focus();
        return page.locator(sel).first().evaluate(el => { const cs = getComputedStyle(el); return { fv: el.matches(":focus-visible"), w: parseFloat(cs.outlineWidth), style: cs.outlineStyle, offset: cs.outlineOffset }; }); };
      const card = await ring("#view-home .ru-feature");
      test("audit 6: a focused Home card has a 2px inset outline (" + JSON.stringify(card) + ")", card.fv && card.w >= 2 && card.style !== "none" && card.offset === "-4px");
      await route(page,"tracker");
      const side = await ring("#fside #sideFoldBtn");
      test("audit 6: a focused side-menu control (the fold button) has a 2px inset outline (" + JSON.stringify(side) + ")", side.fv && side.w >= 2 && side.style !== "none" && side.offset === "-4px");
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
    await auditChecks(browser,url);
    if (fingerprints) {
      await visual(browser,url);
      assert.ok(visualFailures.length === 0, visualFailures.join("; "));
    }
  } finally { await browser.close(); srv.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });

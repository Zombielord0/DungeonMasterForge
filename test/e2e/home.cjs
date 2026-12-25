// The Realms Unbound shell (2026-12-09): Home is the first page, the top bar's links and drop-downs, and the phone's
// More button on Home. Run with:  npm run test:home
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), f = path.join(ROOT, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

async function open(browser, URL, vp, hash = "") {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: "block", hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  await ctx.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
  const p = await ctx.newPage(); p.__errs = [];
  p.on("pageerror", e => p.__errs.push(e.message));
  await p.goto(URL + hash); await p.waitForFunction(() => typeof route === "function", null, { timeout: 15000 }); await p.waitForTimeout(400);
  return { p, ctx };
}
const active = p => p.evaluate(() => document.querySelector("section.view.active")?.id);
async function homeFits(p, width, height) {
  await p.setViewportSize({width,height});
  const sizes = await p.evaluate(() => {
    const doc = document.documentElement, links = [...document.querySelectorAll("#view-home a:not([hidden]), #ruHomeSignIn:not([hidden]), #ruHomeOffline:not([hidden])")];
    const bar = document.querySelector("#mobileNav");
    const bottom = bar.getClientRects().length ? bar.getBoundingClientRect().top : innerHeight;
    return { height: doc.scrollHeight, viewport: doc.clientHeight, width: doc.scrollWidth, viewportWidth: doc.clientWidth,
      clipped:links.some(el => el.getClientRects().length && el.getBoundingClientRect().bottom > bottom + 1) };
  });
  check(`Home fits ${width} × ${height} with all actions visible`,
    sizes.height <= sizes.viewport + 1 && sizes.width <= sizes.viewportWidth + 1 && !sizes.clipped, JSON.stringify(sizes));
}

async function checkPortrait(p, phone) {
  /* Phones show one portrait: the sticky strip's, which joins the header card as one piece (owner, 2026-12-17). */
  const scope=p.locator(phone?"#rosterMain .mobile-sheet-quick":"#ruSheetSummary");
  const frame=phone?".ru-phone-portrait":".ru-sheet-portrait";
  const button=scope.getByRole("button",{name:"Import character portrait",exact:true});
  await button.click();
  const dialog=p.getByRole("dialog",{name:"Character portrait"});
  const file=dialog.getByLabel("Choose portrait image");
  await file.setInputFiles({name:"invalid.svg",mimeType:"image/svg+xml",buffer:Buffer.from("<svg/>")});
  await dialog.getByRole("status").filter({hasText:"Choose a PNG"}).waitFor();
  const png=await p.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=800;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#924";ctx.fillRect(0,0,1600,800);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await file.setInputFiles({name:"portrait.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await dialog.waitFor({state:"detached"});
  const avatar=scope.locator(frame+" img");
  await p.waitForFunction(selector=>document.querySelector(selector)?.naturalWidth===512,await avatar.evaluate(e=>"."+e.parentElement.classList[0]+" img"));
  check("Portrait preserves aspect ratio and travels in its Forge sheet file",await avatar.evaluate(e=>e.naturalHeight===256&&getComputedStyle(e).objectFit==="contain")
    &&await p.evaluate(()=>{const c=rosterCur(), copy=pcFileRead(pcFileMake(c));return pcFileMake(c).character.portrait===c.portrait&&copy.c?.portrait===c.portrait;}));
  await p.reload();
  const view=scope.getByRole("button",{name:"View character portrait",exact:true});
  if(phone){
    const bounds=await scope.locator(frame).boundingBox();
    check("Phone portrait is wider than the old thumbnail",bounds.width>=72&&bounds.height>=88,JSON.stringify(bounds));
    check("Phone Play tab shows the portrait once, in the strip joined to the header card",
      await p.locator("#ruSheetSummary .ru-sheet-portrait").evaluate(e=>!e.getClientRects().length)
      &&await p.evaluate(()=>{const s=document.querySelector("#rosterMain .mobile-sheet-quick").getBoundingClientRect(),h=document.querySelector("#sheet-panel-play>.sheet-head").getBoundingClientRect();return Math.abs(h.top-s.bottom)<2&&Math.abs(h.left-s.left)<1&&Math.abs(h.right-s.right)<1;}));
  }
  await view.click();
  const displayed=dialog.locator(".ru-portrait-view-image");
  const imageSize=await displayed.boundingBox();
  check("Portrait opens in an uncropped larger viewer",imageSize.width>=250&&imageSize.height>=250
    &&await displayed.evaluate(e=>getComputedStyle(e).objectFit==="contain"));
  const remove=dialog.getByRole("button",{name:"Remove portrait",exact:true});
  await remove.click();
  await scope.getByRole("button",{name:"Import character portrait",exact:true}).waitFor();
  const placeholder = scope.locator(frame+" .ru-painted-portrait");
  check("Removing the portrait restores the painted placeholder without altering the character",
    !await avatar.count() && await placeholder.isVisible() &&
    await placeholder.evaluate(e => getComputedStyle(e).backgroundImage.includes("ru-portrait-")) &&
    await p.evaluate(() => rosterCur().portrait === undefined));
}

async function checkInitiative(p, edition, phone) {
  await p.evaluate(edition => {
    if (location.hash !== "#roster") location.hash = "#roster";
    const c = generateCharacter({seed:"ru-initiative-"+edition,name:"Adela Willowwhisper",cls:"Fighter",level:5,ed:edition});
    pcEnsure(c); c.rollLog = []; PCS.roster=[c]; currentPC=null; RC.id=c.id;
    forgeOpen(false); renderRosterTab();
    ROLL.mode="adv"; // Check the native mode is honored, not a second independent roller.
  }, edition);
  const tile = p.locator("#ruSheetSummary button[data-ru-initiative]");
  await tile.waitFor({state:"visible"});
  const typography=await p.evaluate(async phone=>{
    const vital=document.querySelector(phone?'[data-quick-hp]':'#ruSheetSummary [data-kind=hp] strong');
    const secondary=document.querySelector('#rosterMain [data-roll^="atk:"]');
    /* The sheet's one font since 2026-12-16 (owner's pick): Libre Baskerville. */
    const fonts=await document.fonts.load('400 20px "Libre Baskerville"','0123456789+/');
    const style=getComputedStyle(vital), alt=getComputedStyle(secondary);
    return fonts.length>=1&&fonts[0].status==="loaded"&&style.fontFamily.startsWith('"Libre Baskerville"')&&alt.fontFamily.startsWith('"Libre Baskerville"');
  },phone);
  check(edition+" vitals and attack buttons use Libre Baskerville",typography);
  await tile.waitFor({state:"visible"});
  const size=await tile.boundingBox();
  check(edition+" initiative tile is a full-size accessible button",size.width>=44&&size.height>=44&&/^Roll initiative(?: \([+-]\d+\))?$/.test(await tile.getAttribute("aria-label")));
  if (phone) await tile.tap();
  else { await tile.focus(); await p.keyboard.press("Enter"); }
  await p.waitForFunction(() => rosterCur()?.rollLog?.length===1);
  const pass = await p.evaluate(() => {
    const c=rosterCur(), r=c.rollLog[0], dock=document.querySelector("#rollDock [data-rdtoggle]");
    return r.label==="Initiative"&&r.mode==="adv"&&r.d.length===2&&r.bonus===c.init
      &&r.total===Math.max(...r.d)+c.init&&dock?.textContent.includes(String(r.total))&&ROLL.mode==="normal";
  });
  check(edition+" "+(phone?"phone tap":"keyboard")+" makes exactly one native roll with the chosen mode",pass);
  check(edition+" native Initiative control remains available",await p.locator('#rosterMain button[data-roll="init"]').count()===1);
  if (!phone) await p.waitForFunction(() => document.activeElement?.matches("#ruSheetSummary button[data-ru-initiative]"));
  if(!phone){
    for(const width of [1280,1440,1600]){
      await p.setViewportSize({width,height:900});
      const frame=p.locator('#fside nav a[data-view="roster"].active');
      const heading=p.locator('#ruSheetSummary h2');
      const fitted=await heading.evaluate(h=>{
        const name=h.firstChild, surname="Willowwhisper", at=name.textContent.indexOf(surname), range=document.createRange();
        range.setStart(name,at); range.setEnd(name,at+surname.length);
        return range.getClientRects().length===1 && h.textContent==="Adela Willowwhisper" && h.scrollWidth<=h.clientWidth+1;
      });
      check(`desktop ${width}: character surname stays together and edit is accessible`, fitted && await p.getByRole("button",{name:"Edit character name"}).isVisible());
      check(`desktop ${width}: selected Characters frame stays flush with the row`,await frame.evaluate(a=>{
        const p=getComputedStyle(a,'::after');
        return p.transform==="none" && p.marginLeft==="0px" && p.backgroundColor==="rgba(0, 0, 0, 0)" && ['top','right','bottom','left'].every(k=>p[k]==="0px");
      }));
    }
    await p.setViewportSize({width:1440,height:900});
    await p.evaluate(() => {const native=document.querySelector('#rosterMain [data-roll=init]');native.disabled=true;});
    await tile.waitFor({state:"detached"});
    check(edition+" disabled native roll leaves a noninteractive vital",await p.locator('#ruSheetSummary div[data-kind=init]').count()===1);
  }else check(edition+" phone shows the header card's overview under the sticky strip",await p.locator("#ruSheetSummary").isVisible()&&await p.locator("#rosterMain .mobile-sheet-quick").isVisible());
}


async function checkLogoAtScroll(p, label, phone) {
  await p.goto(p.url().split("#")[0]+"#compendium");
  const brand = p.getByRole("link", {name:"Realms Unbound home"});
  await p.waitForSelector("#view-compendium.active");
  await brand.locator("img").evaluate(img => img.decode());
  // The desktop split reader scrolls internally and can fit entirely on screen.
  // Provide a long document so this exercises the global header's scroll state.
  await p.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.style.height = "100vh";
    spacer.setAttribute("aria-hidden", "true");
    document.querySelector("#view-compendium").append(spacer);
    window.scrollTo({top:500,behavior:"instant"});
  });
  await p.waitForFunction(cls => document.documentElement.classList.contains(cls),phone?"hdr-away":"hdr-auto");
  await p.waitForFunction(() => {
    const mark = document.querySelector("header .ru-brand img"), r = mark.getBoundingClientRect();
    return r.width >= 80 && r.top >= -1 && r.bottom <= innerHeight &&
      document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest(".ru-brand");
  });
  check(label+": the real logo is visible and clickable while scrolled", await brand.isVisible());
  await brand.click();
  await p.waitForSelector("#view-home.active");
  check(label+": the logo returns to Home", await active(p) === "view-home" && await brand.getAttribute("aria-current") === "page");
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    /* laptop */
    let { p, ctx } = await open(browser, URL, { width: 1440, height: 900 });
    check("Home is the first page", await active(p) === "view-home");
    for (const [w,h] of [[1920,768],[1366,768],[1024,768],[768,1024],[1440,900]]) await homeFits(p,w,h);
    for(const [width,height] of [[874,624],[1024,768],[768,1024],[1440,900],[1920,768],[3440,900]]){
      await p.setViewportSize({width,height});
      const art=await p.evaluate(() => {
        const img=document.querySelector("#view-home .ru-hero-art img");
        const logo=img.getBoundingClientRect();
        const header=document.querySelector("header").getBoundingClientRect();
        const copy=document.querySelector("#view-home .ru-hero-copy").getBoundingClientRect();
        const tiles=document.querySelector("#view-home .ru-features").getBoundingClientRect();
        const canvas=innerWidth<=900?innerHeight*1100/619:Math.max(innerWidth,innerHeight*16/9);
        // Right edge of the foreground book, measured on the shared art crop.
        const bookRight=(innerWidth-canvas)/2+canvas*.174;
        return {animation:getComputedStyle(document.querySelector("#view-home")).animationName,
          onPage:getComputedStyle(img).position==="absolute",gap:logo.left-bookRight,
          below:logo.top>=header.bottom,above:logo.bottom<tiles.top,beside:logo.right<=copy.left};
      });
      check(`desktop Home ${width} × ${height}: wordmark stays clear of the book and controls`,
        art.animation==="none"&&art.onPage&&art.gap>=6&&art.below&&art.above&&art.beside,JSON.stringify(art));
    }
    await p.setViewportSize({width:874,height:624});
    check("desktop Home search is hidden and takes up no banner space", await p.locator("#ruDesktopSearch").evaluate(el => !el.getClientRects().length));
    await p.setViewportSize({width:1440,height:900});
    // A short desktop window or signed-in campaign controls can make Home scroll.
    // Force overflow without changing the artwork or toolbar under test.
    await p.setViewportSize({width:874,height:420});
    const homeScroll = await p.evaluate(async () => {
      const host = document.querySelector("#view-home");
      const logo = host.querySelector(".ru-hero-art img");
      const space = document.createElement("div");
      space.style.height = "1000px";
      host.append(space);
      const settle = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await settle();
      const mark = () => {
        const {x,y} = logo.getBoundingClientRect();
        const brand = document.querySelector("header .ru-brand img").getBoundingClientRect();
        return {x,y,brandX:brand.x,brandY:brand.y,brandH:brand.height,scroll:scrollY,compact:document.documentElement.classList.contains("hdr-auto")};
      };
      const top = mark();
      window.scrollTo({top:500,behavior:"instant"});
      await settle();
      const down = mark();
      window.scrollTo({top:0,behavior:"instant"});
      await settle();
      const back = mark();
      space.remove();
      return {top,down,back};
    });
    const {top,down,back} = homeScroll;
    /* the owner wants a normal page (2026-12-21): the wordmark scrolls up with the painting, the header's brand stays put */
    check("short desktop Home wordmark scrolls with the page and comes back",
      down.scroll>=400 && back.scroll===0 && !down.compact && Math.abs((top.y-down.y)-down.scroll)<1 &&
      [down,back].every(mark => ["x","brandX","brandY","brandH"].every(key => Math.abs(mark[key]-top[key])<1)) && Math.abs(back.y-top.y)<1,JSON.stringify(homeScroll));
    await p.setViewportSize({width:1440,height:900});
    check("the page is called Realms Unbound", (await p.title()) === "Realms Unbound");
    await checkLogoAtScroll(p,"desktop",false);
    check("Home's top-bar link is marked", await p.evaluate(() => document.querySelector('.ru-topnav [data-ru="home"]').classList.contains("active")));
    await p.locator("#newsBtn").click();
    check("the What's New panel and bell use the Realms Unbound palette", await p.evaluate(() => {
      const panel = getComputedStyle(document.querySelector("#newsPanel"));
      const bell = getComputedStyle(document.querySelector("#newsBtn"));
      const newTag = document.querySelector("#newsPanel .news-new");
      return panel.backgroundImage.includes("rgb(42, 28, 18)") && panel.borderTopColor==="rgb(188, 135, 66)"
        && bell.backgroundImage.includes("ru-home-antique-red") && (!newTag || getComputedStyle(newTag).backgroundColor==="rgb(119, 30, 28)");
    }));
    await p.locator("#newsClose").click();
    check("the themed What's New panel still closes normally", await p.locator("#newsPanel").isHidden());
    check("Home is full width, without the side menu", await p.evaluate(() => getComputedStyle(document.querySelector("#fside")).display === "none"));
    check("standard-density laptop uses compact hero art", await p.evaluate(() => /ru-hero-wide-compact\.\w+\.webp/.test(getComputedStyle(document.body).backgroundImage)));
    await p.setViewportSize({width:2560,height:1440});
    check("large desktop uses full hero art", await p.evaluate(() => /ru-hero-wide\.\w+\.webp/.test(getComputedStyle(document.body).backgroundImage)));
    await p.setViewportSize({width:1440,height:900});
    check("six tool tiles and two roles", await p.evaluate(() => document.querySelectorAll("#view-home .ru-feature").length === 6 && document.querySelectorAll("#view-home .ru-role").length === 2));
    check("Home has six decorative tool icons", await p.evaluate(() => document.querySelectorAll("#view-home .ru-home-tile-icon[aria-hidden=true]").length === 6));
    check("both role icons loaded", await p.evaluate(() => [...document.querySelectorAll("#view-home .ru-home-role-icon")].length === 2 && [...document.querySelectorAll("#view-home .ru-home-role-icon")].every(i => i.complete && i.naturalWidth > 0)));
    check("original Home route targets preserved", await p.evaluate(() => [...document.querySelectorAll("#view-home a")].map(a => a.getAttribute("href")).join(",") === "#tracker,#roster,#roster,#compendium,#spells,#tracker,#tracker,#homebrew"));
    /* offline there is no party: its tabs are hidden in the top bar too */
    check("players' tabs are hidden offline", await p.evaluate(() => ["party", "journal", "whispers"].every(v => { const a = document.querySelector(`.ru-menu a[href="#${v}"]`); return a.hidden && getComputedStyle(a).display === "none"; })));
    check("every other tab is in the Tools or Compendium menus", await p.evaluate(() => [...document.querySelectorAll("#fside nav a[data-view]")].filter(a => !a.hidden).every(a => document.querySelector(`.ru-topnav a[href="#${a.dataset.view}"]`))));
    await p.click(".ru-drop:first-of-type summary"); await p.waitForTimeout(150);
    check("Tools opens its menu", await p.evaluate(() => document.querySelector(".ru-drop").open));
    const missingMenuIcons = await p.evaluate(() =>
      [...document.querySelectorAll(".ru-menu a")].filter(link => {
        const art=getComputedStyle(link,"::before");
        return link.getAttribute("href")!=="#"+link.dataset.view || !link.textContent.trim() ||
          !(art.maskImage.includes("data:image/svg+xml") || art.backgroundImage.includes("ru-home-feature-icons"));
      }).map(a=>a.dataset.view));
    check("every destination uses an existing icon and NPCs keeps its accessible label",
      !missingMenuIcons.length && await p.locator(".ru-drop[open]").getByRole("link",{name:"NPCs",exact:true}).isVisible(), missingMenuIcons.join(", "));
    check("menu icons match the existing Home tile or sidebar artwork", await p.evaluate(() => {
      const tiles={roster:"characters",compendium:"compendium",spells:"spells",homebrew:"homebrew"};
      return [...document.querySelectorAll(".ru-menu a")].every(link => {
        const key=link.dataset.view, icon=getComputedStyle(link,"::before");
        if(tiles[key]){
          const tile=getComputedStyle(document.querySelector('[data-icon="'+tiles[key]+'"].ru-home-tile-icon'));
          return icon.backgroundImage===tile.backgroundImage && icon.backgroundPositionX===tile.backgroundPositionX;
        }
        const sidebar=document.querySelector('#fside nav a[data-view="'+key+'"]');
        return sidebar && icon.maskImage===getComputedStyle(sidebar,"::before").maskImage;
      });
    }));
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("Escape closes it and focus goes back to Tools", await p.evaluate(() => !document.querySelector(".ru-drop").open && document.activeElement === document.querySelector(".ru-drop summary")));
    await p.click(".ru-drop:first-of-type summary"); await p.click('.ru-menu a[href="#npc"]'); await p.waitForTimeout(400);
    check("a menu choice opens its tab and closes the menu", await active(p) === "view-npc" && await p.evaluate(() => !document.querySelector(".ru-drop[open]")));
    check("the side menu is back on other tabs", await p.evaluate(() => getComputedStyle(document.querySelector("#fside")).display !== "none"));
    check("Tools is marked while one of its tabs is open", await p.evaluate(() => document.querySelector(".ru-drop summary").classList.contains("active")));
    await p.click(".ru-brand"); await p.waitForTimeout(400);
    check("the logo goes Home", await active(p) === "view-home");
    await p.click('#view-home .ru-feature[href="#spells"]'); await p.waitForTimeout(400);
    check("a Home tile opens its tab", await active(p) === "view-spells");
    check("desktop tool pages still have banner search", await p.locator("header #ruDesktopSearch #sideQ").isVisible());
    const sidebarLook = async () => p.evaluate(() => {
      const nav=document.querySelector("#fside nav");
      const active=nav.querySelector("a.active"), frame=getComputedStyle(nav);
      const before=key=>getComputedStyle(nav.querySelector(`[data-view="${key}"]`),"::before").maskImage;
      return {frame:frame.borderImageSource, selected:getComputedStyle(active,"::after").borderImageSource,
        icons:["generate","npc","world","monsters","map","tracker","dm-settings","roster","compendium","spells","items"].map(before), route:active.dataset.view};
    });
    const frameFace = (sel, min) => p.locator(sel).first().evaluate((el,min) => {
      const style = getComputedStyle(el);
      const overlay = getComputedStyle(el, "::after");
      return parseFloat(style.borderTopLeftRadius) >= min && style.clipPath === "none"
        && overlay.borderImageSource.includes("ru-home-antique-frame");
    }, min);
    check("Selected sidebar face tucks under the gold rim", await frameFace('#fside nav a[data-view="spells"].active', 8));
    const dmToolkitIcons = await p.evaluate(() => {
      const heads = [...document.querySelectorAll("#fside .fside-grp")];
      const label = heads.find(el=>el.textContent==="DM Toolkit");
      const picks = [];
      for(let a=label?.nextElementSibling; a && !a.classList.contains("fside-grp"); a=a.nextElementSibling){
        const link=a.querySelector("a[data-view]");
        if(link) picks.push(link);
      }
      const before = a=>getComputedStyle(a,"::before");
      const ref = before(document.querySelector('#fside nav a[data-view="roster"]')).backgroundImage;
      return {
        empty: heads.some(el=>el.textContent==="Prep"),
        keys:picks.map(x=>x.dataset.view).join(","),
        distinct:new Set(picks.map(a=>before(a).maskImage)).size,
        match:picks.every(a=>{
          const i=before(a), top=before(document.querySelector(`.ru-menu a[data-view="${a.dataset.view}"]`));
          return i.backgroundImage===ref && top.backgroundImage===ref && top.maskImage===i.maskImage
            && decodeURIComponent(i.maskImage).includes('fill="black"');
        }),
      };
    });
    check("DM Toolkit has seven distinct filled brass icons, shared with the Tools menu",
      !dmToolkitIcons.empty && dmToolkitIcons.keys==="generate,npc,world,monsters,map,tracker,dm-settings" &&
      dmToolkitIcons.distinct===7 && dmToolkitIcons.match,JSON.stringify(dmToolkitIcons));
    const rulesLook=await sidebarLook();
    await p.click('#fside [data-view="map"]');
    await p.waitForSelector("#view-map.active");
    const prepLook=await sidebarLook();
    check("Selected DM Toolkit frame uses the same rounded face", await frameFace('#fside nav a[data-view="map"].active', 8));
    check("DM Toolkit and Rules share the sidebar frame and the same route icons",
      [rulesLook,prepLook].every(x=>x.frame.includes("ru-home-antique-frame") && x.selected.includes("ru-home-antique-frame") && x.icons.every(i=>i.startsWith("url("))) &&
      rulesLook.route==="spells" && prepLook.route==="map" && JSON.stringify(rulesLook.icons)===JSON.stringify(prepLook.icons));

    /* Live character gallery: fixture records are generated only in this test browser. */
    await p.evaluate(() => { const c = generateCharacter({seed:"ru-roster-regression",name:"Gallery regression hero",cls:"Fighter",level:5,ed:"2024"}); pcEnsure(c); PCS.roster=[c]; renderRosterTab(); });
    await p.click(".ru-brand"); await p.waitForTimeout(200);
    await p.click('#view-home .ru-feature[href="#roster"]'); await p.waitForTimeout(300);
    check("Characters tile opens gallery with actual roster record", await p.evaluate(() => !document.getElementById("ruRosterGallery").hidden && document.querySelectorAll(".ru-roster-card").length===1 && document.querySelector(".ru-roster-card").textContent.includes("Gallery regression hero")));
    await p.fill("#ruRosterSearch","nonexistent-name");
    check("Gallery search does not modify saved records", await p.evaluate(() => !document.getElementById("ruRosterEmpty").hidden && PCS.roster.length===1));
    await p.click("#ruRosterClear"); await p.click("#ruRosterListMode");
    check("List mode is selected", await p.evaluate(() => document.getElementById("ruRosterListMode").getAttribute("aria-pressed")==="true"));
    check("Gallery button and card faces tuck under their frames", await frameFace(".ru-roster-control", 11) && await frameFace(".ru-roster-entry", 15));
    check("Gallery exposes native file and deletion shortcuts", await p.evaluate(() => !!document.querySelector('[data-ru-card-action="export"]') && !!document.querySelector('[data-ru-card-action="delete"]')));
    if (await p.locator('[data-ru-card-action="favorite"]').count()) {
      await p.click('[data-ru-card-action="favorite"]');
      check("Favorite is presentation-only", await p.evaluate(() => document.querySelector('[data-ru-card-action="favorite"]').getAttribute('aria-pressed') === 'true' && PCS.roster.length === 1));
    }
    await p.click(".ru-roster-card");
    check("Gallery uses original selection handler", await p.evaluate(() => document.getElementById("ruRosterGallery").hidden && rosterCur()?.name==="Gallery regression hero" && !!document.getElementById("rosterMain").textContent.trim()));
    await p.waitForTimeout(150);
    check("Overview uses existing sheet controls", await p.evaluate(() => {const x=document.getElementById("ruSheetSummary");return x&&!x.hidden&&x.textContent.includes("Gallery regression hero")&&!!document.querySelector('#rosterMain [data-rest="short"]');}));
    await p.click("#ruRosterBack"); await p.evaluate(() => route());
    check("Internal route exposes original sheet", await p.evaluate(() => document.getElementById("ruRosterGallery").hidden));

    check("Sidebar uses selected-only antique frames", await p.evaluate(() => {const a=document.querySelector('#fside nav a[data-view="roster"]');const n=[...document.querySelectorAll('#fside nav a[data-view]:not(.active):not([hidden])')][0];return !!a&&!!n&&getComputedStyle(a,'::after').display==='block'&&getComputedStyle(n,'::after').display==='none';}));
    check("Character overview reserves portrait and shows all three stat icons", await p.evaluate(() => {const x=document.getElementById('ruSheetSummary');return !!x?.querySelector('.ru-sheet-portrait')&&x.querySelectorAll('.ru-sheet-vital svg').length===3;}));

    await checkInitiative(p, "2014", false);
    await checkPortrait(p, false);
    check("no page errors on a laptop", !p.__errs.length, p.__errs.join(" | "));
    await ctx.close();

    /* phone: More still opens the side menu on Home */
    ({ p, ctx } = await open(browser, URL, { width: 390, height: 844 }));
    check("phone: Home is the first page", await active(p) === "view-home");
    await checkLogoAtScroll(p,"phone",true);
    const homePhoneViewport = p.viewportSize();
    for (const [w,h] of [[320,568],[390,664],[390,844],[430,932]]) await homeFits(p,w,h);
    await p.setViewportSize(homePhoneViewport);
    check("phone: nothing scrolls sideways", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.setViewportSize({width:320,height:568});
    await p.locator("#hdrToggle").tap();
    await p.locator(".ru-drop:first-of-type summary").tap();
    check("phone: the illustrated Tools menu fits a short, narrow screen",await p.evaluate(()=>{
      const m=document.querySelector(".ru-drop[open] .ru-menu"), r=m?.getBoundingClientRect(), a=m?.querySelector('[data-view="roster"]');
      return r && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && a?.getBoundingClientRect().height>=44
        && getComputedStyle(a,"::before").backgroundImage.includes("ru-home-feature-icons");
    }));
    await p.keyboard.press("Escape");
    await p.locator("#hdrToggle").tap();
    await p.setViewportSize(homePhoneViewport);
    check("phone: centered logo and hamburger", await p.evaluate(() => { const b = document.querySelector(".ru-brand").getBoundingClientRect(), m = document.querySelector("#ruMobileMenu").getBoundingClientRect(); return b.width > 0 && Math.abs((b.left + b.right) / 2 - innerWidth / 2) <= 8 && m.width >= 44 && m.height >= 44; }));
    await p.click("#ruMobileMenu"); await p.waitForTimeout(300);
    check("phone: hamburger opens existing drawer and both controls report it", await p.evaluate(() => document.documentElement.classList.contains("fside-open") && ["ruMobileMenu", "mobileMore"].every(id => document.getElementById(id).getAttribute("aria-expanded") === "true")));
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("phone: Escape closes drawer and restores focus", await p.evaluate(() => !document.documentElement.classList.contains("fside-open") && document.activeElement.id === "ruMobileMenu" && ["ruMobileMenu", "mobileMore"].every(id => document.getElementById(id).getAttribute("aria-expanded") === "false")));
    check("phone: bottom navigation waits until a tool is open", await p.locator("#mobileNav").isHidden());
    await p.click("#ruMobileMenu"); await p.waitForTimeout(300);
    check("phone: the header opens a usable tools drawer from Home", await p.evaluate(() => {const r=document.querySelector("#fside").getBoundingClientRect();return document.documentElement.classList.contains("fside-open") && r.width>120 && r.left>=0;}));
    await p.keyboard.press("Escape");
    await checkInitiative(p, "2024", true);
    await checkPortrait(p, true);
    await p.goto(URL+"#spells");
    await p.locator("#mobileNav").getByRole("link",{name:"Sheet",exact:true}).tap();
    await p.locator("#sheet-tab-play").waitFor({state:"visible"});
    check("Mobile Sheet shortcut reopens the active native sheet, not the gallery",await p.locator("#ruRosterGallery").isHidden());

    await p.click(".ru-brand");
    await p.click('#view-home .ru-feature[href="#roster"]');
    await p.click('[data-ru-card-action="edit"]');
    const nameInput=p.locator('#rosterMain [data-rf="name"]');
    await nameInput.waitFor({state:"visible"});
    check("Mobile gallery Edit opens the native setup and focuses the name field",await nameInput.evaluate(el=>document.activeElement===el));

    check("no page errors on a phone", !p.__errs.length, p.__errs.join(" | "));
    await ctx.close();
  } catch (e) { console.error(e); fails++; }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll Home checks passed");
  process.exit(fails ? 1 : 0);
})();

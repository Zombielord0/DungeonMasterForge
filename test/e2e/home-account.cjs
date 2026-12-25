// The home page (owner, 2026-12-09): the signed-out welcome over the corridor, and the signed-in home with the current
// campaign, Switch campaign, Weave new destinies and the same role and tool cards in both states.
// Builds the portal with the stand-in sign-in and starts the local copy (app + API + in-memory database) on port 8889.
// Run with:  npm run test:home
const { spawn } = require("child_process"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", ".."), PORT = 8889, URL = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra)); if (!ok) fails++; };
(async () => {
  require("esbuild").buildSync({ absWorkingDir: ROOT, entryPoints: ["src/portal.js"], bundle: true, format: "esm", alias: { "@netlify/identity": "./test/e2e/fake-identity.js" }, outfile: ".dev/portal-home.js", logLevel: "warning" });
  const srv = spawn(process.execPath, ["test/e2e/server.mjs", ".dev/portal-home.js", String(PORT)], { cwd: ROOT });
  await new Promise((res, rej) => { srv.stdout.on("data", d => { if (/running/.test(String(d))) res(); }); srv.on("exit", c => rej(new Error("server exited " + c))); setTimeout(() => rej(new Error("server didn't start")), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const mk = async (opts = {}) => { const c = await browser.newContext({ viewport: { width: 1366, height: 850 }, ...opts }); const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); return p; };
    const hash = p => p.evaluate(() => location.hash);
    const homeText = p => p.textContent("#homeMain");

    // A new signed-out landing paints without fetching any workspace rules.
    const cold = await mk();
    const coldAssets = [];
    await cold.route("**/api/me", async route => {
      const response = await route.fetch();
      await route.fulfill({response,headers:{...response.headers(),"x-ru-welcome":"guest"}});
    });
    cold.on("request", req => { if (/\/assets\/(?:spells|monsters|items|extra-[\w-]+|app)\.[\da-f]+\.js$/.test(req.url())) coldAssets.push(req.url()); });
    await cold.goto(URL);
    await cold.waitForFunction(() => document.documentElement.classList.contains("landing-only"));
    check("anonymous Home is visible without the core app or catalogs", await cold.locator("#ruHomeSignIn").isVisible() && coldAssets.length === 0);
    await cold.locator('#ruGuestHome .ru-feature[href="#spells"]').click();
    await cold.locator('#gate.open [data-g="offline"]').click();
    await cold.locator("#view-spells.active").waitFor();
    check("cold Home opens the selected tool after loading real rules", coldAssets.length >= 4 && await cold.locator("#spList").evaluate(el=>el.children.length>0));
    await cold.context().close();

    // ---- signed out: Home opens before the existing sign-in form.
    const dm = await mk();
    await dm.goto(URL); await dm.locator("#ruHomeSignIn").waitFor();
    check("signed out, Home keeps its sign-in and local play options visible",
      await dm.locator("#view-home.active").isVisible() && await dm.locator("#ruHomeOffline").isVisible() && !await dm.locator("#gate.open").count());
    await dm.click("#ruHomeSignIn"); await dm.waitForSelector("#gEmail");
    check("Sign in opens the form from Home", await dm.locator("#view-home.active").isVisible());
    await dm.click('#gate [data-g="home"]');
    check("Back returns to the welcome", await dm.locator("#gate.open").count()===0);
    // ---- a DM signs up, makes two campaigns
    await dm.click("#ruHomeSignIn"); await dm.click('#gate [data-g="up"]'); await dm.fill("#gName", "Mara"); await dm.fill("#gEmail", "mara@example.com"); await dm.fill("#gPass", "password123");
    await dm.click("#gateForm button[type=submit]"); await dm.waitForSelector("#dmForm");
    check("after signing in the corridor look is gone (the setup box sits over the app)", await dm.evaluate(() => !document.documentElement.classList.contains("gate-home")));
    await dm.fill("#dCamp", "The Sunken Crown"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForSelector("#gate:not(.open)", { state: "attached" }); await dm.waitForSelector("#view-home.active");
    check("a fresh sign-in lands on the home page", ["", "#home"].includes(await hash(dm)));
    const signedBrand = dm.locator("#homeMain .ru-hero-art img");
    await signedBrand.evaluate(img => img.decode());
    check("signed-in Home uses the approved Realms Unbound wordmark", (await signedBrand.getAttribute("src")) === await dm.locator("#ruGuestHome .ru-hero-art img").getAttribute("src"));
    { /* the wordmark sits in the painted archway: when the page scrolls, it and the painting move together (owner, 2026-12-21) */
      const vp = dm.viewportSize(); await dm.setViewportSize({ width: 1280, height: 560 }); await dm.waitForTimeout(200);
      const moved = await dm.evaluate(async () => {
        scrollTo(0, 0); await new Promise(r => requestAnimationFrame(r));
        const img = document.querySelector("#homeMain .ru-hero-art img"), t0 = img.getBoundingClientRect().top;
        scrollTo(0, 120); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const logo = t0 - img.getBoundingClientRect().top, bg = getComputedStyle(document.body).backgroundAttachment === "fixed" ? 0 : scrollY;
        scrollTo(0, 0); return { scrolled: scrollY === 0 && logo >= 0, logo: Math.round(logo), bg: Math.round(bg) };
      });
      await dm.setViewportSize(vp);
      /* the owner wants a normal page: the painting and the wordmark scroll up together (2026-12-21) */
      check("on a laptop the painting and the wordmark scroll up together", Math.abs(moved.logo - 120) <= 1 && Math.abs(moved.bg - 120) <= 1, JSON.stringify(moved));
    }
    check("the install title and all icon sizes use Realms Unbound", await dm.evaluate(async () => {
      const title=document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content;
      const manifest=await fetch("/manifest.webmanifest").then(r=>r.json());
      return title==="Realms Unbound" && manifest.name===title && await Promise.all(manifest.icons.map(async icon => {
        const img=new Image();img.src=icon.src;await img.decode();return icon.src.startsWith("/icons/ru-") && icon.sizes===img.naturalWidth+"x"+img.naturalHeight;
      })).then(xs=>xs.every(Boolean));
    }));
    const credits = await dm.context().newPage();
    await credits.goto(URL+"credits.html");
    await credits.locator(".credits-brand img").evaluate(img => img.decode());
    check("Credits uses the current wordmark and links home", await credits.locator('.credits-brand[href="/"]').isVisible());
    check("credits remove placeholders and duplicate Open5e source rows, without suppressing the OGL notice",
      await credits.locator('main > ul > li').filter({hasText:"Open5e Originals"}).count() === 1 &&
      await credits.locator('main').evaluate(el=>!/(Not sure\.|Woflgang|Authors undefined)/.test(el.textContent) &&
        el.querySelector("pre").textContent.split("Open5e Originals").length === 2 &&
        /Deep Magic Extended/.test(el.querySelector("pre").textContent)));
    await credits.close();
    let t = await homeText(dm);
    check("the home page greets the DM and shows the current campaign", /Welcome back, Mara/.test(t) && /Current campaign/.test(t) && /The Sunken Crown/.test(t) && /You are the Dungeon Master/.test(t), t);
    const checkLayout = async (pg, width, height) => {
      await pg.setViewportSize({width,height});
      const outcome = await pg.evaluate(() => {
        const guest = document.querySelector("#ruGuestHome"), signed = document.querySelector("#homeMain");
        const cards = (root,sel) => [...root.querySelectorAll(sel)].map(e=>e.querySelector("strong").textContent.trim());
        const guestCards = [...cards(guest,".ru-role"),...cards(guest,".ru-feature")];
        const signedCards = [...cards(signed,".ru-role"),...cards(signed,".ru-feature")];
        const visible = [...signed.querySelectorAll(".ru-role,.ru-feature")].every(e => {
          const box=e.getBoundingClientRect(), label=e.querySelector("strong"), range=document.createRange();
          const text=label.firstChild;
          const words=text.textContent.matchAll(/\S+/g);
          return box.width>80 && box.height>=44 && box.left>=0 && box.right<=innerWidth+1
            && [...words].every(w=>{range.setStart(text,w.index);range.setEnd(text,w.index+w[0].length);
              const r=range.getBoundingClientRect();return range.getClientRects().length===1&&r.left>=box.left-1&&r.right<=box.right+1;});
        });
        const brand = signed.querySelector(".ru-hero-art img");
        const brandMatches = brand.src === guest.querySelector(".ru-hero-art img").src;
        const features = signed.querySelector(".ru-features").getBoundingClientRect();
        const campaign = signed.querySelector(".ru-home-campaign").getBoundingClientRect();
        return { parity:JSON.stringify(guestCards)===JSON.stringify(signedCards), brandMatches, visible,
          after:campaign.top>=features.bottom, oldGone:!signed.querySelector(".home-path"),
          noPageSpill:document.documentElement.scrollWidth<=innerWidth };
      });
      check(`signed-in Home keeps the shared role and illustrated tool layout at ${width}×${height}`,
        Object.values(outcome).every(Boolean),JSON.stringify(outcome));
    };
    for (const [width,height] of [[1085,720],[1440,900],[768,800],[320,568],[390,844]]) await checkLayout(dm,width,height);
    await dm.setViewportSize({width:1366,height:850});
    check("the DM role is still identified", await dm.locator('.ru-role[data-home-current-role="true"]').textContent().then(t=>/Dungeon Master/.test(t)));
    check("with only one campaign there's nothing to switch to", await dm.locator(".home-sw").count() === 0);
    await dm.click('[data-home-act="new"]'); await dm.waitForSelector("#dmForm");
    check("Weave new destinies opens only the create form", await dm.locator("#joinForm").isHidden() && /Weave new destinies/.test(await dm.textContent("#dmForm h3")));
    await dm.fill("#dCamp", "Friday One-Shots"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForSelector("#gate:not(.open)", { state: "attached" });
    await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForFunction(() => /Friday One-Shots/.test(document.querySelector(".home-cur")?.textContent || ""));
    check("the new campaign becomes the current one", true);
    await dm.locator('#homeMain .ru-feature[data-tracker-section="encounters"]').click();
    await dm.waitForFunction(()=>location.hash==="#tracker" && subTab==="encounters");
    check("the shared signed-in Encounters tile opens that Tracker section", true);
    await dm.evaluate(()=>{location.hash="home";});
    await dm.waitForSelector("#view-home.active");
    await dm.click(".home-sw summary");
    const items = await dm.$$eval(".home-mi", b => b.map(x => x.textContent.replace(/\s+/g, " ").trim()));
    check("Switch campaign lists both, the current one ticked", items.length === 2 && items.some(x => /^✔ Friday One-Shots/.test(x)) && items.some(x => /The Sunken Crown DM/.test(x)), JSON.stringify(items));
    await dm.click(".home-mi:not(.on)"); await dm.waitForLoadState("load");
    await dm.waitForFunction(() => /The Sunken Crown/.test(document.querySelector(".home-cur")?.textContent || ""), null, { timeout: 15000 });
    check("choosing one switches to it and comes back to the home page", await hash(dm) === "#home");
    check("the home page hides the side menu until a place is picked", await dm.locator("#fside").isHidden());
    for (const [go, want] of [["tracker", "#tracker"], ["monsters", "#monsters"], ["spells", "#spells"]]) {
      await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForSelector("#view-home.active");
      if (go === "monsters") {
        await dm.locator('#ruTopnav summary').filter({hasText:"Tools"}).click();
        await dm.locator('#ruTopnav a[data-view="monsters"]').click();
      } else await dm.locator(`[data-home-go="${go}"]`).first().click();
      await dm.waitForTimeout(200);
      check(`the ${go} button opens its tab`, await hash(dm) === want && await dm.evaluate(w => document.querySelector("#view-" + w.slice(1)).classList.contains("active"), want));
    }
    await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForSelector("#view-home.active");
    check("signed-in Home has no duplicate More tools section", await dm.locator("#homeMain .home-shortcuts").count() === 0);
    await dm.locator('#ruTopnav summary').filter({hasText:"Tools"}).click();
    await dm.locator('#ruTopnav a[data-view="roster"]').click();
    await dm.waitForSelector("#view-roster.active");
    check("the side menu comes back once a place is picked", await dm.locator("#fside").isVisible());
    check("Home stays in the main banner, not the side panel", await dm.evaluate(() =>
      !document.querySelector('#fside a[href="#home"]') &&
      !!document.querySelector('header .ru-brand[href="#home"]') &&
      !!document.querySelector('#ruTopnav [data-ru="home"][href="#home"]')));
    await dm.click('#ruTopnav [data-ru="home"]'); await dm.waitForSelector("#view-home.active");
    await dm.locator('#homeMain .ru-feature[data-home-go="spells"]').click(); await dm.waitForSelector("#view-spells.active");
    await dm.click('header .ru-brand'); await dm.waitForSelector("#view-home.active");

    // A plain address opens Home even after a tool was used.
    await dm.evaluate(() => { location.hash = "monsters"; }); await dm.waitForSelector("#view-monsters.active");
    await dm.goto(URL); await dm.waitForSelector("#view-home.active", { timeout: 15000 });
    check("a fresh visit opens Home instead of the last-used tab", !await hash(dm));

    // ---- a player joins: their panel first, the DM buttons wait for a campaign of their own
    await dm.goto(URL + "#party"); await dm.waitForSelector(".join-code"); const code = (await dm.textContent(".join-code")).trim();
    const ava = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ava.goto(URL); await ava.click("#ruHomeSignIn");
    await ava.click('#gate [data-g="up"]'); await ava.fill("#gName", "Ava"); await ava.fill("#gEmail", "ava@example.com"); await ava.fill("#gPass", "password123");
    await ava.click("#gateForm button[type=submit]"); await ava.waitForSelector("#joinForm");
    await ava.fill("#jCode", code); await ava.click("#joinForm button[type=submit]"); await ava.click('#partyPick [data-pick="later"]');
    await ava.waitForSelector("#gate:not(.open)", { state: "attached" }); await ava.waitForSelector("#view-home.active");
    t = await homeText(ava);
    check("a player's home: their campaign, as a player", /The Sunken Crown/.test(t) && /You are a player/.test(t), t);
    await checkLayout(ava,390,844);
    check("the Player role is still identified", await ava.locator('.ru-role[data-home-current-role="true"]').textContent().then(t=>/Player/.test(t)));
    check("the DM role still offers a new campaign", await ava.locator('.ru-role[data-home-go="tracker"][data-home-off="1"]').count() === 1);
    check("phone Home has no duplicate More tools section", await ava.locator("#homeMain .home-shortcuts").count() === 0);
    await ava.locator("#ruMobileMenu").tap();
    check("the phone Tools menu keeps Journal available and hides DM tools",
      await ava.locator('#fside a[data-view="journal"]').isVisible() &&
      await ava.locator('#fside a[data-view="monsters"]').isHidden());
    await ava.locator('#fside a[data-view="journal"]').tap();
    await ava.waitForSelector("#view-journal.active");
    await ava.locator("header .ru-brand").tap();
    await ava.waitForSelector("#view-home.active");
    await ava.locator('.ru-role[data-home-go="tracker"]').tap(); await ava.waitForSelector("#dmForm");
    check("a player choosing the DM role can weave a campaign of their own", await ava.locator("#joinForm").isHidden());
    await ava.evaluate(() => { document.querySelector('#gate [data-g="back"]')?.click(); });
    check("on a phone the home page hides the bottom bar", await ava.locator("#mobileNav").isHidden());

    // Home remembers the exact tool through account choices and doesn't ask twice.
    const guest = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await guest.goto(URL);
    await guest.locator("#ruHomeSignIn").waitFor();
    await guest.locator('#ruGuestHome .ru-feature[href="#roster"]').tap();
    const choice = guest.locator("#gate.open");
    await choice.getByRole("heading", { name: "Continue to Characters" }).waitFor();
    check("Characters asks for account or local mode over Home, not the roster",
      await guest.locator("#view-home.active").isVisible() &&
      await choice.getByRole("button", {name:"Use without an account"}).isVisible() && !await choice.locator("#gEmail").count());
    await choice.getByRole("button", {name:"Back to Home"}).tap();
    check("canceling Characters returns focus to its Home tile",
      await guest.locator('#ruGuestHome .ru-feature[href="#roster"]').evaluate(el=>el===document.activeElement));
    await guest.locator('#ruGuestHome [data-tracker-section="encounters"]').tap();
    await choice.getByRole("heading", {name:"Continue to Encounters"}).waitFor();
    await choice.getByRole("button", {name:"Use without an account"}).tap();
    await guest.locator("#view-tracker.active").waitFor();
    check("local play opens the selected Encounters section",
      await guest.evaluate(()=>subTab==="encounters" && !document.querySelector("#gate.open")));
    await guest.goto(URL,{waitUntil:"domcontentloaded"});
    await guest.locator("#view-home.active").waitFor();
    await guest.locator('#ruGuestHome .ru-feature[href="#roster"]').tap();
    await guest.locator("#view-roster.active").waitFor();
    check("a returning local player starts at Home and can open Characters without another prompt",
      await choice.count() === 0);

    const firstGuest = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await firstGuest.goto(URL);
    await firstGuest.locator('#ruGuestHome .ru-feature[href="#roster"]').tap();
    await firstGuest.locator('#gate.open [data-g="offline"]').tap();
    await firstGuest.locator("#ruRosterGallery").waitFor();
    check("first local Characters entry opens an empty gallery with its single creation control",
      await firstGuest.locator("#ruRosterCreate").isVisible() && await firstGuest.locator('#rosterMain [data-draft="forge"]').isHidden());
    check("fresh What’s New starts with no historical unread count", await firstGuest.locator("#newsN").isHidden());
    check("a later news entry still produces an unread badge", await firstGuest.evaluate(() => {
      NEWS.unshift({id:"future-audit-entry"});
      try { newsBadge(); return !$("#newsN").hidden && $("#newsN").textContent==="1"; }
      finally { NEWS.shift(); newsBadge(); }
    }));
    await firstGuest.locator("#ruRosterListMode").tap();
    await firstGuest.locator('#mobileNavLinks a[href="#roster"]').tap();
    check("same-URL phone Sheet shortcut resumes the native sheet rather than the Characters gallery",
      await firstGuest.locator("#ruRosterGallery").isHidden() && await firstGuest.locator('#rosterMain [data-draft="forge"]').isVisible());
    await firstGuest.goto(URL);
    await firstGuest.locator('#ruGuestHome .ru-feature[href="#roster"]').tap();
    await firstGuest.locator("#ruRosterGallery").waitFor();
    check("Characters remembers List view after reload", await firstGuest.locator("#ruRosterListMode").getAttribute("aria-pressed")==="true");

    const landscape = await mk({ viewport: { width: 844, height: 390 }, hasTouch: true });
    await landscape.goto(URL);
    await landscape.locator('#ruGuestHome .ru-feature[href="#roster"]').click();
    await landscape.locator('#gate.open [data-g="offline"]').click();
    await landscape.locator("#ruRosterGallery").waitFor();
    check("landscape has a single compact header with its wordmark, bell, and account",
      await landscape.locator("header").evaluate(bar=>bar.offsetHeight <= 62 &&
        [".ru-brand","#newsBtn","#acctBtn"].every(sel=>bar.querySelector(sel)?.offsetHeight >= 40)));
    check("short landscape drawer starts closed", await landscape.locator("#fside").isHidden());
    await landscape.locator("#ruMobileMenu").click();
    check("short landscape drawer holds navigation, backup, About and search",
      await landscape.locator("#fside #sideQ").isVisible() &&
      await landscape.locator("#fside #backupBtn").isVisible() &&
      await landscape.locator("#ruDrawerUtilities a").isVisible());
    await landscape.fill("#sideQ", "Adventure");
    const adventureResult = landscape.locator("#fside #sideResults").getByRole("button", {name:"Adventure Tab", exact:true});
    await adventureResult.click();
    await landscape.locator("#view-generate.active").waitFor();
    await landscape.locator("#fside").waitFor({state:"hidden"});
    check("short landscape drawer search finds Adventure and opens it", await landscape.locator("#fside").isHidden());
    await landscape.setViewportSize({width:1366,height:850});
    await landscape.locator("#ruDesktopSearch #sideQ").waitFor({state:"visible"});
    await landscape.locator("header #backupBtn").waitFor({state:"visible"});
    check("resizing wider restores desktop search and utilities",
      await landscape.locator("#ruDesktopSearch #sideQ").isVisible() && await landscape.locator("header #backupBtn").isVisible());

    const returning = await mk();
    await returning.goto(URL);
    await returning.locator("#ruHomeSignIn").waitFor();
    await returning.click('#ruGuestHome .ru-feature[href="#roster"]');
    await returning.locator("#gate.open").getByRole("button",{name:"Sign in",exact:true}).click();
    await returning.fill("#gEmail", "mara@example.com");
    await returning.fill("#gPass", "password123");
    await returning.click("#gateForm button[type=submit]");
    await returning.locator("#view-roster.active").waitFor();
    await returning.waitForFunction(()=>Portal.cloud && Portal.isDM());
    check("signing in after choosing Characters continues directly to the roster",
      await returning.locator("#gate.open").count()===0 && await hash(returning)==="#roster" && await returning.locator("#ruRosterGallery").isVisible());
    await returning.goto(URL);
    await returning.locator('#homeMain [data-home-go="spells"]').click();
    await returning.locator("#view-spells.active").waitFor();
    check("returning signed-in users land on Home and open tools without another prompt",
      await returning.locator("#gate.open").count()===0);

    const playerEntry = await mk();
    await playerEntry.goto(URL);
    await playerEntry.locator("#ruHomeSignIn").click();
    await playerEntry.locator("#gEmail").waitFor();
    await playerEntry.locator('#gate [data-g="home"]').click();
    await playerEntry.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"HOME-IMPORT",name:"Local Test Hero",ed:"2024",cls:"Fighter",level:1}));
      c.id="pc-home-import";PCS.roster.push(c);pcPersist();
    });
    await playerEntry.setViewportSize({width:320,height:480});
    await playerEntry.click('#ruGuestHome [data-tracker-section="encounters"]');
    await playerEntry.locator("#gate.open").getByRole("button",{name:"Sign in",exact:true}).click();
    await playerEntry.fill("#gEmail","ava@example.com");
    await playerEntry.fill("#gPass","password123");
    await playerEntry.click("#gateForm button[type=submit]");
    await playerEntry.waitForFunction(()=>Portal.cloud && !Portal.isDM());
    check("a player who chose a DM-only tool returns to Home instead of seeing it",
      await hash(playerEntry)==="#home" && await playerEntry.locator("#view-home.active").isVisible() &&
      !await playerEntry.locator("#view-tracker.active").count());
    const importPrompt = playerEntry.getByRole("dialog",{name:"Import 1 saved character?"});
    await importPrompt.waitFor();
    const confirm = importPrompt.getByRole("button",{name:"Import characters"});
    check("the actual saved-character prompt has unbroken, warm action buttons on a narrow screen",
      await confirm.evaluate(btn=>{
        const box=btn.closest(".box"), footer=btn.parentElement, body=box.querySelector("p");
        const r=document.createRange();r.selectNodeContents(btn);
        const b=btn.getBoundingClientRect(),f=footer.getBoundingClientRect(),br=box.getBoundingClientRect();
        return r.getClientRects().length===1 && b.width>100 && b.height>=44 && b.right<=f.right
          && br.right<=innerWidth && getComputedStyle(footer).backgroundImage==="none"
          && getComputedStyle(footer).backgroundColor==="rgba(0, 0, 0, 0)" && body.textContent.includes("Local Test Hero")
          && btn.classList.contains("primary");
      }));
    await importPrompt.getByRole("button",{name:"Cancel"}).click();
    await importPrompt.waitFor({state:"hidden"});
    check("canceling the character import keeps the private test sheet out of the active campaign",
      await playerEntry.evaluate(()=>!PCS.roster.some(c=>c.id==="pc-home-import")));


    const firstAccount = await mk();
    await firstAccount.goto(URL);
    await firstAccount.locator("#ruHomeSignIn").waitFor();
    await firstAccount.click('#ruGuestHome .ru-feature[href="#roster"]');
    await firstAccount.locator("#gate.open").getByRole("button",{name:"Sign in",exact:true}).click();
    await firstAccount.click('#gate [data-g="up"]');
    await firstAccount.fill("#gName", "Tess");
    await firstAccount.fill("#gEmail", "tess@example.com");
    await firstAccount.fill("#gPass", "password123");
    await firstAccount.click("#gateForm button[type=submit]");
    await firstAccount.locator("#view-roster.active").waitFor();
    check("a new account that picked Characters goes to its private roster without creating a campaign",
      await firstAccount.evaluate(()=>Portal.privateMode() && !document.querySelector("#gate.open") && !$("#ruRosterGallery").hidden));

    // ---- signing out comes back to the welcome
    await dm.goto(URL + "#home"); await dm.waitForSelector("#view-home.active");
    await dm.click('[data-home-act="out"]'); await dm.locator("#ruHomeSignIn").waitFor({ timeout: 15000 });
    check("Sign out on the home page returns to the welcome", true);
    check("no page errors", errs.length === 0, errs.join(" | "));
  } catch (e) { console.error(e); fails++; }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} check(s) failed` : "\nAll home page checks passed");
  process.exit(fails ? 1 : 0);
})();

// The home page (owner, 2026-12-09): the signed-out welcome over the corridor, and the signed-in home with the current
// campaign, Switch campaign, Weave new destinies and the two panels of buttons into the tabs.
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
    const signedBrand = dm.locator("#homeMain img.home-emblem");
    await signedBrand.evaluate(img => img.decode());
    check("signed-in Home uses the approved Realms Unbound wordmark", (await signedBrand.getAttribute("src")) === await dm.locator("#ruGuestHome .ru-hero-art img").getAttribute("src"));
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
    await credits.close();
    let t = await homeText(dm);
    check("the home page greets the DM and shows the current campaign", /Welcome back, Mara/.test(t) && /Current campaign/.test(t) && /The Sunken Crown/.test(t) && /You are the Dungeon Master/.test(t), t);
    check("both panels, the DM's first and marked as their role", await dm.evaluate(() => { const p = [...document.querySelectorAll(".home-path")]; return p.length === 2 && /Dungeon Master/.test(p[0].textContent) && p[0].classList.contains("mine") && /Player/.test(p[1].textContent); }));
    check("signed-in Home shares the artwork placement and framed icon controls", await dm.evaluate(() => {
      const signed=document.querySelector("#homeMain .ru-hero-art img"), guest=document.querySelector("#ruGuestHome .ru-hero-art img");
      const icon=document.querySelector('#homeMain [data-home-go="tracker"] .ru-signed-icon');
      const tile=icon.closest("button");
      const box=signed.getBoundingClientRect();
      return signed.src===guest.src && getComputedStyle(signed).position==="fixed" && box.left>=0 && box.right<innerWidth*.50
        && getComputedStyle(icon).maskImage!=="none" && getComputedStyle(tile,"::after").borderImageSource!=="none";
    }));
    check("with only one campaign there's nothing to switch to", await dm.locator(".home-sw").count() === 0);
    await dm.click('[data-home-act="new"]'); await dm.waitForSelector("#dmForm");
    check("Weave new destinies opens only the create form", await dm.locator("#joinForm").isHidden() && /Weave new destinies/.test(await dm.textContent("#dmForm h3")));
    await dm.fill("#dCamp", "Friday One-Shots"); await dm.click("#dmForm button[type=submit]");
    await dm.waitForSelector("#gate:not(.open)", { state: "attached" });
    await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForFunction(() => /Friday One-Shots/.test(document.querySelector(".home-cur")?.textContent || ""));
    check("the new campaign becomes the current one", true);
    await dm.click(".home-sw summary");
    const items = await dm.$$eval(".home-mi", b => b.map(x => x.textContent.replace(/\s+/g, " ").trim()));
    check("Switch campaign lists both, the current one ticked", items.length === 2 && items.some(x => /^✔ Friday One-Shots/.test(x)) && items.some(x => /The Sunken Crown DM/.test(x)), JSON.stringify(items));
    await dm.click(".home-mi:not(.on)"); await dm.waitForLoadState("load");
    await dm.waitForFunction(() => /The Sunken Crown/.test(document.querySelector(".home-cur")?.textContent || ""), null, { timeout: 15000 });
    check("choosing one switches to it and comes back to the home page", await hash(dm) === "#home");
    check("the home page hides the side menu until a place is picked", await dm.locator("#fside").isHidden());
    for (const [go, want] of [["tracker", "#tracker"], ["monsters", "#monsters"], ["spells", "#spells"]]) {
      await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForSelector("#view-home.active");
      await dm.click(`[data-home-go="${go}"]`); await dm.waitForTimeout(200);
      check(`the ${go} button opens its tab`, await hash(dm) === want && await dm.evaluate(w => document.querySelector("#view-" + w.slice(1)).classList.contains("active"), want));
    }
    await dm.evaluate(() => { location.hash = "home"; }); await dm.waitForSelector("#view-home.active");
    await dm.click('[data-home-go="forge"]'); await dm.waitForTimeout(200);
    check("Forge a new hero opens Characters with the forge open", await hash(dm) === "#roster" && await dm.evaluate(() => document.querySelector("#forgeBox").open));
    check("the side menu comes back once a place is picked", await dm.locator("#fside").isVisible());
    check("Home stays in the main banner, not the side panel", await dm.evaluate(() =>
      !document.querySelector('#fside a[href="#home"]') &&
      !!document.querySelector('header .ru-brand[href="#home"]') &&
      !!document.querySelector('#ruTopnav [data-ru="home"][href="#home"]')));
    await dm.click('#ruTopnav [data-ru="home"]'); await dm.waitForSelector("#view-home.active");
    await dm.click('[data-home-go="spells"]'); await dm.waitForSelector("#view-spells.active");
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
    await ava.fill("#jCode", code); await ava.click("#joinForm button[type=submit]");
    await ava.waitForSelector("#gate:not(.open)", { state: "attached" }); await ava.waitForSelector("#view-home.active");
    t = await homeText(ava);
    check("a player's home: their campaign, as a player", /The Sunken Crown/.test(t) && /You are a player/.test(t), t);
    check("…the Player panel first, marked as their role", await ava.evaluate(() => { const p = [...document.querySelectorAll(".home-path")]; return /Player/.test(p[0].textContent) && p[0].classList.contains("mine"); }));
    check("…the DM buttons are shown but wait for a campaign of their own", await ava.evaluate(() => [...document.querySelectorAll('.home-path:nth-child(2) [data-home-go]')].every(b => b.dataset.homeOff === "1")) && /Weave new destinies to run a campaign of your own/.test(t));
    check("…and the Journal button is there for a player", await ava.locator('[data-home-go="journal"]').count() === 1);
    await ava.tap('[data-home-go="tracker"]'); await ava.waitForSelector("#dmForm");
    check("a waiting DM button offers to weave a campaign of their own", await ava.locator("#joinForm").isHidden());
    await ava.evaluate(() => { document.querySelector('#gate [data-g="back"]')?.click(); });
    const phone = await ava.evaluate(() => { const r = document.querySelector(".home-paths").getBoundingClientRect(); return { w: r.width, page: document.documentElement.scrollWidth, vw: innerWidth }; });
    check("on a phone the home page fits the screen", phone.page <= phone.vw, JSON.stringify(phone));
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
    await guest.goto(URL);
    await guest.locator("#view-home.active").waitFor();
    await guest.locator('#ruGuestHome .ru-feature[href="#roster"]').tap();
    await guest.locator("#view-roster.active").waitFor();
    check("a returning local player starts at Home and can open Characters without another prompt",
      await choice.count() === 0);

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
      await returning.locator("#gate.open").count()===0 && await hash(returning)==="#roster");
    await returning.goto(URL);
    await returning.locator('#homeMain [data-home-go="spells"]').click();
    await returning.locator("#view-spells.active").waitFor();
    check("returning signed-in users land on Home and open tools without another prompt",
      await returning.locator("#gate.open").count()===0);

    const playerEntry = await mk();
    await playerEntry.goto(URL);
    await playerEntry.locator("#ruHomeSignIn").waitFor();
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
      await firstAccount.evaluate(()=>Portal.privateMode() && !document.querySelector("#gate.open")));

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

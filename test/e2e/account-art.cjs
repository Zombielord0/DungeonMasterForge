/* The hosted function uses a real Blob store; this test uses the same HTTP/DB
   handlers and query paths with an in-memory object store, no real accounts. */
const { spawn } = require("node:child_process"), path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const ROOT=path.join(__dirname,"../.."), PORT=8916, URL=`http://localhost:${PORT}/`;

(async()=>{
  require("esbuild").buildSync({absWorkingDir:ROOT,entryPoints:["src/portal.js"],bundle:true,format:"esm",
    alias:{"@netlify/identity":"./test/e2e/fake-identity.js"},outfile:".dev/portal-art.js",logLevel:"warning"});
  const srv=spawn(process.execPath,["test/e2e/server.mjs",".dev/portal-art.js",String(PORT)],{cwd:ROOT});
  let browser;
  try{
    await new Promise((res,rej)=>{
      const timer=setTimeout(()=>rej(Error("Test server didn't start")),20000);
      srv.stdout.on("data",d=>{if(/running/.test(String(d))){clearTimeout(timer);res();}});
      srv.once("exit",c=>{clearTimeout(timer);rej(Error("Test server exited "+c));});
    });
    browser=await chromium.launch();
    const errors=[];
    async function context(width=1280){
      const ctx=await browser.newContext({viewport:{width,height:830},hasTouch:width<600,isMobile:width<600,serviceWorkers:"block"});
      const p=await ctx.newPage();
      p.on("pageerror",e=>errors.push(e.message));
      p.setDefaultTimeout(14000);
      return p;
    }
    async function auth(p,email,create=false){
      await p.goto(URL);await p.click("#ruHomeSignIn");
      if(create){await p.locator('#gate [data-g="up"]').click();await p.fill("#gName",email.split("@")[0]);}
      await p.fill("#gEmail",email);await p.fill("#gPass","password123");
      await p.click("#gateForm button[type=submit]");
      if(create){await p.waitForSelector("#dmForm");await p.fill("#dCamp","Art test campaign");await p.click("#dmForm button[type=submit]");}
      await p.waitForFunction(()=>Portal.cloud && Portal.isDM() && /Characters saved/.test(document.querySelector("#acctBtn")?.parentElement?.textContent||document.body.textContent));
    }
    const open=async (p,view)=>{
      await p.evaluate(v=>{location.hash=v;},view);
      await p.locator("#view-"+view+".active").waitFor();
    };
    const img=async(p,w,h,color)=>Buffer.from(await p.evaluate(([w,h,color])=>{
      const cv=document.createElement("canvas");cv.width=w;cv.height=h;
      const ctx=cv.getContext("2d");ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
      return cv.toDataURL().split(",")[1];
    },[w,h,color]),"base64");
    const file=(buffer)=>({name:"art.png",mimeType:"image/png",buffer});
    const monster=async (p,edition="2024")=>{
      await open(p,"compendium");
      await p.selectOption("#compendiumEdition",edition);
      await p.selectOption("#compendiumType","Monster");
      await p.fill("#compendiumQuery","Owlbear");
      await p.locator("#compendiumResults [data-compendium-result]").filter({hasText:edition==="2024"?"SRD 5.2":"SRD 5.1"}).first().click();
      const dlg=p.locator("#characterReference[open]");
      const art=dlg.locator(".compendium-monster-art");
      await art.locator("button").first().waitFor();
      return {dlg,art};
    };
    const bytes=(p,route,opts)=>p.evaluate(async({route,opts})=>{
      const r=await fetch("/api/me/art/"+route,opts);
      return {status:r.status,...await r.json()};
    },{route,opts});
    const a=await context(), b=await context(390), guest=await context();
    assert.equal((await guest.request.get(URL+"api/me/art/monster/example")).status(),401);
    const email="art-owner@example.com";
    await auth(a,email,true);
    // Create two synthetic records as normal initial test data and use real portrait controls below.
    await a.evaluate(async()=>{
      const c=pcEnsure(generateCharacter({name:"Painted Hero",seed:"ART-ACCOUNT",ed:"2024",cls:"Fighter",level:1}));
      c.id="painted-hero";c.inv=[{id:"art-kit",n:"Travel Sketchbook",qty:1,note:"Ink and pencil."}];PCS.roster.push(c);pcPersist();await Portal.flushForReload();
      npcLooseSave([{id:"inkkeeper",lib:"inkkeeper",name:"The Inkkeeper",notes:"Test portrait notes"}]);
      await Cloud.flushForReload();
    });
    await open(a,"home"); await a.locator('#homeMain .ru-feature[data-home-go="roster"]').click();
    const rosterCard=p=>p.getByRole("button",{name:"Open Painted Hero sheet"});
    await rosterCard(a).click();
    await a.locator("#ruSheetSummary").getByRole("button",{name:"Import character portrait",exact:true}).click();
    await a.getByLabel("Choose portrait image").setInputFiles(file(await img(a,220,120,"#751c20")));
    await a.getByRole("dialog",{name:"Character portrait"}).waitFor({state:"detached"});
    await a.waitForFunction(()=>Portal.flushForReload());
    console.log("PASS uploaded character portrait with a signed-in character");
    await open(a,"npc");
    const npc=p=>p.locator(".npc-lib-row").filter({hasText:"The Inkkeeper"}).first();
    await npc(a).locator("[data-nl=open]").click();
    await npc(a).getByRole("button",{name:/Add image for/}).waitFor();
    const pick=a.waitForEvent("filechooser");
    await npc(a).getByRole("button",{name:/Add image for/}).click();
    await (await pick).setFiles(file(await img(a,180,230,"#b06227")));
    await npc(a).getByText("Synced to your account",{exact:true}).waitFor();
    assert.equal(await a.evaluate(()=>Cloud.flushForReload()),true);
    const m=await monster(a);await m.art.locator("input").setInputFiles(file(await img(a,230,150,"#15422e")));
    await m.art.getByText("Image synced.",{exact:true}).waitFor();
    const saved=await m.art.locator("img").getAttribute("src");
    assert.ok(saved?.startsWith("data:image/"));
    console.log("PASS uploaded saved NPC and source-specific monster portraits");
    await auth(b,email);
    await open(b,"home"); await b.locator('#homeMain .ru-feature[data-home-go="roster"]').click();
    const cardPhoto=rosterCard(b).locator("img");
    await cardPhoto.waitFor();await cardPhoto.evaluate(el=>el.decode());
    await rosterCard(b).click();
    /* the phone (b) shows one portrait, in the strip joined to the header card (2026-12-17) */
    await b.locator("#rosterMain .mobile-sheet-quick").getByRole("button",{name:"View character portrait",exact:true}).waitFor();
    await open(b,"npc");
    await npc(b).locator("img[data-photo-ready]").waitFor();
    await npc(b).locator("[data-nl=open]").click();
    await npc(b).getByText("Synced to your account",{exact:true}).waitFor().catch(async e=>{
      console.error("NPC diagnostic",await b.evaluate(async()=>({active:document.querySelector(".view.active")?.id,
        loose:npcLoose().map(n=>[n.name,n.img]),cloud:Cloud.on,scope:AccountArt.scope(),current:document.querySelector("#npcLib")?.textContent.slice(0,480),
        status:(await Portal.api("me/art/npc/inkkeeper")).data?.version})));
      throw e;
    });
    await npc(b).locator("img").evaluate(el=>el.decode());
    const clear=await monster(b,"2014");assert.equal(await clear.art.locator("img").isVisible(),false);
    await clear.dlg.getByRole("button",{name:"Close",exact:true}).click();
    const loaded=await monster(b);
    await loaded.art.getByText("Synced to your account",{exact:true}).waitFor();
    assert.equal(await loaded.art.locator("img").getAttribute("src"),saved);
    console.log("PASS clean phone browser recovers all three, and monster printing stays distinct");
    await loaded.art.getByRole("button",{name:"Remove image",exact:true}).click();
    await loaded.art.getByText("Image removed.",{exact:true}).waitFor();
    await m.dlg.getByRole("button",{name:"Close",exact:true}).click();
    const gone=await monster(a);
    await gone.art.getByRole("button",{name:"Add image",exact:true}).waitFor();
    assert.equal(await gone.art.locator("img").isVisible(),false);
    console.log("PASS removing from the second browser doesn't revive the original browser copy");
    const fixtureImage=await a.evaluate(()=>{const cv=document.createElement("canvas");cv.width=32;cv.height=32;return cv.toDataURL("image/webp");});
    const write=(version,image=fixtureImage)=>({method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({version,image})});
    assert.equal((await bytes(a,"monster/test-write",write(0))).status,200);
    assert.equal((await bytes(b,"monster/test-write",write(0))).status,409);
    assert.equal((await bytes(b,"monster/bad",write(0,"data:image/webp;base64,PHN2Zz4="))).status,400);
    const other=await context();await auth(other,"different-owner@example.com",true);
    assert.deepEqual(await bytes(other,"monster/test-write"),{status:200,image:null,version:0});
    const isolated=await monster(other);assert.equal(await isolated.art.locator("img").isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log("PASS sign-in, per-account isolation, format checks and stale-version protection");

    // A catalog entry gets personal art, as does a specific manually added inventory item.
    await isolated.dlg.getByRole("button",{name:"Close",exact:true}).click();
    async function catalogItem(p){
      await open(p,"compendium");
      await p.selectOption("#compendiumType","Item"); await p.fill("#compendiumQuery","Longsword");
      await p.locator("#compendiumResults [data-compendium-result]").filter({hasText:"Longsword"}).first().click();
      const dialog=p.locator("#characterReference[open]");
      const panel=dialog.locator('[data-art-kind="item"]');
      await panel.locator("button").first().waitFor();
      return {dialog,panel};
    }
    await gone.dlg.getByRole("button",{name:"Close",exact:true}).click();
    const sword=await catalogItem(a);
    await sword.panel.getByLabel("Choose item image").setInputFiles(file(await img(a,190,100,"#84856f")));
    await sword.panel.getByText("Image synced.",{exact:true}).waitFor();
    const swordImage=await sword.panel.locator("img").getAttribute("src");
    await sword.dialog.getByRole("button",{name:"Close",exact:true}).click();
    const different=await catalogItem(other);assert.equal(await different.panel.locator("img").isVisible(),false);
    await a.evaluate(()=>{location.hash="items";});
    await a.waitForSelector("#view-items.active");await a.locator('input[name="itEd"][value="2024"]').check();await a.fill("#itQ","Longsword");
    await a.locator("#itList .compendium-entry").filter({hasText:"Longsword"}).first().locator('[data-it="toggle"]').click();
    const it=a.locator("#characterReference[open]");
    await it.locator('[data-art-kind="item"]').getByText("Synced to your account",{exact:true}).waitFor();
    assert.equal(await it.locator('[data-art-kind="item"] img').getAttribute("src"),swordImage);
    await it.getByRole("button",{name:"Export item card"}).click();
    await a.locator(".icards .icard img").waitFor();
    assert.equal(await a.locator(".icards .icard img").getAttribute("src"),swordImage);
    await a.locator('#sheetOverlay [data-sh="close"]').click();
    await open(a,"roster");
    const sketch=a.getByRole("button",{name:/Item details for Travel Sketchbook/});
    await sketch.click();
    const gear=a.locator('#characterReference[open] [data-art-kind="gear"]');
    await gear.getByLabel("Choose item image").setInputFiles(file(await img(a,130,180,"#43627b")));
    await gear.getByText("Image synced.",{exact:true}).waitFor();
    console.log("PASS ordinary catalog and custom inventory artwork, item-card export, and isolation");
    // Isolate the disabled production-like API response without touching a hosted service.
    await different.dialog.getByRole("button",{name:"Close",exact:true}).click();
    await other.route("**/api/me/art/**",route=>route.fulfill({status:501,json:{error:"Account artwork sync is unavailable."}}));
    for(const entry of [monster,catalogItem]){
      const opened=await entry(other), dialog=opened.dlg||opened.dialog, art=opened.art||opened.panel;
      await art.getByRole("button",{name:"Add image",exact:true}).waitFor();
      assert.equal(await art.locator("[data-art-location]").textContent(),"");
      await art.locator('input[type=file]').setInputFiles(file(await img(other,90,90,"#7c5433")));
      await art.getByText("Saved in this browser only",{exact:true}).waitFor();
      assert.equal(await art.getByText("Synced to your account",{exact:true}).count(),0);
      assert.equal(await art.getByRole("button",{name:"Sync browser image",exact:true}).count(),0);
      await dialog.getByRole("button",{name:"Close",exact:true}).click();
      const reopened=await entry(other), panel=reopened.art||reopened.panel;
      await panel.getByText("Saved in this browser only",{exact:true}).waitFor();
      await (reopened.dlg||reopened.dialog).getByRole("button",{name:"Close",exact:true}).click();
    }
    await other.evaluate(async()=>{npcLooseSave([{id:"inkkeeper",lib:"inkkeeper",name:"The Inkkeeper",notes:"Browser-only test"}]);await Cloud.flushForReload();});
    await open(other,"npc");
    await npc(other).locator("[data-nl=open]").click();
    const localPick=other.waitForEvent("filechooser");
    await npc(other).getByRole("button",{name:/Add image for/}).click();
    await (await localPick).setFiles(file(await img(other,100,90,"#586756")));
    await npc(other).getByText("Saved in this browser only",{exact:true}).waitFor();
    assert.equal(await npc(other).getByText("Synced to your account",{exact:true}).count(),0);
    assert.equal(await npc(other).getByRole("button",{name:"Sync browser image",exact:true}).count(),0);
    assert.deepEqual(errors,[]);
    console.log("PASS unavailable account art accurately labels local NPC, monster and item pictures");

  }finally{await browser?.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});

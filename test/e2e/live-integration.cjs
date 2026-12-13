/* Realms Unbound route and campaign-scope smoke. WebRTC transport remains in test:live. */
const assert=require("node:assert/strict"), path=require("node:path"), {spawn}=require("node:child_process");
const {chromium}=require("playwright");
const ROOT=path.resolve(__dirname,"../.."), PORT=8897, URL="http://localhost:"+PORT+"/";
(async()=>{
  require("esbuild").buildSync({absWorkingDir:ROOT,entryPoints:["src/portal.js"],bundle:true,format:"esm",alias:{"@netlify/identity":"./test/e2e/fake-identity.js"},outfile:".dev/portal-live-integration.js",logLevel:"warning"});
  const server=spawn(process.execPath,["test/e2e/server.mjs",".dev/portal-live-integration.js",String(PORT)],{cwd:ROOT});
  let browser;
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("integration fixture failed to start")),25000);
      server.stdout.on("data",x=>{if(/running/.test(String(x))){clearTimeout(timer);resolve();}});
      server.on("exit",code=>{clearTimeout(timer);reject(Error("fixture exited: "+code));});
    });
    browser=await chromium.launch({ignoreDefaultArgs:["--disable-popup-blocking"]});
    const ctx=await browser.newContext({viewport:{width:1400,height:900},serviceWorkers:"block"}), dm=await ctx.newPage(), errors=[];
    dm.on("pageerror",err=>errors.push(err.message));
    await dm.goto(URL);await dm.click("#ruHomeSignIn");await dm.locator('#gate [data-g="up"]').click();
    await dm.fill("#gName","Live keeper");await dm.fill("#gEmail","live-keeper@example.com");await dm.fill("#gPass","password123");await dm.click("#gateForm button[type=submit]");
    await dm.waitForSelector("#dmForm");await dm.fill("#dCamp","Live campaign");await dm.click("#dmForm button[type=submit]");
    await dm.waitForFunction(()=>Portal.cloud && Portal.linkedTrackerId());
    await dm.evaluate(()=>{location.hash="map";});
    await dm.waitForFunction(()=>document.querySelector("#view-map.active.map-build"));
    await dm.click("#mapToRun");
    const [consoleWindow]=await Promise.all([ctx.waitForEvent("page",{timeout:8000}),dm.locator("#mapRunBar [data-ru-dungeon-console]").click()]);
    await consoleWindow.getByRole("button",{name:"Go live for remote players"}).click();
    await dm.waitForFunction(()=>liveHostCurrent());
    assert.equal(await dm.evaluate(async()=> (await (await fetch("/api/campaigns/"+Portal.campId()+"/live")).json()).on),true);
    assert.equal(await dm.evaluate(()=>HOST.on),false);
    await consoleWindow.getByRole("button",{name:"Hide all"}).click();
    assert.ok(await dm.evaluate(()=>HOST.fog.every(x=>x===0)));
    const safe=await dm.evaluate(async()=>{
      const {blob}=await liveMapPicture(currentMap), bmp=await createImageBitmap(blob);
      const canvas=document.createElement("canvas");canvas.width=bmp.width;canvas.height=bmp.height;
      const g=canvas.getContext("2d");g.drawImage(bmp,0,0);bmp.close();
      return [...g.getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data].slice(0,3).every(x=>x<8);
    });
    assert.equal(safe,true);
    const foreign=await dm.evaluate(()=>{
      const c=blankCampaign("Not this session");Store.save(c);renderCampList();mapPlaceFill();selectMapCampaign(c.id);
      return {c:c.id,linked:Portal.linkedTrackerId(),allowed:liveHostCurrent()};
    });
    assert.notEqual(foreign.c,foreign.linked);assert.equal(foreign.allowed,false);
    await dm.evaluate(()=>{selectMapCampaign(Portal.linkedTrackerId());});
    await dm.click("#liveEnd");
    await dm.waitForFunction(()=>LIVE.role===null);
    assert.equal(await dm.evaluate(async()=> (await (await fetch("/api/campaigns/"+Portal.campId()+"/live")).json()).on),false);
    assert.deepEqual(errors,[]);
    console.log("PASS signed-in DM can start from the pop-out, hide the map, keep remote hosting separate from TV, stop sharing a different campaign, and end the session");
  }finally{await browser?.close();server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1;});

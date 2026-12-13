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
    const grantSetup=await dm.evaluate(()=>{
      const uid="integration-player";
      LIVE_PLAYER_NAMES.set(uid,"Integration Player");
      HOST.fog.fill(1); HOST.key=liveMapId(currentMap);
      tokAdd("Permission guide","npc"); tokChanged();
      const token=HOST.tokens.find(t=>t.name.startsWith("Permission guide"));
      const targets=[];
      for(let y=0;y<currentMap.H;y++) for(let x=0;x<currentMap.W;x++){
        if(x===token.x&&y===token.y || !(currentMap.grid?.[y*currentMap.W+x]>0)) continue;
        if(mapCampaignTokens().some(t=>t!==token&&t.x===x&&t.y===y)) continue;
        const a={x:token.x+.5,y:token.y+.5},b={x:x+.5,y:y+.5};
        if(mapVttWalls(currentMap).some(w=>liveSegCross(a,b,w[0],w[1]))) continue;
        targets.push([x,y]);
      }
      liveUi();
      return {uid,token:token.id,from:[token.x,token.y],to:targets[0]||null,map:liveMapId(currentMap)};
    });
    assert.ok(grantSetup.to,"the fixture should have a reachable floor square");
    await dm.locator("#livePerms > summary").click();
    await dm.selectOption("#liveGrantPlayer",grantSetup.uid);
    await dm.selectOption("#liveGrantToken",grantSetup.token);
    assert.equal(await dm.locator("#liveGrantAdd").isEnabled(),true);
    assert.equal(await dm.evaluate(({uid,id,to,map})=>liveOnMove(uid,{t:"move",id,x:to[0],y:to[1],map}),{uid:grantSetup.uid,id:grantSetup.token,to:grantSetup.to,map:grantSetup.map}),false);
    assert.deepEqual(await dm.evaluate(id=>{const t=HOST.tokens.find(t=>t.id===id);return[t.x,t.y]},grantSetup.token),grantSetup.from,"a player without a grant cannot move the token");
    await dm.click("#liveGrantAdd");
    assert.equal(await dm.locator(`[data-live-revoke-player="${grantSetup.uid}"][data-live-revoke-token="${grantSetup.token}"]`).count(),1);
    assert.deepEqual(await dm.evaluate(({uid,id})=>({mine:liveSceneFor(uid).tokens.find(t=>t.id===id)?.canMove,other:liveSceneFor("other-player").tokens.find(t=>t.id===id)?.canMove}),{uid:grantSetup.uid,id:grantSetup.token}),{mine:true,other:false},"the grant is scoped to one player and token");
    assert.equal(await dm.evaluate(({uid,id,to,map})=>liveOnMove(uid,{t:"move",id,x:to[0],y:to[1],map}),{uid:grantSetup.uid,id:grantSetup.token,to:grantSetup.to,map:grantSetup.map}),true);
    assert.deepEqual(await dm.evaluate(id=>{const t=HOST.tokens.find(t=>t.id===id);return[t.x,t.y]},grantSetup.token),grantSetup.to,"the granted player can move the token");
    await dm.click("#liveLock");
    const lockedTarget=await dm.evaluate(id=>{const t=HOST.tokens.find(t=>t.id===id),d=currentMap;for(let y=0;y<d.H;y++)for(let x=0;x<d.W;x++){if((x!==t.x||y!==t.y)&&d.grid?.[y*d.W+x]>0&&!mapCampaignTokens().some(o=>o!==t&&o.x===x&&o.y===y)&&!mapVttWalls(d).some(w=>liveSegCross({x:t.x+.5,y:t.y+.5},{x:x+.5,y:y+.5},w[0],w[1])))return[x,y]}return null},grantSetup.token);
    assert.ok(lockedTarget);
    assert.equal(await dm.evaluate(({uid,id,to,map})=>liveOnMove(uid,{t:"move",id,x:to[0],y:to[1],map}),{uid:grantSetup.uid,id:grantSetup.token,to:lockedTarget,map:grantSetup.map}),false,"movement lock blocks a granted move");
    await dm.click("#liveLock");
    await dm.locator(`[data-live-revoke-player="${grantSetup.uid}"][data-live-revoke-token="${grantSetup.token}"]`).click();
    assert.equal(await dm.evaluate(({uid,id,to,map})=>liveOnMove(uid,{t:"move",id,x:to[0],y:to[1],map}),{uid:grantSetup.uid,id:grantSetup.token,to:lockedTarget,map:grantSetup.map}),false,"a revoked grant no longer moves the token");
    const foreign=await dm.evaluate(()=>{
      const c=blankCampaign("Not this session");Store.save(c);renderCampList();mapPlaceFill();selectMapCampaign(c.id);
      return {c:c.id,linked:Portal.linkedTrackerId(),allowed:liveHostCurrent()};
    });
    assert.notEqual(foreign.c,foreign.linked);assert.equal(foreign.allowed,false);
    await dm.evaluate(()=>{selectMapCampaign(Portal.linkedTrackerId());});
    await dm.click("#liveEnd");
    await dm.waitForFunction(()=>LIVE.role===null);
    assert.equal(await dm.evaluate(()=>LIVE_MOVE_GRANTS.size+LIVE_PLAYER_NAMES.size),0,"session permissions and player list clear when the live table ends");
    assert.equal(await dm.evaluate(async()=> (await (await fetch("/api/campaigns/"+Portal.campId()+"/live")).json()).on),false);
    assert.deepEqual(errors,[]);
    console.log("PASS signed-in DM can start from the pop-out, hide the map, keep remote hosting separate from TV, stop sharing a different campaign, and end the session");
  }finally{await browser?.close();server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1;});

// Per-shot targeting for Magic Missile, Scorching Ray and Eldritch Blast (2026-12-17). Run with:  npm run test:multishot
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname));
  if(!f.startsWith(ROOT)){res.writeHead(403);return res.end();}
  fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(err?"":b);});});
let fails=0;
async function check(name,fn){try{await fn();console.log("PASS",name);}catch(err){fails++;console.error("FAIL",name,err.message);}}
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{});
  const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:1300,height:900}});
  await ctx.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://localhost:"+server.address().port+"/#tracker");
  await page.waitForFunction(()=>typeof renderTracker==="function");
  const ids=await page.evaluate(()=>{
    const pc=pcEnsure(generateCharacter({seed:"shots",name:"Vex",cls:"Wizard",level:5,ed:"2024"}));
    pc.prepared=[{n:"Magic Missile",l:1,ed:"2024"},{n:"Scorching Ray",l:2,ed:"2024"}];
    PCS.roster=[pc];pcPersist();
    const c=blankCampaign("Ashfall");c.party=[{id:"pt1",name:"Vex",pcId:pc.id}];
    const e=newEncounter(null,"Ambush",3,[{name:"Goblin",stat:"Goblin",cr:monCR("Goblin"),count:2,boss:false}]);
    e.enemies.forEach(m=>{m.hp=m.max=200;});
    c.encounters=[e];Store.save(c);activeId=c.id;
    return {a:e.enemies[0].id,b:e.enemies[1].id,eid:e.id,pc:pc.id};
  });
  const hp=()=>page.evaluate(i=>{const e=findEnc(curCamp(),i.eid);return e.enemies.map(m=>m.hp);},ids);
  await check("Magic Missile: each dart gets its own target and damage is applied per target",async()=>{
    await page.evaluate(i=>{const pc=PCS.roster[0];castDialog(pc,"2024","Magic Missile");castPick("slot1");castGo();},ids);
    const sels=page.locator("[data-shot]");
    assert.equal(await sels.count(),3);
    const shots=await page.evaluate(()=>ACTX.shots.map(s=>s.amount));
    await sels.nth(0).selectOption("foe:"+(await page.evaluate(()=>curCamp().id))+":"+ids.eid+":"+ids.a);
    await sels.nth(1).selectOption("foe:"+(await page.evaluate(()=>curCamp().id))+":"+ids.eid+":"+ids.a);
    await sels.nth(2).selectOption("foe:"+(await page.evaluate(()=>curCamp().id))+":"+ids.eid+":"+ids.b);
    await page.locator("[data-shotsapply]").click();
    const h=await hp();
    assert.equal(h[0],200-shots[0]-shots[1]);
    assert.equal(h[1],200-shots[2]);
  });
  await check("Scorching Ray: one row per ray with its attack roll; misses can't be aimed",async()=>{
    await page.evaluate(()=>{const pc=PCS.roster[0];castDialog(pc,"2024","Scorching Ray");castPick("slot2");castGo();});
    const n=await page.evaluate(()=>ACTX.shots.length);
    assert.equal(n,3);
    const aimed=await page.locator("[data-shot]").count();
    assert.equal(aimed,await page.evaluate(()=>ACTX.shots.filter(s=>s.amount>0).length));
  });
  await check("'Send every ray at' sets all the targets",async()=>{
    await page.evaluate(()=>{ACTX.shots=[{amount:5,text:"x"},{amount:6,text:"x"}];actShotsDialog(PCS.roster[0],{title:"T",msg:"m",shots:ACTX.shots,dtype:"Fire",verb:"ray"});});
    const opt=await page.locator("#shotAll option").nth(1).getAttribute("value");
    await page.locator("#shotAll").selectOption(opt);
    const vals=await page.locator("[data-shot]").evaluateAll(a=>a.map(x=>x.value));
    assert.deepEqual(vals,[opt,opt]);
  });
  await check("buffs and riders deal no damage on cast and show no target picker",async()=>{
    for(const [ed,names] of [["2024",["Elemental Weapon","Hunter's Mark","Hex","Divine Favor"]],["2014",["Holy Weapon","Shadow Blade","Flame Blade","Spirit Shroud","Elemental Weapon","Searing Smite","Zephyr Strike","Hunter's Mark","Hex"]]]){
      for(const n of names){
        const r=await page.evaluate(({ed,n})=>{const sp=spellOf(ed,n);if(!sp)return null;const pc=PCS.roster[0];pc.prepared=[{n,l:sp.l,ed}];pc.used={};castDialog(pc,ed,n);castPick("slot"+Math.max(1,sp.l));castGo();
          const t=document.querySelector("#actBox")?.textContent||"";return {apply:!!document.querySelector("[data-actapply],[data-shotsapply]"),split:/Split the darts/.test(t),shots:document.querySelectorAll("[data-shot]").length};},{ed,n});
        if(!r)continue;
        assert.deepEqual(r,{apply:false,split:false,shots:0},ed+" "+n);
        await page.evaluate(()=>actClose());
      }
    }
  });
  assert.deepEqual(errors,[]);
  await browser.close();server.close();
  if(fails){console.error(fails+" failed");process.exit(1);}
})();

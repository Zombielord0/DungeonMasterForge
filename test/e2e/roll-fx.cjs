// The dice roll animation (13c1-roll-fx.js): a rolled die tumbles and the result pops, a natural 20 glows gold,
// a natural 1 shakes red, the motion stays under 600 ms and never blocks, it's off for reduced motion and off by
// default on phones, "Roll animations" in the roll dock switches it, and nothing extra is saved or shared.
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":u.pathname);fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(err?"":b);});});
let fails=0;
async function check(name,fn){try{await fn();console.log("PASS",name);}catch(err){fails++;console.error("FAIL",name,err.message);}}

async function sheet(browser,opts){
  const ctx=await browser.newContext({serviceWorkers:"block",...opts});
  await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
  const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://localhost:"+server.address().port+"/#roster");
  await page.waitForFunction(()=>typeof renderRosterTab==="function");
  await page.evaluate(()=>{
    const c=pcEnsure(generateCharacter({seed:"roll-fx",name:"Tumble Tester",cls:"Fighter",level:3,ed:"2024"}));
    c.halflingLuck=false;PCS.roster=[c];RC.id=c.id;forgeOpen(false);pcPersist();renderRosterTab();
  });
  await page.locator("#rollDock").waitFor();
  return {ctx,page,errors};
}
// roll a d20 with every die forced to one face, so the natural 20 and natural 1 are certain
const forcedD20=(page,face)=>page.evaluate(face=>{
  const real=Math.random;Math.random=()=>(face-1)/20+.001;
  try{return rollD20(rosterCur(),"Forced test",3,"check","str");}finally{Math.random=real;}
},face);
const openDock=async page=>{const t=page.locator("#rollDock [data-rdtoggle]");if(await t.getAttribute("aria-expanded")==="false")await t.click();};

(async()=>{
  await new Promise(r=>server.listen(0,r));
  const browser=await chromium.launch();
  try{
    const {ctx,page,errors}=await sheet(browser,{viewport:{width:1280,height:860}});
    await check("a natural 20 tumbles a d20 and glows gold, with the total beside it",async()=>{
      const r=await forcedD20(page,20);
      assert.equal(r.keep,20);
      const fx=page.locator(".roll-fx");
      await fx.waitFor();
      assert.equal(await fx.getAttribute("aria-hidden"),"true");
      assert.equal(await fx.getAttribute("data-sides"),"20");
      assert.equal(await fx.evaluate(el=>getComputedStyle(el).pointerEvents),"none");
      await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:1000});
      assert.ok(await fx.evaluate(el=>el.classList.contains("nat20")&&!el.classList.contains("nat1")));
      assert.equal(await fx.locator(".rfx-die:not(.rfx-dim) b").textContent(),"20");
      assert.equal(await fx.locator(".rfx-total").textContent(),String(r.total));
      await page.waitForTimeout(260);
      assert.ok(await fx.locator(".rfx-die:not(.rfx-dim)").evaluate(el=>getComputedStyle(el).filter.includes("drop-shadow")),"the natural 20 keeps a gold glow");
    });
    await check("a natural 1 shakes red",async()=>{
      await forcedD20(page,1);
      const fx=page.locator(".roll-fx");
      assert.equal(await fx.count(),1,"a new roll replaces the last animation");
      await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:1000});
      assert.ok(await fx.evaluate(el=>el.classList.contains("nat1")&&!el.classList.contains("nat20")));
      assert.equal(await fx.locator(".rfx-die b").textContent(),"1");
    });
    for(const face of [12,20,1])await check("all the motion stays under 600 ms and the picture goes away by itself (natural "+face+")",async()=>{
      await forcedD20(page,face);
      const times=await page.evaluate(()=>new Promise(done=>{
        const el=document.querySelector(".roll-fx"),start=performance.now(),seen=new Set();
        const look=()=>{
          for(const a of el.getAnimations({subtree:true}))seen.add(a.effect.getTiming().duration);
          if(el.classList.contains("rfx-land")){
            requestAnimationFrame(()=>{for(const a of el.getAnimations({subtree:true}))seen.add(a.effect.getTiming().duration);
              done({land:performance.now()-start,durations:[...seen]});});
          }else requestAnimationFrame(look);
        };look();
      }));
      assert.ok(times.land<520,JSON.stringify(times));
      assert.ok(times.durations.some(d=>d>=300)&&times.durations.some(d=>d<300),JSON.stringify(times));
      const tumble=Math.max(...times.durations.filter(d=>d>=300)),land=Math.max(...times.durations.filter(d=>d<300));
      assert.ok(tumble+land<600,JSON.stringify(times));
      await page.locator(".roll-fx").waitFor({state:"detached",timeout:2500});
    });
    await check("advantage shows both d20s with the unused one dimmed",async()=>{
      await page.evaluate(()=>{ROLL.mode="adv";const v=[.25,.75];let i=0;const real=Math.random;Math.random=()=>v[i++%2];
        try{rollD20(rosterCur(),"Adv test",0,"check","dex");}finally{Math.random=real;}});
      const dice=page.locator(".roll-fx .rfx-die");
      assert.equal(await dice.count(),2);
      assert.equal(await page.locator(".roll-fx .rfx-dim").count(),1);
    });
    await check("a weapon's damage button tumbles that weapon's die, and the roll itself isn't held up",async()=>{
      const btn=page.locator('#rosterMain [data-roll^="dmg:"]').first();
      const die=await btn.evaluate(b=>{const a=rosterCur().attacks[+b.dataset.roll.split(":")[1]];return +(String(a.dmg).match(/d(\d+)/)||[])[1]||0;});
      await btn.click();
      const now=await page.evaluate(()=>({log:rosterCur().rollLog[0],toast:document.querySelector("#toast").textContent,
        fx:document.querySelector(".roll-fx")?.dataset.sides}));
      assert.ok(now.log.dmg&&now.toast.includes(now.log.total+" damage"),JSON.stringify(now));
      if(die){assert.equal(now.fx,String(die),JSON.stringify(now));
        await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:1000});
        assert.equal(await page.locator(".roll-fx .rfx-total").textContent(),String(now.log.total),"the damage total pops beside the die");}
      assert.deepEqual(Object.keys(now.log).sort(),["dmg","label","note","t","total"],"the saved and shared roll has no animation fields");
    });
    await check("rolls that aren't dice don't animate, flat damage included",async()=>{
      await page.evaluate(()=>{rollFxClear();rollLog(rosterCur(),{label:"Vigilant Guardian",total:"✦",note:"swap places"});});
      assert.equal(await page.locator(".roll-fx").count(),0);
      await page.evaluate(()=>rollLog(rosterCur(),{label:"Club damage",total:4,note:"4",dmg:true},{die:0}));
      assert.equal(await page.locator(".roll-fx").count(),0);
    });
    await check("a critical hit on a 19 glows gold like a natural 20",async()=>{
      await page.evaluate(()=>rollLog(rosterCur(),{label:"Champion attack",kind:"attack",d:[19],keep:19,mode:"normal",total:24,crit:true}));
      assert.equal(await page.locator(".roll-fx.nat20").count(),1);
    });
    await check("Roll animations in the roll dock turns it off for this device",async()=>{
      await openDock(page);
      const box=page.locator("#rollDock [data-rollfx]");
      assert.ok(await box.isChecked());
      await box.uncheck();
      assert.equal(await page.evaluate(()=>localStorage.getItem("dmforge.rollFx.v1")),"off");
      await forcedD20(page,20);
      assert.equal(await page.locator(".roll-fx").count(),0);
      await page.locator("#rollDock [data-rollfx]").check();
      await forcedD20(page,20);
      assert.equal(await page.locator(".roll-fx").count(),1);
      assert.ok(!(await page.evaluate(()=>BACKUP_KEYS.includes("dmforge.rollFx.v1"))),"a device choice, not in backups");
    });
    await check("no page errors on a laptop",async()=>assert.deepEqual(errors,[]));
    await ctx.close();

    const reduced=await sheet(browser,{viewport:{width:1280,height:860},reducedMotion:"reduce"});
    await check("reduced motion: no animation, and the switch says why",async()=>{
      await reduced.page.evaluate(()=>localStorage.setItem("dmforge.rollFx.v1","on"));
      await forcedD20(reduced.page,20);
      assert.equal(await reduced.page.locator(".roll-fx").count(),0);
      await openDock(reduced.page);
      const box=reduced.page.locator("#rollDock [data-rollfx]");
      assert.ok(await box.isDisabled()&&!(await box.isChecked()));
      assert.match(await reduced.page.locator("#rollDock label:has([data-rollfx])").innerText(),/less motion/);
      assert.deepEqual(reduced.errors,[]);
    });
    await reduced.ctx.close();

    const phone=await sheet(browser,{viewport:{width:390,height:760}});
    await check("phones start with it off and can turn it on",async()=>{
      await forcedD20(phone.page,20);
      assert.equal(await phone.page.locator(".roll-fx").count(),0);
      await openDock(phone.page);
      const box=phone.page.locator("#rollDock [data-rollfx]");
      assert.ok(!(await box.isChecked()));
      await box.check();
      await forcedD20(phone.page,20);
      assert.equal(await phone.page.locator(".roll-fx").count(),1);
      assert.deepEqual(phone.errors,[]);
    });
    await phone.ctx.close();
  }finally{await browser.close();server.close();}
  process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);server.close();process.exit(1);});

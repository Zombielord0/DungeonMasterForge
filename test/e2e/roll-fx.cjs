// The roll animation (13c1-fx.js): a rolled die tumbles and the result pops, a natural 20 glows gold,
// a natural 1 shakes red, the motion stays under 600 ms and never blocks, it's off for reduced motion and off by
// default on phones, "Animations" in the roll dock switches it, and nothing extra is saved or shared.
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
      await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:2500});
      assert.ok(await fx.evaluate(el=>el.classList.contains("nat20")&&!el.classList.contains("nat1")));
      assert.equal(await fx.locator(".rfx-die:not(.rfx-dim)").getAttribute("data-face"),"20");
      assert.equal(await fx.locator(".rfx-total").textContent(),String(r.total));
      await page.waitForTimeout(260);
      assert.ok(await fx.locator(".rfx-die:not(.rfx-dim)").evaluate(el=>getComputedStyle(el).filter.includes("drop-shadow")),"the natural 20 keeps a gold glow");
    });
    await check("a natural 1 shakes red",async()=>{
      await forcedD20(page,1);
      const fx=page.locator(".roll-fx");
      assert.equal(await fx.count(),1,"a new roll replaces the last animation");
      await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:2500});
      assert.ok(await fx.evaluate(el=>el.classList.contains("nat1")&&!el.classList.contains("nat20")));
      assert.equal(await fx.locator(".rfx-die:not(.rfx-dim)").getAttribute("data-face"),"1");
    });
    for(const face of [12,20,1])await check("the die rolls across the screen in about a second, lands, and the picture goes away by itself (natural "+face+")",async()=>{
      await forcedD20(page,face);
      const times=await page.evaluate(()=>new Promise(done=>{
        const el=document.querySelector(".roll-fx"),start=performance.now();
        const die=el.querySelector(".rfx-die:not(.rfx-dim)");
        const startX=die.getBoundingClientRect().left;
        const look=()=>{
          if(el.classList.contains("rfx-land")){
            done({land:performance.now()-start,startX,endX:die.getBoundingClientRect().left,anims:die.getAnimations().length});
          }else requestAnimationFrame(look);
        };look();
      }));
      assert.ok(times.land>800&&times.land<1500,JSON.stringify(times));
      assert.ok(times.startX<0,"the die starts off the left edge of the screen: "+JSON.stringify(times));
      assert.ok(times.endX>0,"and ends on screen: "+JSON.stringify(times));
      await page.locator(".roll-fx").waitFor({state:"detached",timeout:4000});
    });
    await check("the d20 is a closed solid: every face pivots on its own centre and its corners are the icosahedron's corners",async()=>{
      await forcedD20(page,7);
      const r=await page.evaluate(()=>{
        const g=d20Build(),w=g.edge,h=w*Math.sqrt(3)/2,faces=[...document.querySelectorAll(".roll-fx .rfx-die:not(.rfx-dim) .rfx-face")];
        const verts=new Set();let bad=0;
        g.faces.forEach(f=>{for(const [a,b] of [[0,-2*h/3],[-w/2,h/3],[w/2,h/3]]){
          // a corner of the triangle in the face's own frame: x across, y down the face
          const p=[0,1,2].map(n=>f.c[n]+f.x[n]*a+f.y[n]*(b+2*h/3-2*h/3));verts.add(p.map(v=>Math.round(v)).join(","));}});
        const styles=faces.map(f=>{const c=getComputedStyle(f);return {mt:parseFloat(c.marginTop),oy:parseFloat(c.transformOrigin.split(" ")[1])};});
        return {n:faces.length,verts:verts.size,h,styles};
      });
      assert.equal(r.n,20);
      assert.equal(r.verts,12,"20 triangles share just 12 corners: "+JSON.stringify(r.verts));
      for(const s of r.styles){assert.ok(Math.abs(s.mt+2*r.h/3)<0.2&&Math.abs(s.oy-2*r.h/3)<0.2,JSON.stringify(s));}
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
        await page.waitForFunction(()=>document.querySelector(".roll-fx.rfx-land"),null,{timeout:2500});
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
    await check("Animations in the roll dock turns it off for this device",async()=>{
      await openDock(page);
      const box=page.locator("#rollDock [data-fxtoggle]");
      assert.ok(await box.isChecked());
      await box.uncheck();
      assert.equal(await page.evaluate(()=>localStorage.getItem("dmforge.fx.v1")),"off");
      await forcedD20(page,20);
      assert.equal(await page.locator(".roll-fx").count(),0);
      await page.locator("#rollDock [data-fxtoggle]").check();
      await forcedD20(page,20);
      assert.equal(await page.locator(".roll-fx").count(),1);
      assert.ok(!(await page.evaluate(()=>BACKUP_KEYS.includes("dmforge.fx.v1"))),"a device choice, not in backups");
    });
    await check("no page errors on a laptop",async()=>assert.deepEqual(errors,[]));
    await ctx.close();

    const reduced=await sheet(browser,{viewport:{width:1280,height:860},reducedMotion:"reduce"});
    await check("reduced motion: no animation, and the switch says why",async()=>{
      await reduced.page.evaluate(()=>localStorage.setItem("dmforge.fx.v1","on"));
      await forcedD20(reduced.page,20);
      assert.equal(await reduced.page.locator(".roll-fx").count(),0);
      await openDock(reduced.page);
      const box=reduced.page.locator("#rollDock [data-fxtoggle]");
      assert.ok(await box.isDisabled()&&!(await box.isChecked()));
      assert.match(await reduced.page.locator("#rollDock label:has([data-fxtoggle])").innerText(),/less motion/);
      assert.deepEqual(reduced.errors,[]);
    });
    await reduced.ctx.close();

    const phone=await sheet(browser,{viewport:{width:390,height:760}});
    await check("phones start with it off and can turn it on",async()=>{
      await forcedD20(phone.page,20);
      assert.equal(await phone.page.locator(".roll-fx").count(),0);
      await openDock(phone.page);
      const box=phone.page.locator("#rollDock [data-fxtoggle]");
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

// Fight and spell animations (13c1-fx.js): a hit flashes red and shakes the row with a floating "−N", healing
// flashes green with "+N", the HP bar slides down, a foe that drops shows a fading skull, the new turn glows gold,
// and a cast spell bursts in its school's colour. All under 600 ms, nothing saved, off for reduced motion,
// off by default on phones, and "Animations" in the fight window switches it.  Run with:  npm run test:fightfx
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname));
  if(!f.startsWith(ROOT)){res.writeHead(403);return res.end();}
  fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(err?"":b);});});
let fails=0;
async function check(name,fn){try{await fn();console.log("PASS",name);}catch(err){fails++;console.error("FAIL",name,err.message);}}
const W="#fightWin";

async function fight(browser,opts){
  const ctx=await browser.newContext({serviceWorkers:"block",...opts});
  await ctx.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://localhost:"+server.address().port+"/#tracker");
  await page.waitForFunction(()=>typeof renderTracker==="function");
  const ids=await page.evaluate(()=>{
    const pc=pcEnsure(generateCharacter({seed:"fight-fx",name:"Mira",cls:"Cleric",level:5,ed:"2014"}));
    PCS.roster=[pc];pcPersist();
    const c=blankCampaign("Ashfall");c.party=[{id:"pt1",name:"Mira",pcId:pc.id}];
    const e=newEncounter(null,"Goblin ambush",3,[{name:"Goblin",stat:"Goblin",cr:monCR("Goblin"),count:2,boss:false}]);
    c.encounters=[e];Store.save(c);activeId=c.id;subTab="encounters";renderTracker();
    fightOpen(e.id);
    return {eid:e.id,g1:e.enemies[0].id,g2:e.enemies[1].id,pcId:pc.id};
  });
  await page.locator(W).waitFor();
  return {ctx,page,errors,ids};
}
// change the encounter the way the fight window's own buttons do, then redraw
const hurtFoe=(page,ids,n,amount)=>page.evaluate(({i,n,amount})=>{
  const c=curCamp(),e=findEnc(c,i.eid),m=e.enemies[n-1];
  if(amount>0)fightApplyFoeDamage(c,e,m,amount);else m.hp=Math.min(m.max,m.hp-amount);
  Store.save(c);fightRender();return m.hp;
},{i:ids,n,amount});
const row=key=>`${W} .fight-row[data-fkey="${key}"]`;

(async()=>{
  await new Promise(r=>server.listen(0,r));
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{});
  try{
    const {ctx,page,errors,ids}=await fight(browser,{viewport:{width:1366,height:820}});
    const g1="foe:"+ids.g1,g2="foe:"+ids.g2;
    await check("opening a fight animates nothing, and the window has the Animations switch on",async()=>{
      assert.equal(await page.locator(`${W} .fx-hit, ${W} .fx-heal, ${W} .fx-turn, ${W} .fx-float, ${W} .fx-skull`).count(),0);
      const box=page.locator(`${W} [data-fxtoggle]`);
      assert.equal(await box.count(),1);
      assert.ok(await box.isChecked());
    });
    await check("a hit flashes and shakes the row, floats a red −N and slides the HP bar down",async()=>{
      const before=await page.locator(`${row(g1)} .hpbar span`).evaluate(el=>el.style.width);
      await hurtFoe(page,ids,1,3);
      const r=page.locator(row(g1));
      assert.ok(await r.evaluate(el=>el.classList.contains("fx-hit")));
      const float=r.locator(".fx-float-hit");
      assert.equal(await float.textContent(),"−3");
      assert.equal(await float.getAttribute("aria-hidden"),"true");
      assert.equal(await float.evaluate(el=>getComputedStyle(el).pointerEvents),"none");
      const bar=r.locator(".hpbar span");
      assert.ok(await bar.evaluate(el=>el.classList.contains("fx-drain")&&parseFloat(getComputedStyle(el).transitionDuration)>0));
      assert.notEqual(await bar.evaluate(el=>el.style.width),before,"the bar ends at the new HP");
      assert.equal(await page.locator(row(g2)+".fx-hit").count(),0,"only the row that changed");
    });
    await check("every fight effect runs under 600 ms and cleans up after itself",async()=>{
      await hurtFoe(page,ids,1,1);
      const durations=await page.evaluate(s=>{
        const w=document.querySelector(s),out=[];
        for(const a of w.getAnimations({subtree:true})){
          if(!/\bfx-/.test(a.effect.target?.className||""))continue; /* only this feature's effects, not the app's other motion */
          const t=a.effect.getTiming();out.push((+t.delay||0)+(+t.duration||0));
        }
        return out;
      },W);
      assert.ok(durations.length>0&&Math.max(...durations)<600,JSON.stringify(durations));
      await page.waitForTimeout(750);
      assert.equal(await page.locator(`${W} .fx-float, ${W} .fx-hit, ${W} .fx-drain`).count(),0);
    });
    await check("the window's own − button animates, and the effect survives the redraws that follow it",async()=>{
      await page.waitForTimeout(700);
      await page.fill(`${W} [data-amt="${ids.g1}"]`,"1");
      await page.click(`${W} [data-ea="dmg"][data-mid="${ids.g1}"]`);
      await page.evaluate(()=>{fightRender();renderTracker();}); /* what area effects and typed damage do straight after */
      const r=page.locator(row(g1));
      assert.ok(await r.evaluate(el=>el.classList.contains("fx-hit")),"still flashing after the extra redraws");
      assert.equal(await r.locator(".fx-float-hit").count(),1,"one floating number, not one per redraw");
      assert.equal(await r.locator(".fx-float-hit").textContent(),"−1");
      await page.waitForTimeout(750);
      assert.equal(await page.locator(`${W} .fx-float, ${W} .fx-hit`).count(),0,"and still gone in time");
    });
    await check("healing flashes green with a +N",async()=>{
      await hurtFoe(page,ids,1,-2);
      const r=page.locator(row(g1));
      assert.ok(await r.evaluate(el=>el.classList.contains("fx-heal")));
      assert.equal(await r.locator(".fx-float-heal").textContent(),"+2");
    });
    await check("a foe that drops to 0 HP shows a fading skull",async()=>{
      await page.waitForTimeout(700);
      const hp=await page.evaluate(i=>findEnc(curCamp(),i.eid).enemies[0].hp,ids);
      assert.equal(await hurtFoe(page,ids,1,hp),0);
      const skull=page.locator(`${row(g1)} .fight-main .fx-skull`);
      assert.equal(await skull.count(),1);
      assert.equal(await skull.getAttribute("aria-hidden"),"true");
      await page.waitForTimeout(750);
      assert.equal(await skull.count(),0);
    });
    await check("a hero taking damage gets the same red flash",async()=>{
      await page.evaluate(i=>{const c=curCamp(),e=findEnc(c,i.eid),pc=PCS.roster.find(x=>x.id===i.pcId);
        combatApplyPCDamage(c,e,pc,2);Store.save(c);pcPersist();fightRender();},ids);
      assert.ok(await page.locator(row("pc:pt1")).evaluate(el=>el.classList.contains("fx-hit")));
      assert.equal(await page.locator(`${row("pc:pt1")} .fx-float-hit`).textContent(),"−2");
    });
    await check("the new turn glows gold",async()=>{
      await page.evaluate(i=>{const e=findEnc(curCamp(),i.eid);e.turn=i.g1;Store.save(curCamp());fightRender();},ids);
      await page.waitForTimeout(650);
      await page.evaluate(i=>{const e=findEnc(curCamp(),i.eid);e.turn=i.g2;Store.save(curCamp());fightRender();},ids);
      assert.ok(await page.locator(row(g2)).evaluate(el=>el.classList.contains("fx-turn")));
    });
    await check("a hit on the row whose turn starts keeps both effects, and both clear in time",async()=>{
      await page.waitForTimeout(650);
      await page.evaluate(i=>{const c=curCamp(),e=findEnc(c,i.eid);e.turn=i.g1;fightApplyFoeDamage(c,e,e.enemies[1],1);Store.save(c);fightRender();},ids);
      await page.evaluate(i=>{const e=findEnc(curCamp(),i.eid);e.turn=i.g2;Store.save(curCamp());fightRender();},ids);
      const r=page.locator(row(g2));
      assert.ok(await r.evaluate(el=>el.classList.contains("fx-hit")&&el.classList.contains("fx-turn")),"shake and gold glow together");
      const names=await r.evaluate(el=>el.getAnimations().map(a=>a.animationName));
      assert.ok(names.includes("fx-hit")&&names.includes("fx-turn"),JSON.stringify(names));
      await page.waitForTimeout(750);
      assert.equal(await page.locator(`${W} .fx-hit, ${W} .fx-turn, ${W} .fx-float`).count(),0);
    });
    await check("nothing about the animations is saved with the encounter",async()=>{
      const saved=await page.evaluate(i=>JSON.stringify(findEnc(curCamp(),i.eid)),ids);
      assert.ok(!/fx/i.test(saved),"no fx fields in the saved encounter");
    });
    await check("closing and reopening the fight doesn't replay what changed while it was shut",async()=>{
      await page.evaluate(i=>{fightClose();const c=curCamp(),e=findEnc(c,i.eid);fightApplyFoeDamage(c,e,e.enemies[1],2);Store.save(c);fightOpen(i.eid);},ids);
      await page.locator(W).waitFor();
      assert.equal(await page.locator(`${W} .fx-hit, ${W} .fx-float`).count(),0);
    });
    await check("Animations in the fight window turns the fight effects off for this device",async()=>{
      await page.locator(`${W} [data-fxtoggle]`).uncheck();
      assert.equal(await page.evaluate(()=>localStorage.getItem("dmforge.fx.v1")),"off");
      await hurtFoe(page,ids,2,1);
      assert.equal(await page.locator(`${W} .fx-hit, ${W} .fx-float`).count(),0);
      assert.ok(!(await page.locator(`${W} [data-fxtoggle]`).isChecked()),"the redrawn switch stays off");
      await page.locator(`${W} [data-fxtoggle]`).check();
      await hurtFoe(page,ids,2,1);
      assert.equal(await page.locator(`${row(g2)} .fx-float-hit`).count(),1);
    });
    await check("no page errors in the fight",async()=>assert.deepEqual(errors,[]));
    await ctx.close();

    // spells, on the character sheet
    {
      const sctx=await browser.newContext({serviceWorkers:"block",viewport:{width:1300,height:900}});
      await sctx.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
      const p=await sctx.newPage(),errs=[];p.on("pageerror",e=>errs.push(e.message));
      await p.goto("http://localhost:"+server.address().port+"/#roster");
      await p.waitForFunction(()=>typeof renderRosterTab==="function");
      await p.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"SPELL-FX",name:"Sister Ana",cls:"Cleric",level:5,ed:"2014"}));
        c.prepared=[{n:"Cure Wounds",l:1,ed:"2014"},{n:"Bless",l:1,ed:"2014"},{n:"Spirit Guardians",l:3,ed:"2014"}];
        c.used={slot3:2};PCS.roster=[c];pcPersist();RC.id=c.id;renderRosterTab();
      });
      const bubble=n=>`#rcPrepared .prep-b[data-spell="2014|${n}"]`;
      await check("casting an evocation spell takes the middle of the screen in orange, with the spell's name",async()=>{
        await p.click(bubble("Cure Wounds"));
        await p.locator("#actModal.open [data-castgo]").click();
        const layer=p.locator(".fx-spell");
        assert.equal(await layer.count(),1);
        assert.equal(await layer.getAttribute("data-school"),"evocation");
        assert.ok(await layer.evaluate(el=>el.classList.contains("fx-spell-burst")));
        assert.equal(await layer.getAttribute("aria-hidden"),"true");
        assert.equal(await layer.evaluate(el=>getComputedStyle(el).pointerEvents),"none");
        const at=await p.locator(".fx-spell .fxs-stage").boundingBox();
        const cx=at.x+at.width/2,cy=at.y+at.height/2;
        assert.ok(Math.abs(cx-650)<3&&Math.abs(cy-450)<3,"centred on the screen: "+JSON.stringify(at));
        assert.ok(at.width>=300,"big enough to notice: "+at.width);
        assert.equal(await p.locator(".fx-spell .fxs-name b").textContent(),"Cure Wounds");
        const longest=await layer.evaluate(el=>Math.max(...el.getAnimations({subtree:true}).map(a=>{const t=a.effect.getTiming();return (+t.delay||0)+(+t.duration||0);})));
        assert.ok(longest>=900&&longest<=1500,String(longest));
        await p.waitForTimeout(1550);
        assert.equal(await layer.count(),0);
        await p.evaluate(()=>actClose());
      });
      await check("an enchantment spell gets the pink burst",async()=>{
        await p.click(bubble("Bless"));
        await p.locator("#actModal.open [data-castgo]").click();
        assert.equal(await p.locator('.fx-spell[data-school="enchantment"]').count(),1);
        await p.evaluate(()=>actClose());
        await p.waitForTimeout(1550);
      });
      await check("a cast that doesn't go through shows nothing",async()=>{
        await p.click(bubble("Spirit Guardians"));
        assert.ok(await p.locator("#actModal.open [data-castgo]").isDisabled(),"no slot is left, so Cast waits");
        await p.evaluate(()=>castGo());
        assert.equal(await p.locator(".fx-spell").count(),0);
        await p.evaluate(()=>actClose());
      });
      await check("with Animations off, a cast shows nothing",async()=>{
        await p.evaluate(()=>localStorage.setItem("dmforge.fx.v1","off"));
        await p.click(bubble("Cure Wounds"));
        await p.locator("#actModal.open [data-castgo]").click();
        assert.equal(await p.locator(".fx-spell").count(),0);
        await p.evaluate(()=>actClose());
      });
      await check("no page errors when casting",async()=>assert.deepEqual(errs,[]));
      await sctx.close();
    }

    const reduced=await fight(browser,{viewport:{width:1366,height:820},reducedMotion:"reduce"});
    await check("reduced motion: no fight effects, and the switch says why",async()=>{
      await reduced.page.evaluate(()=>localStorage.setItem("dmforge.fx.v1","on"));
      await hurtFoe(reduced.page,reduced.ids,1,2);
      assert.equal(await reduced.page.locator(`${W} .fx-hit, ${W} .fx-float`).count(),0);
      const box=reduced.page.locator(`${W} [data-fxtoggle]`);
      assert.ok(await box.isDisabled()&&!(await box.isChecked()));
      assert.deepEqual(reduced.errors,[]);
    });
    await reduced.ctx.close();

    const phone=await fight(browser,{viewport:{width:390,height:760}});
    await check("phones start with fight effects off",async()=>{
      await hurtFoe(phone.page,phone.ids,1,2);
      assert.equal(await phone.page.locator(`${W} .fx-hit, ${W} .fx-float`).count(),0);
      assert.ok(!(await phone.page.locator(`${W} [data-fxtoggle]`).isChecked()));
      assert.deepEqual(phone.errors,[]);
    });
    await phone.ctx.close();
  }finally{await browser.close();server.close();}
  process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);server.close();process.exit(1);});

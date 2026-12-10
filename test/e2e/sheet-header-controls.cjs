// Exercise the redesigned header with real pointer clicks at desktop sizes.
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":u.pathname);fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(b);});});
const jumps={Play:"[data-table-vitals]",Attacks:"#sec-attacks",Spells:"#sec-spells",Skills:'[data-table-group="skills"]',Gear:"#sec-gear",Features:"#sec-features",Notes:"#sec-notes"};
const assert=require("node:assert/strict");
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const browser=await chromium.launch();
  let fails=0;
  try{
    for(const [ed,width] of [["2014",1024],["2024",1440]]){
      const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block",reducedMotion:"reduce"});
      await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      const page=await ctx.newPage();const errors=[];page.on("pageerror",err=>errors.push(err.message));
      const base="http://localhost:"+server.address().port+"/";
      await page.goto(base+"#roster");
      await page.waitForFunction(()=>typeof renderRosterTab==="function");
      await page.evaluate(ed=>{
        const c=pcEnsure(generateCharacter({seed:"qa-sheet-"+ed,name:"Rowan Testshield",cls:"Cleric",level:5,ed}));
        c.hpCur=Math.max(1,c.hp-3);PCS.roster=[c];RC.id=c.id;forgeOpen(false);pcPersist();renderRosterTab();
      },ed);
      await page.reload();
      await page.locator("#ruSheetSummary:not([hidden])").waitFor();
      const frame=await page.locator("#ruSheetSummary").evaluate(el=>{
        const css=n=>getComputedStyle(n);
        return getComputedStyle(el,"::after").borderImageSource.includes("ru-home-antique-frame") &&
          [...el.querySelectorAll(".ru-roster-control")].every(n=>getComputedStyle(n,"::after").borderImageSource.includes("ru-home-antique-frame")) &&
          [...document.querySelectorAll("#rosterMain :is(button.btn,a.btn,button.roll-b)")].filter(n=>n.getClientRects().length).every(n=>css(n).borderImageSource.includes("ru-home-antique-frame"));
      });
      if(frame)console.log("PASS",ed,"fresh reload has header and control frames before any click");else {fails++;console.error("FAIL",ed,"fresh reload styling");}
      for(const [label,sel] of Object.entries(jumps)){
        const button=page.locator("#ruSheetSummary .ru-sheet-jumps").getByRole("button",{name:label,exact:true});
        try {
          await page.evaluate(()=>window.scrollTo(0,0));
          await button.click({timeout:3000});
          await page.waitForTimeout(450);
          const fit=await page.locator("#rosterMain "+sel).first().evaluate(el=>{
            const heading=el.querySelector(".sec-h")||el;
            const r=heading.getBoundingClientRect();
            const top=document.querySelector("body > header").getBoundingClientRect().bottom;
            return {shown:r.top>=top-1 && r.top<innerHeight-25, y:Math.round(r.top),header:Math.round(top),folded:el.classList.contains("folded")};
          });
          assert.ok(fit.shown&&!fit.folded,JSON.stringify(fit));
          console.log("PASS",ed,label,"header jump reveals the target");
        } catch(err) {fails++;console.error("FAIL",ed,label,err.message);}
      }
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.locator("#ruSheetSummary").getByRole("button",{name:"Short rest",exact:true}).click({timeout:3000});
      const short=page.locator("#actModal.open");
      if(await short.isVisible()&&/short rest/i.test(await short.innerText()))console.log("PASS",ed,"header short rest opens native choices");
      else {fails++;console.error("FAIL",ed,"header short rest did not open native choices");}
      if(await short.isVisible())await short.locator("[data-actclose]").first().click();
      await page.evaluate(()=>window.scrollTo(0,0));
      const rest=page.locator("#ruSheetSummary").getByRole("button",{name:"Long rest",exact:true});
      const before=await page.evaluate(()=>({current:rosterCur().hpCur,max:rosterCur().hp}));
      await rest.click({timeout:3000});
      const healed=await page.evaluate(()=>rosterCur().hpCur);
      assert.ok(before.current<before.max && healed===before.max, ed+" long rest uses the native healing flow");
      console.log("PASS",ed,"header long rest restores actual HP");
      for(const dims of [null,{width:390,height:760}]){
        if(dims)await page.setViewportSize(dims);
        const damage=page.locator('#rosterMain [data-roll^="dmg:"]').first();
        await damage.click({timeout:5000});
        const roll=await page.evaluate(()=>{
          const t=document.querySelector("#toast"), style=getComputedStyle(t), result=rosterCur().rollLog[0];
          return {text:t.textContent,expected:`${result.total} damage`,dmg:result.dmg,
            face:style.backgroundImage,rim:style.borderImageSource};
        });
        assert.ok(roll.dmg&&roll.text.includes(roll.expected),JSON.stringify(roll));
        assert.ok(roll.face.includes("rgb(52, 34, 25)")&&roll.rim.includes("ru-home-antique-frame"),JSON.stringify(roll));
        const rolls=page.locator('#rollDock [data-rdtoggle]');
        if(await rolls.getAttribute("aria-expanded")==="false")await rolls.click();
        assert.ok((await page.locator("#rollDock .rd-list .rd-total").first().textContent())===roll.expected.split(" ")[0]);
        assert.ok(await page.locator("#rollDock .rd-mode label:has(input:checked)").evaluate(el=>getComputedStyle(el).backgroundImage.includes("ru-home-antique-red")));
        console.log("PASS",ed,dims?"phone":"desktop","damage uses the themed toast and real Rolls total");
      }
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }finally{await browser.close();server.close();}
  process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);server.close();process.exit(1)});

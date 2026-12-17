// Exercise the redesigned header with real pointer clicks at desktop sizes.
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":u.pathname);fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(b);});});
const jumps={Play:"[data-table-vitals]",Attacks:"#sec-attacks",Spells:"#sec-spells",Skills:'[data-table-group="skills"]',Gear:"#sec-gear",Features:"#sec-features",Character:'[data-table-more="setup"]',Notes:"#sec-notes"};
const assert=require("node:assert/strict");
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const browser=await chromium.launch();
  let fails=0;
  try{
    for(const [ed,width] of [["2014",874],["2024",1440]]){
      const ctx=await browser.newContext({viewport:{width,height:width===874?624:900},serviceWorkers:"block",reducedMotion:"reduce"});
      await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      const page=await ctx.newPage();const errors=[];page.on("pageerror",err=>errors.push(err.message));
      const base="http://localhost:"+server.address().port+"/";
      await page.goto(base+"#roster");
      await page.waitForFunction(()=>typeof renderRosterTab==="function");
      await page.evaluate(ed=>{
        const c=pcEnsure(generateCharacter({seed:"qa-sheet-"+ed,name:"Rowan Testshield",cls:"Cleric",level:5,ed}));
        c.hpCur=Math.max(1,c.hp-3);c.importReview=["Check the imported test sheet"];c.used={...c.used,hd:1};PCS.roster=[c];RC.id=c.id;forgeOpen(false);pcPersist();renderRosterTab();
      },ed);
      await page.reload();
      await page.locator("#ruSheetSummary:not([hidden])").waitFor();
      const playFirst=await page.evaluate(()=>{
        const q=s=>document.querySelector(s), main=q("#rosterMain");
        const native={attacks:q("#sec-attacks"),vitals:q("[data-table-vitals]"),setup:q('[data-table-more="setup"]')};
        const before=(a,b)=>!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);
        const head=q(".ru-sheet-summary-content"), mid=el=>{const r=el.getBoundingClientRect();return Math.round(r.top+r.height/2);};
        return {before:before(native.vitals,native.attacks)&&native.vitals.contains(native.setup)&&native.vitals.contains(q("#ruSheetSummary"))&&native.vitals.contains(q(".ru-sheet-jumps")),
          sameRow:Math.abs(mid(head.querySelector(".ru-sheet-head"))-mid(head.querySelector(".ru-sheet-vitals")))<32,
          complete:!!main.querySelector('#sec-conditions')&&!!main.querySelector('#sec-gear')&&!!main.querySelector('[data-progression="class"]')&&!!main.querySelector('[data-progression="species"]')};
      });
      assert.ok(playFirst.before&&playFirst.complete,JSON.stringify(playFirst));
      if(width>=1400)assert.ok(playFirst.sameRow,JSON.stringify(playFirst));
      const narrowLabel=await page.locator('#rosterMain [data-progression="class"]').first().evaluate(el=>{
        const old=el.textContent,originalSize=getComputedStyle(el).fontSize;
        el.textContent="CelestialSpellweaverWithoutBreaks progression";
        el.style.inlineSize="112px";
        const range=document.createRange();range.selectNodeContents(el);
        const box=el.getBoundingClientRect(), fragments=[...range.getClientRects()];
        const result={unchanged:originalSize===getComputedStyle(el).fontSize,lines:fragments.length,
          fits:fragments.every(rect=>rect.left>=box.left-.5 && rect.right<=box.right+.5 && rect.top>=box.top-.5 && rect.bottom<=box.bottom+.5)};
        el.textContent=old;el.style.removeProperty("inline-size");
        return result;
      });
      assert.ok(narrowLabel.unchanged&&narrowLabel.lines>1&&narrowLabel.fits,JSON.stringify(narrowLabel));
      const narrowFeature=await page.locator('#rosterMain #sec-features .ft-li summary').first().evaluate(el=>{
        const original = el.innerHTML, previous = el.style.inlineSize;
        el.textContent = "ChannelDivinityWithoutAWordBreak";
        el.style.inlineSize = "96px";
        const range=document.createRange();range.selectNodeContents(el);
        const b=el.getBoundingClientRect(), rects=[...range.getClientRects()];
        const fits=rects.length>1 && rects.every(r=>r.left>=b.left-.5&&r.right<=b.right+.5);
        el.innerHTML=original;el.style.inlineSize=previous;
        return fits;
      });
      assert.ok(narrowFeature,"long feature label should wrap inside a narrow section");
      const buttonStyles=await page.locator("#ruSheetSummary").evaluate(el=>{
        const controls=[...el.querySelectorAll("button:not(.ru-portrait-trigger):not([data-ru-edit]):not([data-ru-initiative])"),
          ...document.querySelectorAll("#rosterMain :is(button.btn,a.btn,button.roll-b),#ruRosterBack,#forgeBox>summary")].filter(n=>n.getClientRects().length);
        return controls.map(n=>{
          const css=getComputedStyle(n);
          return [n.textContent.trim(),css.borderImageSource==="none" && css.borderTopWidth==="1px" &&
            parseFloat(css.borderTopLeftRadius)>=12 && getComputedStyle(n,"::after").content==="none"];
        });
      });
      assert.ok(buttonStyles.length>5);
      assert.deepEqual(buttonStyles.filter(([,ok])=>!ok),[]);
      assert.ok(await page.locator("#rosterMain .sheet-head #ruSheetSummary").evaluate(el=>{const cs=getComputedStyle(el);return cs.boxShadow==="none"&&cs.borderTopWidth==="0px"&&getComputedStyle(el,"::after").content==="none";}),"the overview draws no box inside the header card");
      /* The HP, AC and Roll initiative plates are buttons but keep the square antique frame (owner, 2026-12-16). */
      assert.ok(await page.locator("#ruSheetSummary :is([data-ru-edit],[data-ru-initiative])").evaluateAll(ns=>ns.length===3&&ns.every(n=>parseFloat(getComputedStyle(n).borderTopLeftRadius)<=6&&getComputedStyle(n,"::after").content!=="none")));
      assert.ok(await page.locator("#ruSheetSummary").evaluate(el=>getComputedStyle(el,"::after").borderImageSource.includes("ru-home-antique-frame")));
      console.log("PASS",ed,"fresh reload has thin rounded buttons inside the framed header");
      const outer=await page.evaluate(()=>{
        const marks=["[data-table-abilities]","#sec-attacks","[data-table-vitals]","[data-table-readiness]"];
        return marks.map(s=>{
          const panel=document.querySelector("#rosterMain "+s);
          const frame=panel&&getComputedStyle(panel,"::after");
          return [s,frame?.opacity==="1"&&frame.mixBlendMode==="normal"&&frame.borderImageSource.includes("ru-home-antique-frame")];
        });
      });
      assert.ok(outer.every(([,ok])=>ok), JSON.stringify(outer));
      assert.ok(await page.locator("#pcSide").evaluate(el=>getComputedStyle(el).borderImageSource.includes("ru-home-antique-frame")), "character picker frames its own outside edge");
      console.log("PASS",ed,width,"outer frames are fully visible before any interaction");
      const dice=page.locator('#sec-hp .vit').filter({has:page.locator('[data-left="hd"]')});
      const bounds=await dice.evaluate(el=>{
        const a=el.getBoundingClientRect(), b=el.querySelector('[data-d="-1"]').getBoundingClientRect();
        return {left:b.left-a.left,right:a.right-b.right,top:b.top-a.top,bottom:a.bottom-b.bottom};
      });
      assert.ok(Object.values(bounds).every(px=>px>=6),JSON.stringify(bounds));
      await dice.getByRole("button",{name:/Regain one Hit dice/}).click();
      assert.equal(await page.evaluate(()=>rosterCur().used.hd||0),0);
      const initiative=page.locator("#ruSheetSummary [data-ru-initiative]");
      assert.equal(await initiative.locator(".ru-vital-caption span").textContent(),"Roll initiative");
      await initiative.click();
      assert.equal(await page.evaluate(()=>rosterCur().rollLog[0].label),"Initiative");
      console.log("PASS",ed,width,"Hit Dice buttons fit and the Initiative tile rolls");
      // The approved mockup: six tiles under the scores, the details row, and name/HP/AC behind the pencil.
      const vis=sel=>page.locator(sel).evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>e.textContent.trim()));
      assert.deepEqual((await vis("#rosterMain .sheet-head #sec-hp > .vit > span:last-child")).map(t=>t.replace(/ \(.*/,"")),["Temp HP","Speed","Proficiency","Passive Perception","Hit dice","Size"]);
      assert.equal(await page.locator('#rosterMain [data-rf="hpCur"]').isVisible(),false);
      assert.equal(await page.locator("#rosterMain .sheet-head .portrait-box").isVisible(),false);
      assert.equal(await page.locator("#rosterMain .sheet-head .rc-sub").count(),1);
      await page.locator('#ruSheetSummary [data-ru-edit="hp"]').click();
      assert.ok(await page.locator('#rosterMain [data-rf="hpCur"]').evaluate(el=>document.activeElement===el));
      assert.ok(await page.locator('#rosterMain [data-rf="name"]').isVisible()&&await page.locator('#rosterMain [data-rf="ac"]').isVisible());
      await page.locator("#ruSheetSummary .ru-sheet-edit").click();
      assert.equal(await page.locator('#rosterMain [data-rf="name"]').isVisible(),false);
      const fonts=await page.evaluate(()=>{const f=s=>[...document.querySelectorAll("#rosterMain .sheet-head "+s)].filter(e=>e.getClientRects().length).map(e=>getComputedStyle(e).fontFamily);
        return {nums:[".ab-in",".ab .roll-b",".vit input",".vit:not(.vit-size) b",'.rc-grid input[type=number]'].flatMap(f),labels:[".ab .n",".vit > span"].flatMap(f)};});
      assert.ok(fonts.nums.length>10&&fonts.nums.every(x=>x.startsWith('"Libre Baskerville"')),JSON.stringify(fonts.nums));
      assert.ok(fonts.labels.length>10&&fonts.labels.every(x=>x.startsWith('"Libre Baskerville"')),JSON.stringify(fonts.labels));
      console.log("PASS",ed,width,"header matches the mockup; the pencil and HP plate open name, HP and AC");
      for(const [label,sel] of Object.entries(jumps)){
        const button=page.locator("#rosterMain [data-ru-head-foot] .ru-sheet-jumps").getByRole("button",{name:label,exact:true});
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
      await page.locator("#rosterMain [data-ru-head-foot]").getByRole("button",{name:/Short rest/}).click({timeout:3000});
      const short=page.locator("#actModal.open");
      if(await short.isVisible()&&/short rest/i.test(await short.innerText()))console.log("PASS",ed,"header short rest opens native choices");
      else {fails++;console.error("FAIL",ed,"header short rest did not open native choices");}
      if(await short.isVisible())await short.locator("[data-actclose]").first().click();
      await page.evaluate(()=>window.scrollTo(0,0));
      const rest=page.locator("#rosterMain [data-ru-head-foot]").getByRole("button",{name:/Long rest/});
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
        assert.ok(await page.locator("#rollDock .rd-mode label:has(input:checked)>span").evaluate(el=>getComputedStyle(el).backgroundImage.includes("ru-home-antique-red")));
        console.log("PASS",ed,dims?"phone":"desktop","damage uses the themed toast and real Rolls total");
      }
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }finally{await browser.close();server.close();}
  process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);server.close();process.exit(1)});

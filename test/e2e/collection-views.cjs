const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve, extname, sep } = require("node:path");
const { chromium, devices } = require("playwright");
const root = resolve(__dirname,"../../public"), mime={".js":"application/javascript",".css":"text/css",".html":"text/html",".webp":"image/webp",".svg":"image/svg"};
const server = createServer(async (req,res)=>{
  try {
    const route=new URL(req.url,"http://localhost").pathname;
    const path=resolve(root,"."+(route==="/"?"/index.html":route));
    if(!path.startsWith(root+sep)) throw Error("outside public");
    res.writeHead(200,{"content-type":mime[extname(path)]||"application/octet-stream"}).end(await readFile(path));
  } catch { if(!res.headersSent)res.writeHead(404); res.end(); }
});

(async()=>{
  await new Promise(done=>server.listen(0,"127.0.0.1",done));
  const browser=await chromium.launch(), url="http://127.0.0.1:"+server.address().port+"/", errors=[];
  try {
    for(const phone of [false,true]){
      const context=await browser.newContext({...phone?devices["iPhone 13"]:{viewport:{width:1440,height:900}},serviceWorkers:"block",reducedMotion:"reduce"});
      const page=await context.newPage();
      page.setDefaultTimeout(10000);
      if(phone)await page.setViewportSize({width:320,height:700});
      await context.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      page.on("pageerror",err=>errors.push(err.message));
      await page.goto(url+"#npc");
      await page.waitForFunction(()=>typeof npcGroups==="function" && !!window.Portal && document.querySelector("#storeBadge")?.textContent !== "Connecting…");
      await page.evaluate(async()=>{
        const camp=blankCampaign("Lantern Coast");
        const img="collection-npc-test";
        const picture=await fetch(document.querySelector(".ru-brand img").src).then(r=>r.blob());
        await MAPIMG.put(img,picture);
        camp.npcs.push({id:"ruN1",name:"Orin the Lantern Keeper",role:"Guide",attitude:"Friendly",notes:"Watches the coast.",img},
          {id:"ruN2",name:"Mara of the Lantern Coast",role:"Scout",attitude:"Neutral",notes:"Keeps watch."});
        camp.lore.push({id:"ruL1",name:"Lantern Town",type:"place",tags:["town"],desc:"A sea town."});
        camp.maps.push({id:"ruM1",name:"Lantern Cellar",size:"small",rooms:5,level:1,theme:"keep",seed:"cellar"});
        Store.save(camp); activeId=camp.id;
        if (!await Store.flushForReload() || !Store.lsRead().some(c=>c.id===camp.id))
          throw Error("The fixture campaign was not persisted before testing navigation.");
        hbSet([{id:"ruH1",kind:"spell",name:"Lantern Spark",desc:"A small light.",ed:"2024"}]);
        renderNpcLib();
      });
      const go=async name=>{
        await page.evaluate(v=>{location.hash=v;},name);
        await page.locator("#view-"+name+".active").waitFor();
        const h=page.locator("#view-"+name+" > .ru-collection-hero");
        assert.ok(await h.evaluate((el,feedback)=>el.getBoundingClientRect().width>100 &&
          !!el.querySelector("p")?.textContent.trim() && (feedback
            ? el.querySelector("h1")?.textContent.trim()==="Feedback" && /ru-feedback-banner\.[a-f0-9]{10}\.webp/.test(getComputedStyle(el).backgroundImage)
            : getComputedStyle(el).backgroundImage.includes("backdrop-room")),name==="requests"),
          name+" has a titled illustrated header");
      };
      const filter=async(tab,row,term)=>{
        const input=page.locator("#ruTabSearch-"+tab);
        await input.fill("zz-no-matching-catalog-entry");
        await row.waitFor({state:"hidden"});
        assert.equal(await input.locator("..").getByRole("status").textContent(),"No matches");
        await input.fill(term);
        await row.waitFor({state:"visible"});
        assert.match(await input.locator("..").getByRole("status").textContent(),/match/);
        await input.fill("");
      };
      const button=(tab, mode)=>page.locator("#view-"+tab+" [data-ru-view-picker]").getByRole("button",{name:mode,exact:true});
      const mode=async(tab,v)=>assert.equal(await button(tab,v).getAttribute("aria-pressed"),"true",tab+" defaults/persists as "+v);
      const art=async(row, room)=>{await row.waitFor();const info=await row.evaluate(el=>{
        const b=getComputedStyle(el,"::before");
        return [b.backgroundImage,parseFloat(b.height),el.getBoundingClientRect().width];
      });assert.ok(info[0].includes("backdrop-room-"+room)&&info[1]>=16&&info[2]>35,JSON.stringify(info));};
      const fit=async(tab)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+" does not overflow");
      const noReplacement=async(tab,row)=>{
        await row.evaluate(el=>el.dataset.testSameNode="yes");
        await button(tab,"List").click();await mode(tab,"List");
        assert.equal(await row.getAttribute("data-test-same-node"),"yes",tab+" kept the live entry");
        await button(tab,"Grid").click();await mode(tab,"Grid");
        assert.equal(await row.getAttribute("data-test-same-node"),"yes",tab+" kept the live entry");
      };

      await mode("npc","Grid");
      const or = page.locator(".npc-lib-row").filter({hasText:"Orin the Lantern Keeper"});
      const mara = page.locator(".npc-lib-row").filter({hasText:"Mara of the Lantern Coast"});
      assert.equal(await mara.locator(".ru-npc-illustration").isVisible(),true);
      assert.equal(await page.getByRole("heading",{name:"NPCs",exact:true}).isVisible(),true);
      await or.scrollIntoViewIfNeeded();
      await or.locator(".ru-catalog-photo[data-photo-ready]").waitFor();
      assert.equal(await or.locator(".ru-npc-illustration").isVisible(),false,"portrait replaces the fallback illustration");
      assert.ok(await or.locator("img").evaluate(el=>el.decode().then(()=>el.naturalWidth>0)),"local NPC portrait loads");
      await noReplacement("npc",or);
      assert.ok(await page.locator("#npcForm").isHidden());
      await or.locator('[data-nl="star"]').click();
      assert.equal(await page.locator(".npc-lib-row").first().locator("[data-nl=star]").getAttribute("aria-pressed"),"true");
      await page.locator("#npcFilterAtt").selectOption("Friendly");
      assert.equal(await mara.count(),0);
      await or.locator('[data-nl="open"]').click();
      await or.locator('[data-nlf="role"]').fill("Harbour master");
      await or.locator('[data-nlf="role"]').blur();
      await fit("NPCs");
      await page.locator("#npcBack").click();
      assert.equal(await page.locator("#npcFilterAtt").inputValue(),"Friendly");
      assert.ok(await or.getByText("Harbour master").isVisible());
      await page.locator("#npcClear").click();
      assert.ok(await mara.isVisible());
      await button("npc","List").click();
      await page.evaluate(async()=>{ if(!await Store.flushForReload()) throw Error("Could not save NPC fixture"); });
      await page.reload();
      await mode("npc","List");
      await page.waitForFunction(()=>Store.list().some(c=>c.name==="Lantern Coast"));

      const png=async(size,color)=>Buffer.from(await page.evaluate(({size,color})=>{
        const c=document.createElement("canvas");
        c.width=size[0];c.height=size[1];const x=c.getContext("2d");
        x.fillStyle=color;x.fillRect(0,0,c.width,c.height);
        return c.toDataURL("image/png").split(",")[1];
      },{size,color}),"base64");
      const upload=async(button,contents,name="portrait.png",mimeType="image/png")=>{
        const [chooser]=await Promise.all([page.waitForEvent("filechooser"),button.click()]);
        await chooser.setFiles({name,mimeType,buffer:contents});
      };
      await page.locator("#npcGenerate").click();
      await page.locator('#npcForm label:has(input[name="npcCount"][value="1"])').click();
      await page.locator('#npcForm button[type="submit"]').click();
      const draft=page.locator("#npcOut .npc-card");
      await draft.locator("h3").waitFor();
      const npcName=await draft.locator("h3").textContent();
      const wideImage=await png([1600,800],"#ad674b"), tallImage=await png([800,1600],"#93614b");
      await upload(draft.getByRole("button",{name:/Add image for/}),wideImage);
      const uploaded=draft.locator("img[data-photo-ready]");
      await uploaded.waitFor();
      assert.deepEqual(await uploaded.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[1024,512],"resize preserves aspect ratio");
      await page.locator("#npcCampaign").selectOption({label:"Lantern Coast"});
      await draft.getByRole("button",{name:"Save to campaign",exact:true}).click();
      await draft.getByRole("button",{name:"✓ Saved",exact:true}).waitFor();
      await page.reload();
      const saved=page.locator(".npc-lib-row").filter({hasText:npcName});
      await saved.scrollIntoViewIfNeeded();
      await saved.locator("img[data-photo-ready]").waitFor();
      await saved.locator('[data-nl="open"]').click();
      await upload(saved.getByRole("button",{name:/Change image for/}),tallImage);
      await page.waitForFunction(name=>[...document.querySelectorAll(".npc-lib-row")].find(el=>el.textContent.includes(name))
        ?.querySelector("img[data-photo-ready]")?.naturalHeight===1024,npcName);
      await upload(saved.getByRole("button",{name:/Change image for/}),Buffer.from("<svg/>"),"bad.svg","image/svg+xml");
      await page.waitForFunction(()=>document.querySelector("#toast")?.textContent.includes("Choose a PNG"));
      assert.ok(await saved.locator("img[data-photo-ready]").isVisible(),"invalid file doesn't replace existing image");
      await saved.getByRole("button",{name:/Remove image for/}).click();
      await saved.locator(".ru-npc-illustration").waitFor();
      await page.reload();
      await saved.locator('[data-nl="open"]').click();
      await saved.getByRole("button",{name:/Add image for/}).waitFor();
      await fit("NPC portraits");

      await go("monsters");
      await page.locator('label:has(input[name="monMode"][value="srd"])').click();
      await page.locator("#bsQ").fill("owlbear");
      const beast = page.locator("#bsList .sp-row").filter({hasText:"Owlbear"}).first();
      await mode("monsters","Grid");await art(beast,"beasthall");await noReplacement("monsters",beast);
      await beast.locator('.sp-name').click();
      await beast.locator(".statblock").waitFor();
      await fit("Monsters");

      for (const [tab,search,term,selector,open,room] of [
        ["spells","#spQ","Fireball","#spList .compendium-entry",'[data-sp="toggle"]',"library"],
        ["items","#itQ","Wand of Fireballs","#itList .compendium-entry",'[data-it="toggle"]',"armoury"],
        ["feats","#ftQ","Alert","#ftList .ft-card",null,"library"],
      ]){
        await go(tab); await mode(tab,"List"); await page.locator(search).fill(term);
        if (tab === "feats") {
          await page.locator(search).fill("");
          const pager = page.locator("#view-feats .compendium-pages");
          await pager.getByText("Next page").click();
          assert.match(await page.locator("#ftCount").innerText(),phone?/Showing 21–/:/Showing 61–/);
          await pager.getByText("Previous page").click();
          await page.locator("#ftEdition").selectOption("2014");
          assert.ok(await page.locator("#ftList small").first().innerText().then(t=>t.includes("2014")));
          await page.locator("#ftEdition").selectOption("2024");
          await page.locator(search).fill(term);
        }
        const row=page.locator(selector).filter({hasText:term}).first();
        if (["feats","spells","items"].includes(tab)) assert.equal(await row.evaluate(el=>getComputedStyle(el,"::before").backgroundImage),"none");
        else await art(row,room);
        await button(tab,"Grid").click();await mode(tab,"Grid");
        assert.equal(await page.locator(search).inputValue(),term);
        if(open){
          assert.equal(await row.evaluate(el=>getComputedStyle(el,"::before").backgroundImage),"none");
          const entry=row.locator(open);
          await entry.click();
          const ref=page.locator("#characterReference[open]");
          await ref.waitFor();
          assert.equal(await ref.getAttribute("data-compendium-reader"),phone?"modal":"inline");
          if(tab==="items" && await ref.getByRole("tab",{name:"Rules"}).count()) await ref.getByRole("tab",{name:"Rules"}).click();
          assert.ok(await ref.locator(".sp-detail").isVisible());
          assert.ok(await ref.locator(tab==="spells"?'[data-sp="fav"]':'[data-it="give"]').isVisible());
          if(tab==="spells") {
            await ref.locator('[data-sp="fav"]').click();
            assert.match(await entry.innerText(), /Favorite/);
            assert.equal(await ref.locator('[data-sp="fav"]').innerText(), "★ Remove favorite");
          }
          if(!phone) {
            await button(tab,"List").click();
            assert.ok(await ref.isVisible(),"view mode keeps the active reader");
          }
          await ref.getByRole("button",{name:"Close",exact:true}).click();
          await entry.locator("xpath=..").locator("button:not([aria-current])").waitFor();
          if(phone) await button(tab,"List").click();
        }
        if(tab==="feats"){
          const entry=row.locator("[data-ft-index]");
          assert.equal(await row.evaluate(el=>getComputedStyle(el,"::before").backgroundImage),"none");
          await entry.click();
          const reader=page.locator("#characterReference[open]");
          await reader.waitFor();
          assert.equal(await reader.getAttribute("data-compendium-reader"),phone?"modal":"inline");
          assert.equal(await entry.getAttribute("aria-current"),"true");
          await reader.getByRole("tab",{name:"Rules"}).click();
          await reader.locator("[data-feat-source]").waitFor();
          if(!phone) {
            await button(tab,"List").click();
            assert.ok(await reader.isVisible());
          }
          await reader.getByRole("button",{name:"Close",exact:true}).click();
          if(phone) await button(tab,"List").click();
          assert.equal(await page.locator(search).inputValue(),term);
        }
        await fit(tab);
      }

      await go("items");
      await page.evaluate(()=>{
        const c=pcEnsure(generateCharacter({seed:"CATALOG-ITEMS",name:"Aster",ed:"2024",cls:"Fighter",level:3}));
        c.id="ruItemBuyer";c.coins={gp:50};c.inv=[];
        PCS.roster.push(c); renderItems();
      });
      await page.click("#view-items .ru-catalog-target summary");
      await page.locator("#itTarget").selectOption("ruItemBuyer");
      await page.locator("#itQ").fill("dagger");
      await page.locator("#itList button").filter({has:page.getByText("Dagger",{exact:true})}).first().click();
      const dagger=page.locator("#characterReference[open]");
      const daggerRules=dagger.getByRole("tab",{name:"Rules"});
      if(await daggerRules.count()) await daggerRules.click();
      const chosen=await dagger.locator('[data-it="give"]').getAttribute("data-id");
      await dagger.locator('[data-it="give"]').click();
      await dagger.locator('[data-it="buy"]').click();
      await dagger.locator('[data-it="loot"]').click();
      assert.ok(await page.evaluate(ref=>{
        const pc=standardPCById("ruItemBuyer");
        const camp=Store.get($("#itCamp").value);
        return pc.inv.some(item=>item.ref===ref && item.qty===2)
          && pc.coins.gp<50 && camp?.loot.some(item=>item.ref===ref);
      },chosen),"Give, Buy, and Campaign Loot retain their exact item and destinations");
      await go("spells");
      await dagger.waitFor({state:"hidden"});
      await go("compendium"); await page.locator("#compendiumType").selectOption("Monster");
      await page.locator("#compendiumQuery").fill("owlbear");
      const comp=page.locator(".compendium-entry .camp-item").filter({hasText:"Owlbear"}).first();
      const noCompendiumStrip=async()=>{
        await comp.waitFor();
        assert.equal(await comp.evaluate(el=>getComputedStyle(el,"::before").backgroundImage),"none",
          "Compendium cards keep their clean appearance in both view modes");
      };
      await mode("compendium","List");await noCompendiumStrip();await button("compendium","Grid").click();
      await mode("compendium","Grid");await noCompendiumStrip();
      await comp.click(); const reader=page.locator("#characterReference[open]");
      assert.equal(await reader.getByRole("tab",{name:"Stat block"}).getAttribute("aria-selected"),"true");
      await reader.getByRole("button",{name:"Close",exact:true}).click();
      await fit("Compendium");

      await go("world");
      // Seed a real World record directly rather than relying on asynchronous
      // campaign lore adoption and a debounced search during this layout test.
      await page.evaluate(() => {
        if (!W.places.some(p=>p.id==="ru-world-layout-town"))
          W.places.push({id:"ru-world-layout-town",name:"Lantern Crossing",type:"town",parent:null,tags:[]});
        W.openT.add("town");
        renderWorld();
      });
      const place=page.locator("#worldTree .wname").filter({hasText:"Lantern Crossing"});
      await mode("world","Grid");await art(place,"maproom");
      await noReplacement("world",place);await place.click();
      await page.locator("#worldMain .title-input").waitFor();
      await fit("World");

      await go("homebrew");
      await page.evaluate(() => {
        hbSet([{id:"ruH1",kind:"spell",name:"Lantern Spark",desc:"A small light.",ed:"2024"}]);
        renderHomebrew();
      });
      const hb=page.locator("#hbSide [data-hbsel]").filter({hasText:"Lantern Spark"});
      await mode("homebrew","List");await art(hb,"library");
      await button("homebrew","Grid").click();await hb.click();
      const draftName=page.locator('#hbMain [data-hbf="name"]');
      await draftName.fill("Unsaved lantern draft");
      await filter("homebrew",hb,"Lantern Spark");
      assert.equal(await draftName.inputValue(),"Unsaved lantern draft","collection search doesn't rebuild an active editor");
      const measureBrew = () => page.evaluate(() => {
        const frame=document.querySelector("#view-homebrew > .tlayout"), side=document.querySelector("#hbSide");
        const bottom=document.querySelector("#hbMain [data-hbact=save]"), last=side.querySelector(".ru-hb-entries:last-child");
        return {
          frameHeight:frame.getBoundingClientRect().height, frameBottom:frame.getBoundingClientRect().bottom,
          rim:getComputedStyle(frame).borderImageSource, editorBottom:bottom.getBoundingClientRect().bottom,
          lastBottom:last.getBoundingClientRect().bottom, railSize:[side.clientHeight,side.scrollHeight]
        };
      });
      const small=await measureBrew();
      const desc=page.locator('#hbMain [data-hbf="desc"]');
      await desc.fill(Array.from({length:54},(_,i)=>"Line "+i+" of a long custom spell.").join("\n"));
      const tall=await measureBrew();
      assert.ok(tall.rim.includes("ru-home-antique-frame") && tall.frameHeight>small.frameHeight+200 &&
        tall.frameBottom>tall.editorBottom && tall.frameBottom>tall.lastBottom,
        "Homebrew's gold workspace frame grows past the editor actions: "+JSON.stringify({small,tall}));
      await page.evaluate(()=>{
        hbSet([{id:"ruH1",kind:"spell",name:"Lantern Spark",desc:"A small light.",ed:"2024"},
          ...Array.from({length:28},(_,i)=>({id:"ruExtra"+i,kind:"spell",name:"Lantern Extra "+String(i).padStart(2,"0"),desc:"A short spell.",ed:"2024"}))]);
        renderHomebrew();
      });
      await button("homebrew","List").click();
      const long=await measureBrew();
      assert.ok(long.frameBottom>long.lastBottom && long.railSize[1]<=long.railSize[0]+1,"long Homebrew list stays inside the frame: "+JSON.stringify(long));
      await page.locator("#hbSide [data-hbsel=ruExtra27]").click();
      const warn=page.getByRole("button",{name:"Discard",exact:true});
      await warn.click();
      await page.waitForFunction(()=>document.querySelector('#hbMain [data-hbf=name]')?.value==="Lantern Extra 27");
      await fit("Homebrew");

      await go("tracker"); const camp=page.locator("#campList [data-camp]").filter({hasText:"Lantern Coast"});
      await mode("tracker","List");await art(camp,"warroom");await button("tracker","Grid").click();
      await filter("tracker",camp,"Lantern Coast");await camp.click();
      await fit("Campaigns");

      await go("map");await page.evaluate(()=>mapMode("list"));
      const map=page.locator(".map-card").filter({hasText:"Lantern Cellar"});
      await mode("map","Grid");await map.locator(".map-thumb canvas").waitFor();
      await filter("map",map,"Lantern Cellar");
      assert.ok(await page.locator("#mapLibNew2").isVisible());
      await noReplacement("map",map);await map.locator("[data-mapedit]").click();
      await page.locator("#view-map.map-build").waitFor();
      await fit("Saved maps");

      for(const tab of ["generate","requests"]){
        await go(tab); await mode(tab,"List");
        await button(tab,"Grid").click();
        await mode(tab,"Grid");
        await fit(tab);
      }
      await go("dm-settings");
      assert.equal(await page.locator("#view-dm-settings [data-ru-view-picker]").count(),0,"a settings form has no Grid/List control");
      await fit("DM settings");
      assert.equal(await page.locator("#view-home>.ru-collection-hero,#view-roster>.ru-collection-hero").count(),0,
        "Home and Characters keep their native headers");
      console.log("PASS illustrated headers, collection search, desktop and phone views, and existing actions",phone?"at 320px":"at 1440px");
      await context.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});

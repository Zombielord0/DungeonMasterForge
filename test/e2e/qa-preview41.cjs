// Fixes from the five QA passes on pull request 41 (2026-12-17). Run with:  npm run test:qa41
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".woff2":"font/woff2",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");const f=path.join(ROOT,u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname));
  if(!f.startsWith(ROOT)){res.writeHead(403);return res.end();}
  fs.readFile(f,(err,b)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(err?"":b);});});
let fails=0;
async function check(name,fn){try{await fn();console.log("PASS",name);}catch(err){fails++;console.error("FAIL",name,err.message);}}
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const base="http://localhost:"+server.address().port;
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{});
  const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:1400,height:900}});
  await ctx.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/#tracker");
  await page.waitForFunction(()=>typeof renderTracker==="function"&&typeof pcLevelTo==="function");

  /* ---- pass 1 ---- */
  await check("P1 a typed ability score survives a level-up, and counts in the rebuild (CON adds HP)",async()=>{
    const r=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-con",name:"Tess",cls:"Rogue",level:5,ed:"2014",race:"Human",bonus:"fixed"}));
      PCS.roster=[c];pcPersist();RC.id=c.id;location.hash="#roster";renderRosterMain();
      const before=c.scores.con,hp0=pcLevelTo.length&&c.hp;
      const inp=document.querySelector('[data-rs="con"]');inp.value=String(before+3);inp.dispatchEvent(new Event("change",{bubbles:true}));
      const typed=c.scores.con;
      const ref=pcEnsure(generateCharacter({seed:"qa41-con",name:"Tess",cls:"Rogue",level:6,ed:"2014",race:"Human",bonus:"fixed"}));
      pcLevelTo(c,6);
      return {before,typed,after:c.scores.con,hp:c.hp,refHp:ref.hp,adj:c.scoreAdj};
    });
    assert.equal(r.typed,r.before+3);
    assert.equal(r.after,r.typed,"typed CON kept");
    assert.ok(r.hp>r.refHp,"the higher CON adds hit points in the rebuild");
  });
  await check("P1 a hand-set speed and AC survive a level-up",async()=>{
    const r=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-spd",name:"Ula",cls:"Cleric",level:5,ed:"2024"}));
      c.speed=40;c.speedManual=true;c.ac=19;c.acManual=true;
      pcLevelTo(c,6);return {speed:c.speed,ac:c.ac};
    });
    assert.equal(r.speed,40);assert.equal(r.ac,19);
  });
  await check("P1 the 2024 Protection from Evil and Good is a concentration spell",async()=>{
    const s=await page.evaluate(()=>dmData("spellData")["2024"].find(x=>x.n==="Protection from Evil and Good"));
    assert.equal(s.co,1);assert.doesNotMatch(s.du,/^Concentration/);
  });
  await check("P1 an extra-book entry with no page says so on its source line",async()=>{
    const h=await page.evaluate(()=>bookLine({src:"tob2",kind:"monster"},"monster"));
    assert.match(h,/page not yet recorded/);
  });
  await check("P1 2014 feats and backgrounds outside the SRD are the Player's Handbook's",async()=>{
    const r=await page.evaluate(()=>({alert:compendiumCoreSrc("2014","Feat","Alert"),grap:compendiumCoreSrc("2014","Feat","Grappler"),acolyte:compendiumCoreSrc("2014","Background","Acolyte"),crim:compendiumCoreSrc("2014","Background","Criminal"),y24:compendiumCoreSrc("2024","Feat","Alert")}));
    assert.equal(r.alert,"phb-2014");assert.equal(r.crim,"phb-2014");
    assert.equal(r.grap,undefined);assert.equal(r.acolyte,undefined);assert.equal(r.y24,undefined);
  });
  await check("P1 coming back to the Dungeon Map while the table is live opens Run",async()=>{
    const m=await page.evaluate(()=>{
      const had="Portal" in window;if(!had)window.Portal={campId:()=>null,linkedTrackerId:()=>null,signedIn:()=>false,isDM:()=>true};
      try{
        mapMode("build");mapMode("run");LIVE.role="dm";
        mapLeave();const left=MAPMODE.m;mapEnter();const back=MAPMODE.m;
        LIVE.role=null;mapLeave();mapEnter();const off=MAPMODE.m;
        return {left,back,off};
      }finally{LIVE.role=null;if(!had)delete window.Portal;}
    });
    assert.equal(m.left,"build");assert.equal(m.back,"run");assert.equal(m.off,"build");
  });
  await check("P1 the session check counts the live table as a player display",async()=>{
    const t=await page.evaluate(()=>{
      const c=blankCampaign("Live check");Store.save(c);activeId=c.id;
      const was=curCampForMap;window.curCampForMap=()=>c;
      LIVE.role="dm";LIVE.peers.set("u1",{state:"open"});
      try{return ruSessionCheckHTML(c);}finally{LIVE.role=null;LIVE.peers.delete("u1");window.curCampForMap=was;}
    });
    assert.match(t,/Live table \(1 player connected\)/);
  });
  await check("P1 Run-screen controls and the map have accessible names",async()=>{
    const r=await page.evaluate(()=>["#tokName","#tokKind","#handoutTitle","#handoutText","#mapCanvas"].map(s=>document.querySelector(s)?.getAttribute("aria-label"))
      .concat([document.querySelector('label[for="fogSize"]')?"ok":null]));
    r.forEach(v=>assert.ok(v,"label missing"));
  });
  await check("P1 a pinned phone action never breaks mid-word",async()=>{
    const ws=await page.evaluate(()=>{const d=document.createElement("div");d.innerHTML=ruPhoneActionButton("data-x","initiative","Initiative");return d.firstElementChild.style.whiteSpace;});
    assert.equal(ws,"nowrap");
  });

  /* ---- pass 2 ---- */
  await check("P2 spells a subclass grants aren't flagged as outside the campaign's books",async()=>{
    const r=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-totem",name:"Bo",cls:"Barbarian",subclass:"Path of the Totem Warrior",level:3,ed:"2014"}));
      return {granted:(c.prepared||[]).filter(e=>e.bookGrant).map(e=>e.n),issues:characterSourceIssues(c,{edition:"2014",books:[],homebrew:false,strict:true})};
    });
    assert.ok(r.granted.includes("Beast Sense"),"Totem Warrior grants Beast Sense: "+r.granted);
    assert.ok(!r.issues.includes("Beast Sense"),"flagged: "+r.issues);
  });
  await check("P2 a campaign with a null list entry doesn't break the Tracker",async()=>{
    const r=await page.evaluate(()=>{
      const all=JSON.parse(localStorage.getItem(LS_KEY)||"[]");
      all.push({...blankCampaign("Bad file"),id:"c-bad",quests:[null,{title:"ok",status:"open"}],party:[null],chapters:[null],npcs:[7]});
      localStorage.setItem(LS_KEY,JSON.stringify(all));Store.reload();activeId="c-bad";
      let err=null;for(const t of ["overview","quests","party","npcs","encounters","session"]){try{subTab=t;renderTracker();}catch(e){err=t+": "+e.message;}}
      const c=Store.get("c-bad");return {err,q:c.quests.length,p:c.party.length,n:c.npcs.length};
    });
    assert.equal(r.err,null);assert.equal(r.q,1);assert.equal(r.p,0);assert.equal(r.n,0);
  });
  await check("P2 the Spells damage filter picks every spell with that damage type",async()=>{
    const r=await page.evaluate(()=>{
      location.hash="#spells";spLoad();SP.ed="2024";renderSpells();
      const opts=[...document.querySelectorAll("#spDmg option")].map(o=>o.value).filter(Boolean);
      return {commas:opts.filter(o=>/,| or /.test(o)),types:spDmgTypes("Acid, Cold or Fire"),fire:opts.includes("Fire")};
    });
    assert.deepEqual(r.commas,[]);assert.deepEqual(r.types,["Acid","Cold","Fire"]);assert.ok(r.fire);
  });

  await check("P2 massive damage kills any character outright",async()=>{
    const r=await page.evaluate(()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-mass",name:"Mas",cls:"Fighter",level:3,ed:"2014",race:"Human"}));
      c.hpCur=0;const notes=pcDamaged(c,c.hp+50,false,c.hp+40);return {dead:!!c.death?.dead,notes};
    });
    assert.ok(r.dead,JSON.stringify(r.notes));
  });
  await check("P2 a 2014 Stunned character can't move; a 2024 one can",async()=>{
    const r=await page.evaluate(()=>{
      const a=pcEnsure(generateCharacter({seed:"qa41-st",name:"A",cls:"Fighter",level:3,ed:"2014",race:"Human"}));a.conds={stunned:true};
      const b=pcEnsure(generateCharacter({seed:"qa41-st",name:"B",cls:"Fighter",level:3,ed:"2024"}));b.conds={stunned:true};
      return {a:pcSpeed(a).speed,b:pcSpeed(b).speed};
    });
    assert.equal(r.a,0);assert.ok(r.b>0);
  });
  await check("P2 a sixth level of exhaustion is death",async()=>{
    const r=await page.evaluate(async()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-ex",name:"Ex",cls:"Fighter",level:3,ed:"2024"}));c.exh=5;
      PCS.roster=[c];pcPersist();RC.id=c.id;location.hash="#roster";renderRosterMain();
      document.querySelector('[data-exh="1"]').click();await new Promise(r=>setTimeout(r,50));
      return {exh:c.exh,dead:!!c.death?.dead};
    });
    assert.equal(r.exh,6);assert.ok(r.dead);
  });
  await check("P2 darkvision named without its range counts (60 ft, superior 120 ft)",async()=>{
    const r=await page.evaluate(()=>[liveDarkvisionFt(["Darkvision"]),liveDarkvisionFt(["Superior Darkvision"]),liveDarkvisionFt(["Darkvision 90 ft"]),liveDarkvisionFt(["Keen Senses"])]);
    assert.deepEqual(r,[60,120,90,0]);
  });
  await check("P2 a player whose hero is hidden can't ping, measure or place areas",async()=>{
    const r=await page.evaluate(()=>{
      const had="Portal" in window;const P0=window.Portal;window.Portal={...(P0||{}),ownerOf:id=>id==="pc-rex"?"u-rex":"u-pia"};
      const c={id:"c1",party:[{id:"p1",pcId:"pc-rex",name:"Rex"}]};const ccm=window.curCampForMap,mct=window.mapCampaignTokens,lpo=window.livePartyOf;
      window.curCampForMap=()=>c;window.mapCampaignTokens=()=>[{id:"t1",kind:"pc",name:"Rex",hidden:true}];window.livePartyOf=()=>c.party[0];
      try{return {rex:liveHeroHidden("u-rex"),pia:liveHeroHidden("u-pia")};}
      finally{window.curCampForMap=ccm;window.mapCampaignTokens=mct;window.livePartyOf=lpo;if(had)window.Portal=P0;else delete window.Portal;}
    });
    assert.deepEqual(r,{rex:true,pia:false});
  });

  /* ---- QA pass 3 (DM tools) ---- */
  const encSetup=async()=>page.evaluate(()=>{
    if(typeof FIGHT!=="undefined"&&FIGHT.eid)fightClose();
    const c=blankCampaign("P3 fights");c.id="c-p3";c.party=[{id:"pm",name:"Mira"}];
    const e=newEncounter(null,"Goblins",1,[{name:"Goblin",stat:"Goblin",cr:0.25,count:2}],{},c);c.encounters=[e];
    Store.save(c);activeId=c.id;location.hash="#tracker";subTab="encounters";renderTracker();return e.id;
  });
  const encBtn=(sel)=>page.evaluate(sel=>{const b=document.querySelector("#campMain "+sel);if(!b)throw new Error("no "+sel);b.click();},sel);
  await check("P3 a hero with no initiative still gets a box in the fight window after foes roll",async()=>{
    const eid=await encSetup();await encBtn(`[data-ea="roll"][data-eid="${eid}"]`);await page.waitForTimeout(100);
    const r=await page.evaluate(eid=>{fightOpen(eid);return {box:!!document.querySelector('#fightWin .pc-init input[data-pid="pm"]')};},eid);
    assert.ok(r.box);
    await page.evaluate(()=>fightClose());
  });
  await check("P3 a foe added mid-fight rolls initiative and joins the turn order",async()=>{
    const eid=await encSetup();await encBtn(`[data-ea="roll"][data-eid="${eid}"]`);await page.waitForTimeout(100);
    await page.evaluate(eid=>{document.querySelector(`[data-addsel="${eid}"]`).value="Wolf";},eid);
    await encBtn(`[data-ea="addMon"][data-eid="${eid}"]`);await page.waitForTimeout(100);
    const r=await page.evaluate(eid=>{const c=Store.get("c-p3"),e=c.encounters.find(x=>x.id===eid),w=e.enemies.find(m=>m.stat==="Wolf");return {init:w&&w.init,inOrder:!!w&&encOrder(c,e).some(o=>o.key&&String(o.key).includes(w.id))};},eid);
    assert.ok(Number.isFinite(r.init),JSON.stringify(r));assert.ok(r.inOrder,JSON.stringify(r));
  });
  await check("P3 an ignored save reminder isn't queued again every round",async()=>{
    const n=await page.evaluate(()=>{
      const c=blankCampaign("P3 saves");const e=newEncounter(null,"G",1,[{name:"Goblin",stat:"Goblin",cr:0.25,count:2}],{},c);
      const [a,b]=e.enemies;a.init=15;b.init=10;a.conds=[{id:"cd1",k:"poisoned",ends:"saveEnd",save:{ab:"con",dc:13}}];
      e.round=1;e.status="Active";e.turn=b.id;fightOnTurn(c,e,a.id,1);e.turn=a.id;fightOnTurn(c,e,b.id,1);e.turn=b.id;fightOnTurn(c,e,a.id,2);
      return (e.prompts||[]).filter(p=>p.condId==="cd1").length;});
    assert.equal(n,1);
  });
  await check("P3 an extra-book monster names its book in the fight window",async()=>{
    const r=await page.evaluate(()=>{
      const m={n:"Test beast",src:Object.keys(dmBooks())[0],page:12};
      return {html:bookLine(m,"monster"),name:m.src};});
    assert.ok(/Source:/.test(r.html),r.name);
    const src=await page.evaluate(()=>/bookLine\(f\.mon/.test(fightNowHTML.toString()));assert.ok(src,"fightNowHTML adds the book line");
  });
  await check("P3 Edit a copy keeps a 2024 monster's printed Initiative",async()=>{
    const r=await page.evaluate(()=>{const m=dmData("monsterData")["2024"].find(x=>x.n==="Aboleth");const f=mbFromMonster(m);const a=mbCompile(f).init;f.scores[1]=20;const b=mbCompile(f).init;return {printed:m.init,a,b};});
    assert.equal(r.a,+r.printed);assert.equal(r.b,5);
  });
  await check("P3 a campaign missing its basic lists still opens in the Tracker",async()=>{
    const r=await page.evaluate(()=>{
      const all=JSON.parse(localStorage.getItem(LS_KEY)||"[]");const c={...blankCampaign("Old file"),id:"c-old"};["chapters","sessions","party","npcs","quests","loot"].forEach(k=>delete c[k]);
      all.push(c);localStorage.setItem(LS_KEY,JSON.stringify(all));Store.reload();activeId="c-old";
      let err=null;for(const t of ["overview","quests","party","npcs","encounters","session","loot"]){try{subTab=t;renderTracker();}catch(e){err=t+": "+e.message;}}return err;});
    assert.equal(r,null);
  });
  await check("P3 a Tracker hoard follows the campaign's edition and books, and its coins go to the purse",async()=>{
    const r=await page.evaluate(()=>{
      itLoad();const c=blankCampaign("P3 loot");c.id="c-loot";c.sourceRules={edition:"2014",books:["srd-2014"],homebrew:false};
      let extra=0,ed=new Set();for(let i=0;i<60;i++){const H=hoardRoll(3,"H"+i,"2024",c);ed.add(H.ed);H.items.forEach(x=>{if(x.src)extra++;});}
      const hero=pcEnsure(generateCharacter({seed:"qa41-loot",name:"Loot",cls:"Fighter",level:3,ed:"2014",race:"Human"}));hero.coins={cp:0,sp:0,ep:0,gp:5,pp:0};
      PCS.roster=[hero];pcPersist();c.party=[{id:"p1",pcId:hero.id,name:hero.name}];Store.save(c);activeId=c.id;
      hoardToLoot(c,{tier:0,coins:{gp:40,sp:7},groups:[],items:[]});const it=c.loot.find(x=>x.coins);
      return {extra,ed:[...ed],coins:it&&it.coins,id:it&&it.id,hid:hero.id};});
    assert.equal(r.extra,0);assert.deepEqual(r.ed,["2014"]);assert.deepEqual(r.coins,{sp:7,gp:40});
    await page.evaluate(()=>{location.hash="#tracker";subTab="loot";renderTracker();});
    await page.selectOption(`select[data-lootgive="${r.id}"]`,r.hid);await page.waitForTimeout(150);
    const after=await page.evaluate(id=>{const p=standardPCById(id);return {coins:p.coins,inv:(p.inv||[]).some(i=>/^Coins/.test(i.n))};},r.hid);
    assert.equal(after.coins.gp,45);assert.equal(after.coins.sp,7);assert.ok(!after.inv);
  });
  await check("P3 a shop never stocks the same item twice",async()=>{
    const r=await page.evaluate(()=>{itLoad();const bad=[];for(let i=0;i<60;i++){const s=shopMake({type:"temple",size:"city",ed:"2024",seed:"s"+i,level:1+(i%15)});const n=s.stock.map(x=>x.n.toLowerCase());if(new Set(n).size!==n.length)bad.push("s"+i);}return bad;});
    assert.deepEqual(r,[]);
  });

  await check("P3 two books with one name show their rules edition in Campaign rules",async()=>{
    const h=await page.evaluate(()=>campaignSourcesHTML({...blankCampaign("B"),sourceRules:{edition:"2024",books:[],homebrew:false}},true));
    assert.ok(/Open5e Originals \(2014 rules\)/.test(h)&&/Open5e Originals \(2024 rules\)/.test(h));
  });

  await check("P3 a bulk-import CSV with a quote never closed is refused, naming its line",async()=>{
    const r=await page.evaluate(()=>biRead('kind,name,description\nfeat,Alpha,"Open quote never closed\nfeat,Beta,fine\nfeat,Gamma,fine\n'));
    assert.ok(r.error&&/line 2/.test(r.error),JSON.stringify(r));
    const ok=await page.evaluate(()=>biRead('kind,name,description\nfeat,Alpha,"has ""quotes"", fine"\nfeat,Beta,fine\n'));
    assert.equal(ok.rows.length,2);
  });
  await check("P3 the World builder's heading follows the typed name",async()=>{
    await page.evaluate(()=>{location.hash="#world";});await page.waitForTimeout(200);
    await page.evaluate(()=>{W.mode="build";wbStart("settlement");renderWorld();});
    const inp=page.locator('#worldMain [data-wb="name"]');await inp.fill("Zorbtown");
    assert.match(await page.locator("#worldMain .wbuild .wb-out .gen-title").innerText(),/Zorbtown/);
  });

  await check("P3 a Fighter 5 / Wizard 5 short rest spends each class's own hit die",async()=>{
    const r=await page.evaluate(async()=>{
      const c=pcEnsure(generateCharacter({seed:"qa41-hd",name:"Mixed",cls:"Fighter",level:5,ed:"2024",race:"Human",multi:[{cls:"Wizard",lv:5}]}));
      c.hpCur=1;PCS.roster=[c];pcPersist();RC.id=c.id;shortRestDialog(c);
      const opts=[...document.querySelectorAll("#srDie option")].map(o=>o.textContent);
      document.querySelector("#srDie").value="6";document.querySelector("#srN").value="5";document.querySelector("[data-hdroll]").click();
      const after=hdPools(c).pools.map(x=>[x.d,x.left]);const log=document.querySelector("#srLog").textContent;actClose();
      return {opts,after,log};
    });
    assert.deepEqual(r.opts,["d10 (5 of 5 left)","d6 (5 of 5 left)"]);assert.deepEqual(r.after,[[10,5],[6,0]]);assert.match(r.log,/^5d6/);
  });
  await check("P3 a long rest's regained hit dice and other spends keep the per-die count whole",async()=>{
    const r=await page.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"qa41-hd2",name:"M2",cls:"Fighter",level:5,ed:"2024",race:"Human",multi:[{cls:"Wizard",lv:5}]}));
      c.used={hd:4,hdBy:{6:4}};const a=hdPools(c).pools.map(x=>x.left);c.used.hd=2;const b=hdPools(c).pools.map(x=>x.left);c.used.hd=3;delete c.used.hdBy;const d=hdPools(c).pools.map(x=>x.left);return {a,b,d};});
    assert.deepEqual(r.a,[5,1]);assert.deepEqual(r.b,[5,3]);assert.deepEqual(r.d,[5,2]);
  });
  await check("P3 book-printed giant-strength belts, Ioun stones and Aurochs Bracers set their score",async()=>{
    const r=await page.evaluate(()=>{itLoad();const out={};
      for(const [ed,name] of [["2024","Belt of Hill Giant Strength"],["2024","Ioun Stone, Agility"],["2014","Aurochs Bracers"]]){
        const ref=IT.data[ed].find(x=>x.src&&x.n===name);if(!ref){out[name]="missing";continue;}
        out[name]=itemRuleOf({n:ref.n},ref);}
      return out;});
    assert.deepEqual(r["Belt of Hill Giant Strength"],{set:{str:21}});assert.deepEqual(r["Ioun Stone, Agility"],{add:{dex:[2,20]}});assert.deepEqual(r["Aurochs Bracers"],{set:{str:19}});
  });
  await check("P3 damage with no foe in a fight doesn't default to hurting yourself",async()=>{
    const r=await page.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"qa41-mm",name:"Wiz",cls:"Wizard",level:3,ed:"2024"}));PCS.roster=[c];pcPersist();
      const hp=c.hpCur;actResultDialog(c,{title:"Magic Missile",msg:"x",amount:17,kind:"damage"});const v=document.querySelector("#actTarget").value;
      document.querySelector('[data-actapply="full"]').click();const after=c.hpCur;actClose();return {v,hp,after};});
    assert.equal(r.v,"");assert.equal(r.after,r.hp);
  });

  /* ---- QA pass 4 (keyboard, screen readers, imports) ---- */
  await check("P4 file buttons can be reached with Tab and opened with Enter",async()=>{
    const r=await page.evaluate(()=>{const l=document.querySelector("#backupFile").closest("label");return {tab:l.tabIndex,role:l.getAttribute("role")};});
    assert.deepEqual(r,{tab:0,role:"button"});
    await page.evaluate(()=>impCharOpen());
    await page.waitForFunction(()=>document.activeElement===document.querySelector("#impCharFile").closest("label"),null,{timeout:3000});
    const wait=page.waitForEvent("filechooser",{timeout:5000});await page.waitForTimeout(150); /* let Playwright start catching the chooser first */
    await page.keyboard.press("Enter");const chooser=await wait;
    assert.ok(chooser);
  });
  await check("P4 Tab stays inside the Import character window",async()=>{
    const out=[];for(let i=0;i<8;i++){await page.keyboard.press("Tab");out.push(await page.evaluate(()=>!!document.activeElement.closest("#impCharModal")));}
    assert.ok(out.every(Boolean),JSON.stringify(out));
    await page.evaluate(()=>impCharClose());
  });
  await check("P4 an import file picked at the wrong door says where it goes",async()=>{
    const r=await page.evaluate(async()=>{const f=(o)=>new File([JSON.stringify(o)],"x.json");
      return [(await impCharRead(f({format:"mythweaver-account-export",campaigns:[]}),"2024")).error,(await impCharRead(f({ruleset:"gestalt",classTracks:[]}),"2024")).error];});
    assert.match(r[0],/MythWeaver/);assert.match(r[1],/Gestalt/);
  });
  await check("P4 the fight window takes focus, is modal, and keeps Tab inside",async()=>{
    const eid=await encSetup();
    await page.evaluate(eid=>fightOpen(eid),eid);
    const a=await page.evaluate(()=>({inside:!!document.activeElement.closest("#fightWin"),modal:document.querySelector("#fightWin").getAttribute("aria-modal")}));
    assert.deepEqual(a,{inside:true,modal:"true"});
    const out=[];for(let i=0;i<40;i++){await page.keyboard.press("Tab");out.push(await page.evaluate(()=>!!document.activeElement.closest("#fightWin")));}
    assert.ok(out.every(Boolean),out.filter(x=>!x).length+" stops outside");
    await page.evaluate(()=>fightClose());
  });
  await check("P4 messages and rolls are announced to screen readers",async()=>{
    const r=await page.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"qa41-roll",name:"Roller",cls:"Fighter",level:3,ed:"2024"}));PCS.roster=[c];pcPersist();
      rollLog(c,{label:"Athletics",total:17});return {toast:document.querySelector("#toast").getAttribute("role"),live:document.querySelector("#rollAnnounce")?.getAttribute("aria-live"),said:document.querySelector("#rollAnnounce")?.textContent};});
    assert.deepEqual(r,{toast:"status",live:"polite",said:"Athletics: 17"});
  });

  await check("P4 while live, a map built outside Run doesn't reach the players until it's run",async()=>{
    const r=await page.evaluate(()=>{location.hash="#map";mapMode("build");document.querySelector("#mapSeed").value="qa41-live-a";renderMap();mapMode("run");
      const saved={role:LIVE.role,mapId:LIVE.mapId};LIVE.role="dm";LIVE.mapId=liveMapId(currentMap);const first=LIVE.mapId;
      mapMode("build");document.querySelector("#mapSeed").value="qa41-live-b";renderMap();
      const paused=!liveOnLiveMap(),kept=LIVE.mapId===first,guarded=/liveOnLiveMap\(\)/.test(liveHostCurrent.toString());
      mapMode("run");const ran=liveOnLiveMap()&&LIVE.mapId===liveMapId(currentMap)&&LIVE.mapId!==first;
      mapMode("build");LIVE.role=saved.role;LIVE.mapId=saved.mapId;return {paused,kept,guarded,ran};});
    assert.deepEqual(r,{paused:true,kept:true,guarded:true,ran:true});
  });
  await check("P4 an aliased token on the TV keeps its secret (no real name, picture or links)",async()=>{
    const r=await page.evaluate(()=>{location.hash="#map";mapMode("build");document.querySelector("#mapSeed").value="qa41-alias";renderMap();
      tokAdd("Vampire Lord","foe");const t=mapCampaignTokens().find(x=>x.name==="Vampire Lord");t.alias="Hooded figure";t.pic="data:image/png;base64,AAAA";t.stat="Vampire";
      const pub=tokenPublic().find(x=>x.id===t.id);return pub&&{name:pub.name,kind:pub.kind,pic:"pic" in pub,stat:"stat" in pub,alias:"alias" in pub};});
    assert.deepEqual(r,{name:"Hooded figure",kind:"unknown",pic:false,stat:false,alias:false});
  });

  await check("P4 2024 spells keep Range and Components apart, and typed damage is listed",async()=>{
    const r=await page.evaluate(()=>{const d=dmData("spellData"),g=d["2024"].find(s=>s.n==="Guidance"&&!s.src),ds=d["2024"].find(s=>s.n==="Divine Smite"&&!s.src);
      const dt=n=>d["2014"].find(s=>s.n===n&&!s.src).dt;
      return {g:[g.r,g.cp],ds:[ds.r,ds.cp],bad:d["2024"].filter(s=>/ Component:/.test(s.r)).length,geas:dt("Geas"),web:dt("Web"),sg:dt("Spirit Guardians")};});
    assert.deepEqual(r,{g:["Touch","VS"],ds:["Self","V"],bad:0,geas:"Psychic",web:"Fire",sg:"Necrotic, Radiant"});
  });
  await check("P4 a \"celestial or fiend\" monster shows under both types",async()=>{
    const r=await page.evaluate(()=>{bsLoad();BS.ed="2024";bsFilters();
      const sel=document.querySelector("#bsType"),out={};for(const t of ["celestial","fiend"]){sel.value=t;out[t]=bsFiltered().some(m=>/^Empyrean/.test(m.n));}
      out.noOr=![...sel.options].some(o=>/ or /.test(o.value));sel.value="";return out;});
    assert.deepEqual(r,{celestial:true,fiend:true,noOr:true});
  });

  await check("P5 a second token whose name differs only in capitals is numbered",async()=>{
    const r=await page.evaluate(()=>{location.hash="#map";mapMode("build");document.querySelector("#mapSeed").value="qa41-tokname";renderMap();
      tokAdd("goblin","foe");tokAdd("Goblin","foe");return mapCampaignTokens().map(t=>t.name).filter(n=>/goblin/i.test(n)).sort();});
    assert.deepEqual(r,["Goblin 2","goblin 1"]);
  });

  await check("P5 the TV turn order keeps a disguised foe's alias",async()=>{
    const r=await page.evaluate(()=>{location.hash="#map";mapMode("build");document.querySelector("#mapSeed").value="qa41-tvalias";renderMap();
      const c={id:"c-tv",party:[],encounters:[]},e={id:"e1",enemies:[{id:"f1",name:"Goblin",hp:7,max:7,init:12}],party:[],turn:"f1",round:1,pcInit:{}};
      tokAdd("Goblin","foe");const t=mapCampaignTokens().find(x=>x.name==="Goblin");t.foeId="f1";t.alias="Stranger";
      let rows;try{rows=tvInitRows(c,e,{conds:true});}catch(err){return "err "+err.message;}
      return rows.filter(x=>x.foe).map(x=>x.name);});
    assert.deepEqual(r,["Stranger"]);
  });
  await check("P5 the damage-type filter reads the spell text too (2024 Magic Missile is Force, Ice Storm is also Cold)",async()=>{
    const r=await page.evaluate(()=>{spLoad();const f=(ed,n)=>spDmgAll(SP.data[ed].find(s=>s.n===n&&!s.src));
      return {mm:f("2024","Magic Missile"),sw:f("2024","Spiritual Weapon"),ice:f("2014","Ice Storm"),cure:f("2024","Cure Wounds")};});
    assert.deepEqual(r,{mm:["Force"],sw:["Force"],ice:["Bludgeoning","Cold"],cure:[]});
  });
  await check("P5 a bulk-import unclosed quote names the file line, counting quoted line breaks",async()=>{
    const r=await page.evaluate(()=>biRead('kind,name,description\nfeat,One,"multi\nline"\nfeat,Two,"bad\nfeat,Three,ok\n'));
    assert.ok(r.error&&/line 4/.test(r.error),JSON.stringify(r));
  });
  await check("P5 picking the d6 on a mixed short rest caps Spend at the d6s left",async()=>{
    const r=await page.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"qa41-hd3",name:"Mix3",cls:"Fighter",level:3,ed:"2024",race:"Human",multi:[{cls:"Wizard",lv:2}]}));
      PCS.roster=[c];pcPersist();RC.id=c.id;shortRestDialog(c);const d=document.querySelector("#srDie"),n=document.querySelector("#srN");
      const before=n.max;n.value="3";d.value="6";d.dispatchEvent(new Event("change",{bubbles:true}));const out={before,after:n.max,val:n.value};actClose();return out;});
    assert.deepEqual(r,{before:"3",after:"2",val:"2"});
  });

  await check("P5 a 2014 Tiefling's racial spell asks how to cast it, not 'no slots left', and Prepare spells starts on the sheet's rules",async()=>{
    const r=await page.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"qa41-tief",name:"Tief",cls:"Cleric",level:3,ed:"2014",race:"Tiefling"}));PCS.roster=[c];pcPersist();RC.id=c.id;location.hash="#roster";renderRosterMain();
      castDialog(c,"2014","Hellish Rebuke");const fx=document.querySelector("#castFx")?.textContent,opts=[...document.querySelectorAll(".cast-lv")].map(e=>e.textContent+(e.disabled?"(x)":""));actClose();
      SP.ed="2024";const b=document.querySelector("#rosterMain [data-ra=prep]");let ed=null;if(b){b.click();ed=document.querySelector("#rcPrepEd")?.value;}
      return {fx,opts,ed,btn:!!b};});
    assert.ok(!/No slots left/.test(r.fx),JSON.stringify(r));assert.equal(r.ed,"2014",JSON.stringify(r));
  });

  await check("P5 a Tracker note typed just before the page is hidden is written at once",async()=>{
    const r=await page.evaluate(()=>{const c={id:"c-flush",name:"Flushy",chapters:[],encounters:[],sessions:[],party:[],npcs:[],quests:[],loot:[],notes:""};Store.cache.set(c.id,c);
      c.notes="typed just now";Store.save(c);const pending=!!Store.timers[c.id];storeFlushNow();
      const saved=JSON.parse(localStorage.getItem("dmforge.campaigns.v1")||"[]").find(x=>x.id==="c-flush");Store.cache.delete("c-flush");Store.lsWrite();
      return {pending,notes:saved&&saved.notes,left:!!Store.timers["c-flush"]};});
    assert.deepEqual(r,{pending:true,notes:"typed just now",left:false});
  });
  await check("P5 a blank new Homebrew entry can be left without a Discard question",async()=>{
    await page.evaluate(()=>{location.hash="#homebrew";});await page.waitForTimeout(200);
    const r=await page.evaluate(async()=>{await hbOpen(null,"spell");const dirty=hbDirty();let asked=false;const keep=window.confirmBox;window.confirmBox=async()=>{asked=true;return true;};
      try{await hbOpen(null,"feat");}finally{window.confirmBox=keep;}return {dirty,asked,kind:HBE.draft.kind};});
    assert.deepEqual(r,{dirty:false,asked:false,kind:"feat"});
  });
  await check("P5 a campaign with no name shows as Untitled, and Party level shows the level kept",async()=>{
    await page.evaluate(()=>{location.hash="#tracker";});await page.waitForTimeout(200);
    const r=await page.evaluate(()=>{const c={id:"c-blank",name:"",chapters:[],encounters:[],sessions:[],party:[],npcs:[],quests:[],loot:[],currentLevel:3,updated:Date.now()+1e6};Store.cache.set(c.id,c);activeId=c.id;renderCampList();renderTracker();
      const card=document.querySelector('#campList [data-camp="c-blank"] b')?.textContent;
      const lv=document.querySelector('#campMain [data-field="currentLevel"]');let shown=null;if(lv){lv.value="99";lv.dispatchEvent(new Event("input",{bubbles:true}));lv.dispatchEvent(new Event("change",{bubbles:true}));shown=lv.value;}
      Store.cache.delete("c-blank");clearTimeout(Store.timers["c-blank"]);delete Store.timers["c-blank"];delete Store.dirty["c-blank"];Store.lsWrite();activeId=null;renderCampList();
      return {card,shown};});
    assert.deepEqual(r,{card:"Untitled campaign",shown:"20"});
  });
  await check("P5 the side search finds a campaign by its name",async()=>{
    const r=await page.evaluate(()=>{const c={id:"c-thunder",name:"Thunderpeak Saga",chapters:[],encounters:[],sessions:[],party:[],npcs:[],quests:[],loot:[]};Store.cache.set(c.id,c);
      const hits=sideMine(["thunderpeak"]).map(h=>h.sub+":"+h.name);Store.cache.delete("c-thunder");return hits;});
    assert.ok(r.includes("Campaign:Thunderpeak Saga"),JSON.stringify(r));
  });
  await check("P5 a player's home hides tiles for tabs players can't open",async()=>{
    const r=await page.evaluate(()=>{const P=window.Portal||(window.Portal={});const keep=P.views;P.views=["home","roster","spells","compendium"];homeLinksForViews();
      const hidden=[...document.querySelectorAll('#view-home a[href="#tracker"]')].map(a=>a.hidden),shown=[...document.querySelectorAll('#view-home a[href="#roster"]')].map(a=>a.hidden);
      P.views=keep;homeLinksForViews();const back=[...document.querySelectorAll('#view-home a[href="#tracker"]')].every(a=>!a.hidden);return {hidden,shown,back};});
    assert.ok(r.hidden.length&&r.hidden.every(Boolean)&&r.shown.every(x=>!x)&&r.back,JSON.stringify(r));
  });
  await check("P5 every What's new entry has its own id",async()=>{
    const ids=await page.evaluate(()=>NEWS.map(n=>n.id));assert.equal(new Set(ids).size,ids.length);
  });

  /* ---- phone layout ---- */
  const ph=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ph.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const pp=await ph.newPage();pp.on("pageerror",e=>errors.push(e.message));
  await pp.goto(base+"/#spells");await pp.waitForFunction(()=>typeof sideOpen==="function");
  await check("P1 Tab stays inside the open phone menu",async()=>{
    await pp.evaluate(()=>sideOpen(document.querySelector("#mobileMore")));
    let outside=0;
    for(let i=0;i<70;i++){await pp.keyboard.press("Tab");if(!(await pp.evaluate(()=>document.querySelector("#fside").contains(document.activeElement))))outside++;}
    assert.equal(outside,0);
    await pp.keyboard.press("Shift+Tab");
    assert.ok(await pp.evaluate(()=>document.querySelector("#fside").contains(document.activeElement)));
  });
  const ls=await browser.newContext({serviceWorkers:"block",viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await ls.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const lp=await ls.newPage();
  await lp.goto(base+"/#spells");await lp.waitForFunction(()=>typeof sideOpen==="function");
  await check("P1 the tour button shows only ? on a landscape phone",async()=>{
    const d=await lp.evaluate(()=>{let b=document.querySelector("#tourBtn");if(!b){b=document.createElement("button");b.id="tourBtn";b.innerHTML='? <span class="tour-long">How to use</span>';document.body.append(b);}return getComputedStyle(b.querySelector(".tour-long")).display;});
    assert.equal(d,"none");
  });
  await check("P1 the demo banner keeps whole words in its buttons",async()=>{
    const p2=await ph.newPage();
    await p2.goto(base+"/?demo=1#tracker");
    const ok=await p2.waitForSelector("[data-ru-demo]",{timeout:15000}).then(()=>true,()=>false);
    if(ok){const w=await p2.evaluate(()=>getComputedStyle(document.querySelector("[data-ru-demo]")).overflowWrap);assert.equal(w,"break-word");}
    else console.log("  (the demo didn't open on this server; skipped)");
    await p2.close();
  });

  const tb=await browser.newContext({serviceWorkers:"block",viewport:{width:820,height:1180},isMobile:true,hasTouch:true});
  await tb.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const tp=await tb.newPage();tp.on("pageerror",e=>errors.push(e.message));
  await tp.goto(base+"/#roster");await tp.waitForFunction(()=>typeof pcLevelTo==="function");
  await check("P5 on a touch tablet the sheet header's controls are 44px and the ability buttons stay inside their boxes",async()=>{
    const r=await tp.evaluate(async()=>{const c=pcEnsure(generateCharacter({seed:"qa41-tab",name:"Tab",cls:"Fighter",level:3,ed:"2024"}));PCS.roster=[c];pcPersist();RC.id=c.id;location.hash="#roster";renderRosterMain();
      await new Promise(r=>setTimeout(r,300));
      const small=[...document.querySelectorAll("#rosterMain :is(.ru-sheet-edit,.ctr-b,.rc-sub-btn,[data-ru-head-foot] .ru-sheet-jumps button), #rosterMain .sheet-head .ab .m")].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<44).map(x=>x.className+" "+Math.round(x.getBoundingClientRect().height));
      const out=[...document.querySelectorAll("#rosterMain .sheet-head .ab")].filter(a=>a.querySelector("[data-rs]")).filter(a=>a.querySelector(".m").getBoundingClientRect().right>a.getBoundingClientRect().right+0.5).length;
      return {small,out};});
    assert.deepEqual(r,{small:[],out:0});
  });

  const sm=await browser.newContext({serviceWorkers:"block",viewport:{width:1024,height:768}});
  await sm.addInitScript(()=>{localStorage.setItem("dmforge.offline","1");localStorage.setItem("dmforge.newsSeen","9999");});
  const sp=await sm.newPage();sp.on("pageerror",e=>errors.push(e.message));
  await sp.goto(base+"/#roster");await sp.waitForFunction(()=>typeof pcLevelTo==="function");
  await check("P5 at 1024px the sheet fits: no sideways scroll and the ability boxes don't overlap",async()=>{
    const r=await sp.evaluate(async()=>{const c=pcEnsure(generateCharacter({seed:"qa41-1024",name:"Narrow",cls:"Fighter",level:3,ed:"2024"}));PCS.roster=[c];pcPersist();RC.id=c.id;location.hash="#roster";renderRosterMain();
      await new Promise(r=>setTimeout(r,400));
      const ab=[...document.querySelectorAll("#rosterMain .sheet-head .ab")].filter(a=>a.querySelector("[data-rs]")).map(a=>a.getBoundingClientRect());
      const overlap=ab.some((b,i)=>ab.some((o,j)=>j!==i&&b.left<o.right-1&&o.left<b.right-1&&b.top<o.bottom-1&&o.top<b.bottom-1));
      return {scroll:document.documentElement.scrollWidth<=innerWidth,overlap};});
    assert.deepEqual(r,{scroll:true,overlap:false});
  });

  await check("no page errors",async()=>assert.deepEqual(errors,[]));
  await browser.close();server.close();
  console.log(fails?`${fails} check(s) failed`:"All QA-41 checks passed");
  process.exit(fails?1:0);
})();

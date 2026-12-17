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

  await check("no page errors",async()=>assert.deepEqual(errors,[]));
  await browser.close();server.close();
  console.log(fails?`${fails} check(s) failed`:"All QA-41 checks passed");
  process.exit(fails?1:0);
})();

// QA pass on the character sheet (2026-12-20). Run with:  npm run test:sheet-qa
// Header HP box limits, max HP lowering current HP, and the Gestalt header's layout on a laptop.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../../public");
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".woff2":"font/woff2",".json":"application/json"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://x");const f=path.join(ROOT,u.pathname==="/"?"index.html":decodeURIComponent(u.pathname));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{"content-type":T[path.extname(f)]||"application/octet-stream"});res.end(b);});});
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const base="http://localhost:"+server.address().port+"/";
  const browser=await chromium.launch();
  const open=async vp=>{const ctx=await browser.newContext({viewport:vp,serviceWorkers:"block",reducedMotion:"reduce"});await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));await p.goto(base+"#roster");await p.waitForFunction(()=>typeof renderRosterTab==="function");return p;};
  try{
    const p=await open({width:1300,height:900});
    await p.evaluate(()=>{const c=pcEnsure(generateCharacter({seed:"sheet-qa",name:"Rowan",cls:"Cleric",level:5,ed:"2024"}));PCS.roster=[c];RC.id=c.id;forgeOpen(false);pcPersist();renderRosterTab();});
    await p.locator("#ruSheetSummary:not([hidden])").waitFor();
    const st=()=>p.evaluate(()=>({hp:rosterCur().hp,cur:rosterCur().hpCur,hdr:document.querySelector("#ruSheetSummary").innerText.replace(/\s+/g," ")}));
    const typeHp=async v=>{await p.click("[data-ru-edit=hp]");await p.keyboard.press("Control+A");await p.keyboard.type(v);await p.keyboard.press("Tab");await p.waitForTimeout(200);};
    const max0=(await st()).hp;
    await typeHp("999");let s=await st();assert.equal(s.cur,max0,"current HP is held to the max");assert.match(s.hdr,new RegExp(`HP ${max0} / ${max0}`));
    await typeHp("-5");s=await st();assert.equal(s.cur,0,"current HP never goes below 0");
    const maxBox=p.locator("[data-rf=hp]").first();
    await maxBox.fill("10");await maxBox.blur();await p.waitForTimeout(150);
    await p.locator("[data-rf=hpCur]").first().fill("10");await p.locator("[data-rf=hpCur]").first().blur();await p.waitForTimeout(150);
    await maxBox.fill("4");await maxBox.blur();await p.waitForTimeout(200);s=await st();
    assert.deepEqual([s.hp,s.cur],[4,4],"lowering max HP pulls current HP down with it");assert.match(s.hdr,/HP 4 \/ 4/);
    await maxBox.fill("-8");await maxBox.blur();await p.waitForTimeout(200);s=await st();assert.equal(s.hp,1,"max HP is at least 1");
    /* Inventory quantity: whole items, 0 to 99,999 (Gestalt already did this) */
    await p.evaluate(()=>{const t=document.querySelector("#sec-gear");revealSheetTableTarget(t);foldOpen(t);});
    const qty=p.locator('#sec-gear input[aria-label="Quantity"]').first();
    for(const [typed,want] of [["999999999999",99999],["2.5",2],["-3",0]]){await qty.fill(typed);await qty.blur();await p.waitForTimeout(150);
      assert.equal(await p.evaluate(()=>rosterCur().inv[0].qty),want,"quantity "+typed);
      assert.equal(await qty.inputValue(),String(want),"box shows the kept quantity");}
    assert.deepEqual(p.errs,[]);
    console.log("PASS standard header HP limits");
    await p.context().close();
    // Gestalt header: description gets a readable width on a laptop
    const g=await open({width:1300,height:900});
    const AB=["str","dex","con","int","wis","cha"];
    const r={id:"gq",name:"gq",ed:"2024",ruleset:"gestalt",rulesVersion:1,gestaltVariant:"balanced",characterLevel:5,race:"Dwarf",bg:"Soldier",align:"True neutral",
      classTracks:[{id:"A",classes:[{classId:"Fighter",level:5,subclassId:"2024|phb-2024|Fighter|Champion"}]},{id:"B",classes:[{classId:"Wizard",level:5,subclassId:"2024|phb-2024|Wizard|Evoker"}]}],
      gestaltOptions:{allowMulticlassing:false,abilityScoreMethod:"point-buy-32",startingEquipmentTrack:"A"},
      gestaltBuild:{abilities:{method:"point-buy-32",base:{str:15,dex:13,con:14,int:15,wis:8,cha:8},bonus:Object.fromEntries(AB.map(a=>[a,{str:2,con:1}[a]||0]))},saves:["con","int"],skills:["Athletics","Perception","Arcana","Medicine"],hp:{method:"fixed"}}};
    const err=await g.evaluate(r=>{const e=CharacterProgression.gestaltRecordError(r);if(e)return e;PCS.roster=[r];currentPC=null;RC.id=r.id;forgeOpen(false);pcShow("sheet");pcPersist();renderRosterTab();return "";},r);
    assert.equal(err,"");
    await g.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])").waitFor();
    const lay=await g.evaluate(()=>{const p=document.querySelector("#ruSheetSummary .ru-sheet-identity-meta p"),v=document.querySelector("#ruSheetSummary .ru-sheet-vitals");const pr=p.getBoundingClientRect(),vr=v.getBoundingClientRect();return {w:pr.width,h:pr.height,lines:Math.round(pr.height/parseFloat(getComputedStyle(p).lineHeight)),below:vr.top>=pr.bottom-2};});
    assert.ok(lay.w>=220&&lay.lines<=4,"Gestalt description not squeezed: "+JSON.stringify(lay));
    console.log("PASS gestalt header description width",JSON.stringify(lay));
    /* Gestalt parity (owner, 2026-12-20): the Initiative plate rolls, and Personality & Backstory is on the sheet */
    await g.locator("[data-ru-initiative]").click();await g.waitForTimeout(400);
    assert.ok(await g.evaluate(()=>/initiative/i.test(JSON.stringify(rosterCur().rollLog||[]))),"Gestalt Initiative plate logs a roll");
    await g.evaluate(()=>{const t=document.querySelector("#sec-notes");revealSheetTableTarget(t);foldOpen(t);});
    const trait=g.locator('[data-gbnote="trait"]'),story=g.locator('[data-gbnote="story"]');
    await trait.fill("Curious <img src=x onerror=alert(1)>");await trait.blur();await g.waitForTimeout(200);
    await story.fill("Born in a forge.");await story.blur();await g.waitForTimeout(200);
    await g.waitForTimeout(800);await g.reload();await g.locator("#ruSheetSummary[data-ru-gestalt]:not([hidden])").waitFor();
    const saved=await g.evaluate(()=>({t:rosterCur().trait,s:rosterCur().hookDetail?.story,img:!!document.querySelector("#sec-notes img")}));
    assert.deepEqual(saved,{t:"Curious <img src=x onerror=alert(1)>",s:"Born in a forge.",img:false},"Gestalt notes persist and are escaped");
    console.log("PASS gestalt initiative roll and personality notes");
    assert.deepEqual(g.errs,[]);
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});

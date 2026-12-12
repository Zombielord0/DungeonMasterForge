/* Run on the built local preview. No sign-in or image-storage writes are needed. */
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../../public");
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",webp:"image/webp",svg:"image/svg+xml",png:"image/png",woff2:"font/woff2"};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost"),f=path.resolve(root,"."+url.pathname+(url.pathname==="/"?"index.html":""));
  if(!f.startsWith(root+path.sep)){res.writeHead(404).end();return;}
  fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{"content-type":types[f.split(".").at(-1)]||"application/octet-stream"}).end(d));
});
(async()=>{
  await new Promise(r=>server.listen(0,r));
  let browser;
  try{
    browser=await chromium.launch();
    const url="http://localhost:"+server.address().port+"/";
    const ctx=await browser.newContext({viewport:{width:1400,height:900},serviceWorkers:"block"});
    await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
    const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
    await p.goto(url+"#roster");
    await p.waitForFunction(()=>typeof defaultPortraitKey==="function"&&document.querySelector("#view-roster.active"));
    const audit=await p.evaluate(async()=>{
      if(typeof dmLoadExtraOptions==="function")await dmLoadExtraOptions();
      const races=Object.entries(PC_RACES).flatMap(([ed])=>raceList(ed).map(race=>({race,ed})));
      const missing=races.filter(r=>!defaultPortraitKey({...r,gender:"male"})||!defaultPortraitKey({...r,gender:"female"})).map(r=>r.ed+":"+r.race);
      const keys=(races.flatMap(r=>["male","female"].map(gender=>defaultPortraitKey({...r,gender})))).filter(Boolean);
      return {missing,keys:[...new Set(keys)].length,
        sexWins:defaultPortraitKey({name:"Alex",race:"Elf",sex:"F",gender:"male"}),
        neutral:defaultPortraitKey({name:"Maeve",race:"Elf",sex:"nonbinary",gender:"female"}),
        noGuess:defaultPortraitKey({name:"Lucy",race:"Elf"}),
        unrecognized:defaultPortraitKey({race:"Unknown homebrew",gender:"male"})};
    });
    if(!process.env.PORTRAIT_PARTIAL_BUILD)assert.deepEqual(audit.missing,[]);
    assert.equal(audit.sexWins,"elf-female");assert.equal(audit.neutral,"");assert.equal(audit.noGuess,"");assert.equal(audit.unrecognized,"");
    console.log("PASS species/sex matrix:",audit.keys,"distinct portraits;",audit.missing.length,"uncovered playable rows");
    const c=await p.evaluate(()=>{
      const c=pcEnsure(generateCharacter({ed:"2024",name:"Rowan",gender:"female",race:"Dragonborn",cls:"Fighter",level:1,seed:"portrait-audit"}));
      PCS.roster.push(c);RC.id=c.id;forgeOpen(false);pcShow("sheet");pcPersist();renderRosterTab();return c.id;
    });
    await p.waitForFunction(()=>[...document.querySelectorAll("[data-ru-portrait] [data-species-portrait]")].some(el=>el.dataset.speciesPortrait==="dragonborn-female"));
    assert.equal(await p.evaluate(id=>Object.hasOwn(PCS.roster.find(c=>c.id===id),"portrait"),c),false);
    const painted=await p.locator("[data-ru-portrait] [data-species-portrait]").first().evaluate(async el=>{
      const src=getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
      const im=new Image();im.src=src;await im.decode();return [src,im.naturalWidth,im.naturalHeight];
    });
    assert.match(painted[0],/ru-portrait-dragonborn-female\.[a-f0-9]+\.webp/);
    assert.equal(painted[1],320);assert.equal(painted[2],320);
    await p.setViewportSize({width:390,height:844});
    await p.waitForSelector(".mobile-sheet-quick [data-species-portrait='dragonborn-female']");
    await p.evaluate(id=>{PCS.roster.find(c=>c.id===id).sex="male";renderRosterTab();},c);
    await p.waitForSelector(".mobile-sheet-quick [data-species-portrait='dragonborn-male']");
    await p.setViewportSize({width:1400,height:900});
    await p.waitForSelector("[data-ru-portrait] .ru-portrait-trigger");
    await p.locator("[data-ru-portrait] .ru-portrait-trigger:visible").first().click();
    const dialog=p.locator("dialog.ru-portrait-dialog[open]");
    const upload=await p.evaluate(()=>{
      const cv=document.createElement("canvas");cv.width=80;cv.height=100;const g=cv.getContext("2d");g.fillStyle="#5cd0a0";g.fillRect(0,0,80,100);return cv.toDataURL().split(",")[1];
    });
    await dialog.locator("input[type=file]").setInputFiles({name:"actual-portrait.png",mimeType:"image/png",buffer:Buffer.from(upload,"base64")});
    await p.waitForFunction(id=>typeof PCS.roster.find(c=>c.id===id)?.portrait==="string",c);
    await p.waitForSelector("[data-ru-portrait] img.ru-character-portrait-img");
    const gestalt=await p.evaluate(()=>{
      const id="portrait-gestalt";
      const g={id, name:"Aster", ed:"2024", gender:"female", race:"Goliath",bg:"Soldier",align:"Neutral",
        ruleset:"gestalt",rulesVersion:1,gestaltVariant:"balanced",characterLevel:1,
        classTracks:[{id:"A",classes:[{classId:"Fighter",level:1}]},{id:"B",classes:[{classId:"Wizard",level:1}]}],
        gestaltOptions:{allowMulticlassing:false,abilityScoreMethod:"point-buy-32",startingEquipmentTrack:"A"},
        gestaltBuild:{abilities:{method:"point-buy-32",base:{str:14,dex:13,con:14,int:14,wis:10,cha:8},bonus:{str:2,dex:0,con:0,int:1,wis:0,cha:0}},saves:["str","con"],skills:["Athletics","Arcana"],hp:{method:"fixed"}}};
      const error=CharacterProgression.gestaltRecordError(g);
      if(error)return error;
      PCS.roster.push(g); RC.id=id; forgeOpen(false); pcShow("sheet"); renderRosterTab();
      return "";
    });
    assert.equal(gestalt,"");
    await p.waitForFunction(()=>[...document.querySelectorAll("[data-ru-portrait] [data-species-portrait]")].some(el=>el.dataset.speciesPortrait==="goliath-female"));
    await p.locator("#ruRosterBack:visible").click();
    await p.waitForSelector("#ruRosterGallery [data-ru-character='portrait-gestalt'] [data-species-portrait='goliath-female']");
    assert.deepEqual(errors,[]);
    console.log("PASS painted default updates by sex on the phone; uploaded art takes priority and fallback never becomes saved art");
  }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

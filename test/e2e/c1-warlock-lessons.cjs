// Revised Warlock: Lessons grants distinct source-owned Origin feats.
// Build first; then run node test/e2e/c1-warlock-lessons.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local/");
  const file = path.join(root, u.pathname === "/" ? "index.html" : u.pathname);
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  try { res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" }).end(await fs.readFile(file)); }
  catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try{
    browser=await chromium.launch();
    const ctx=await browser.newContext({viewport:{width:1400,height:1000},serviceWorkers:"block"});
    await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
    const p=await ctx.newPage(),errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await p.waitForFunction(()=>typeof renderRosterTab==="function");
    const seed=opts=>p.evaluate(({ed="2024",level=2,chosen=[],manual=[],multi,cls="Warlock"})=>{
      const c=pcEnsure(generateCharacter({ed,cls,level,multi,subclass:"none",seed:"C1-warlock-lessons",race:"Human",bg:"Sage",bonusFeats:manual}));
      c.id="c1-warlock-lessons";c.name="C1 Lessons test";
      c.choices={"Eldritch Invocations":chosen};
      syncGrantedSpells(c);pcRecompute(c);
      PCS.roster=[c];currentPC=null;RC.id=c.id;pcPersist();renderRosterTab();
    },opts);
    const get=()=>p.evaluate(()=>{const c=rosterCur();return {
      feats:activeCharacterFeats(c),lessons:warlockLessonFeats(c),options:invocationOptions(c).map(([id])=>id),
      luck:pcResources(c).find(x=>x.key==="luckfeat")?.max||0,
      scope:repeatFeatEntries(c,"Magic Initiate").map(g=>g.id),
      spells:c.prepared.filter(x=>x.sources?.some(y=>y.name==="Magic Initiate"&&y.feature?.endsWith("warlock-lesson-mi"))).map(x=>x.n)
    }});
    const picker=p.locator('[data-choice="Eldritch Invocations"]');
    const remove=name=>p.locator(`[data-choicerm="Eldritch Invocations|lessons:${name}"]`).click();
    await seed({});
    assert((await get()).options.includes("lessons:Lucky"),"revised level 2 can take an owned Lesson");
    await picker.selectOption("lessons:Lucky");
    assert((await get()).luck>0,"the owned feat supplies Luck Points");
    assert(await p.evaluate(()=>featTakenNames(rosterCur(),4).has("Lucky")),"advancement also recognizes a Lesson-owned feat");
    assert.equal(await picker.locator('option[value="lessons:Lucky"]').count(),0,"same Lesson cannot be chosen twice");
    await picker.selectOption("lessons:Magic Initiate");
    const select=(part,value)=>p.locator(`[data-choice="Repeat feat:warlock-lesson-mi:${part}"]`).selectOption(value);
    assert.deepEqual((await get()).lessons,["Lucky","Magic Initiate"]);
    assert.deepEqual((await get()).scope,["warlock-lesson-mi"]);
    await select("list","Cleric");await select("ability","cha");await select("one","Cure Wounds");
    assert((await get()).spells.includes("Cure Wounds"));
    await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
    assert.deepEqual((await get()).lessons,["Lucky","Magic Initiate"]);
    await remove("Magic Initiate");
    assert(!(await get()).spells.includes("Cure Wounds"));
    assert.deepEqual((await get()).scope,[]);
    assert((await get()).luck>0,"removing one lesson does not remove another");
    await picker.selectOption("lessons:Magic Initiate");
    assert(!(await get()).spells.includes("Cure Wounds"),"explicit removal drops old invocation-owned spell choices");
    await remove("Lucky");assert.equal((await get()).luck,0);
    await picker.selectOption("lessons:Skilled");
    const skilled=p.locator('[data-choice="Repeat feat:warlock-lesson-skilled:skilled"]');
    const chosenSkill=await skilled.locator('option:not([value=""])').filter({hasText:/^(Athletics|Acrobatics|Sleight of Hand)$/}).first().getAttribute("value");
    await skilled.selectOption(chosenSkill);
    assert(await p.evaluate(name=>rosterCur().skills.find(x=>x.s===name)?.p,chosenSkill));
    await remove("Skilled");
    assert(!await p.evaluate(name=>rosterCur().skills.find(x=>x.s===name)?.p,chosenSkill));
    console.log("PASS distinct Lessons repeat, keep separate resources and choices, survive reload, and clean up on removal");

    for(const opts of [{ed:"2014",level:8},{level:1},{cls:"Fighter",level:5,multi:[{cls:"Warlock",lv:1,subclass:"none"}]}]){
      await seed({...opts,chosen:["lessons:Lucky"]});
      assert.equal((await get()).luck,0);assert(!(await get()).options.some(x=>x.startsWith("lessons:")));
    }
    await seed({chosen:["lessons","mask","misty","lessons:Lucky"],manual:[{n:"Crafter",l:1}]});
    const old=await get();
    assert(old.options.includes("lessons")&&old.feats.includes("Crafter"));
    assert.equal(old.luck,0,"an old manual record still consumes a slot and a fourth selection cannot grant a feat");
    assert(!old.options.includes("lessons:Crafter"),"nonrepeatable independent feat already owned");
    console.log("PASS edition/owning-level/slot gates and independent old feat ownership");
    await seed({cls:"Fighter",level:5,multi:[{cls:"Warlock",lv:2,subclass:"none"}]});
    const stats=()=>p.evaluate(()=>{const c=rosterCur();return {hp:c.hp,cur:c.hpCur,init:c.init,prof:c.prof,level:totalLv(c),ready:!!c.alertSwapReady};});
    const base=await stats();
    await p.evaluate(()=>{const c=rosterCur();c.hpCur=c.hp-4;pcPersist();});
    await picker.selectOption("lessons:Alert");
    assert.equal((await stats()).init,base.init+base.prof);
    assert.equal((await stats()).level,7);
    await p.locator('#ruSheetSummary [data-ru-initiative]').click();
    assert.equal((await stats()).ready,true);
    await picker.selectOption("lessons:Tough");
    let st=await stats();assert.deepEqual([st.hp,st.cur],[base.hp+14,base.hp-4]);
    await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
    st=await stats();assert.deepEqual([st.hp,st.cur,st.init],[base.hp+14,base.hp-4,base.init+base.prof]);
    const compared=await p.evaluate(()=>{
      const c=rosterCur(),manual=pcFileRead(pcFileMake(c)).c,base={...c,choices:{}};
      pcEnsure(manual);pcRecompute(manual);pcEnsure(manual);
      const projectWith=lvBuild(c,6,{}),projectWithout=lvBuild(base,6,{});
      pcLevelTo(manual,6);
      return {project:[projectWith.hp-projectWithout.hp,projectWith.init-projectWithout.init],
        rebuilt:[manual.hp-projectWithout.hp,manual.hpCur,manual.hp,manual.init-projectWithout.init]};
    });
    assert.deepEqual(compared.project,[16,base.prof]);
    assert.deepEqual(compared.rebuilt,[16,compared.rebuilt[2],compared.rebuilt[2],base.prof]);
    await remove("Alert");
    assert.equal((await stats()).ready,false);
    assert.equal((await stats()).init,base.init);
    await remove("Tough");
    st=await stats();assert.deepEqual([st.hp,st.cur],[base.hp,base.hp-4]);
    await seed({level:2,manual:[{n:"Alert",l:1},{n:"Tough",l:1}],chosen:["lessons:Alert","lessons:Tough"]});
    assert.deepEqual((await get()).lessons,[]);
    assert(!(await get()).options.some(x=>x==="lessons:Alert"||x==="lessons:Tough"));
    console.log("PASS Alert initiative and swap readiness, Tough maximum HP, multiclass rebuild, native import, reload and non-stacking");

    assert.deepEqual(errors,[]);
  }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

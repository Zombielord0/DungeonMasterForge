/* Focused C1 standard-character Artificer checks, using the built Forge. Run after npm run build.
   Legacy/revised app contract: docs/features/recovered-content.md.
   Revised publisher overview: https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of
   Logical item ownership is checked below. Cross-sheet transfer and holder Concentration are tabletop, not automated here. */
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "../../public");
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      if (types[path.extname(file)]) res.setHeader("Content-Type", types[path.extname(file)]);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport:{width:1440,height:1000} });
    // Keep the real confirmation and save assertions; allow a loaded browser time to act on them.
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("dmforge.offline", "1"));
    await page.goto(`http://127.0.0.1:${server.address().port}/#roster`, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => typeof artificerStoreOptions === "function" && typeof rosterCur === "function");

    // Show each printing through the actual character Forge edition/class controls.
    await page.locator("#forgeBox > summary").click();
    const dialog = page.locator("#characterReference");
    for (const [ed,lvl2,lvl6,wrong] of [
      ["2014",/Infuse Item/,/Tool Expertise/,/Replicate Magic Item|Magic Item Tinker/],
      ["2024",/Replicate Magic Item/,/Magic Item Tinker/,/Infuse Item|Tool Expertise/],
    ]) {
      await page.locator(`label:has(input[name="pcEd"][value="${ed}"])`).click();
      await page.selectOption("#pcClass","Fighter");
      if (await dialog.isVisible()) await dialog.getByRole("button",{name:"Close",exact:true}).click();
      await page.selectOption("#pcClass","Artificer");
      await dialog.waitFor();
      const rows = dialog.locator("tbody tr");
      assert.equal(await rows.count(),20);
      assert.match(await rows.nth(1).innerText(),lvl2);
      assert.match(await rows.nth(5).innerText(),lvl6);
      assert.doesNotMatch(await rows.nth(1).innerText(),wrong);
      assert.doesNotMatch(await rows.nth(5).innerText(),wrong);
      await dialog.getByRole("button",{name:"Close",exact:true}).click();
    }
    console.log("PASS Forge selectable Artificer 2014/2024 progression and distinct level 2/6 choices");

    const storage = await page.evaluate(() => {
      const make=(ed,level,seed)=>pcEnsure(generateCharacter({seed,ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const summary=[];
      for(const ed of ["2014","2024"]){
        const c=make(ed,11,"C1-STORED"+ed); c.used={}; c.kitMoved=true;
        const dagger=eqGear(ed,"Dagger");
        c.inv=[{id:"holder-tools",n:"Tinker's Tools",qty:1},{id:"holder-dagger",n:dagger.n,ref:dagger.id,qty:1},
          {id:"stack-tools",n:"Tinker's Tools",qty:2},{id:"ordinary",n:"Unremarkable Pebble",qty:1}];
        const key="Spell-Storing Item Object";
        c.choices={[key]:["stack-tools"]};
        const badItem=artificerStore(c,"Cure Wounds"), invalidUnspent=!c.artificerStored&&!c.used.artificerStoreSetup;
        c.choices[key]=["holder-tools"];
        const badSpell=artificerStore(c,"Shield");
        const setup=actRun(c,"Store spell in item","Cure Wounds"), setupUsed=c.used.artificerStoreSetup;
        const chargeMax=pcResources(c).find(x=>x.key==="artificerStored").max;
        const cast=actRun(c,"Spell-Storing Item","use"), afterFirst=c.used.artificerStored;
        const second=actRun(c,"Spell-Storing Item","use"), afterSecond=c.used.artificerStored;
        const ordinarySlots=Object.keys(c.used).filter(x=>/^slot|^pact$/.test(x));
        pcRest(c,"short");const short=[c.used.artificerStoreSetup,c.used.artificerStored];
        pcRest(c,"long");const long=[+c.used.artificerStoreSetup||0,c.used.artificerStored];
        c.choices[key]=["holder-dagger"];
        const replacement=actRun(c,"Store spell in item","Cure Wounds"), chargeReset=c.used.artificerStored, newId=c.artificerStored?.iid;
        const fullReload=pcEnsure(JSON.parse(JSON.stringify(c))), persisted=artificerStoredSpell(fullReload)?.item.id;
        fullReload.inv=fullReload.inv.filter(i=>i.id!==newId);
        const lost=artificerStoredSpell(fullReload)===null&&!pcResources(fullReload).some(x=>x.key==="artificerStored");
        c.used.artificerStored=chargeMax;
        const exhausted=actRun(c,"Spell-Storing Item","use"), exhaustedUsed=c.used.artificerStored;
        const belowLevel=make(ed,10,"C1-LOW-LEVEL"+ed);
        belowLevel.inv=[{id:"holder-dagger",n:dagger.n,ref:dagger.id,qty:1}];
        belowLevel.artificerStored=JSON.parse(JSON.stringify(c.artificerStored));
        const wrongPrinting=JSON.parse(JSON.stringify(c));
        wrongPrinting.artificerStored.ed=ed==="2014"?"2024":"2014";
        summary.push({ed,badItem,invalidUnspent,badSpell,setup,setupUsed,chargeMax,expected:Math.max(2,2*c.mods.int),
          cast,second,afterFirst,afterSecond,ordinarySlots,short,long,replacement,chargeReset,newId,persisted,lost,exhausted,exhaustedUsed,
          belowLevelBlocked:artificerStoredSpell(belowLevel)===null,
          wrongPrintingBlocked:artificerStoredSpell(wrongPrinting)===null,
          objects:artificerStoreItemOptions(c).map(([id])=>id)});
      }
      const fake=(l,t="Action",m="",extra={})=>({l,c:["Artificer"],t,m,...extra});
      return {summary, rules:[
        artificerStoreSpellEligible("2014",11,fake(2,"1 action","consumed")),
        artificerStoreSpellEligible("2014",11,fake(3)),
        artificerStoreSpellEligible("2024",11,fake(3)),
        artificerStoreSpellEligible("2024",11,fake(3,"Action","consumed")),
        artificerStoreSpellEligible("2024",11,fake(3,"Bonus action")),
        artificerStoreSpellEligible("2024",11,fake(3,"Action","",{referenceOnly:true})),
        artificerStoreSpellEligible("2024",11,fake(3,"Action","",{ed:"2014"})),
        artificerStoreSpellEligible("2024",10,fake(1)),
      ]};
    });
    assert.deepEqual(storage.rules,[true,false,true,false,false,false,false,false]);
    for (const a of storage.summary) {
      assert.match(a.badItem,/qualifying inventory object/i); assert.ok(a.invalidUnspent);
      assert.match(a.badSpell,/eligible Artificer spell/i);
      assert.match(a.setup,/^Stored Cure Wounds/); assert.equal(a.setupUsed,1);
      assert.equal(a.chargeMax,a.expected); assert.equal(a.afterFirst,1);
      assert.match(a.cast,/Cure Wounds.*holder maintains Concentration/i);
      assert.deepEqual(a.ordinarySlots,[]);
      if(a.ed==="2024") assert.match(a.second,/No eligible/i);
      else assert.match(a.second,/Cure Wounds/);
      const used=a.ed==="2024"?1:2;
      assert.equal(a.afterSecond,used);
      assert.deepEqual(a.short,[1,used]); assert.deepEqual(a.long,[0,used]);
      assert.match(a.replacement,/^Stored/);
      assert.deepEqual([a.chargeReset,a.newId,a.persisted,a.lost,a.belowLevelBlocked,a.wrongPrintingBlocked],[0,"holder-dagger","holder-dagger",true,true,true]);
      assert.match(a.exhausted,/not enough/i); assert.equal(a.exhaustedUsed,a.chargeMax);
      assert.deepEqual(a.objects,["holder-tools","holder-dagger"]);
    }
    console.log("PASS stored spell eligibility, invalid non-spend, holder instructions, revised timing, charge/rest and saved item replacement");

    const lifecycle = await page.evaluate(() => {
      const make=(ed,level,seed)=>pcEnsure(generateCharacter({seed,ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const old=make("2014",10,"C1-LEGACY"),foreignOld=make("2014",10,"C1-LEGACY-OTHER");
      const item=(id,name)=>{const ref=eqGear("2014",name);return {id,ref:ref.id,n:ref.n,qty:1,eq:true};};
      old.used={}; old.kitMoved=true; old.inv=[item("own-dagger","Dagger"),item("own-pack","Backpack")];
      const bag=artificerLegacyInfusionOptions(old).find(x=>x[1]==="Replicate Magic Item · Bag of Holding")[0];
      old.choices={"Infuse Item":["Enhanced Weapon",bag]};
      const apply=(name,id)=>actRun(old,"Apply Infusion",JSON.stringify([name,id]));
      const weapon=apply("Enhanced Weapon","own-dagger"), pack=apply(bag,"own-pack"), rejected=apply("Enhanced Weapon","own-dagger");
      const replica=old.inv[1];
      foreignOld.inv=[JSON.parse(JSON.stringify(old.inv[0]))];foreignOld.choices={"Infuse Item":["Enhanced Weapon"]};
      const foreign=foreignOld.inv[0], foreignEnd=artificerEndInfusion(foreignOld,foreign), foreignDeath=artificerRecordDeath(foreignOld);
      const ownerBonus=artificerInfusionBonus(old,old.inv[0],"weapon"), beforeDeath=old.inv.map(i=>i.artificerInfusion.owner===old.id);
      const original=replica.artificerInfusion.original.ref;
      old.mods.int=2;const legacyStarted=artificerRecordDeath(old), first=artificerAdvanceDeathExpiry(old);
      const survived=replica.n;const second=artificerAdvanceDeathExpiry(old), restored=[replica.n,replica.ref,!!replica.artificerInfusion];

      const revised=make("2024",11,"C1-REVISED"),other=make("2024",11,"C1-REVISED-OTHER");
      revised.used={}; revised.inv=[]; revised.kitMoved=true;
      const opts=artificerPlanOptions(revised);
      const [wand]=opts.find(([,label])=>label.startsWith("Wand of Magic Missiles ("));
      const [bagNow]=opts.find(([,label])=>label.startsWith("Bag of Holding ("));
      const [ring]=opts.find(([,label])=>label.startsWith("Ring of Jumping ("));
      revised.choices={"Replicate Magic Item":[wand,bagNow,ring]};
      const create=actRun(revised,"Replicate Magic Item",wand), duplicate=actRun(revised,"Replicate Magic Item",wand);
      actRun(revised,"Replicate Magic Item",bagNow);
      const own=artificerReplicas(revised).find(i=>i.ref===wand), keep=artificerReplicas(revised).find(i=>i.ref===bagNow);
      const foreignItem={...JSON.parse(JSON.stringify(own)),id:"foreign-replica"}; foreignItem.artificerOrigin.owner=other.id;
      const badRef={...JSON.parse(JSON.stringify(own)),id:"wrong-printing",ref:bagNow};
      const badQty={...JSON.parse(JSON.stringify(own)),id:"stacked-origin",qty:2};
      const ordinary={id:"permanent-twin",n:own.n,ref:wand,qty:1};
      revised.inv.push(foreignItem,badRef,badQty,ordinary);
      const valid=artificerReplicas(revised).map(i=>i.id), badDrain=actRun(revised,"Drain Magic Item",foreignItem.id);
      const badTransmute=actRun(revised,"Transmute Magic Item",JSON.stringify([foreignItem.id,ring]));
      const badCharge=actRun(revised,"Charge Magic Item",JSON.stringify([foreignItem.id,"slot1"]));
      const invalidUnspent=!revised.used.replicateDrain&&!revised.used.replicateTransmute&&!revised.used.slot1;
      revised.choices["Spell-Storing Item Object"]=[own.id];
      const stored=artificerStore(revised,"Cure Wounds");
      const drain=actRun(revised,"Drain Magic Item",own.id), temporary=temporarySlotCount(revised,2);
      const clearedOwned=!revised.artificerStored&&!revised.inv.some(i=>i.id===own.id);
      const remaining=[keep.id,foreignItem.id,badRef.id,badQty.id,ordinary.id].every(id=>revised.inv.some(i=>i.id===id));
      revised.mods.int=0; // the daily allowance still has a minimum of one
      const tinker=artificerTinkerOptions(revised).find(([,label])=>label==="Rope");
      const invalidTinker=actRun(revised,"Tinker's Magic","not-a-catalog-printing");
      const tinkerBefore=revised.used.tinkersMagic||0;
      const tinkerUsed=actRun(revised,"Tinker's Magic",tinker[0]);
      const tinkered=revised.inv.find(i=>i.artificerOrigin?.kind==="tinker");
      pcRest(revised,"short");const shortKeeps=revised.inv.some(i=>i.id===tinkered.id)&&temporarySlotCount(revised,2)===1;
      const tinkerRemaining=()=>resLeft(revised,pcResources(revised).find(r=>r.key==="tinkersMagic"));
      const tinkerExhausted=tinkerRemaining();
      const tinkerDenied=actRun(revised,"Tinker's Magic",tinker[0]);
      pcRest(revised,"long");const restClears=!revised.inv.some(i=>i.id===tinkered.id)&&temporarySlotCount(revised,2)===0;
      const tinkerRestored=tinkerRemaining();
      const restPreservesTwin=revised.inv.some(i=>i.id===ordinary.id)&&revised.inv.some(i=>i.id===keep.id);
      return {weapon,pack,rejected,foreignEnd,foreignDeath,foreignPersists:foreign.artificerInfusion.owner===old.id,ownerBonus,beforeDeath,
        original,legacyStarted,first,survived,second,restored,create,duplicate,valid,ownedIds:[own.id,keep.id],badDrain,badTransmute,badCharge,invalidUnspent,
        stored,drain,temporary,clearedOwned,remaining,shortKeeps,restClears,restPreservesTwin,legacyNoReplica:artificerPlanOptions(old).length,
        revisedNoInfusion:artificerLegacyInfusionOptions(revised).length,invalidTinker,tinkerBefore,tinkerUsed,tinkerDenied,tinkerExhausted,tinkerRestored};
    });
    assert.match(lifecycle.weapon,/Infused/); assert.match(lifecycle.pack,/Replicated Bag of Holding/);
    assert.match(lifecycle.rejected,/unavailable|eligible/i);
    assert.deepEqual([lifecycle.foreignEnd,lifecycle.foreignDeath,lifecycle.foreignPersists,lifecycle.ownerBonus,lifecycle.beforeDeath],
      [false,0,true,2,[true,true]]);
    assert.equal(lifecycle.legacyStarted,2); assert.match(lifecycle.first,/Advanced/);
    assert.equal(lifecycle.survived,"Bag of Holding"); assert.match(lifecycle.second,/Expired/);
    assert.deepEqual(lifecycle.restored,["Backpack",lifecycle.original,false]);
    assert.match(lifecycle.create,/Created Wand of Magic Missiles/); assert.match(lifecycle.duplicate,/unavailable|eligible/i);
    assert.deepEqual(lifecycle.valid,lifecycle.ownedIds);
    for(const k of ["badDrain","badTransmute","badCharge"]) assert.match(lifecycle[k],/unavailable|eligible/i,k);
    assert.ok(lifecycle.invalidUnspent); assert.match(lifecycle.stored,/^Stored/); assert.match(lifecycle.drain,/level 2 slot/);
    assert.deepEqual([lifecycle.temporary,lifecycle.clearedOwned,lifecycle.remaining,lifecycle.shortKeeps,lifecycle.restClears,
      lifecycle.restPreservesTwin,lifecycle.legacyNoReplica,lifecycle.revisedNoInfusion],[1,true,true,true,true,true,0,0]);
    assert.match(lifecycle.invalidTinker,/unavailable/i);assert.match(lifecycle.tinkerUsed,/Created Rope/);
    assert.match(lifecycle.tinkerDenied,/Not enough/i);
    assert.deepEqual([lifecycle.tinkerBefore,lifecycle.tinkerExhausted,lifecycle.tinkerRestored],[0,0,1]);
    console.log("PASS legacy infusion ownership/death and revised replica owner/identity/quantity, duplicate and drain lifecycle");

    const effects = await page.evaluate(() => {
      const make=(ed,level,seed)=>pcEnsure(generateCharacter({seed,ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"none"}));
      const legacy=make("2014",20,"C1-LEGACY-CAP"), foreign=make("2014",20,"C1-LEGACY-CAP-OTHER");
      const ref=eqGear("2014","Shield");
      const shield={id:"own-shield",ref:ref.id,n:ref.n,qty:1,eq:true};
      const wrong={...shield,id:"other-shield",artificerInfusion:{owner:foreign.id,name:"Repulsion Shield",created:2}};
      legacy.inv=[shield,wrong];legacy.used={};legacy.choices={"Infuse Item":["Repulsion Shield"]};
      actRun(legacy,"Apply Infusion",JSON.stringify(["Repulsion Shield",shield.id]));
      const unattuned=artificerInfusionBonus(legacy,shield,"armor");
      shield.attuned=true;
      const attuned=artificerInfusionBonus(legacy,shield,"armor");
      const legacyHealthy=artificerLegacyDeathOptions(legacy).length;
      legacy.hpCur=0;legacy.death={dead:true,f:3};
      const legacyDead=artificerLegacyDeathOptions(legacy).length;
      legacy.death={f:0,s:0};
      const legacyOptions=artificerLegacyDeathOptions(legacy).map(x=>x[0]);
      const legacyWrong=artificerLegacyDeath(legacy,wrong.id), legacyUnchanged=legacy.hpCur===0&&!!shield.artificerInfusion;
      const legacySave=artificerLegacyDeath(legacy,shield.id);
      const legacyAfter=[legacy.hpCur,legacy.inv.some(i=>i.id===shield.id),!!shield.artificerInfusion,!!wrong.artificerInfusion];

      const now=make("2024",20,"C1-REVISED-CAP"), other=make("2024",20,"C1-REVISED-CAP-OTHER");
      now.inv=[];now.used={};
      const plans=artificerPlanOptions(now), uncommon=plans.filter(([id])=>itFind(id)?.r==="Uncommon").map(([id])=>id);
      const common=plans.find(([id])=>itFind(id)?.r==="Common")[0];
      const [first,second]=uncommon;
      now.choices={"Replicate Magic Item":[first,second,common]};
      for(const id of [first,second,common]) artificerCreateReplica(now,id);
      const [x,y,z]=artificerReplicaOrder(now);
      const nonreplica={id:"cap-permanent",ref:x.ref,n:x.n,qty:1};
      const foreignReplica={...JSON.parse(JSON.stringify(y)),id:"cap-foreign"};foreignReplica.artificerOrigin.owner=other.id;
      now.inv.push(nonreplica,foreignReplica);
      const revisedHealthy=artificerCheatDeathOptions(now).length;
      now.hpCur=0;now.death={dead:true,f:3};
      const revisedDead=artificerCheatDeathOptions(now).length;
      now.death={f:0,s:0};
      const revisedOptions=artificerCheatDeathOptions(now).map(([id])=>JSON.parse(id));
      const revisedWrong=artificerCheatDeath(now,JSON.stringify([x.id,z.id]));
      const revisedUnchanged=now.hpCur===0&&artificerReplicas(now).length===3;
      const revisedSave=artificerCheatDeath(now,JSON.stringify([x.id,y.id]));
      const revisedAfter=[now.hpCur,...[x.id,y.id,z.id,nonreplica.id,foreignReplica.id].map(id=>now.inv.some(i=>i.id===id))];
      return {unattuned,attuned,legacyHealthy,legacyDead,legacyOptions,legacyWrong,legacyUnchanged,legacySave,legacyAfter,
        revisedHealthy,revisedDead,revisedOptions,revisedExpected:[[x.id],[y.id],[x.id,y.id]],revisedWrong,revisedUnchanged,revisedSave,revisedAfter,revisedMax:now.hp,
        limits:["2014","2024"].map(ed=>[9,10,14,18].map(lv=>artificerAttunementLimit(make(ed,lv,"C1-ATTUNE"+ed+lv))))};
    });
    assert.deepEqual(effects.limits,[[3,4,5,6],[3,4,5,6]]);
    assert.deepEqual([effects.unattuned,effects.attuned,effects.legacyHealthy,effects.legacyDead,effects.legacyOptions],[0,1,0,0,["own-shield"]]);
    assert.match(effects.legacyWrong,/active infusion/i);assert.ok(effects.legacyUnchanged);
    assert.match(effects.legacySave,/restored to 1 HP/i);assert.deepEqual(effects.legacyAfter,[1,true,false,true]);
    assert.deepEqual([effects.revisedHealthy,effects.revisedDead],[0,0]);assert.deepEqual(effects.revisedOptions,effects.revisedExpected);
    assert.match(effects.revisedWrong,/no eligible/i);assert.ok(effects.revisedUnchanged);
    assert.match(effects.revisedSave,/disintegrated.*HP now/i);
    assert.deepEqual(effects.revisedAfter,[Math.min(40,effects.revisedMax),false,false,true,true,true]);
    console.log("PASS both Artificer attunement progressions and distinct Soul of Artifice capstone owner/expiry effects");

    await page.locator("#forgeBox[open] > summary").click();
    const expiry = await page.evaluate(() => {
      const c=pcEnsure(generateCharacter({ed:"2024",cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:11,seed:"C1-UI-EXPIRE"}));
      c.inv=[];c.kitMoved=true;c.used={};
      const rows=artificerPlanOptions(c);
      const [storagePlan]=rows.find(([,label])=>label.startsWith("Wand of Magic Missiles ("));
      const cap=artificerPlanLimits("2024",11).active;
      const wanted=[storagePlan,...rows.filter(([id])=>id!==storagePlan).map(([id])=>id).slice(0,cap)];
      c.choices={"Replicate Magic Item":wanted};
      for(const id of wanted.slice(0,cap)) artificerCreateReplica(c,id);
      const ordered=artificerReplicaOrder(c).map(i=>i.id);
      c.inv.reverse();
      const stillOldest=artificerReplacementTargets(c,"Replicate Magic Item",wanted[cap]).map(x=>x.item.id);
      const noPromptForInvalid=artificerReplacementTargets(c,"Replicate Magic Item",wanted[0])===null;
      const wand=c.inv.find(i=>i.ref===wanted[0]);
      c.inv.push({id:"permanent-twin",ref:wand.ref,n:wand.n,qty:1});
      c.choices["Spell-Storing Item Object"]=[wand.id];artificerStore(c,"Cure Wounds");
      currentPC=null;PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
      return {id:c.id,known:wanted[0],target:wand.id,others:ordered.slice(1),ordered,stillOldest,noPromptForInvalid};
    });
    assert.deepEqual(expiry.stillOldest,expiry.ordered.slice(0,1));assert.ok(expiry.noPromptForInvalid);
    const saved=()=>page.evaluate(({id,known,target,others})=>{
      const c=JSON.parse(localStorage.getItem(PC_KEY)).roster.find(c=>c.id===id);
      return {known:c.choices["Replicate Magic Item"].includes(known),item:c.inv.some(i=>i.id===target),
        others:others.every(id=>c.inv.some(i=>i.id===id)),permanent:c.inv.some(i=>i.id==="permanent-twin"),stored:c.artificerStored?.iid===target};
    },expiry);
    const remove=page.locator(`#rosterMain [data-choicerm="Replicate Magic Item|${expiry.known}"]`);
    const modal=page.locator("#modal.open");
    const before=await saved(); assert.deepEqual(before,{known:true,item:true,others:true,permanent:true,stored:true});
    await remove.click();
    assert.match(await modal.innerText(),/Wand of Magic Missiles.*vanish/s);
    await modal.locator("#modalNo").click();assert.deepEqual(await saved(),before);
    await remove.click();await modal.locator("#modalYes").click();
    const after={known:false,item:false,others:true,permanent:true,stored:false};
    assert.deepEqual(await saved(),after);
    await page.reload({waitUntil:"domcontentloaded",timeout:60000});
    await page.waitForFunction(()=>typeof PC_KEY==="string",null,{timeout:60000});
    assert.deepEqual(await saved(),after);
    console.log("PASS oldest-replica identity independent of inventory order and saved revised sheet plan expiry");
    // Verify the real Inventory Attuned checkbox, save and reload with published catalog items.
    const checkAttuned = id => page.locator(`#rosterMain [data-rinv="attuned"][data-iid="${id}"]`);
    const readAttuned = id => page.evaluate(id=>!!rosterCur().inv.find(i=>i.id===id)?.attuned,id);
    const savantSheet = async (ed, level, multi=[]) => page.evaluate(({ed,level,multi})=>{
      const c=pcEnsure(generateCharacter({ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level,seed:"C1-SAVANT"+ed+level,multi}));
      c.name="Savant Fixture";
      c.align="Neutral";c.kitMoved=true;
      itLoad();
      const items=ed==="2014"?[["race-gate","Dwarven Thrower"],["class-gate","Staff of Healing"],["alignment-gate","Talisman of Pure Good"]]:[["class-gate","Hat of Many Spells"]];
      if(ed==="2014"&&level===14)items.push(...["Ring of Protection","Ring of Free Action","Ring of Mind Shielding","Ring of Evasion"].map((name,i)=>["limit-"+(i+1),name]));
      c.inv=items.map(([id,name])=>{
        const ref=IT.data[ed].find(x=>x.n===name&&x.kind==="magic"&&(ed!=="2014"||!x.src));
        if(!ref)throw Error("Missing item "+name);
        return {id,ref:ref.id,n:ref.n,qty:1,attuned:/^limit-[1-3]$/.test(id)};
      });
      currentPC=null;PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
      return {id:c.id,artificer:clsLv(c,"Artificer"),total:totalLv(c)};
    },{ed,level,multi});
    const below=await savantSheet("2014",13,[{cls:"Fighter",lv:7,subclass:"Champion"}]);
    assert.deepEqual([below.artificer,below.total],[13,20]);
    await checkAttuned("race-gate").click();
    assert.equal(await readAttuned("race-gate"),false);
    assert.match(await page.locator("#toast").innerText(),/Dwarf/);
    await checkAttuned("class-gate").click();
    assert.equal(await readAttuned("class-gate"),false);
    assert.match(await page.locator("#toast").innerText(),/class level/);
    const savant=await savantSheet("2014",14);
    await checkAttuned("race-gate").check();
    await checkAttuned("class-gate").check();
    await checkAttuned("alignment-gate").click();
    assert.equal(await readAttuned("alignment-gate"),false);
    assert.match(await page.locator("#toast").innerText(),/good alignment/);
    await checkAttuned("limit-4").click();
    assert.equal(await readAttuned("limit-4"),false);
    assert.match(await page.locator("#toast").innerText(),/Attunement limit/);
    await page.reload({waitUntil:"domcontentloaded",timeout:60000});
    await page.locator(`#rosterList [data-rc="${savant.id}"]`).click();
    assert.equal(await checkAttuned("race-gate").isChecked(),true);
    assert.equal(await checkAttuned("class-gate").isChecked(),true);
    await page.evaluate(()=>{
      const c=rosterCur();
      pcLevelTo(c,13);
      renderRosterMain();
    });
    assert.equal(await checkAttuned("race-gate").isChecked(),false);
    assert.equal(await checkAttuned("class-gate").isChecked(),false);
    await savantSheet("2024",14);
    await checkAttuned("class-gate").click();
    assert.equal(await readAttuned("class-gate"),false);
    assert.match(await page.locator("#toast").innerText(),/Wizard/);
    console.log("PASS legacy Magic Item Savant uses owning class level, bypasses race/class checks but not alignment or cap, persists after reload, and does not affect revised Artificer");
    const controls = action => page.locator(`#rosterMain [data-act="${action}"]`);
    const actionChoice = action => page.locator(`#rosterMain [data-actsel="${action}"]`);
    const pickSheet = id => page.locator(`#rosterList [data-rc="${id}"]`).click();
    for(const ed of ["2014","2024"]){
      const info=await page.evaluate(ed=>{
        const make=(cls,seed)=>pcEnsure(generateCharacter({ed,cls,race:"Human",bg:"Sage",subclass:"none",level:11,seed}));
        const owner=make("Artificer","local-loan-owner"), holder=make("Fighter","local-loan-holder"), other=make("Wizard","local-loan-other");
        owner.id="stored-owner";holder.id="stored-holder";other.id="stored-other";
        owner.name="Inventor";holder.name="Bearer";other.name="Unrelated";
        owner.inv=[{id:"stored-object",n:"Tinker's Tools",qty:1}];holder.inv=[];other.inv=[];
        owner.kitMoved=holder.kitMoved=other.kitMoved=true;
        owner.used={};holder.used={};other.used={};
        owner.choices={"Spell-Storing Item Object":["stored-object"]};
        artificerStore(owner,"Cure Wounds");
        currentPC=null;PCS.roster=[owner,holder,other];RC.id=owner.id;pcPersist();renderRosterTab();
        return {max:owner.artificerStored.max,attack:sgn(owner.prof+owner.mods.int)};
      },ed);
      const state=()=>page.evaluate(()=>{
        const [owner,holder,other]=PCS.roster;
        return {id:owner.artificerStored?.handoff?.holder||null, spent:owner.used?.artificerStored||0,
          holderSpent:holder.used?.artificerStored||0, copies:[owner,holder,other].map(c=>c.inv.filter(i=>i.id==="stored-object").length),
          hasTurn:!!owner.artificerStored?.usedThisTurn, exported:!!pcFileMake(owner).character.artificerStored,
          current:rosterCur()?.name};
      });
      await actionChoice("Lend Spell-Storing Item use").selectOption("stored-holder");
      await controls("Lend Spell-Storing Item use").click();
      assert.equal(await controls("Spell-Storing Item").count(),0,"owner cannot use the loaned effect");
      assert.deepEqual(await state(),{id:"stored-holder",spent:0,holderSpent:0,copies:[1,0,0],hasTurn:false,exported:false,current:"Inventor"});
      await pickSheet("stored-other");assert.equal(await controls("Use borrowed Spell-Storing Item").count(),0);
      await pickSheet("stored-holder");
      const loanKey=await actionChoice("Use borrowed Spell-Storing Item").inputValue();
      await controls("Use borrowed Spell-Storing Item").click();
      assert.match(await page.locator("#toast").innerText(),new RegExp("Artificer Intelligence; DC .* spell attack "+info.attack.replace("+","\\+")));
      const first=await state();assert.equal(first.spent,1);assert.equal(first.holderSpent,0);
      if(ed==="2024"){
        assert.ok(first.hasTurn);
        assert.equal(await actionChoice("Use borrowed Spell-Storing Item").count(),0,"revised use is gated until the next turn");
        await controls("Reset borrowed Spell-Storing Item turn").click();
        assert.equal((await state()).spent,1,"turn reset does not recharge");
        await page.reload({waitUntil:"domcontentloaded",timeout:60000});
        await page.waitForFunction(()=>typeof PC_KEY==="string"&&typeof artificerBorrowedSpells==="function",null,{timeout:60000});
        await pickSheet("stored-holder");
        assert.equal(await actionChoice("Use borrowed Spell-Storing Item").inputValue(),loanKey);
      }
      await pickSheet("stored-owner");await controls("Recall Spell-Storing Item").click();
      assert.equal((await state()).id,null);
      assert.equal((await state()).spent,1);
      await pickSheet("stored-holder");assert.equal(await controls("Use borrowed Spell-Storing Item").count(),0);
      const guards=await page.evaluate(({loanKey,max})=>{
        const [owner,holder,other]=PCS.roster;
        actRun(owner,"Lend Spell-Storing Item use",holder.id);
        const current=owner.artificerStored.handoff.key;
        const stale=actRun(holder,"Use borrowed Spell-Storing Item",loanKey);
        const outsider=actRun(other,"Use borrowed Spell-Storing Item",current);
        const prior=owner.used.artificerStored;
        pcRest(holder,"long");pcRest(owner,"long");
        const afterRest=[owner.used.artificerStored,artificerBorrowedSpells(holder).length];
        owner.used.artificerStored=max;
        const exhausted=artificerBorrowedChoices(holder).length;
        owner.used.artificerStored=prior;
        const serialized=JSON.parse(JSON.stringify(owner));
        const imported=pcFileRead({v:1,ruleset:"standard",character:serialized});
        Store.mode="db";
        const remote=artificerBorrowedSpells(holder).length;
        Store.mode="local";
        owner.inv=[];
        const removed=artificerBorrowedSpells(holder).length;
        owner.inv=[{id:"replacement-object",n:"Thieves' Tools",qty:1}];
        owner.choices["Spell-Storing Item Object"]=["replacement-object"];
        const replacement=artificerStore(owner,"Cure Wounds");
        const afterReplacement=[artificerBorrowedSpells(holder).length,owner.artificerStored?.iid,owner.used.artificerStored];
        return {stale,outsider,prior,afterRest,exhausted,remote,removed,importNative:imported.native===true,importedStored:!!imported.c?.artificerStored,replacement,afterReplacement};
      },{loanKey,max:info.max});
      assert.match(guards.stale,/unavailable/i);assert.equal(guards.outsider,"");
      assert.deepEqual([guards.prior,guards.afterRest,guards.exhausted,guards.remote,guards.removed,guards.importNative,guards.importedStored],[1,[1,1],0,0,0,true,false]);
      assert.match(guards.replacement,/^Stored Cure Wounds/);
      assert.deepEqual(guards.afterReplacement,[0,"replacement-object",0]);
    }
    console.log("PASS offline roster handoff across two saved sheets, one creator charge pool, reload, recall, expiry and scope guards");
    // Use the actual Save as File and Import Character controls, then open each imported copy after a reload.
    for (const ed of ["2014","2024"]) {
      const seed=await page.evaluate(ed=>{
        const c=pcEnsure(generateCharacter({ed,cls:"Artificer",race:"Human",bg:"Sage",subclass:"none",level:11,seed:"C1-FILE-"+ed}));
        c.name="File Artificer "+ed;c.used={};c.kitMoved=true;c.inv=[];
        if (ed==="2014") {
          const ref=eqGear(ed,"Dagger"), pack=eqGear(ed,"Backpack");
          c.inv=[{id:"file-infusion",ref:ref.id,n:ref.n,qty:1,eq:true},{id:"file-light",ref:pack.id,n:pack.n,qty:1}];
          c.choices={"Infuse Item":["Enhanced Weapon"]};
          artificerApplyInfusion(c,JSON.stringify(["Enhanced Weapon","file-infusion"]));
          legacyTinkeringApply(c,JSON.stringify(["file-light","light"]));
          const [tool]=legacyRightToolOptions(c)[0];
          legacyRightTool(c,tool);
          c.inv.push({...JSON.parse(JSON.stringify(c.inv[0])),id:"file-foreign"});
          c.inv.at(-1).artificerInfusion.owner="another-sheet";
        } else {
          const [plan]=artificerPlanOptions(c).find(([,label])=>label.startsWith("Wand of Magic Missiles ("));
          c.choices={"Replicate Magic Item":[plan]};
          artificerCreateReplica(c,plan);
          c.choices["Spell-Storing Item Object"]=[c.inv[0].id];
          artificerStore(c,"Cure Wounds");
          c.used.artificerStored=1;
          const [rope]=artificerTinkerOptions(c).find(([,label])=>label==="Rope");
          artificerCreateTinker(c,rope);
          c.inv.push({...JSON.parse(JSON.stringify(c.inv[0])),id:"file-foreign"});
          c.inv.at(-1).artificerOrigin.owner="another-sheet";
        }
        c.inv.push({id:"file-ordinary",n:"Ordinary keepsake",qty:1});
        currentPC=null;PCS.roster=[c];RC.id=c.id;pcPersist();renderRosterTab();
        return {id:c.id,name:c.name};
      },ed);
      const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#rosterMain [data-pcfile]").click()]);
      const data=await readFile(await download.path());
      await page.locator("#impCharBtn").click();
      await page.locator("#impCharFile").setInputFiles({name:"artificer.json",mimeType:"application/json",buffer:data});
      await page.waitForFunction(()=>!document.getElementById("impCharGo").disabled);
      assert.match(await page.locator("#impCharOut").innerText(),/Artificer items and their saved effects/);
      await page.locator("#impCharGo").click();
      await page.locator("#impCharModal").waitFor({state:"hidden"});
      const importedId=await page.evaluate(()=>RC.id);
      assert.notEqual(importedId,seed.id);
      await page.reload({waitUntil:"domcontentloaded",timeout:60000});
      await page.waitForFunction(id=>typeof PCS!=="undefined"&&PCS.roster.some(c=>c.id===id),importedId);
      const result=await page.evaluate(({ed,id,old})=>{
        const c=PCS.roster.find(x=>x.id===id), original=PCS.roster.find(x=>x.id===old);
        const ownKinds=c.inv.filter(i=>[i.artificerOrigin,i.artificerInfusion,i.artificerTinkering].some(o=>o?.owner===id)).map(i=>i.artificerOrigin?.kind||i.artificerInfusion?.name||i.artificerTinkering?.kind);
        const foreign=c.inv.find(i=>i.id==="file-foreign");
        const out={ownKinds,oldStillOwns:original.inv.some(i=>(i.artificerOrigin||i.artificerInfusion)?.owner===old),
          foreignOwner:(foreign.artificerOrigin||foreign.artificerInfusion).owner,ordinary:c.inv.some(i=>i.id==="file-ordinary")};
        if(ed==="2014"){
          const weapon=c.inv.find(i=>i.id==="file-infusion");
          out.bonus=artificerInfusionBonus(c,weapon,"weapon");
        }else{
          out.replicas=artificerReplicas(c).length;out.spent=c.used.artificerStored;out.spell=artificerStoredSpell(c)?.spell?.n;
          pcRest(c,"long");
          out.restKeepsReplica=artificerReplicas(c).length;
          out.restExpiresGear=!c.inv.some(i=>i.artificerOrigin?.kind==="tinker");
          out.restKeepsForeign=c.inv.some(i=>i.id==="file-foreign");
        }
        return out;
      },{ed,id:importedId,old:seed.id});
      assert.ok(result.oldStillOwns&&result.ordinary);
      assert.equal(result.foreignOwner,"another-sheet");
      if(ed==="2014"){
        assert.deepEqual(result.ownKinds,["Enhanced Weapon","light","rightTool"]);
        assert.equal(result.bonus,2);
      }else{
        assert.deepEqual(result.ownKinds,["replica","tinker"]);
        assert.deepEqual([result.replicas,result.spent,result.spell,result.restKeepsReplica,result.restExpiresGear,result.restKeepsForeign],
          [1,1,"Cure Wounds",1,true,true]);
      }
      console.log("PASS "+ed+" Forge character-file download, import, and reload keep own Artificer items and never claim a foreign item");
    }
    /* QA pass (2026-12-17): a Battle Smith's martial weapons show on Proficiencies, and companion pickers use plain names */
    const qa = await page.evaluate(() => {
      const c = pcEnsure(generateCharacter({seed:"QA-ART-1",ed:"2014",cls:"Artificer",level:5,race:"Human",bg:"Sage",subclass:"Battle Smith"}));
      const plain = pcEnsure(generateCharacter({seed:"QA-ART-2",ed:"2014",cls:"Artificer",level:5,race:"Human",bg:"Sage",subclass:"Alchemist"}));
      return {smith:profInfo(c).weapons.join("; "), alch:profInfo(plain).weapons.join("; "), forms:companionForms("steel").map(x=>x[1]).concat(companionForms("homunculus").map(x=>x[1]))};
    });
    assert.match(qa.smith,/Martial weapons/);
    assert.doesNotMatch(qa.alch,/Martial/);
    assert.deepEqual(qa.forms,["Steel Defender","Homunculus Servant"]);
    const extraSpells = await page.evaluate(async () => { await dmData("spellData"); spLoad();
      return (SP.data["2014"]||[]).filter(s => (s.c||[]).includes("Artificer") && s.src === "deepm").map(s => s.n + " L" + s.l)
        .concat((SP.data["2014"]||[]).filter(s => (s.c||[]).includes("Artificer") && s.l > 5).map(s => s.n + " L" + s.l)); });
    const qa2 = await page.evaluate(async () => { await dmData("spellData"); await dmData("itemData"); itLoad();
      const out = {};
      for (const ed of ["2014","2024"]) {
        const alch = n => pcEnsure(generateCharacter({seed:"QA-CM-"+ed+n,ed,cls:"Artificer",level:n,race:"Human",bg:"Sage",subclass:"Alchemist"}));
        const a14 = alch(14), a15 = alch(15); [a14,a15].forEach(c => { c.inv = c.inv||[]; pcInvUpgrade(c); pcRecompute(c); });
        out["cm"+ed] = [[...pcFx(a14).res].join(), [...pcFx(a15).res].sort().join()];
        const c = alch(20); c.inv = c.inv||[]; pcInvUpgrade(c); pcRecompute(c); const before = itemSaveBonus(c);
        ["Amulet of Health","Cloak of Elvenkind"].forEach((n,i) => { const r = (IT.data[ed]||[]).find(x => x.n === n); c.inv.push({id:"qa"+i,n,ref:r.id,qty:1,attuned:true,eq:true}); });
        pcInvUpgrade(c); pcRecompute(c); out["soul"+ed] = [before, artificerAttunedCount(c), itemSaveBonus(c)];
      }
      return out; });
    assert.deepEqual(qa2.cm2014, ["", "acid,poison"]); assert.deepEqual(qa2.cm2024, ["", "acid,poison"]);
    assert.deepEqual(qa2.soul2014, [0, 2, 2], "2014 Soul of Artifice: +1 to saves per attuned item");
    assert.deepEqual(qa2.soul2024, [0, 2, 0], "the 2024 Soul of Artifice gives no save bonus");
    assert.deepEqual(extraSpells, [], "Deep Magic's same-named spells (Frostbite 5th, Catapult 6th, Thunderclap 3rd) must not join the Artificer list");
    const sub = await page.evaluate(async () => { await dmData("spellData"); await dmData("itemData"); itLoad();
      const mk = (ed, subclass, level, extra) => { const c = pcEnsure(generateCharacter({seed:"QA-SUB-"+ed+subclass+level,ed,cls:"Artificer",level,race:"Human",bg:"Sage",subclass})); c.inv = c.inv||[]; Object.assign(c, extra||{}); pcInvUpgrade(c); pcSubSync(c); pcSubNumbers(c); pcRecompute(c); return c; };
      const names = c => pcAbilities(c).map(a => a.name), keys = c => pcResources(c).map(r => r.key);
      const out = {};
      const a14 = mk("2014","Alchemist",15), a24 = mk("2024","Alchemist",15), a4 = mk("2014","Alchemist",4);
      out.alch14 = [names(a14).filter(n => /Savant|Restorative Reagents: Lesser|Chemical Mastery: (Greater|Heal)/.test(n)).length, keys(a14).filter(k => /^alchemist(Lesser|Greater|Heal)$/.test(k)).length];
      out.alch24 = [names(a24).filter(n => /Savant|Eruption|Cauldron|Lesser/.test(n)).length, keys(a24).includes("alchemistCauldron")];
      out.alchLow = names(a4).filter(n => /Savant|Lesser|Chemical/.test(n)).length;
      const art = mk("2014","Artillerist",15);
      out.art = names(art).filter(n => /Arcane Firearm|Fortified Position/.test(n)).length;
      const car = mk("2024","Cartographer",15);
      out.car = [names(car).filter(n => /Guided Precision|Unerring Path/.test(n)).length, keys(car).includes("cartographerPath")];
      const rea = mk("2024","Reanimator",17);
      out.rea = [names(rea).filter(n => /Jolt to Life|Facilitated Revival|Life Transfer/.test(n)).length, keys(rea).filter(k => /^reanimator/.test(k)).length, reanimatorLevel(rea)];
      const jolt = actRun(rea, "Jolt to Life"); out.jolt = [jolt && jolt.aoe, jolt && jolt.expr];
      const arm9 = mk("2014","Armorer",9), arm8 = mk("2014","Armorer",8), arm24 = mk("2024","Armorer",9), arm24b = mk("2024","Armorer",8);
      out.lim = [artificerPlanLimitsFor(arm9,"2014",9).active - artificerPlanLimitsFor(arm8,"2014",8).active, artificerPlanLimitsFor(arm24,"2024",9).known - artificerPlanLimitsFor(arm24b,"2024",8).known];
      return out; });
    assert.deepEqual(sub.alch14, [4, 3]); assert.deepEqual(sub.alch24, [4, true]); assert.equal(sub.alchLow, 0);
    assert.equal(sub.art, 2); assert.deepEqual(sub.car, [2, true]); assert.deepEqual(sub.rea, [3, 2, 17]);
    assert.deepEqual(sub.jolt, [true, "4d4"]);
    assert.equal(sub.lim[0] >= 2, true, "2014 Armor Modifications adds infusions"); assert.equal(sub.lim[1], 1, "2024 Improved Armorer adds a plan");
    const cannon = await page.evaluate(async () => { await dmData("spellData"); await dmData("monsterData");
      const pc = pcEnsure(generateCharacter({seed:"QA-CANNON",ed:"2014",cls:"Artificer",level:9,race:"Human",bg:"Sage",subclass:"Artillerist"}));
      pcInvUpgrade(pc); pcSubSync(pc); pcSubNumbers(pc); pcRecompute(pc);
      PCS.roster = [pc]; pcPersist();
      const made = actRun(pc, "Create Eldritch Cannon", JSON.parse(JSON.stringify(artilleristCreateCannonOptions(pc)))[0][0]);
      const c = blankCampaign("Cannon fight"); c.party = [{id:"own1",pcId:pc.id,name:pc.name}];
      const e = newEncounter(null, "Cannon fight", 1, []); e.status = "Active"; e.round = 1; c.encounters = [e];
      Store.save(c);
      const id = artilleristTrackedCannons(pc)[0].id;
      cannonFightDialog(pc, id);
      document.querySelector("#cannonFightEncounter").selectedIndex = [...document.querySelector("#cannonFightEncounter").options].findIndex(o => o.textContent.includes("Cannon fight"));
      cannonFightApply();
      const m = (Store.list().find(k => k.name === "Cannon fight").encounters[0].enemies || [])[0];
      const html = artilleristCannonSheetHTML(pc);
      return {made: /created/.test(made), name: m && m.name, ac: m && m.ac, hp: m && m.hp, max: m && m.max, owner: m && m.summoned.ownerId, button: /data-cannon-fight=/.test(html)}; });
    assert.equal(cannon.made, true); assert.equal(cannon.ac, 18); assert.equal(cannon.hp, 45); assert.equal(cannon.max, 45);
    assert.equal(cannon.owner, "own1"); assert.equal(cannon.button, true); assert.match(cannon.name, /Eldritch Cannon/);
    const subHead = await page.evaluate(async () => { await dmData("spellData");
      const mk = level => { const c = pcEnsure(generateCharacter({seed:"QA-HEAD",ed:"2024",cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"Alchemist"})); return sheetSubclassFieldHTML(c); };
      return [mk(2), mk(3)]; });
    assert.match(subHead[0], /At level 3/); assert.doesNotMatch(subHead[0], /Alchemist/); assert.match(subHead[1], /Alchemist/);
    const rean = await page.evaluate(async () => { await dmData("spellData");
      const mk = level => { const c = pcEnsure(generateCharacter({seed:"QA-REAN"+level,ed:"2024",cls:"Artificer",level,race:"Human",bg:"Sage",subclass:"Reanimator"})); c.inv = c.inv||[]; pcInvUpgrade(c); pcSubSync(c); pcSubNumbers(c); pcRecompute(c); return c; };
      const c = mk(9); c.choices = Object.assign(c.choices||{}, {"Strange Modifications":["Bloated","Ferocity","Gaunt"]});
      const i = c.mods.int, st = companionStats(c, "reanimated", "reanimated");
      const out = {lvl: companionLevel(c,"reanimated"), hp: st.hp === 5+5*9, ac: st.ac === 10+i, size: st.size, speed: st.speed, dmg: st.damage, mods: reanimatorMods(c).join()};
      out.free = companionSummon(c,"reanimated","reanimated","free"); out.again = companionSummon(c,"reanimated","reanimated","free");
      const burst = companionRoll(c,"reanimated","burst"); out.burst = [burst.aoe, burst.expr];
      pcRest(c,"long"); out.afterRest = !c.subCompanions?.reanimated; out.freeBack = companionSummon(c,"reanimated","reanimated","free");
      const c15 = mk(15); c15.choices = {"Strange Modifications":["Gaunt","Moist","Ferocity","Bloated"]}; out.mods15 = reanimatorMods(c15).length;
      companionSummon(c15,"reanimated","reanimated","free"); c15.hpCur = 1; const t = companionRoll(c15,"reanimated","transfer"); out.transfer = [/Life Transfer/.test(t), companionState(c15,"reanimated").current];
      out.card = rcCompanionsHTML(c15); return out; });
    assert.match(rean.card, /Reanimator companion/); assert.match(rean.card, /Death Burst/);
    assert.equal(rean.lvl, 9); assert.equal(rean.hp, true); assert.equal(rean.ac, true); assert.equal(rean.size, "Large"); assert.equal(rean.speed, "30 ft"); assert.match(rean.dmg, /^1d6/); assert.equal(rean.mods, "Bloated,Ferocity");
    assert.match(rean.free, /created/); assert.match(rean.again, /already exists/); assert.equal(rean.burst[0], true); assert.match(rean.burst[1], /^4d4/);
    assert.equal(rean.afterRest, true); assert.match(rean.freeBack, /created/); assert.equal(rean.mods15, 3); assert.deepEqual(rean.transfer, [true, 0]);
    console.log("PASS Battle Smith martial weapons on Proficiencies; companion form names are plain");
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

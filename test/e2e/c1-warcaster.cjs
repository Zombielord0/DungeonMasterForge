// Revised Wizard Memorize Spell and exact-edition Warlock pact/invocation coverage.
// Build first; execute with node test/e2e/c1-warcaster.cjs.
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
  try {
    browser=await chromium.launch();
    const ctx=await browser.newContext({viewport:{width:1400,height:1000},serviceWorkers:"block"});
    await ctx.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
    const p=await ctx.newPage(),errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(`http://127.0.0.1:${server.address().port}/#roster`);
    await p.waitForFunction(()=>typeof wizardMemorizeOptions==="function"&&typeof renderRosterTab==="function");
    const seed=options=>p.evaluate(({ed="2024",cls="Wizard",level=5,multi=[],subclass="none"})=>{
      const c=pcEnsure(generateCharacter({ed,cls,level,multi,subclass,seed:"C1-warcaster",race:"Human",bg:"Sage"}));
      c.id="c1-warcaster";c.name="C1 warcaster test";
      if(cls==="Wizard"){
        const record=n=>{
          const s=spellOf(ed,n);return {n:s.n,l:s.l,ed,catalogKey:spellCatalogKey(s)};
        };
        c.prepared=[record("Magic Missile"),record("Fire Bolt")];
        wizardBookStart(c);
        for(const n of ["Detect Magic","Mage Armor","Fireball"])wizardBookAdd(c,spellCatalogKey(spellOf(ed,n)));
        c.used={slot1:1};
      }else{
        c.choices=ed==="2014"?{"Pact Boon":["blade"]}:{"Eldritch Invocations":["blade"]};
        c.kitMoved=true;
        c.inv=[
          {id:"sword",n:"Longsword",qty:1,eq:true},
          {id:"bow",n:"Longbow",qty:1,eq:true},
        ];
        const magic=IT.data[ed].find(x=>x.n==="Oathbow");
        c.inv.push({id:"oathbow",n:magic.n,ref:magic.id,baseWeapon:"Longbow",qty:1,eq:true});
        const ref=IT.data[ed].find(x=>x.n==="Blackrazor");
        c.inv.push({id:"blackrazor",n:ref.n,ref:ref.id,qty:1,eq:true});
        const artifact=IT.data[ed].find(x=>x.n==="Sword of Kas");
        c.inv.push({id:"kas",n:artifact.n,ref:artifact.id,qty:1,eq:true});
        if(ed==="2014")c.choices["Pact Weapon"]=["blackrazor"];
      }
      PCS.roster=[c];currentPC=null;RC.id=c.id;pcPersist();renderRosterTab();
    },options);
    const roster=()=>p.evaluate(()=>{
      const c=rosterCur();
      return {names:c.prepared.filter(x=>!x.src).map(x=>x.n),used:c.used.slot1||0,ready:c.wizardMemorizeReady===true,
        book:c.wizardBook?.spells.map(x=>x.n)};
    });
    const short=async()=>{
      await p.locator("button[data-rest=short]").click();
      await p.locator("[data-restfinish]").click();
      const recovery=p.locator("#actModal.open").filter({hasText:"Arcane Recovery"});
      if(await recovery.isVisible())await recovery.locator("[data-actclose]").click();
    };
    const swap=p.locator("[data-wizard-memorize-swap]");
    const pick=async(which,name)=>{
      const select=p.locator(`[data-wizard-memorize-${which}]`);
      const option=select.locator("option").filter({hasText:new RegExp(`^${name} ·`)});
      await select.selectOption(await option.getAttribute("value"));
    };

    await seed({});
    assert.equal(await swap.count(),0);
    await p.locator("button[data-rest=short]").click();
    await p.locator("#actModal [data-actclose]").click();
    assert.equal(await swap.count(),0);
    await short();
    await swap.waitFor();
    assert.deepEqual((await roster()).names,["Magic Missile","Fire Bolt"]);
    await swap.click(); // invalid selectors must not spend the rest allowance
    assert((await roster()).ready);
    await pick("out","Magic Missile");await pick("in","Detect Magic");await swap.click();
    assert.deepEqual(await roster(),{names:["Detect Magic","Fire Bolt"],used:1,ready:false,book:["Magic Missile","Detect Magic","Mage Armor","Fireball"]});
    assert.equal(await swap.count(),0);
    await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
    assert.deepEqual((await roster()).names,["Detect Magic","Fire Bolt"]);
    assert(await p.evaluate(()=>{
      const c=rosterCur(),prepared=c.prepared.find(row=>row.n==="Detect Magic"&&!row.src),
        entry=c.wizardBook.spells.find(row=>row.n==="Detect Magic");
      return prepared.catalogKey===entry.catalogKey;
    }));
    await short();await swap.waitFor();
    await p.locator("button[data-rest=long]").click();
    assert.equal(await swap.count(),0);
    console.log("PASS revised Wizard short-rest swap once, exact printing preserved, no slot spent, reload and long-rest boundaries");

    for(const options of [{ed:"2014"},{ed:"2024",level:4}]){
      await seed(options);await short();
      assert.equal(await swap.count(),0);assert(!(await roster()).ready);
    }
    await seed({multi:[{cls:"Sorcerer",lv:1,subclass:"none"}]});
    await short();
    assert(!await p.evaluate(()=>wizardMemorizeOptions(rosterCur()).out.some(([,s])=>s.n==="Magic Missile")));
    console.log("PASS legacy and below-level Wizard cannot swap; shared multiclass preparation stays manual");

    const selectBook=async name=>{
      const selector=p.locator("[data-wizard-book-add]");
      const option=selector.locator("option").filter({hasText:new RegExp(`^${name} ·`)});
      await selector.selectOption(await option.getAttribute("value"));
    };
    const bookPayment=p.locator("[data-wizard-book-copy]");
    const bookRecord=p.locator("[data-wizard-book-record]");
    const wallet=()=>p.evaluate(()=>rosterCur().coins);
    await seed({subclass:"Evoker"});
    await p.evaluate(()=>{rosterCur().coins={pp:13,sp:5};pcPersist();});
    await selectBook("Misty Step");
    assert.match(await p.locator("[data-wizard-book-quote]").textContent(),/100 GP and 4 hours/);
    assert(!(await roster()).book.includes("Misty Step"),"selection alone changes neither wallet nor book");
    await bookPayment.click();
    assert.match(await p.locator("#modalMsg").textContent(),/4 hours.*100 GP/);
    await p.locator("#modalNo").click();
    assert.deepEqual(await wallet(),{pp:13,sp:5});
    await bookPayment.click();
    await p.locator("#modalYes").click();
    assert.deepEqual(await wallet(),{pp:3,ep:0,gp:0,sp:5,cp:0});
    assert((await roster()).book.includes("Misty Step"));
    assert(!(await roster()).names.includes("Misty Step"),"copying does not prepare the spell");
    assert.equal((await roster()).used,1,"copying does not use a spell slot");
    await selectBook("Counterspell");
    await bookPayment.click();
    await p.locator("#modalYes").click();
    assert.match(await p.locator("#toast").textContent(),/Not enough coins/);
    assert(!(await roster()).book.includes("Counterspell"));
    assert.deepEqual(await wallet(),{pp:3,ep:0,gp:0,sp:5,cp:0});
    await bookRecord.click();
    assert((await roster()).book.includes("Counterspell"),"manual or advancement recording remains available");
    assert.deepEqual(await wallet(),{pp:3,ep:0,gp:0,sp:5,cp:0});
    await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
    assert((await roster()).book.includes("Misty Step"));
    assert.deepEqual(await wallet(),{pp:3,ep:0,gp:0,sp:5,cp:0});
    assert(await p.evaluate(()=>!wizardBookCopyQuote(rosterCur(),spellCatalogKey(spellOf("2024","Misty Step")))),"recorded printing cannot be charged again");
    assert(await p.evaluate(()=>{
      const c=rosterCur(),key=spellCatalogKey(spellOf("2024","Fly"));
      const low={...c,level:1,subclass:"none"};
      const special={...c,subclass:"Order of Scribes"};
      return !wizardBookCopyQuote(low,key)&&!wizardBookCopyQuote(special,key);
    }),"a higher character level or a special tradition is not ordinary Wizard copying");
    console.log("PASS revised Wizard copying quote, confirm and cancel, insufficient funds, manual recording, reload and special-rate boundaries");

    await seed({ed:"2014",subclass:"School of Evocation"});
    await p.evaluate(()=>{rosterCur().coins={gp:60};pcPersist();});
    await selectBook("Misty Step");
    assert.match(await p.locator("[data-wizard-book-quote]").textContent(),/100 GP and 4 hours/);
    await selectBook("Burning Hands");
    assert.match(await p.locator("[data-wizard-book-quote]").textContent(),/25 GP and 1 hour .*Savant discount/);
    await bookPayment.click();
    assert.match(await p.locator("#modalMsg").textContent(),/1 hour of copying.*25 GP/);
    await p.locator("#modalYes").click();
    assert.equal((await wallet()).gp,35);
    assert((await roster()).book.includes("Burning Hands"));
    assert(!(await roster()).names.includes("Burning Hands"));
    await selectBook("Misty Step");await bookRecord.click();
    assert((await roster()).book.includes("Misty Step")&&(await wallet()).gp===35);
    await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
    assert((await roster()).book.includes("Burning Hands")&&(await wallet()).gp===35);

    const schools=await p.evaluate(()=>{
      const c=rosterCur();
      const names={Abjuration:"Shield",Conjuration:"Find Familiar",Divination:"Identify",Enchantment:"Charm Person",Evocation:"Scorching Ray",Illusion:"Disguise Self",Necromancy:"False Life",Transmutation:"Expeditious Retreat"};
      const q=(row,spell)=>{const quote=wizardBookCopyQuote(row,spellCatalogKey(spellOf("2014",spell)));return quote?[quote.gp,quote.hours,quote.savant]:null;};
      const all=Object.entries(names).map(([school,n])=>[school,q({...c,subclass:"School of "+school},n)]);
      return {all,early:q({...c,level:1},"Scorching Ray"),earlyEligible:q({...c,cls:"Fighter",level:6,multi:[{cls:"Wizard",lv:1,subclass:"School of Evocation"}]},"Thunderwave"),
        plain:q({...c,subclass:"none"},"Scorching Ray"),invalidPin:q({...c,subclassPrints:{Wizard:"not-a-book-printing"}},"Scorching Ray"),
        special:q({...c,subclass:"Order of Scribes"},"Scorching Ray"),
        multi:q({...c,cls:"Fighter",level:6,multi:[{cls:"Wizard",lv:3,subclass:"School of Evocation"}]},"Scorching Ray")};
    });
    assert.deepEqual(schools.all.map(([,amount])=>amount),[
      [25,1,true],[25,1,true],[25,1,true],[25,1,true],[50,2,true],[25,1,true],[25,1,true],[25,1,true]
    ]);
    assert.deepEqual([schools.early,schools.earlyEligible,schools.plain,schools.invalidPin,schools.special,schools.multi],
      [null,[50,2,false],[100,4,false],null,null,[50,2,true]]);
    console.log("PASS 2014 Wizard paid copying, eight school discounts, saved state and manual special rates");

    for(const ed of ["2014","2024"]){
      await seed({ed,subclass:ed==="2014"?"School of Evocation":"Evoker"});
      await p.evaluate(()=>{rosterCur().coins={gp:50};pcPersist();});
      const panel=p.locator("[data-wizard-backup-panel]");
      await panel.locator("summary").click();
      const choose=async (mode,name)=>{
        const row=panel.locator("[data-wizard-own-copy-controls]").filter({has:p.locator('[data-wizard-own-copy="'+mode+'"]')});
        const sel=row.locator("select"),option=sel.locator("option").filter({hasText:new RegExp("^"+name+" ·")});
        await sel.selectOption(await option.getAttribute("value"));
        return row.locator("button");
      };
      let copy=await choose("backup","Fireball");
      await copy.click();
      assert.match(await p.locator("#modalMsg").textContent(),/3 hours/);
      assert.match(await p.locator("#modalYes").textContent(),/30 GP/);
      await p.locator("#modalNo").click();
      assert.equal((await wallet()).gp,50);
      assert.match(await panel.locator("[data-wizard-backup-list]").textContent(),/No recorded spells/);
      await copy.click();await p.locator("#modalYes").click();
      assert.match(await panel.locator("[data-wizard-backup-list]").textContent(),/Fireball/);
      assert.equal((await wallet()).gp,20);
      assert.deepEqual((await roster()).book,["Magic Missile","Detect Magic","Mage Armor","Fireball"]);
      assert(await p.evaluate(()=>!wizardBookOwnCopyQuote(rosterCur(),spellCatalogKey(spellOf(edOf(rosterCur()),"Fireball")),"backup")));
      await panel.locator("[data-wizard-book-lost]").click();await p.locator("#modalNo").click();
      assert((await roster()).book.includes("Mage Armor"));
      await panel.locator("[data-wizard-book-lost]").click();await p.locator("#modalYes").click();
      assert.deepEqual((await roster()).book,["Fireball"]);
      assert.deepEqual((await roster()).names,["Magic Missile","Fire Bolt"]);
      assert.match(await panel.locator("[data-wizard-backup-list]").textContent(),/No recorded spells/);
      assert.equal((await wallet()).gp,20);
      assert(await p.evaluate(()=>{
        const c=rosterCur(),k=n=>spellCatalogKey(spellOf(edOf(c),n));
        return !wizardBookOwnCopyQuote(c,k("Detect Magic"),"recovery")&&
          !wizardBookOwnCopyQuote(c,k("Fire Bolt"),"recovery");
      }));
      copy=await choose("recovery","Magic Missile");
      await copy.click();
      assert.match(await p.locator("#modalMsg").textContent(),/1 hour/);
      assert.match(await p.locator("#modalYes").textContent(),/10 GP/);
      await p.locator("#modalYes").click();
      await p.reload();await p.waitForFunction(()=>typeof rosterCur==="function"&&rosterCur());
      assert.deepEqual((await roster()).book,["Fireball","Magic Missile"]);
      assert.deepEqual((await roster()).names,["Magic Missile","Fire Bolt"]);
      assert.equal((await roster()).used,1);
      assert.equal((await wallet()).gp,10);
      assert(await p.evaluate(()=>{
        const c=rosterCur(),alt={...c,cls:"Wizard",multi:[{cls:"Sorcerer",lv:5,subclass:"none"}]};
        const key=spellCatalogKey(spellOf(edOf(c),"Magic Missile"));
        return !wizardBookPreparedPrints(alt).includes(key);
      }),"shared preparation is not claimed as Wizard-owned");
      console.log("PASS "+ed+" Wizard backup cost, cancellation, loss, prepared-only transcription and reload");
    }

    for(const ed of ["2014","2024"]){
      await seed({ed,cls:"Warlock",level:15});
      const found=await p.evaluate(()=>{
        const c=rosterCur(),byId=Object.fromEntries(invocationOptions(c).map(([id,,d])=>[id,d]));
        return {weapons:pactWeaponOptions(c).map(([id])=>id),active:pcAttacks(c).filter(a=>a.pact).map(a=>a.iid),
          shadows:byId.shadows,witch:byId.witch,devil:byId.devil};
      });
      assert(found.weapons.includes("sword")&&found.weapons.includes("oathbow"),JSON.stringify(found));
      assert(!found.weapons.includes("bow"));
      if(ed==="2014"){
        assert(!found.weapons.includes("blackrazor")&&!found.weapons.includes("kas"));
        assert.deepEqual(found.active,[],"stale imported binding cannot apply to a forbidden weapon");
        assert.match(found.shadows,/until/);assert.doesNotMatch(found.witch,/Truesight/);
      }else{
        assert.match(found.shadows,/cast Invisibility/);assert.match(found.witch,/Truesight/);assert.match(found.devil,/Dim Light/);
        const selector=p.locator('[data-choice="Pact Weapon"]');
        await selector.selectOption("sword");
        assert.deepEqual(await p.evaluate(()=>pcAttacks(rosterCur()).filter(a=>a.pact).map(a=>a.iid)),["sword"]);
      }
    }
    assert.deepEqual(errors,[]);
    console.log("PASS pact binding and invocation text follow the actual sheet's edition");
  }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

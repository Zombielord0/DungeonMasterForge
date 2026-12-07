/* Signed-in Standard sheets, two authenticated browser contexts, real local API/database. */
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const path=require("node:path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"../..");
const PORT=Number(process.env.DMF_STORED_SPELL_PORT)||8818;
const BASE="http://localhost:"+PORT+"/";
const button="Campaign stored spells";
const account=name=>({id:"u-"+name,name,email:name+"@example.test",confirmedAt:"x"});

(async()=>{
  require("esbuild").buildSync({absWorkingDir:ROOT,entryPoints:["src/portal.js"],bundle:true,format:"esm",alias:{"@netlify/identity":"./test/e2e/fake-identity.js"},outfile:".dev/portal-stored-spell.js"});
  const server=spawn(process.execPath,["test/e2e/server.mjs",".dev/portal-stored-spell.js",String(PORT)],{cwd:ROOT});
  let browser;
  try{
    await new Promise((resolve,reject)=>{
      server.stdout.on("data",d=>{if(String(d).includes("running"))resolve();});
      server.stderr.on("data",d=>process.stderr.write(d));
      server.once("exit",code=>reject(Error("local campaign server exited "+code)));
      setTimeout(()=>reject(Error("local campaign server did not start")),30000).unref();
    });
    browser=await chromium.launch();
    const dm=account("spell-dm"),owner=account("spell-inventor"),holder=account("spell-bearer");
    const seed=async(user,method,api,payload)=>{
      const r=await fetch(BASE+"api/"+api,{method,headers:{"content-type":"application/json",cookie:"fake_uid="+encodeURIComponent(JSON.stringify(user))},body:payload?JSON.stringify(payload):undefined});
      return {status:r.status,data:await r.json()};
    };
    const create=await seed(dm,"POST","campaigns",{name:"Stored Spell Party",displayName:"DM"});
    assert.equal(create.status,201);
    const campaign=create.data.id, errors=[];
    for(const pc of [owner,holder])assert.equal((await seed(pc,"POST","join",{code:create.data.code,displayName:pc.name})).status,200);
    const pageFor=async(user)=>{
      const ctx=await browser.newContext({viewport:{width:1440,height:1050},serviceWorkers:"block",reducedMotion:"reduce"});
      await ctx.addCookies([{name:"fake_uid",value:encodeURIComponent(JSON.stringify(user)),url:BASE}]);
      await ctx.addInitScript(({user,campaign})=>{
        localStorage.setItem("fakeUser",JSON.stringify(user));
        localStorage.setItem("dmforge.campaign",campaign);
      },{user,campaign});
      const p=await ctx.newPage();
      p.on("pageerror",err=>errors.push(err.message));
      await p.goto(BASE+"#roster");
      await p.waitForFunction(()=>window.Portal?.cloud&&typeof generateCharacter==="function");
      return p;
    };
    const p=await pageFor(owner), q=await pageFor(holder);
    const make=async(page,cls,id,name)=>page.evaluate(({cls,id,name})=>{
      const ch=pcEnsure(generateCharacter({cls,race:"Human",bg:"Sage",level:11,ed:"2024",name,seed:id,subclass:"none"}));
      ch.id=id;ch.inv=[];ch.used={};ch.kitMoved=true;
      if(cls==="Artificer"){
        ch.inv=[{id:"stored-tools",n:"Thieves' Tools",qty:1}];
        ch.choices={...ch.choices};ch.choices["Spell-Storing Item Object"]=["stored-tools"];
        if(!artificerStore(ch,"Cure Wounds").startsWith("Stored "))throw Error("Unable to seed stored spell");
      }
      return ch;
    },{cls,id,name});
    const donor=await make(p,"Artificer","campaign-inventor","Inventor");
    const borrower=await make(q,"Fighter","campaign-bearer","Bearer");
    const endpoint="campaigns/"+campaign+"/characters";
    assert.equal((await seed(owner,"POST",endpoint,{inParty:true,data:donor})).status,201);
    assert.equal((await seed(holder,"POST",endpoint,{inParty:true,data:borrower})).status,201);
    await Promise.all([p.reload(),q.reload()]);
    await Promise.all([p.waitForFunction(()=>Portal.cloud&&rosterCur()?.id==="campaign-inventor"),q.waitForFunction(()=>Portal.cloud&&rosterCur()?.id==="campaign-bearer")]);
    // The desktop Forge overlay may be open on initial hydration.
    for(const a of [p,q]){
      const forge=a.locator("#forgeBox[open] > summary");
      if(await forge.isVisible())await forge.click();
    }
    const open=async a=>{
      await a.getByRole("button",{name:button,exact:true}).click();
      const panel=a.locator("#storedLoanGate");
      await panel.getByRole("button",{name:"Refresh offers"}).waitFor();
      return panel;
    };
    const inventor=await open(p);
    await inventor.locator("#storedLoanTarget").selectOption("campaign-bearer");
    await inventor.getByRole("button",{name:"Offer stored spell"}).click();
    await inventor.getByText(/offered · Bearer/).waitFor();
    assert.equal(await p.locator('#rosterMain [data-act="Spell-Storing Item"]').count(),0);
    const recipient=await open(q);
    await recipient.getByRole("button",{name:"Accept",exact:true}).click();
    await recipient.getByRole("button",{name:"Record use at the table"}).waitFor();
    await recipient.getByRole("button",{name:"Record use at the table"}).click();
    await recipient.getByRole("button",{name:"Confirm previous user’s next turn"}).waitFor();
    assert.equal(await recipient.getByRole("button",{name:"Record use at the table"}).isDisabled(),true);
    const data=await seed(owner,"GET",endpoint);
    assert.equal(data.data.characters[0].data.used.artificerStored,1);
    assert.equal(data.data.characters[0].data.artificerStored.usedThisTurn,true);
    assert.equal((await seed(holder,"GET",endpoint)).data.characters[0].data.artificerStored,undefined);
    await inventor.getByRole("button",{name:"Refresh offers"}).click();
    await inventor.getByText(/accepted · Bearer/).waitFor();
    await inventor.getByRole("button",{name:"Recall without recharging"}).click();
    await inventor.getByText(/Recalled to your sheet/).waitFor();
    await recipient.getByRole("button",{name:"Refresh offers"}).click();
    await recipient.getByText("No offers or assigned spells for this sheet.").waitFor();
    assert.equal((await seed(owner,"GET",endpoint)).data.characters[0].data.used.artificerStored,1);
    assert.deepEqual(errors,[]);
    console.log("PASS signed-in offer, recipient acceptance and one shared use, revised turn lock, recall and isolation of separate player sheets");
  }finally{
    await browser?.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

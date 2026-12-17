const { spawn } = require("node:child_process"), path = require("node:path");
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const ROOT=path.join(__dirname,"../.."),PORT=8936,URL=`http://localhost:${PORT}/`;
(async()=>{
  require("esbuild").buildSync({absWorkingDir:ROOT,entryPoints:["src/portal.js"],bundle:true,format:"esm",
    alias:{"@netlify/identity":"./test/e2e/fake-identity.js"},outfile:".dev/portal-approvals.js",logLevel:"warning"});
  const srv=spawn(process.execPath,["test/e2e/server.mjs",".dev/portal-approvals.js",String(PORT)],{cwd:ROOT});
  let browser;
  try {
    await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error("Server startup timeout")),20000);
      srv.stdout.on("data",d=>{if(/running/.test(String(d))){clearTimeout(t);ok();}});
      srv.once("exit",code=>{clearTimeout(t);no(Error("Server exit "+code));});
    });
    browser=await chromium.launch();const errs=[];
    const ctx=async(width=1280)=>{
      const c=await browser.newContext({viewport:{width,height:780},isMobile:width<600,hasTouch:width<600,serviceWorkers:"block"});
      const p=await c.newPage();p.setDefaultTimeout(14000);p.on("pageerror",e=>errs.push(e.message));return p;
    };
    const api=(p,at,method="GET",body)=>p.evaluate(async({at,method,body})=>{
      const r=await fetch("/api/"+at,{method,headers:body?{"content-type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
      return {status:r.status,data:await r.json()};
    },{at,method,body});
    async function login(p,email,name,campaign){
      await p.goto(URL);await p.click("#ruHomeSignIn");
      if(name){await p.locator('#gate [data-g="up"]').click();await p.fill("#gName",name);}
      await p.fill("#gEmail",email);await p.fill("#gPass","password123");
      await p.click("#gateForm button[type=submit]");
      if(campaign){
        await p.waitForSelector("#dmForm");await p.fill("#dCamp",campaign);
        await p.click("#dmForm button[type=submit]");
      }
      if(campaign||!name)await p.waitForFunction(()=>Portal.cloud && /Characters saved/.test(document.querySelector("#storeBadge")?.textContent||""));
      else await p.waitForFunction(()=>Portal.signedIn());
    }
    const dm=await ctx(), player=await ctx(390), other=await ctx();
    await login(dm,"keeper@example.com","Keeper","The Upper Moon");
    const first=(await api(dm,"me")).data.campaigns[0];
    const second=(await api(dm,"campaigns","POST",{name:"The Other Moon",displayName:"Keeper"})).data;
    assert.ok(second.code);
    await login(player,"maker@example.com","Maker");
    await login(other,"other@example.com","Other","Private Campaign");
    const unrelated=(await api(other,"me")).data.campaigns[0];
    for(const c of [first,second,unrelated]){
      assert.equal((await api(player,"join","POST",{code:c.code,displayName:"Maker"})).status,200);
    }
    for(const [campaign,id,name] of [[first,"moon-one","Moon Ink"],[second,"moon-two","Paper Lantern"],[unrelated,"unrelated","Unrelated Spell"]]){
      assert.equal((await api(player,`campaigns/${campaign.id}/hbrequests/${id}`,"PUT",{data:{kind:"spell",name,ed:"2024",desc:"Pending fixture."}})).status,200);
    }
    assert.deepEqual((await api(player,"me/approvals")).data,{count:0,pending:[]});
    assert.equal((await api(player,"me/approval-preferences","PUT",{emailMode:"immediate"})).status,403);
    assert.equal((await api(dm,"me/approval-preferences","PUT",{emailMode:"invalid"})).status,400);
    await player.reload();await player.waitForFunction(()=>Portal.cloud);
    await player.click("#newsBtn");assert.equal(await player.locator("#approvalInbox").isVisible(),false);
    const mine=(await api(dm,"me/approvals")).data;
    assert.equal(mine.count,2);
    assert.deepEqual(new Set(mine.pending.map(x=>x.name)),new Set(["Moon Ink","Paper Lantern"]));
    assert.equal(mine.pending.some(x=>x.email||x.data),false);
    console.log("PASS DM inbox includes all and only campaigns the account runs");
    await dm.click("#newsBtn");
    const panel=dm.locator("#approvalInbox");
    await panel.getByText("2 pending",{exact:true}).waitFor();
    const unavailable="Email delivery is not available. Homebrew approval alerts appear here.";
    await panel.getByText(unavailable,{exact:true}).waitFor();
    assert.equal(await panel.locator("#approvalEmailMode").count(),0);
    assert.deepEqual((await api(dm,"me/approval-preferences")).data,{emailMode:"off",emailDelivery:false});
    // A previously saved preference must not be surfaced as working delivery.
    assert.equal((await api(dm,"me/approval-preferences","PUT",{emailMode:"daily"})).status,200);
    const next=await ctx(390);await login(next,"keeper@example.com");
    await next.click("#newsBtn");
    await next.locator("#approvalInbox").getByText(unavailable,{exact:true}).waitFor();
    assert.equal(await next.locator("#approvalEmailMode").count(),0);
    assert.deepEqual((await api(next,"me/approval-preferences")).data,{emailMode:"daily",emailDelivery:false});
    assert.ok(await next.locator("#approvalInbox").evaluate(x=>x.getBoundingClientRect().width<=innerWidth));
    console.log("PASS unavailable email controls stay hidden, preferences are retained, and in-app approvals remain accessible");
    await dm.locator("#newsClose").click();await dm.click("#newsBtn");
    await panel.getByText("2 pending",{exact:true}).waitFor();
    await panel.getByRole("button",{name:/Paper Lantern/}).click();
    const target=dm.locator('#hbReqBox [data-reqrow]').filter({hasText:"Paper Lantern"});
    await target.locator("details[open]").waitFor().catch(async e=>{
      console.error("Approval navigation",await dm.evaluate(()=>({
        tab:location.hash,campaign:Portal.campName(),savedTarget:!!sessionStorage.getItem("dmforge.approvalTarget"),
        rows:[...document.querySelectorAll("#hbReqBox [data-reqrow]")].map(x=>[x.dataset.reqrow,$("details",x)?.open]),
        toast:document.querySelector("#toast")?.textContent
      })));throw e;
    });
    assert.ok(await target.evaluate(el=>el.contains(document.activeElement)));
    assert.equal(await dm.evaluate(()=>Portal.campName()),"The Other Moon");
    await target.getByRole("button",{name:"Approve",exact:false}).filter({hasText:"✓"}).click();
    await target.waitFor({state:"detached"});
    await dm.click("#newsBtn");
    await panel.getByText("1 pending",{exact:true}).waitFor();
    assert.equal(await panel.getByRole("button",{name:/Paper Lantern/}).count(),0);
    assert.equal(await panel.getByRole("button",{name:/Moon Ink/}).count(),1);
    assert.deepEqual(errs,[]);
    console.log("PASS opening keeps pending state, cross-campaign link opens exact request, approval clears it");
  }finally{await browser?.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});

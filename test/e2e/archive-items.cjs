const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const build = path.resolve(__dirname,"../../public");
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
const server=http.createServer((req,res)=>{
  const raw=new URL(req.url,"http://localhost").pathname;
  const file=path.resolve(build,"."+(raw==="/" ? "/index.html" : decodeURIComponent(raw)));
  if(!file.startsWith(build+path.sep)) return res.writeHead(403).end();
  fs.readFile(file,(err,bytes)=>err ? res.writeHead(404).end() : res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream"}).end(bytes));
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
    const page=await browser.newPage({viewport:{width:1360,height:940},serviceWorkers:"block"});
    const errors=[]; page.on("pageerror",err=>errors.push(err.message));
    await page.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
    const url="http://127.0.0.1:"+server.address().port;
    await page.goto(url+"/#items");
    const q=page.locator("#itQ");
    await q.waitFor({state:"visible"}); await q.fill("Spelljamming Helm");
    assert.equal(await page.locator("#itList button").filter({hasText:"Spelljamming Helm"}).count(),0);
    await page.locator('label.opt:has(input[name="itEd"][value="2014"])').click();
    const row=page.locator("#itList button").filter({hasText:"Spelljamming Helm"});
    await row.waitFor({state:"visible"}); assert.equal(await row.count(),1); await row.click();
    let detail=page.locator("#itReader .sp-detail"); await detail.waitFor({state:"visible"});
    assert.match(await detail.innerText(),/Astral Adventurer's Guide.*p\. 23/s);
    assert.match(await detail.innerText(),/manual resolution/i);
    assert.equal(await detail.locator('[data-it="buy"]').count(),0);
    await q.fill("Adamantine Bar");
    const gear=page.locator("#itList button").filter({hasText:"Adamantine Bar"});
    await gear.waitFor({state:"visible"}); await gear.click();
    assert.match(await detail.innerText(),/Weight\s+Not listed/i);
    assert.match(await detail.innerText(),/Cost\s+Not listed/i);
    assert.equal(await detail.locator('[data-it="buy"]').count(),0);
    const results=await page.evaluate(()=>{
      itLoad();
      const out={};
      for(const ed of ["2014","2024"]){
        const rows=IT.data[ed].filter(x=>x.archiveManual);
        out[ed]=[rows.length,new Set(rows.map(x=>x.id)).size,rows.every(x=>x.ed===ed&&x.page&&x.src&&itFind(x.id)===x)];
      }
      const c=pcEnsure(generateCharacter({ed:"2014",cls:"Fighter",level:1,seed:"archive-qa",race:"Human",bg:"Sage",method:"array",bonus:"fixed"}));
      c.id="archive-qa"; c.inv=[]; c.coins={cp:0,sp:0,ep:0,gp:20,pp:0}; PCS.roster.push(c); IT.target=c.id; renderItTargets();
      const x=IT.data["2014"].find(x=>x.n==="Adamantine Bar");
      out.buy=itBuy(x); out.spoofed=itBuy({...x,archiveManual:false,gp:0});
      out.coinsBeforeGrant=c.coins.gp; out.countBeforeGrant=c.inv.length; out.grant=itGive(x,true);
      out.grantedRef=c.inv[0]?.ref===x.id;
      const all=Object.values(IT.data).flat().filter(x=>x.archiveManual);
      out.manual=all.every(x=>{const i={ref:x.id,n:x.n,eq:true,qty:1,attuned:true};return !itemRuleOf(i,x)&&!eqArmorOf(i,x.ed)&&!eqWeaponOf(i,x.ed)&&!legacyReplicaEligible(20,x)&&!artificerPlanEligible(20,x);});
      out.seeded=Array.from({length:20},(_,n)=>["2014","2024"].some(ed=>shopMake({type:"magic",size:"city",level:20,seed:"archive-"+n,ed}).stock.some(x=>itFind(x.id)?.archiveManual)||hoardRoll(3,"archive-"+n,ed).items.some(x=>x.archiveManual))).includes(true);
      return out;
    });
    assert.deepEqual(results,{"2014":[557,557,true],"2024":[174,174,true],buy:false,spoofed:false,coinsBeforeGrant:20,countBeforeGrant:0,grant:true,grantedRef:true,manual:true,seeded:false});
    await page.goto(url+"/#compendium");
    await page.locator("#compendiumEdition").selectOption("2014");
    await page.locator("#compendiumType").selectOption("Item");
    await page.locator("#compendiumQuery").fill("Spelljamming Helm");
    const cp=page.locator("#compendiumResults button").filter({hasText:"Spelljamming Helm"});
    await cp.waitFor({state:"visible"}); assert.equal(await cp.count(),1);
    assert.deepEqual(errors,[]);
    console.log("PASS: 731 stable source-specific items, Items and Compendium search, unknown prices/weight, private grant, non-automated stats/Artificer/shops/hoards");
  } finally { await browser?.close(); server.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

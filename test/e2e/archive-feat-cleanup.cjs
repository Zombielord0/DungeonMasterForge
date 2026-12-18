const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium, devices } = require("playwright");
const root = path.resolve(__dirname,"../../public"), mime = {".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://localhost").pathname;
  // This static fixture tests the offline guest reader, not sign-in.
  if(pathname==="/portal.js" && !fs.existsSync(path.join(root,"portal.js"))) return res.writeHead(200,{"content-type":"text/javascript"}).end("export {};");
  const file=path.resolve(root,"."+ (pathname==="/" ? "/index.html":decodeURIComponent(pathname)));
  if(!file.startsWith(root+path.sep)) return res.writeHead(403).end();
  fs.readFile(file,(err,bytes)=>err ? res.writeHead(404).end():res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream"}).end(bytes));
});
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
  const errors=[];
  try {
    for (const viewport of [{viewport:{width:1360,height:900}}, devices["iPhone 13"]]) {
      const context=await browser.newContext({...viewport,serviceWorkers:"block",reducedMotion:"reduce"});
      await context.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      const page=await context.newPage();
      page.on("pageerror",e=>errors.push(e.message));
      const url=`http://127.0.0.1:${server.address().port}/#compendium`;
      const checks=[
        ["2014","Feat","Agent of Order","Sigil and the Outlands","10"],
        ["2024","Feat","Bloodlust","Astarion's Book of Hungers","9"],
      ];
      for (const [ed,kind,name,book,p] of checks) {
        await page.goto(url);
        await page.locator("#compendiumResults [data-compendium-result]").first().waitFor();
        await page.locator("#compendiumEdition").selectOption(ed);
        await page.locator("#compendiumType").selectOption(kind);
        await page.locator("#compendiumQuery").fill(name);
        const row=page.locator("#compendiumResults [data-compendium-result]").filter({hasText:name});
        await row.first().waitFor(); assert.equal(await row.count(),1);
        assert.match(await row.innerText(),/Book reference/);
        await row.click();
        const ref=page.locator("#characterReference[open]");
        await ref.waitFor();
        const rules=ref.getByRole("tab",{name:"Rules"});
        if(await rules.count())await rules.click();
        const content=await ref.innerText();
        assert.ok(content.includes(book),content.slice(0,200));
        assert.match(content,new RegExp(`p\\.\\s*${p}\\b`));
        assert.match(content,/Reference only/);
      }
      await page.goto(url);
      await page.locator("#compendiumResults [data-compendium-result]").first().waitFor();
      const {references: archive}=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../../data/supplemental-option-references.json"),"utf8"));
      const references=archive.filter(r=>r.kind==="Feat");
      assert.equal(references.length,32);
      const matches=await page.evaluate(async expected => {
        const out=[];
        for (const ed of ["2014","2024"]) {
          const {rows}=await compendiumMatches({ed,type:"Feat"});
          for(const want of expected.filter(r=>r.ed===ed)){
            const same=rows.filter(r=>r.name===want.name && r.source===dmBook(want.src).name && r.group==="Book reference");
            const other=featInfo(ed==="2014"?"2024":"2014",want.name);
            out.push([same.length,!!featInfo(ed,want.name),other?.[6]===want.src]);
          }
        }
        return out;
      },references);
      assert.deepEqual(matches,references.map(()=>[1,false,false]));
      await context.close();
    }
    assert.deepEqual(errors,[]);
    console.log("PASS: 32 exact Compendium references and two edition/source pages, desktop and mobile reference-only search, unchanged character selectors");
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});

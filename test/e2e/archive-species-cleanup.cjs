const assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium, devices } = require("playwright");
const root = path.resolve(__dirname, "../../public");
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server = http.createServer((req,res)=>{
  const pathname = new URL(req.url,"http://localhost").pathname;
  // Guest fixture intentionally does not load the hosted sign-in module.
  if(pathname==="/portal.js" && !fs.existsSync(path.join(root,"portal.js"))) return res.writeHead(200,{"content-type":"text/javascript"}).end("export {};");
  const file = path.resolve(root,"."+ (pathname==="/" ? "/index.html" : decodeURIComponent(pathname)));
  if(!file.startsWith(root+path.sep)) return res.writeHead(403).end();
  fs.readFile(file,(err,bytes)=>err?res.writeHead(404).end():res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream"}).end(bytes));
});
const expected = [
  ["psk",17,"Aetherborn","Born of Aether"],["psk",19,"Dwarf (Kaladesh)","Artisan's Expertise"],
  ["psk",23,"Vedalken","Aether Lore"],["psa",17,"Khenra","Khenra Twins"],
  ["psa",19,"Minotaur (Amonkhet)","Natural Weapon"],["psa",21,"Naga","Speed Burst"],
  ["psx",15,"Orc (Ixalan)","Savage Attacks"],["psx",17,"Siren","Siren's Song"]
];
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  let browser;
  try{
    browser = await chromium.launch();
    for (const viewport of [{viewport:{width:1300,height:900}}, devices["iPhone 13"]]){
      const context = await browser.newContext({...viewport,serviceWorkers:"block"});
      await context.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
      const page=await context.newPage(), errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.goto("http://127.0.0.1:"+ server.address().port +"/#compendium");
      await page.waitForFunction(()=>typeof compendiumMatches==="function"&&Object.keys(PC_RACES["2014"]).length);
      const census = await page.evaluate(async (cases)=>{
        const old= (await compendiumMatches({ed:"2014",type:"Species"})).rows;
        const newRows=(await compendiumMatches({ed:"2024",type:"Species"})).rows;
        const picked=cases.map(([src,page,name,trait])=>{
          const book=dmBook(src).name;
          const matches=old.filter(r=>r.group==="Book reference"&&r.name===name&&r.source===book);
          const foundInNew=newRows.some(r=>r.name===name&&r.source===book);
          const playable=campaignRaceChoices("2014").some(key=>{
            const r=PC_RACES["2014"][key];
            return r?.src===src && (r.catalogEntry?.name || r.name || key)===name;
          });
          return {matches:matches.length,foundInNew,playable, name, book, page, trait};
        });
        const dialogs=[];
        for(const e of picked){
          const row=old.find(r=>r.group==="Book reference"&&r.name===e.name&&r.source===e.book);
          if(!row) continue;
          const anchor=document.createElement("button");document.body.append(anchor);
          await row.open(anchor);
          const dialog=document.querySelector("#characterReference[open]");
          const tabs=[...dialog.querySelectorAll("[data-book-overview] [role=tab]")];
          const panes=[...dialog.querySelectorAll("[data-book-overview] [role=tabpanel]")];
          dialogs.push({tab:tabs[0]?.textContent,overview:panes[0]?.textContent||"",rules:panes[1]?.textContent||"",
            source:panes[0]?.querySelector('a[href^="https://media.wizards.com/"]')?.href});
          dialog.close();anchor.remove();
        }
        const blocked= { ...blankCampaign(), sourceRules:{edition:"2014",books:[],homebrew:false,strict:true} };
        Store.save(blocked); activeId=blocked.id;
        const blockedRows=(await compendiumMatches({ed:"2014",type:"Species"})).rows;
        const leaks=picked.filter(e=>blockedRows.some(r=>r.name===e.name&&r.source===e.book));
        return {picked,dialogs,leaks};
      },expected);
      assert.equal(census.dialogs.length,8);
      assert.equal(census.leaks.length,0);
      census.picked.forEach((e,i)=>{
        const box=census.dialogs[i];
        assert.deepEqual([e.matches,e.foundInNew,e.playable],[1,false,false],e.name);
        assert.equal(box.tab,"Overview");
        assert.ok(box.source?.includes(".pdf#page="),e.name+" needs a page-specific link");
        for(const label of ["Appearance",e.book,"p. "+e.page]) assert.ok(box.overview.includes(label),e.name+" "+label);
        for(const label of ["Reference only",e.book,"p. "+e.page,e.trait]) assert.ok(box.rules.includes(label),e.name+" "+label);
      });
      assert.match(census.dialogs[0].rules,/two other ability scores of your choice/);
      assert.match(census.dialogs[1].rules,/two kinds of artisan’s tools/);
      assert.deepEqual(errors,[]);
      await context.close();
    }
    console.log("PASS: 8 exact species printings on desktop/mobile, source and page, no playable rows, strict source gates and key trait repairs");
  }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});

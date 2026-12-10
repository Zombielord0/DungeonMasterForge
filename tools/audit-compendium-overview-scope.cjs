// npm run build, then node tools/audit-compendium-overview-scope.cjs [output.json].
// Read-only inventory of rendered search rows; not an exact-printing or release acceptance denominator.
const { createServer }=require("node:http"), {readFileSync}=require("node:fs"), {resolve,extname}=require("node:path"), assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=resolve(__dirname, "..", "public");
const types={".html":"text/html",".js":"application/javascript",".json":"application/json",".css":"text/css"};
const server=createServer((req,res)=>{
  const path=new URL(req.url,"http://local").pathname;
  const f=resolve(root,"."+ (path==="/" ? "/index.html":path));
  try { if (!f.startsWith(root+"/")) throw Error("avoid traversal"); const data=readFileSync(f);res.setHeader("Content-Type",types[extname(f)]||"application/octet-stream");res.end(data); } catch { res.writeHead(404);res.end(); }
});
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const b=await chromium.launch();try{
    const c=await b.newContext({serviceWorkers:"block"});await c.addInitScript(()=>localStorage.setItem("dmforge.offline","1"));
    const page=await c.newPage();page.on("pageerror",err=>{throw err});
    await page.goto("http://127.0.0.1:"+server.address().port+"/#character");
    await page.waitForFunction(()=>typeof pcEnsure==="function"&&typeof actApply==="function");
    const report=await page.evaluate(async ()=>{
      if(!(await dmLoadExtraMonsters())) throw Error("Supplemental monster assets did not load");
      const editions={};
      for(const ed of ["2014","2024"]){
        const {rows,notice}=await compendiumMatches({query:"",ed});
        if(notice)throw Error(notice);
        const byKind={}, families=new Map();
        for(const kind of compendiumTypes) byKind[kind]={rows:0,bookReference:0,explicitReferenceOnly:0,glossary:0,homebrew:0};
        for(const row of rows){
          const n=byKind[row.kind] ||= {rows:0,bookReference:0,explicitReferenceOnly:0,glossary:0,homebrew:0};
          n.rows++;
          if(row.group==="Book reference")n.bookReference++;
          if(/Reference only/.test(row.group))n.explicitReferenceOnly++;
          if(row.group==="Rules glossary")n.glossary++;
          if(row.source==="Homebrew")n.homebrew++;
          const k=JSON.stringify([row.kind,row.name.toLowerCase(),row.source]);
          const f=families.get(k)||[];f.push({name:row.name,kind:row.kind,source:row.source,group:row.group});families.set(k,f);
        }
        editions[ed]={rows:rows.length,byKind,sharedDisplayIdentities:[...families.values()].filter(f=>f.length>1)};
      }
      return {editions};
    });
    const out=process.argv[2];if(out)require("node:fs").writeFileSync(out,JSON.stringify(report,null,2));
    for(const [ed,r] of Object.entries(report.editions))console.log(ed,r.rows,JSON.stringify(r.byKind), "ambiguous display groups",r.sharedDisplayIdentities.length);
  } finally {await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

// Phase 9: read-only certification of normalized, private metadata snapshots.
// This is an audit scaffold, not a source reviewer or an import adapter.
// Keep inputs and generated reports outside the repository and deployment.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export function certify(input) {
 const fail=m=>{throw Error(m)};
 const str=v=>typeof v==="string"&&v.trim().length>0&&v===v.trim();
 const identity=r=>JSON.stringify([r.kind,r.name,r.source,r.edition,r.printing]);
 const norm=v=>v.normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ");
 const sha=v=>typeof v==="string"&&/^[a-f0-9]{40}$/.test(v);
 const groups=["master","ledger","catalog"];
 if(!input||input.version!==1||!sha(input.catalogCommit)||!groups.every(k=>Array.isArray(input[k])))fail("Invalid certification input or catalog commit");
 if(!Number.isSafeInteger(input.expectedMasterCount)||input.expectedMasterCount<1||input.master.length!==input.expectedMasterCount)fail("Master count mismatch");
 const errors=[],counts={recovered:input.master.length,reviewed:0,approved:0,integrated:0,playableVerified:0,blocked:0,missing:0}, byEdition={"2014":0,"2024":0};
 const maps={};
 for(const group of groups){
  const map=new Map(),ids=new Set();
  for(const r of input[group]){
   if(!r||!["stableId","kind","name","source","printing"].every(k=>str(r[k]))||!Object.hasOwn(byEdition,r.edition))fail("Invalid record identity in "+group);
   const key=identity(r);
   if(map.has(r.stableId)||ids.has(key))fail("Duplicate ID or printing identity in "+group);
   map.set(r.stableId,r);ids.add(key);
  }
  maps[group]=map;
 }
 // Every record in the private master receives exactly one ledger disposition.
 for(const [id,l] of maps.ledger)if(!maps.master.has(id))errors.push({id,code:"ORPHAN_LEDGER"});
 const aliasOwners=new Map();
 const candidates=new Map();
 for(const [id,c] of maps.catalog){
  if(typeof c.homebrew!=="boolean"||typeof c.playable!=="boolean"||!Array.isArray(c.aliases)||!c.aliases.every(str))fail("Invalid catalog metadata");
  const m=maps.master.get(id),l=maps.ledger.get(id);
  if(c.homebrew&&m)errors.push({id,code:"HOMEBREW_ID_COLLISION"});
  if(m&&identity(m)!==identity(c))errors.push({id,code:"CATALOG_IDENTITY_MISMATCH"});
  if(c.playable&&!c.homebrew&&(!m||!l||l.disposition!=="approved"))errors.push({id,code:"UNAPPROVED_PLAYABLE"});
  if(c.playable&&!c.homebrew)for(const name of new Set([c.name,...c.aliases].map(norm))){
   const key=JSON.stringify([c.kind,c.source,c.edition,c.printing,name]),owner=aliasOwners.get(key);
   if(owner&&owner!==id)errors.push({id,code:"AMBIGUOUS_ALIAS"});
   aliasOwners.set(key,id);
  }
 }
 for(const [id,m] of maps.master){
  byEdition[m.edition]++;
  const l=maps.ledger.get(id),c=maps.catalog.get(id);
  const integrated=!!c&&!c.homebrew&&c.playable&&identity(c)===identity(m);
  if(integrated)counts.integrated++;
  if(!l){counts.missing++;errors.push({id,code:"MISSING_LEDGER"});continue}
  if(identity(l)!==identity(m)){counts.blocked++;errors.push({id,code:"LEDGER_IDENTITY_MISMATCH"});continue}
  const validDeps=Array.isArray(l.dependencies)&&l.dependencies.every(str)&&new Set(l.dependencies).size===l.dependencies.length;
  const reviewed=l.sourceVerified===true&&l.descriptionComplete===true&&Array.isArray(l.mechanics)&&l.mechanics.length>0&&l.mechanics.every(x=>x&&str(x.rule)&&["verified","not-applicable"].includes(x.status)&&str(x.evidence))&&str(l.sourceLocator);
  if(reviewed)counts.reviewed++;
  const approved=l.disposition==="approved"&&reviewed&&l.distributionCleared===true&&str(l.licenseEvidence)&&validDeps;
  if(approved)counts.approved++;
  const runtime=l.runtimeVerified===true&&l.testCommit===input.catalogCommit&&str(l.testEvidence);
  let depOK=validDeps;
  if(validDeps)for(const dep of l.dependencies){
   const d=maps.catalog.get(dep),dl=maps.ledger.get(dep),dm=maps.master.get(dep);
   if(dep===id||!d||!dl||!dm||d.homebrew||!d.playable||d.edition!==m.edition||identity(d)!==identity(dm)||dl.disposition!=="approved"){depOK=false;errors.push({id,code:"UNRESOLVED_DEPENDENCY",dependency:dep})}
  }
  if(!["approved","blocked","missing","excluded"].includes(l.disposition))errors.push({id,code:"INVALID_DISPOSITION"});
  if(l.disposition==="approved"&&(!approved||!integrated||!runtime||!depOK))errors.push({id,code:"APPROVAL_GATE_FAILED"});
  if(l.disposition!=="approved"&&!str(l.blocker))errors.push({id,code:"MISSING_BLOCKER"});
  if(l.disposition==="missing")counts.missing++;
  else if(l.disposition!=="approved"||!approved||!integrated||!runtime||!depOK)counts.blocked++;
  else candidates.set(id,l.dependencies);
 }

 // A catalog dependency must itself satisfy every gate, including its own
 // dependencies. Start with ready leaves and resolve dependents iteratively.
 const dependents=new Map(), remaining=new Map(), verified=[];
 for(const [id,deps] of candidates){
  remaining.set(id,deps.length);
  if(!deps.length)verified.push(id);
  for(const dep of deps){
   if(!dependents.has(dep))dependents.set(dep,[]);
   dependents.get(dep).push(id);
  }
 }
 for(let i=0;i<verified.length;i++){
  for(const dependent of dependents.get(verified[i])||[]){
   const count=remaining.get(dependent)-1;
   remaining.set(dependent,count);
   if(count===0)verified.push(dependent);
  }
 }
 const verifiedIds=new Set(verified);
 counts.playableVerified=verifiedIds.size;
 // Remaining edges lead to an unverified prerequisite or a dependency cycle.
 for(const [id,deps] of candidates){
  if(verifiedIds.has(id))continue;
  counts.blocked++;
  errors.push({id,code:"APPROVAL_GATE_FAILED"});
  for(const dependency of deps){
   if(!verifiedIds.has(dependency))errors.push({id,code:"DEPENDENCY_NOT_VERIFIED",dependency});
  }
 }

 errors.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),"en"));
 return {version:1,catalogCommit:input.catalogCommit,counts,byEdition,errors,gate:errors.length===0&&counts.playableVerified===counts.recovered?"PASS":"BLOCKED"};
}
function selfTest(){
 const commit="a".repeat(40), base={stableId:"s1",kind:"Spell",name:"Fixture",source:"fixture",edition:"2024",printing:"1"};
 const ledger={...base,sourceVerified:true,descriptionComplete:true,sourceLocator:"fixture p1",mechanics:[{rule:"fixture",status:"verified",evidence:"fixture test"}],distributionCleared:true,licenseEvidence:"fixture permission",dependencies:[],disposition:"approved",runtimeVerified:true,testCommit:commit,testEvidence:"fixture run"};
 const input={version:1,catalogCommit:commit,expectedMasterCount:1,master:[base],ledger:[ledger],catalog:[{...base,homebrew:false,playable:true,aliases:[]}]};
 let passed=0;
 const check=(name,fn)=>{if(!fn())throw Error("Self-test failed: "+name);passed++};
 const variant=(patch)=>({...input,...patch});
 check("complete",()=>certify(input).gate==="PASS");
 check("missing ledger",()=>certify(variant({ledger:[]})).errors.some(e=>e.code==="MISSING_LEDGER"));
 check("unapproved playable",()=>certify(variant({ledger:[{...ledger,disposition:"blocked",blocker:"pending"}]})).errors.some(e=>e.code==="UNAPPROVED_PLAYABLE"));
 check("stale runtime",()=>certify(variant({ledger:[{...ledger,testCommit:"b".repeat(40)}]})).gate==="BLOCKED");
 check("edition mismatch",()=>certify(variant({catalog:[{...input.catalog[0],edition:"2014"}]})).errors.some(e=>e.code==="CATALOG_IDENTITY_MISMATCH"));
 check("unresolved dependency",()=>certify(variant({ledger:[{...ledger,dependencies:["missing"]}]})).errors.some(e=>e.code==="UNRESOLVED_DEPENDENCY"));
 check("homebrew collision",()=>certify(variant({catalog:[{...input.catalog[0],homebrew:true}]})).errors.some(e=>e.code==="HOMEBREW_ID_COLLISION"));
 check("release clearance",()=>certify(variant({ledger:[{...ledger,distributionCleared:false}]})).gate==="BLOCKED");
 check("placeholder evidence",()=>certify(variant({ledger:[{...ledger,descriptionComplete:false}]})).gate==="BLOCKED");
 check("duplicate",()=>{try{certify(variant({master:[base,base],expectedMasterCount:2}));return false}catch{return true}});
 check("count mismatch",()=>{try{certify(variant({expectedMasterCount:2}));return false}catch{return true}});
 check("deterministic",()=>JSON.stringify(certify(input))===JSON.stringify(certify(input)));
 return passed;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 try {
  if(process.argv.length!==3)throw Error("Usage: node tools/compendium-certification.mjs --self-test OR <private-normalized-input.json>");
  if(process.argv[2]==="--self-test"){console.log(selfTest()+" synthetic assertions passed");}
  else {
   const report=certify(JSON.parse(readFileSync(process.argv[2],"utf8")));
   // Only counts and disposition are printed; private stable IDs remain in the in-memory API result.
   console.log(JSON.stringify({version:report.version,catalogCommit:report.catalogCommit,counts:report.counts,byEdition:report.byEdition,errorCount:report.errors.length,gate:report.gate},null,2));
   if(report.gate!=="PASS")process.exitCode=1;
  }
 } catch {console.error("Certification input or self-test failed. Inspect private inputs locally.");process.exitCode=2}
}

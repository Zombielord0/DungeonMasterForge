// Build-time boundary for independently reviewed, distribution-cleared compact catalog data.
const EDS = ["2014", "2024"];
const CATALOG = { Spell:"extra-spells", Item:"extra-items", Monster:"extra-monsters", Background:"extra-options" };
const names = r => [r.n,...(r.aliases || [])].filter(Boolean).map(n=>n.toLowerCase());
const key = e => JSON.stringify([e.kind,e.name,e.src,e.ed]);
const okText = t => typeof t === "string" && !!t.trim() &&
 !/^\s*(?:loading\b|placeholder\b|reference only\b|[^\n.]{0,140}\b(?:page|p\.)\s*\d+\s*[.!]?\s*$)/i.test(t) &&
 !/\b(?:see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules|not its rules text|rules text (?:is )?(?:unavailable|not included|not reproduced)|a short summary\.\s*see)\b/i.test(t);
const fail = m => {throw new Error("Recovered content: "+m);};
// Some published digital-only source records have no printed page. Preserve the
// catalog's missing page, but require a reviewed exact source locator for replacements.
const validItemLocator=(e,p)=>{
 if(Number.isInteger(p.page)&&p.page>=1)return true;
 const s=e.review?.sourceLocator;
 return p.page===undefined&&s?.kind==="markdown"&&okText(s.file)&&/^[a-f0-9]{64}$/.test(s.sha256||"")&&
  Array.isArray(s.lines)&&s.lines.length===2&&s.lines.every(n=>Number.isSafeInteger(n)&&n>0)&&s.lines[0]<=s.lines[1]&&
  Array.isArray(p.rulesSourceLines)&&JSON.stringify(p.rulesSourceLines)===JSON.stringify(s.lines)&&okText(p.rulesSource);
};
export function validateRecoveryManifest(m,books) {
 if (!m || m.version!==1 || !Array.isArray(m.entries)) fail("invalid manifest");
 const ids=new Set(),targets=new Set();
 for(const e of m.entries) {
  if(!e || !Object.hasOwn(CATALOG,e.kind) || !EDS.includes(e.ed) || !Object.hasOwn(books,e.src) || typeof e.name!=="string" || !e.name.trim() || typeof e.stableId!=="string" || !e.stableId.trim() || !["replace","promote"].includes(e.action)) fail("invalid or unsupported record identity");
  if(e.catalog!==undefined&&(e.action!=="replace"||!((e.catalog==="core-items"&&e.kind==="Item")||(e.catalog==="core-spells"&&e.kind==="Spell")||(e.catalog==="core-monsters"&&e.kind==="Monster")))) fail("unsupported catalog target: "+e.name);
  if(ids.has(e.stableId)||targets.has(key(e))) fail("duplicate stable ID or target");
  ids.add(e.stableId);targets.add(key(e));
  if(e.releaseGate!=="PASS"||e.productionReady!==true||!["sourceVerified","mechanicsVerified","dependenciesVerified","runtimeVerified","distributionCleared"].every(k=>e.review?.[k]===true)||typeof e.review.evidence!=="string"||!e.review.evidence.trim()) fail("approval missing: "+e.name);
  const p=e.payload;
  if(e.dependencies!==undefined){
   if(!Array.isArray(e.dependencies)||e.dependencies.some(d=>!d||!["Spell","Item","Monster"].includes(d.kind)||!okText(d.name)||!(d.src==="srd"||Object.hasOwn(books,d.src))||d.ed!==e.ed||(d.kind==="Spell"&&(!Number.isInteger(d.level)||d.level<0||d.level>9))||(d.kind!=="Spell"&&d.level!==undefined))||new Set(e.dependencies.map(d=>JSON.stringify([d.kind,d.name,d.src,d.ed,d.level]))).size!==e.dependencies.length)fail("invalid dependency contract: "+e.name);
  }
  if(!p||(e.kind==="Background"?p.name:p.n)!==e.name||p.src!==e.src||p.ed!==e.ed||p.ref||p.referenceOnly||p.rulesSummary||p.referenceSummary||p.pend||p.hb||p.shadow) fail("identity or release state mismatch");
  if(e.kind==="Spell") {
   const conditional = p.backgroundLists;
   if (conditional !== undefined && (!Array.isArray(conditional) || !conditional.length ||
     conditional.some(b => !b || typeof b.name !== "string" || !b.name.trim() || !Object.hasOwn(books,b.src)) ||
     new Set(conditional.map(b=>JSON.stringify([b.name,b.src]))).size !== conditional.length)) fail("invalid background spell eligibility: "+e.name);
   if(!Number.isInteger(p.l)||p.l<0||p.l>9||!Array.isArray(p.c)||(!p.c.length&&!conditional?.length)||!p.c.every(x=>typeof x==="string"&&x.trim())||!["s","t","r","du"].every(k=>typeof p[k]==="string"&&p[k].trim())||!["cp","m","h","dt","at","sv"].every(k=>typeof p[k]==="string")||![0,1].includes(p.co)||![0,1].includes(p.ri)||!okText(p.d)||(p.h&&!okText(p.h))) fail("incomplete spell: "+e.name);
  } else if(e.kind==="Background") {
   // This contract covers legacy backgrounds only. Revised ability scores and Origin feats need their own adapter.
   if(e.ed!=="2014"||p.kind!=="background"||p.book!==true||typeof p.id!=="string"||!p.id.trim()||
      !Array.isArray(p.skills)||p.skills.length!==2||new Set(p.skills).size!==2||!p.skills.every(okText)||
      !okText(p.desc)||!Array.isArray(p.feature)||p.feature.length!==2||!p.feature.every(okText)||
      typeof p.tools!=="string"||typeof p.lang!=="string"||
      (p.tools&&!okText(p.tools))||(p.lang&&!okText(p.lang))||
      !Array.isArray(p.gearItems)||!p.gearItems.length||!p.gearItems.every(okText)||
      !Number.isFinite(p.gp)||p.gp<0||!Array.isArray(p.choices)||
      p.choices.some(c=>!c||!okText(c.id)||!okText(c.label)||!okText(c.rules)) ||
      new Set(p.choices.map(c=>c.id)).size!==p.choices.length) fail("incomplete legacy background: "+e.name);
   for(const c of p.choices) {
    if(c.selection===undefined) continue; // noninteractive contract remains a review requirement
    const s=c.selection;
    if(!s||!["language","tool","detail"].includes(s.effect)||!Number.isInteger(s.count)||s.count<1||
       !Array.isArray(s.options)||(!s.open&&s.options.length<s.count)||
       (s.open!==undefined&&(s.open!==true||s.effect!=="language"))||
       s.options.some(o=>!okText(o)||o.length>120)||new Set(s.options.map(o=>o.toLowerCase())).size!==s.options.length||
       (s.equipment!==undefined&&(s.open||!["tool","detail"].includes(s.effect)||!s.equipment||typeof s.equipment!=="object"||Array.isArray(s.equipment)||
         Object.keys(s.equipment).length!==s.options.length||s.options.some(o=>!Object.hasOwn(s.equipment,o)||!okText(s.equipment[o]))))) fail("invalid background selection: "+e.name+" / "+c.id);
   }
   if(p.choices.some(c=>c.selection?.equipment)&&p.deferStartingEquipment!==true) fail("choice equipment must be deferred: "+e.name);
   if(p.deferStartingEquipment!==undefined&&p.deferStartingEquipment!==true) fail("invalid deferred equipment contract: "+e.name);
   if(p.startingCoins!==undefined&&(!p.deferStartingEquipment||p.gp!==0||!p.startingCoins||typeof p.startingCoins!=="object"||Array.isArray(p.startingCoins)||Object.keys(p.startingCoins).some(k=>!["cp","sp","ep","gp","pp"].includes(k)||!Number.isSafeInteger(p.startingCoins[k])||p.startingCoins[k]<0))) fail("invalid starting coin denomination: "+e.name);
   if(p.coverGuilds!==undefined){
    const q=p.choices.find(c=>c.id===p.coverGuildChoice)?.selection;
    if(!p.deferStartingEquipment||!Array.isArray(p.coverGuilds)||!p.coverGuilds.length||p.coverGuilds.some(g=>!g||!okText(g.name)||g.name===e.name||g.src!==e.src)||
      new Set(p.coverGuilds.map(g=>g.name)).size!==p.coverGuilds.length||!q||q.effect!=="detail"||q.count!==1||q.open||q.equipment||
      q.options.length!==p.coverGuilds.length||p.coverGuilds.some(g=>!q.options.includes(g.name))) fail("invalid cover guild equipment contract: "+e.name);
   }
   if(p.spellListExtensions!==undefined&&(!Array.isArray(p.spellListExtensions)||!p.spellListExtensions.length||
      p.spellListExtensions.some(s=>!s||!okText(s.name)||!(s.src==="srd"||Object.hasOwn(books,s.src))||!Number.isInteger(s.level)||s.level<0||s.level>9)||
      new Set(p.spellListExtensions.map(s=>JSON.stringify([s.name,s.src,s.level]))).size!==p.spellListExtensions.length)) fail("invalid background spell dependencies: "+e.name);
  } else if(e.kind==="Item") {
   if(!["cat","type","r"].every(k=>typeof p[k]==="string"&&p[k].trim())||(e.catalog!=="core-items"&&!okText(p.k))||(e.catalog==="core-items"&&((p.k!==undefined&&!okText(p.k))||!validItemLocator(e,p)))||!Number.isFinite(p.rk)||typeof p.att!=="string"||typeof p.cons!=="boolean"||typeof p.base!=="boolean"||!okText(p.d)) fail("incomplete item: "+e.name);
  } else {
   if(!["type","size","al","speed","hd","senses","lang"].every(k=>typeof p[k]==="string"&&p[k].trim())||![p.cr,p.ac,p.hp].every(Number.isFinite)||p.hp<0||p.ac<0||!Array.isArray(p.scores)||p.scores.length!==6||!p.scores.every(Number.isFinite)||!Array.isArray(p.actions)||(!p.actions.length&&!okText(e.review.noPrintedActionsEvidence))||!Array.isArray(p.traits)) fail("incomplete or unsupported dynamic monster: "+e.name);
   for(const s of ["traits","actions","bonus","reacts","legend","lair","mythic"]) if(p[s]!==undefined&&(!Array.isArray(p[s])||!p[s].every(a=>Array.isArray(a)&&okText(a[0])&&okText(a[1])))) fail("incomplete monster feature: "+e.name+" / "+s);
   if(p.regional!==undefined&&!completeRegional(p.regional)) fail("incomplete monster regional effects: "+e.name);
   if(p.legN!==undefined&&(!Number.isInteger(p.legN)||p.legN<0)) fail("invalid monster legendary budget: "+e.name);
   if(p.legLair!==undefined&&(!Number.isInteger(p.legLair)||p.legLair<0)) fail("invalid monster lair legendary budget: "+e.name);
  }
 }
 return m.entries;
}
export function applyRecoveredContent(catalog,original,entries,refs) {
 const data=original.slice();
 for(const e of entries.filter(x=>!x.catalog&&CATALOG[x.kind]===catalog)) {
  const hits=data.map((x,i)=>({x,i})).filter(({x})=>(e.kind==="Background"?x.kind==="background"&&x.name===e.name:x.n===e.name)&&x.src===e.src&&(!x.ed||x.ed==="both"||x.ed===e.ed));
  if(hits.length>1) fail("ambiguous source record: "+e.name);
  const hit=hits[0],p={...e.payload,recoveryId:e.stableId};
  if(hit&&(!hit.x.ed||hit.x.ed==="both")) fail("shared record requires explicit edition migration: "+e.name);
  if(data.some(x=>x.recoveryId===e.stableId&&(!hit||x!==hit.x))) fail("stable ID already in use");
  if(e.kind==="Background"&&data.some(x=>x!==hit?.x&&(x.id===p.id||(x.kind==="background"&&x.name===p.name&&(!x.ed||x.ed==="both"||x.ed===e.ed))))) fail("background ID or name collision: "+e.name);
  if(p.k&&data.some(x=>x.k===p.k&&(!hit||x!==hit.x))) fail("duplicate item key");
  if(e.action==="replace") {
   if(!hit||(hit.x.recoveryId&&hit.x.recoveryId!==e.stableId)) fail("missing or different replacement target");
   if(hit.x.k!==undefined&&p.k!==hit.x.k) fail("existing item key cannot change");
   if(hit.x.id!==undefined&&p.id!==hit.x.id) fail("existing record ID cannot change");
   data[hit.i]=p;
  } else {
   if(hit) fail("promotion would duplicate a record");
   if(refs.filter(r=>r.kind===e.kind&&r.name===e.name&&r.src===e.src&&(r.ed||"2014")===e.ed).length!==1) fail("promotion requires exactly one source reference");
   data.push(p);
  }
 }
 return data;
}
export function appendReferenceSpells(data,core,legacy,refs,told,books) {
 const globalHave=new Set([...core["2014"],...core["2024"],...data].flatMap(names));
 const have=Object.fromEntries(EDS.map(ed=>[ed,new Set([...core[ed],...(ed==="2014"?legacy:[]),...data.filter(x=>!x.ed||x.ed===ed)].flatMap(names))]));
 const out=data.slice(),added=[];
 const AB={strength:"STR",dexterity:"DEX",constitution:"CON",intelligence:"INT",wisdom:"WIS",charisma:"CHA"},cap=t=>String(t||"").replace(/\b\w/g,ch=>ch.toUpperCase());
 function make(row,referenceOnly) {
  const f=Object.fromEntries(row.details||[]),book=books[row.src]?.name||row.src,exact=told[row.name+"|"+row.src],summary=exact||told[row.name];
  return {n:row.name,l:f.Level==="Cantrip"?0:+f.Level||0,s:f.School||"",c:[],t:f["Casting time"]||"",r:exact?.r||f.Range||"",
    cp:String(f.Components||"").replace(/[^VSM]/g,""),m:exact?.m||"",du:cap(f.Duration),co:/concentration/i.test(f.Duration||"")?1:0,ri:f.Ritual?1:0,
    d:summary?summary.d+"\n\nFrom "+book+", page "+row.page+".":"From "+book+", page "+row.page+". The Forge lists this spell's details but not its rules text: see the book.",
    h:summary?.h||"",dt:summary?.dt||cap(String(f["Damage types"]||"").split(/,\s*/)[0]),at:"",sv:AB[String(f["Saving throws"]||"").split(/,\s*/)[0].toLowerCase()]||"",
    src:row.src,ref:true,page:row.page,ed:row.ed||"2014",referenceSummary:!!summary,
    ...(summary?.manualEffects?{manualEffects:true}:{}),...(referenceOnly?{referenceOnly:true}:{})};
 }
 // Preserve existing numeric catalog positions. Only append new edition-specific references at the end.
 for(const row of refs) if(row.kind==="Spell"&&!globalHave.has(row.name.toLowerCase())) {
  const p=make(row,false);if(!EDS.includes(p.ed))fail("unknown spell edition");out.push(p);globalHave.add(row.name.toLowerCase());have[p.ed].add(row.name.toLowerCase());
 }
 for(const row of refs) if(row.kind==="Spell") {
  const ed=row.ed||"2014";if(!EDS.includes(ed))fail("unknown spell edition");
  if(have[ed].has(row.name.toLowerCase()))continue;
  const p=make(row,true);out.push(p);added.push(p);have[ed].add(row.name.toLowerCase());
 }
 return {data:out,added};
}

// Append exact printing shells only after existing aliases and approved recovery have run.
// Never copy a description or class list from another printing merely because its name matches.
// A summary in our own words reaches a printing only through its own "Name|book" key in data/reference-spell-text.json
// (owner, 2026-12-01), never through a plain name that may belong to a different spell from another book.
export function appendExactSpellReferences(data,core,legacy,refs,links,books,told={}){
 const out=data.slice(),added=[];
 const key=(ed,src,name,page)=>JSON.stringify([ed,src||"srd",name,page??null]);
 const existing=new Set();
 for(const ed of EDS){
  for(const x of [...core[ed],...(ed==="2014"?legacy:[]),...data.filter(x=>!x.ed||x.ed===ed)])existing.add(key(ed,x.src,x.n,x.page));
 }
 const linked=new Set(links.map(({entry:e,reference:r})=>key(e.ed,e.src,e.name,r.page)));
 const AB={strength:"STR",dexterity:"DEX",constitution:"CON",intelligence:"INT",wisdom:"WIS",charisma:"CHA"};
 for(const row of refs){
  if(row.kind!=="Spell")continue;
  const ed=row.ed||"2014",id=key(ed,row.src,row.name,row.page);
  if(!EDS.includes(ed)||existing.has(id)||linked.has(id))continue;
  const f=Object.fromEntries(row.details||[]),level=f.Level==="Cantrip"?0:Number(f.Level),summary=told[row.name+"|"+row.src];
  const p={n:row.name,src:row.src,ed,page:row.page,l:Number.isInteger(level)&&level>=0&&level<=9?level:0,s:f.School||"",c:[],t:f["Casting time"]||"",r:summary?.r||f.Range||"",cp:String(f.Components||"").replace(/[^VSM]/g,""),m:summary?.m||"",du:f.Duration||"",co:/concentration/i.test(f.Duration||"")?1:0,ri:f.Ritual?1:0,d:summary?summary.d+"\n\nFrom "+(books[row.src]?.name||row.src)+", page "+row.page+".":"From "+(books[row.src]?.name||row.src)+", page "+row.page+". Complete rules for this exact printing are not included; see the sourcebook.",h:summary?.h||"",dt:summary?.dt||String(f["Damage types"]||"").split(/,\s*/)[0],at:"",sv:AB[String(f["Saving throws"]||"").split(/,\s*/)[0].toLowerCase()]||"",ref:true,referenceOnly:true,referenceSummary:!!summary,...(summary?.manualEffects?{manualEffects:true}:{})};
  out.push(p);added.push(p);existing.add(id);
 }
 return {data:out,added};
}

// Evaluate approved background dependencies against the actual emitted spell catalogs, never against names alone.
export function validateRecoveredBackgroundDependencies(entries,catalogs) {
 for(const e of entries.filter(x=>x.kind==="Background")) {
  const rows=[...(catalogs.spells?.[e.ed]||[]),...(catalogs["extra-spells"]||[]).filter(s=>!s.ed||s.ed===e.ed)];
  for(const cover of e.payload.coverGuilds||[]) {
   const options=(catalogs["extra-options"]||[]).filter(g=>g.kind==="background"&&g.name===cover.name&&g.src===cover.src&&g.ed===e.ed&&g.book===true&&g.recoveryId&&!g.coverGuilds);
   if(options.length!==1)fail("unresolved or recursive cover guild equipment: "+e.name+" / "+cover.name);
  }
  for(const dep of e.payload.spellListExtensions||[]) {
   const matches=rows.filter(s=>s.n===dep.name&&(s.src||"srd")===dep.src&&s.l===dep.level&&!s.ref&&!s.referenceOnly&&!s.pend&&!s.rulesSummary&&!s.shadow);
   if(matches.length!==1) fail("unresolved or ambiguous complete background spell dependency: "+e.name+" / "+dep.name);
  }
 }
}

// Core items derive saved inventory IDs from their edition and existing array slot (or explicit key).
// Only exact, already-present source records may be replaced; no promotion or slot shifting.
export function applyRecoveredCoreItems(original,entries) {
 const approved=entries.filter(e=>e.catalog==="core-items");
 if(!approved.length)return original;
 const result={...original};
 for(const ed of EDS){
  const selected=approved.filter(e=>e.ed===ed);
  if(!selected.length)continue;
  const mi=original[ed].mi.slice();
  for(const e of selected){
   const hits=mi.map((x,i)=>({x,i})).filter(({x})=>x.n===e.name&&x.src===e.src&&(!x.ed||x.ed===ed));
   if(hits.length!==1)fail("missing or ambiguous core item: "+e.name);
   const {x,i}=hits[0],p=e.payload;
   if(e.action!=="replace"||e.kind!=="Item"||p.page!==x.page||p.k!==x.k||p.id!==x.id||
      (x.recoveryId&&x.recoveryId!==e.stableId)||mi.some((m,j)=>j!==i&&m.recoveryId===e.stableId))fail("core item identity cannot change: "+e.name);
   mi[i]={...p,recoveryId:e.stableId};
  }
  result[ed]={...original[ed],mi};
 }
 return result;
}

// Preserve core spell slots and book/source identity. Source-page corrections must be
// reviewed separately; the evidence can identify a PDF page without altering the printed page.
export function applyRecoveredCoreSpells(original,entries){
 const approved=entries.filter(e=>e.catalog==="core-spells");
 if(!approved.length)return original;
 const result={...original};
 for(const ed of EDS){
  const selected=approved.filter(e=>e.ed===ed);if(!selected.length)continue;
  const rows=original[ed].slice();
  for(const e of selected){
   const hits=rows.map((x,i)=>({x,i})).filter(({x})=>x.n===e.name&&x.src===e.src&&(!x.ed||x.ed===ed));
   if(hits.length!==1)fail("missing or ambiguous core spell: "+e.name);
   const {x,i}=hits[0],p=e.payload;
   if(e.action!=="replace"||e.kind!=="Spell"||p.page!==x.page||p.id!==x.id||p.k!==x.k||
     (x.recoveryId&&x.recoveryId!==e.stableId)||rows.some((m,j)=>j!==i&&m.recoveryId===e.stableId))fail("core spell identity cannot change: "+e.name);
   // Existing aliases may be required by saved character imports; retain them.
   const aliases=[...new Set([...(x.aliases||[]),...(p.aliases||[])])];
   rows[i]={...p,...(aliases.length?{aliases}:{}),recoveryId:e.stableId};
  }
  result[ed]=rows;
 }
 return result;
}
// Existing core monsters keep their exact edition/source/slot and printed-page identity.
export function applyRecoveredCoreMonsters(original,entries){
 const approved=entries.filter(e=>e.catalog==="core-monsters");
 if(!approved.length)return original;
 const result={...original};
 for(const ed of EDS){
  const selected=approved.filter(e=>e.ed===ed);if(!selected.length)continue;
  const rows=original[ed].slice();
  for(const e of selected){
   const hits=rows.map((x,i)=>({x,i})).filter(({x})=>x.n===e.name&&x.src===e.src&&(!x.ed||x.ed===ed));
   if(hits.length!==1)fail("missing or ambiguous core monster: "+e.name);
   const {x,i}=hits[0],p=e.payload;
   if(e.action!=="replace"||e.kind!=="Monster"||p.page!==x.page||p.k!==x.k||p.id!==x.id||(x.recoveryId&&x.recoveryId!==e.stableId)||rows.some((m,j)=>j!==i&&m.recoveryId===e.stableId))fail("core monster identity cannot change: "+e.name);
   rows[i]={...p,recoveryId:e.stableId};
  }
  result[ed]=rows;
 }
 return result;
}
function completeRegional(v){
 return okText(v)||(Array.isArray(v)&&v.every(a=>Array.isArray(a)&&okText(a[0])&&okText(a[1])));
}
function completeMonsterDependency(x){
 return [x.ac,x.hp,x.cr].every(Number.isFinite)&&x.ac>=0&&x.hp>=0&&Array.isArray(x.scores)&&x.scores.length===6&&x.scores.every(Number.isFinite)&&
  ["type","size","al","speed","hd","senses","lang"].every(k=>okText(x[k]))&&Array.isArray(x.actions)&&Array.isArray(x.traits)&&
  ["traits","actions","bonus","reacts","legend","lair","mythic"].every(k=>x[k]===undefined||(Array.isArray(x[k])&&x[k].every(a=>Array.isArray(a)&&okText(a[0])&&okText(a[1]))))&&
  (x.regional===undefined||completeRegional(x.regional))&&
  ["legN","legLair"].every(k=>x[k]===undefined||(Number.isInteger(x[k])&&x[k]>=0));
}
// Exact structural dependency checks on the final emitted catalogs. This is not
// semantic certification: explicit reviewer approval and source evidence still apply.
export function validateRecoveredCatalogDependencies(entries,catalogs){
 const complete=x=>!x.ref&&!x.referenceOnly&&!x.referenceSummary&&!x.rulesSummary&&!x.pend&&!x.shadow&&!x.hb&&x.monsterContentStatus!=="reference_only";
 const table=(kind,ed)=>{
  const extra=(catalogs[CATALOG[kind]]||[]).filter(x=>!x.ed||x.ed===ed);
  if(kind==="Spell")return [...(catalogs.spells?.[ed]||[]),...extra];
  if(kind==="Item")return [...(catalogs.items?.[ed]?.mi||[]),...(catalogs.items?.[ed]?.eq||[]),...extra];
  return [...(catalogs.monsters?.[ed]||[]),...extra];
 };
 for(const e of entries){
  for(const d of e.dependencies||[]){
   const hits=table(d.kind,d.ed).filter(x=>x.n===d.name&&(x.src||"srd")===d.src&&(!x.ed||x.ed===d.ed)&&complete(x)&&
    (d.kind==="Monster"?completeMonsterDependency(x):okText(x.d))&&
    (d.kind!=="Spell"||x.l===d.level));
   if(hits.length!==1)fail("unresolved or ambiguous complete "+d.kind.toLowerCase()+" dependency: "+e.name+" / "+d.name);
  }
 }
}

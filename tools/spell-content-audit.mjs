// Phase 5 structural spell audit; never a completeness certificate.
const EDS=["2014","2024"];
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[\p{M}'’]/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const placeholder=/\b(?:see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules|not its rules text|rules text (?:is )?(?:unavailable|not included|not reproduced)|placeholder)\b|^\s*(?:loading\b|[^\n.]{0,140}\b(?:page|p\.)\s*\d+\s*[.!]?\s*$)/i;
const textOk=x=>typeof x==="string"&&!!x.trim()&&!placeholder.test(x);
const identity=(ed,src,n)=>JSON.stringify([ed,src,norm(n)]);
export function spellContentAudit(catalogs){
 const rows=[],references=[],byIdentity=new Map(),byName=new Map(),byAlias=new Map(),excluded=[];
 const register=(map,k,row)=>{if(!map.has(k))map.set(k,[]);if(!map.get(k).includes(row))map.get(k).push(row);};
 const add=(s,edition,origin)=>{
  const source=s.src||"srd",name=s.n||"",flags=[];
  const linked=!!s.srdSpell&&!!s.ref;
  if(!textOk(name))flags.push("missing_name");
  if(!Number.isInteger(s.l)||s.l<0||s.l>9)flags.push("invalid_level");
  for(const k of ["s","t","r","du"])if(!textOk(s[k]))flags.push("missing_or_placeholder_"+k);
  if(!Array.isArray(s.c)||(!s.c.length&&!s.backgroundLists?.length))flags.push("missing_class_or_conditional_list");
  if(typeof s.cp!=="string"||!s.cp.trim()||/[^VSM]/i.test(s.cp))flags.push("components_review");
  if(/M/i.test(s.cp||"")&&!textOk(s.m))flags.push("missing_material_details");
  if(![0,1,true,false].includes(s.co)||![0,1,true,false].includes(s.ri))flags.push("concentration_or_ritual_metadata");
  if(!textOk(s.d))flags.push("missing_or_placeholder_description");
  if(s.h!==undefined&&typeof s.h!=="string"||s.h&&placeholder.test(s.h))flags.push("higher_level_text_review");
  if(s.ref||s.referenceOnly||s.referenceSummary||s.rulesSummary||s.pend||s.hb||s.shadow)flags.push("reference_or_unapproved");
  if(origin==="supplemental"&&!s.ed&&edition==="2024")flags.push("shared_legacy_edition_review");
  if(s.ed&&s.ed!==edition)flags.push("explicit_edition_mismatch");
  if(s.manualRoll||s.manualEffects)flags.push("manual_resolution_review");
  const status=linked?"canonical_srd_link":s.referenceSummary||s.rulesSummary?"summary_only":s.ref||s.referenceOnly?"reference_only":s.pend||s.hb||s.shadow?"unapproved":flags.length?"structural_review":"payload_candidate";
  const row={id:JSON.stringify([edition,source,name,s.page??null]),edition,source,name,page:s.page??null,level:s.l??null,origin,status,flags,canonicalSrd:s.srdSpell||null,recoveryId:s.recoveryId||null,sourceReview:"pending",runtimeReview:"pending",distributionReview:"pending",checks:{identity:"unreviewed",description:"unreviewed",metadata:"unreviewed",components:"unreviewed",class_eligibility:"unreviewed",targeting:"unreviewed",duration:"unreviewed",scaling:"unreviewed",effects:"unreviewed",search:"unreviewed",casting:"unreviewed",persistence:"unreviewed"}};
  rows.push(row);
  register(byIdentity,identity(edition,source,name),row);
  register(byName,JSON.stringify([edition,norm(name)]),row);
  for(const n of [name,...(Array.isArray(s.aliases)?s.aliases:[])])if(norm(n))register(byAlias,JSON.stringify([edition,norm(n)]),row);
 };
 for(const edition of EDS){
  for(const s of catalogs.spells?.[edition]||[])add(s,edition,"core");
  // Match dmExtraForEdition in src/app/01-core.js, not assumed compatibility.
  for(const s of catalogs["extra-spells"]||[])if(!s.ed||s.ed===edition)add(s,edition,"supplemental");
 }
 for(const s of catalogs["extra-spells"]||[])if(s.ed&&!EDS.includes(s.ed))excluded.push({name:s.n,source:s.src||"srd",declaredEdition:s.ed,reason:"runtime_edition_filter_excludes"});
 for(const group of byIdentity.values())if(group.length>1)for(const row of group)row.flags.push("duplicate_source_identity");
 for(const group of byName.values())if(new Set(group.map(x=>x.source)).size>1)for(const row of group)row.flags.push("same_name_multiple_sources");
 for(const group of byAlias.values())if(group.filter(x=>x.status!=="canonical_srd_link").length>1)for(const row of group)if(!row.flags.includes("name_or_alias_collision"))row.flags.push("name_or_alias_collision");
 for(const r of catalogs["book-references"]||[])if(r.kind==="Spell"){
  const edition=r.ed||"2014",source=r.src||"srd",name=r.name,all=byIdentity.get(identity(edition,source,name))||[];
  const exact=all.filter(x=>x.name===name&&(r.page==null||x.page===r.page));
  const sameName=byName.get(JSON.stringify([edition,norm(name)]))||[];
  const canonical=r.srdSpell?rows.filter(x=>x.edition===edition&&x.source==="srd"&&x.name===r.srdSpell&&["payload_candidate","structural_review"].includes(x.status)):[];
  let status;
  if(r.srdSpell)status=canonical.length===1?"canonical_srd_link":"broken_canonical_link";
  else if(exact.length>1)status="ambiguous_printing";
  else if(exact.length===1)status=exact[0].status;
  else if(all.length)status="source_page_review";
  else if(r.sum)status="summary_only";
  else status="missing_exact_printing";
  references.push({edition,source,name,page:r.page??null,status,canonicalSrd:r.srdSpell||null,sameNameOtherSources:sameName.filter(x=>x.source!==source).length});
 }
 const tally=list=>{const result={};for(const x of list)result[x.status]=(result[x.status]||0)+1;return result;};
 const counts=Object.fromEntries(EDS.map(ed=>{
  const list=rows.filter(r=>r.edition===ed),flags={};
  for(const r of list)for(const f of r.flags)flags[f]=(flags[f]||0)+1;
  return [ed,{total:list.length,core:list.filter(r=>r.origin==="core").length,supplemental:list.filter(r=>r.origin==="supplemental").length,statuses:tally(list),flags,certified:0}];
 }));
 return {schemaVersion:1,scope:"Emitted spell catalogs and book-reference metadata, matched to current browser edition filtering. Shared rows counted separately by edition. Flags are review signals; no rules text, homebrew or private data exported. No certification or exhaustive external source comparison.",counts,referenceCounts:tally(references),excluded,rows,references};
}

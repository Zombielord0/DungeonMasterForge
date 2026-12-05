// Phase 7 item audit: structural source-printing locator only; never a completeness certificate.
const EDITIONS=["2014","2024"];
const normalize=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[\p{M}'’]/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const register=(map,key,row)=>{if(!map.has(key))map.set(key,[]);if(!map.get(key).includes(row))map.get(key).push(row);};
const identity=(edition,source,name)=>JSON.stringify([edition,source,normalize(name)]);
const PLACEHOLDER=/\b(?:see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules|rules text (?:is )?(?:unavailable|not included|not reproduced)|placeholder)\b/i;
const descriptionStatus=x=>!String(x.d||"").trim()?"empty":PLACEHOLDER.test(x.d||"")||x.referenceOnly||x.rulesSummary||x.referenceSummary?"incomplete_marker":"nonempty_unverified";
export function itemContentAudit(catalogs){
 const rows=[],references=[],excluded=[],byIdentity=new Map(),byName=new Map(),byNameAcrossEditions=new Map();
 const add=(x,edition,kind,origin)=>{
  const source=x.src||"srd",name=x.n||"",flags=[];
  if(!normalize(name))flags.push("missing_name");
  if(kind==="equipment"&&!Array.isArray(x.st))flags.push("missing_equipment_statistics");
  if(kind==="magic"&&(!x.cat||!x.type||!x.r))flags.push("missing_magic_item_metadata");
  const description=descriptionStatus(x);
  if(description==="empty")flags.push("empty_description");
  if(description==="incomplete_marker")flags.push("incomplete_or_reference_only_description");
  if(x.manualEffects)flags.push("manual_effect_review");
  if(x.ed&&x.ed!==edition&&x.ed!=="both")flags.push("explicit_edition_mismatch");
  if(origin==="supplemental"&&!x.ed&&edition==="2024")flags.push("shared_legacy_edition_review");
  const row={edition,source,name,page:x.page??null,kind,origin,descriptionStatus:description,flags,sourceVerification:"unverified",mechanicsVerification:"unverified",functionalVerification:"unverified"};
  rows.push(row);register(byIdentity,identity(edition,source,name),row);register(byName,JSON.stringify([edition,normalize(name)]),row);register(byNameAcrossEditions,normalize(name),row);
 };
 for(const edition of EDITIONS){
  for(const x of catalogs.items?.[edition]?.eq||[])add(x,edition,"equipment","core");
  for(const x of catalogs.items?.[edition]?.mi||[])add(x,edition,"magic","core");
  for(const x of catalogs["extra-items"]||[])if(!x.ed||x.ed===edition)add(x,edition,"magic","supplemental");
 }
 for(const x of catalogs["extra-items"]||[])if(x.ed&&!EDITIONS.includes(x.ed)&&x.ed!=="both")excluded.push({name:x.n,source:x.src||"srd",declaredEdition:x.ed,reason:"runtime_edition_filter_excludes"});
 for(const group of byIdentity.values())if(group.length>1)for(const row of group)row.flags.push("same_source_name_collision");
 for(const group of byName.values())if(new Set(group.map(r=>r.source)).size>1)for(const row of group)row.flags.push("same_name_multiple_sources");
 for(const ref of catalogs["book-references"]||[])if(ref.kind==="Item"){
  const edition=ref.ed||"2014",source=ref.src||"srd",name=ref.name,page=ref.page??null;
  const all=byIdentity.get(identity(edition,source,name))||[];
  const exact=all.filter(x=>x.name===name&&(page===null||x.page===page));
  const nameHits=byName.get(JSON.stringify([edition,normalize(name)]))||[];
  const crossEditionNameHits=(byNameAcrossEditions.get(normalize(name))||[]).filter(x=>x.edition!==edition);
  const linked=!!ref.srd&&byIdentity.has(identity(edition,"srd",ref.srd));
  let status;
  if(ref.srd&&!linked)status="broken_canonical_srd_link";
  else if(linked)status="canonical_srd_link";
  else if(exact.length>1)status="ambiguous_printing";
  else if(exact.length===1)status=exact[0].descriptionStatus==="incomplete_marker"?"exact_printing_incomplete_candidate":"exact_printing_candidate";
  else if(all.length)status="source_page_review";
  else if(nameHits.length)status="same_name_other_source_candidate";
  else if(ref.sum)status="summary_only_no_exact_printing";
  else if(crossEditionNameHits.length)status="same_name_other_edition_candidate";
  else status="no_exact_printing_candidate";
  const metadata=Object.fromEntries(ref.details||[]);
  references.push({edition,source,name,page,status,rarity:metadata.Rarity||null,type:metadata.Type||null,hasOriginalSummary:!!ref.sum,canonicalSrd:ref.srd||null,sameNameOtherSources:nameHits.filter(x=>x.source!==source).length,sameNameOtherEditions:crossEditionNameHits.length});
 }
 const tally=list=>{const out={};for(const x of list)out[x.status]=(out[x.status]||0)+1;return out;};
 const counts=Object.fromEntries(EDITIONS.map(edition=>{const list=rows.filter(x=>x.edition===edition),flags={};for(const x of list)for(const f of x.flags)flags[f]=(flags[f]||0)+1;return [edition,{total:list.length,core:list.filter(x=>x.origin==="core").length,supplemental:list.filter(x=>x.origin==="supplemental").length,flaggedRows:list.filter(x=>x.flags.length).length,descriptionStatuses:tally(list.map(x=>({status:x.descriptionStatus}))),flags}]}));
 return {schemaVersion:1,scope:"Structural source-printing locator only. Shared supplemental rows counted per runtime edition. Name matches are candidates; no item text exported and no eligible denominator, source-rights, mechanics, or runtime certification is implied.",counts,referenceCounts:tally(references),excluded,rows,references};
}

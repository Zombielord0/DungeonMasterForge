// Phase 6 monster audit: public metadata only, never a completeness certificate.
export function monsterContentAudit(catalogs) {
  const editions = ["2014", "2024"], rows = [], byPrinting = new Map(), byName = new Map();
  const sections = ["traits", "actions", "bonus", "reacts", "legend", "lair", "mythic", "regional"];
  const placeholder = /\b(?:see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules|rules text (?:is )?(?:unavailable|not included|not reproduced)|placeholder)\b|^\s*(?:loading\b|see (?:the )?(?:page|p\.)\s*\d+\s*[.!]?\s*$)/i;
  const textOk = v => typeof v === "string" && v.trim() !== "" && !placeholder.test(v);
  const nameKey = (ed, src, name) => JSON.stringify([ed, src || "srd", name]);
  const add = (m, ed, origin) => {
    const source = m.src || "srd", name = m.n || "", page = m.page ?? null;
    const flags = [];
    const printedMods = source === "bfrd" && Array.isArray(m.bfrdPrintedStats?.modifiers) &&
      m.bfrdPrintedStats.modifiers.length === 6 && m.bfrdPrintedStats.modifiers.every(Number.isInteger);
    if (!textOk(name)) flags.push("missing_name");
    for (const field of ["type", "size", "al", "speed", "hd", "senses", "lang"]) {
      if (field==="hd" && printedMods && m.bfrdPrintedStats.flatHp===true && !m.hd) continue;
      if (!textOk(m[field])) flags.push("missing_or_placeholder_" + field);
    }
    for (const field of ["ac", "hp", "cr"]) {
      if (!Number.isFinite(m[field]) || m[field] < 0) flags.push("invalid_or_dynamic_" + field);
    }
    if (!printedMods && (!Array.isArray(m.scores) || m.scores.length !== 6 || !m.scores.every(v => Number.isInteger(v) && v >= 0 && v <= 30))) flags.push("invalid_scores");
    if (ed === "2024" && !Number.isFinite(m.init)) flags.push("missing_revised_initiative");
    if (!Array.isArray(m.actions) || (!m.actions.length&&!m.noPrintedActions)) flags.push("no_actions_review");
    if (!Array.isArray(m.traits)) flags.push("missing_traits_array");
    for (const section of sections) {
      const v = m[section];
      if (v === undefined) continue;
      const regionalText = section === "regional" && typeof v === "string" && textOk(v);
      if (!regionalText && (!Array.isArray(v) || v.some(f => !Array.isArray(f) || !textOk(f[0]) || !textOk(f[1])))) flags.push("incomplete_" + section);
    }
    if (m.monsterContentStatus==="reference_only"||["ref","referenceOnly","referenceSummary","rulesSummary","pend","shadow","hb"].some(k => m[k])) flags.push("reference_or_unapproved");
    if (origin === "supplemental" && !m.ed && ed === "2024") flags.push("shared_legacy_edition_review");
    if (m.ed && m.ed !== "both" && m.ed !== ed) flags.push("explicit_edition_mismatch");
    // Description coverage is independent of playability and mechanical verification.
    const descriptionStatus = textOk(m.desc) ? "present" : typeof m.desc === "string" && m.desc.trim() ? "pointer_or_placeholder" : "missing";
    const entry = {edition:ed,source,name,page,origin,flags,descriptionStatus,mechanicalStatus:"unverified",...(m.noPrintedActions?{noPrintedActions:m.noPrintedActions,xp:m.xp}:{}),...(m.monsterContentStatus?{contentStatus:m.monsterContentStatus}:{})};
    const pk = JSON.stringify([ed,source,name,page]);
    const nk = nameKey(ed,source,name);
    for (const [map,key] of [[byPrinting,pk],[byName,nk]]) {
      const found = map.get(key) || []; found.push(entry); map.set(key,found);
    }
    rows.push(entry);
  };
  for (const ed of editions) {
    for (const m of catalogs.monsters?.[ed] || []) add(m,ed,"base");
    for (const m of catalogs["extra-monsters"] || []) if (!m.ed || m.ed === ed) add(m,ed,"supplemental");
  }
  for (const group of byPrinting.values()) if (group.length > 1) for (const row of group) row.flags.push("duplicate_printing_identity");
  const references = (catalogs["book-references"] || []).filter(r=>r.kind==="Monster").map(r=>{
    const edition=r.ed||"2014", source=r.src||"srd", name=r.name, page=r.page??null;
    const hits=byName.get(nameKey(edition,source,name))||[];
    const exact=page===null?hits:hits.filter(x=>x.page===page);
    const dynamic=Array.isArray(r.details)&&r.details.some(f=>Array.isArray(f)&&/armor class|hit points/i.test(f[0])&&/\b(?:level|modifier|spell|your)\b/i.test(f[1]));
    return {edition,source,name,page,dynamicFormulaReview:dynamic,status:exact.length===1?"same_printing_candidate":exact.length>1?"ambiguous_printing":hits.length?"source_page_review":"missing_exact_source"};
  });
  const counts = Object.fromEntries(editions.map(ed=>{
    const list=rows.filter(r=>r.edition===ed), flags={};
    for(const row of list)for(const flag of row.flags)flags[flag]=(flags[flag]||0)+1;
    return [ed,{total:list.length,base:list.filter(r=>r.origin==="base").length,supplemental:list.filter(r=>r.origin==="supplemental").length,flagged:list.filter(r=>r.flags.length).length,unflaggedCandidates:list.filter(r=>!r.flags.length).length,flags}];
  }));
  const sources = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.edition,row.source]);
    const bucket = sources.get(key) || {edition:row.edition,source:row.source,total:0,present:0,missing:0,pointer_or_placeholder:0,reference_or_unapproved:0};
    bucket.total++;
    bucket[row.descriptionStatus]++;
    if (row.flags.includes("reference_or_unapproved")) bucket.reference_or_unapproved++;
    sources.set(key,bucket);
  }
  const descriptionCoverage = [...sources.values()].sort((a,b)=>a.edition.localeCompare(b.edition)||a.source.localeCompare(b.source));
  const referenceCounts={};
  for(const r of references)referenceCounts[r.status]=(referenceCounts[r.status]||0)+1;
  return {schemaVersion:1,scope:"Structural audit only; all rows require source, mechanics, dependency, distribution and runtime review. Shared supplemental rows counted per runtime edition. No rules text exported.",counts,descriptionCoverage,referenceCounts,dynamicFormulaReferences:references.filter(r=>r.dynamicFormulaReview).length,rows,references};
}

// Source-specific metadata, not a full mechanical or distribution certificate.
// Official SRD pages: https://media.dndbeyond.com/compendium-images/srd/5.1/SRD-OGL_V5.1.pdf
// and https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
const ACTIONLESS_SRD = {
  "2014": {"Frog":{page:372,ac:11,hp:1},"Sea Horse":{page:389,ac:11,hp:1}},
  "2024": {"Giant Fly":{page:222,ac:11,hp:19},"Shrieker Fungus":{page:286,ac:5,hp:13}}
};
export function annotateMonsterContent(rows,edition,books) {
  return rows.map(row=>{
    const ed=edition||row.ed;
    const record=!row.src&&ed&&Object.hasOwn(ACTIONLESS_SRD[ed]||{},row.n)?ACTIONLESS_SRD[ed][row.n]:null;
    const verified=record&&row.cr===0&&row.ac===record.ac&&row.hp===record.hp&&Array.isArray(row.actions)&&row.actions.length===0;
    const reference=!!(row.ref||row.referenceOnly||row.rulesSummary||row.referenceSummary||row.pend||
      (row.src&&books[row.src]?.lic==="reference"&&!row.recoveryId));
    return {...row,...(reference?{monsterContentStatus:"reference_only"}:{}),
      ...(verified?{xp:0,noPrintedActions:{source:ed==="2014"?"SRD 5.1":"SRD 5.2.1",page:record.page}}:{})};
  });
}

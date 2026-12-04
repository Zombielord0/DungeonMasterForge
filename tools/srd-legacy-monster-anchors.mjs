/* Wizards of the Coast, System Reference Document 5.1, CC BY 4.0.
   https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf
   Exact named stat block, printed page, AC, HP, CR and six ability scores.
   Page provenance does not claim that every action in the block is certified. */
import {readFileSync} from "node:fs";
const anchors=JSON.parse(readFileSync(new URL("../data/srd-5.1-monster-anchors.json",import.meta.url),"utf8"));
export function anchorLegacySrdMonsters(catalog) {
  if(!Array.isArray(catalog["2014"])) return catalog;
  return {...catalog,"2014":catalog["2014"].map(row=>{
    if(!Object.hasOwn(anchors,row.n)||row.src||row.recoveryId||row.ref||row.referenceOnly||
       row.referenceSummary||row.rulesSummary||row.hb||row.pend||row.shadow||
       row.monsterContentStatus==="reference_only")return row;
    const [page,ac,hp,cr,abilities]=anchors[row.n];
    if(row.hp!==hp || !Array.isArray(row.scores) || row.scores.length!==abilities.length ||
       row.scores.some((value,i)=>value!==abilities[i]) ||
       (row.srdRulesPage!=null && String(row.srdRulesPage)!==String(page)))return row;
    const knownAc=row.n==="Giant Elk" && row.ac===15;
    const knownCr=row.n==="Chain Devil" && row.cr===11;
    if((row.ac!==ac&&!knownAc)||(row.cr!==cr&&!knownCr))return row;
    return {...row,ac,cr,srdRulesPage:String(page)};
  })};
}

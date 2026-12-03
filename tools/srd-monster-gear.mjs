/* Wizards of the Coast, SRD 5.2.1, CC BY 4.0.
   https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
   Printed gear, not equipment automation or a promise that the items are recovered
   as loot. Keep counts as printed and never infer gear from attacks or AC. */
import {readFileSync} from "node:fs";
const gear=JSON.parse(readFileSync(new URL("../data/srd-5.2.1-monster-gear.json",import.meta.url),"utf8"));

export function addRevisedSrdMonsterGear(catalog) {
  if(!Array.isArray(catalog["2024"])) return catalog;
  return {...catalog,"2024":catalog["2024"].map(row=>{
    if(!Object.hasOwn(gear,row.n)||row.src||row.recoveryId||row.ref||row.referenceOnly||
       row.referenceSummary||row.rulesSummary||row.hb||row.pend||row.shadow||
       row.monsterContentStatus==="reference_only"||row.srdGear) return row;
    const [cr,page,...printed]=gear[row.n];
    if(row.cr!==cr)return row;
    return {...row,srdGear:printed,srdRulesPage:row.srdRulesPage||String(page)};
  })};
}

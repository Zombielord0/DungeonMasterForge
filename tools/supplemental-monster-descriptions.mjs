/* Original lore on exact Black Flag shared-edition printings. References:
   Kobold Press, Black Flag Reference Document 1.2, CC BY 4.0:
   https://koboldpress.com/wp-content/uploads/2026/09/Black-Flag-Roleplaying-v1-2.pdf
   The Insatiable Brood catalog printing matches the 2024 reference instead:
   https://koboldpress.com/wp-content/uploads/2024/05/Black-Flag-Roleplaying.pdf
   No published flavor text copied; stat blocks remain original to the catalog. */
import {readFileSync} from "node:fs";

const bfrd=JSON.parse(readFileSync(new URL("../data/black-flag-monster-descriptions.json",import.meta.url),"utf8"));
export function describeSupplementalMonsters(rows) {
  return rows.map(row=>{
    if (row.src!=="bfrd" || row.ed || row.page!=null || row.desc?.trim() ||
        row.recoveryId || row.ref || row.referenceOnly || row.referenceSummary || row.rulesSummary ||
        row.hb || row.pend || row.shadow || row.monsterContentStatus==="reference_only" ||
        !Object.hasOwn(bfrd,row.n)) return row;
    const [cr,ac,hp,feature,,,desc]=bfrd[row.n];
    if(row.cr!==cr || row.ac!==ac || row.hp!==hp ||
        !["traits","actions","bonus","reacts"].some(section=>row[section]?.some(([name])=>name===feature))) return row;
    return {...row,desc};
  });
}

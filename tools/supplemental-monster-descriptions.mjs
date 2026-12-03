/* Original lore on exact Black Flag shared-edition printings. References:
   Kobold Press, Black Flag Reference Document 1.2, CC BY 4.0:
   https://koboldpress.com/wp-content/uploads/2026/09/Black-Flag-Roleplaying-v1-2.pdf
   The Insatiable Brood catalog printing matches the 2024 reference instead:
   https://koboldpress.com/wp-content/uploads/2024/05/Black-Flag-Roleplaying.pdf
   No published flavor text copied; stat blocks remain original to the catalog. */
import {readFileSync} from "node:fs";

// Tome of Beasts 2016: same pinned open catalog fixtures as the existing Forge
// printing, not the 2023 replacement. OGL 1.0a is recorded in Document.json.
// https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob
const tob=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2016-descriptions.json",import.meta.url),"utf8"));
const bfrd=JSON.parse(readFileSync(new URL("../data/black-flag-monster-descriptions.json",import.meta.url),"utf8"));
export function describeSupplementalMonsters(rows) {
  return rows.map(row=>{
    if (!["bfrd","tob"].includes(row.src) || row.ed || row.page!=null || row.desc?.trim() ||
        row.recoveryId || row.ref || row.referenceOnly || row.referenceSummary || row.rulesSummary ||
        row.hb || row.pend || row.shadow || row.monsterContentStatus==="reference_only") return row;
    const source=row.src==="tob"?tob:bfrd;
    if(!Object.hasOwn(source,row.n))return row;
    const [cr,ac,hp]=source[row.n];
    const feature=row.src==="tob"?source[row.n][4]:source[row.n][3];
    const desc=source[row.n][6];
    if(row.src==="tob" && row.type!==source[row.n][3])return row;
    if(row.cr!==cr || row.ac!==ac || row.hp!==hp ||
        !["traits","actions","bonus","reacts","legend"].some(section=>row[section]?.some(([name])=>name===feature))) return row;
    return {...row,desc};
  });
}

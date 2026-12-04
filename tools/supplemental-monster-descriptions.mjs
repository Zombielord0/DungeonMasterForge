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
// The revision remains a separate printing. Never use the 2016 receipt
// for an identically named monster in the 2023 catalog or vice versa.
// https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob-2023
const tob2023=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2023-descriptions.json",import.meta.url),"utf8"));
// The 2020 volume is distinct from both printings of Tome of Beasts 1.
// https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob2
const tob2=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-2-descriptions.json",import.meta.url),"utf8"));
// Creature Codex (2018), pinned separate catalog, OGL 1.0a.
// https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/ccdx
const ccdx=JSON.parse(readFileSync(new URL("../data/creature-codex-descriptions.json",import.meta.url),"utf8"));
// Tome of Beasts 3 identity uses v2 plus pinned same-printing v1 actions where those are absent in v2.
// https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob3
const tob3=JSON.parse(readFileSync(new URL("../data/tome-of-beasts-3-descriptions.json",import.meta.url),"utf8"));
const bfrd=JSON.parse(readFileSync(new URL("../data/black-flag-monster-descriptions.json",import.meta.url),"utf8"));
const receipts={bfrd,tob,"tob-2023":tob2023,tob2,ccdx,tob3};
export function describeSupplementalMonsters(rows) {
  return rows.map(row=>{
    if (!Object.hasOwn(receipts,row.src) || row.ed || row.page!=null || row.desc?.trim() ||
        row.recoveryId || row.ref || row.referenceOnly || row.referenceSummary || row.rulesSummary ||
        row.hb || row.pend || row.shadow || row.monsterContentStatus==="reference_only") return row;
    const source=receipts[row.src];
    if(!Object.hasOwn(source,row.n))return row;
    const [cr,ac,hp]=source[row.n];
    const feature=row.src==="bfrd"?source[row.n][3]:source[row.n][4];
    const desc=source[row.n][6];
    if(row.src!=="bfrd" && row.type!==source[row.n][3])return row;
    if(row.cr!==cr || row.ac!==ac || row.hp!==hp ||
        !["traits","actions","bonus","reacts","legend"].some(section=>row[section]?.some(([name])=>name===feature))) return row;
    return {...row,desc};
  });
}

// Black Flag prints modifiers and flat HP, not 5e scores or hit dice.
// Keep the imported compatibility scores for encounter handling; separately
// record what is actually printed so neither view claims a synthetic score.
export function addBlackFlagPrintedStats(rows) {
  return rows.map(row=>{
    if(row.src!=="bfrd"||row.ed||row.page!=null||row.recoveryId||row.ref||row.referenceOnly||
       row.referenceSummary||row.rulesSummary||row.hb||row.pend||row.shadow||
       row.monsterContentStatus==="reference_only"||!Object.hasOwn(bfrd,row.n))return row;
    const [cr,ac,hp,feature,version,page,,modifiers]=bfrd[row.n];
    if(row.cr!==cr||row.ac!==ac||row.hp!==hp||row.hd||
       !Array.isArray(row.scores)||row.scores.length!==6||!Array.isArray(modifiers)||modifiers.length!==6||
       !modifiers.every((v,i)=>Number.isInteger(v)&&Math.floor((row.scores[i]-10)/2)===v)||
       !["traits","actions","bonus","reacts","legend"].some(section=>row[section]?.some(([name])=>name===feature)))return row;
    return {...row,bfrdPrintedStats:{modifiers:[...modifiers],flatHp:true,version,page}};
  });
}

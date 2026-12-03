// Kobold Press, Creature Codex & Tome of Beasts 2 and 3, errata dated 2025-05-29:
// https://koboldpress.com/errata/ . Receipts cover only these shared printings
// and the listed pages/fields, not a certification of the complete stat blocks.
// Apply after descriptions so source receipts continue to match original stats.
import {readFileSync} from "node:fs";
const errata=JSON.parse(readFileSync(new URL("../data/supplemental-monster-errata.json",import.meta.url),"utf8"));
const equal=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
export function applySupplementalMonsterErrata(rows) {
  return rows.map(row=>{
    if(!Object.hasOwn(errata,row.src)||row.ed||row.page!=null||row.hb||row.pend||row.shadow||
      row.recoveryId||row.ref||row.referenceOnly||row.referenceSummary||row.rulesSummary||
      row.monsterContentStatus==="reference_only")return row;
    const source=errata[row.src];
    if(!Object.hasOwn(source,row.n))return row;
    const fix=source[row.n];
    if(!equal([row.type,row.cr,row.ac,row.hp],fix.id))return row;
    const pairs=Object.entries(fix.edits);
    if(!pairs.every(([key,[before]])=>equal(row[key],before)))return row;
    return {...row,...Object.fromEntries(pairs.map(([key,[,after]])=>[key,structuredClone(after)]))};
  });
}

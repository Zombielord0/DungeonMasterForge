/* Revised SRD 5.2.1 only. Each receipt identifies an exact canonical creature,
   section, action name, current attack opening and printed page.
   Source: https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
   CC BY 4.0, Wizards of the Coast. Restore labels/qualifiers lost on import.
   Where the printed roll differs, correct only the two separately reviewed attacks. */
import {readFileSync} from "node:fs";

const receipts=JSON.parse(readFileSync(new URL("../data/srd-5.2.1-attack-openings.json",import.meta.url),"utf8"));
const corrections=[
  ["Awakened Tree","Slam","Melee Attack Roll: +6, reach 10 ft. 13 (2d8 + 4) Bludgeoning damage.",
    "Melee Attack Roll: +6, reach 10 ft. Hit: 14 (3d6 + 4) Bludgeoning damage.",260],
  ["Axe Beak","Beak","Melee Attack Roll: +4, reach 5 ft. 5 (1d6 + 2) Slashing damage.",
    "Melee Attack Roll: +4, reach 5 ft. Hit: 6 (1d8 + 2) Slashing damage.",260],
];
const restoresReturnLabel=new Set(["Ice Devil|Ice Spear","Merfolk Skirmisher|Ocean Spear","Salamander|Flame Spear","Solar|Flying Sword"]);
const byCreature=new Map();
for(const [monster,section,name,at,opening,page,printedName] of receipts) {
  if (!byCreature.has(monster)) byCreature.set(monster,new Map());
  const fields=byCreature.get(monster), key=section+"|"+name;
  if(fields.has(key) || !(at>0&&at<opening.length) || !Number.isInteger(page)) throw Error("Invalid revised SRD attack receipt: "+monster+" "+key);
  fields.set(key,{at,opening,printedName});
}
for(const [monster,name,original,corrected] of corrections) {
  if (!byCreature.has(monster)) byCreature.set(monster,new Map());
  byCreature.get(monster).set("actions|"+name,{original,corrected});
}

export function restoreRevisedSrdAttacks(catalog) {
  if (!Array.isArray(catalog["2024"])) return catalog;
  return {...catalog,"2024":catalog["2024"].map(row=>{
    if (!byCreature.has(row.n) || row.src || row.recoveryId || row.ref || row.referenceOnly ||
        row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
        row.monsterContentStatus==="reference_only") return row;

    const entries=byCreature.get(row.n);
    let out=row;
    for(const key of ["actions","bonus","reacts","legend","traits"]) {
      if(!Array.isArray(row[key])) continue;
      let changed=false;
      const next=row[key].map(entry=>{
        const [name,text]=entry, fix=entries.get(key+"|"+name);
        if (!fix || typeof text!=="string") return entry;
        if (fix.corrected) {
          if(text!==fix.original) return entry;
          changed=true;
          return [name,fix.corrected];
        }
        if(!text.startsWith(fix.opening)) return entry;
        let updated=text.slice(0,fix.at)+"Hit: "+text.slice(fix.at);
        if (restoresReturnLabel.has(row.n+"|"+name)) updated=updated.replace("HitomThe ","Hit or Miss: The ");
        changed=true;
        return [fix.printedName||name,updated];
      });
      if(changed) out={...out,[key]:next};
    }
    return out;
  })};
}

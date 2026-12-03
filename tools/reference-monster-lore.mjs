// Original summaries for protected printings, not playable stat blocks.
// Exact identity was independently checked against the corresponding book's
// stat-block heading, creature type, CR, AC, HP, and named feature. A catalog
// page (or null when unpaginated) is an additional guard, not a new page claim.
import {readFileSync} from "node:fs";
const load=name=>JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const lore=load("reference-monster-lore");
const books=load("extra-books").books;
const featureFields=["traits","actions","legend","bonus","reacts"];
export function describeExactReferenceMonsters(catalog) {
  const rows=catalog["2024"];
  if(!Array.isArray(rows))return catalog;
  const frequencies=new Map();
  const key=row=>JSON.stringify([row.src,row.n,row.page??null]);
  for(const row of rows)if(Object.hasOwn(lore,row.src))frequencies.set(key(row),(frequencies.get(key(row))??0)+1);
  return {...catalog,"2024":rows.map(row=>{
    if(!Object.hasOwn(lore,row.src)||books[row.src]?.lic!=="reference"||row.desc?.trim()||
       row.recoveryId||row.hb||row.pend||row.shadow||(row.ed&&row.ed!=="2024")||frequencies.get(key(row))!==1)return row;
    if(!Object.hasOwn(lore[row.src],row.n))return row;
    const [page,type,cr,ac,hp,feature,desc]=lore[row.src][row.n];
    if((row.page??null)!==page||row.type!==type||row.cr!==cr||row.ac!==ac||row.hp!==hp||
       !featureFields.some(field=>row[field]?.some(([name])=>name===feature)))return row;
    return {...row,desc};
  })};
}

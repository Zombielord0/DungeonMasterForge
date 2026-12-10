// Numeric table comparison against SRD 5.2.1 (CC BY 4.0):
// https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
// Match top-line stats and the six ability scores; don't infer missing signs.
import {readFileSync} from "node:fs";
const receipts=JSON.parse(readFileSync(new URL("../data/srd-5.2.1-monster-numeric-anchors.json",import.meta.url),"utf8"));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const discrepancies={
  Mastiff:{saves:[]},
  Octopus:{scores:[4,15,10,3,10,4]},
  "Swarm of Rats":{saves:[]}
};
export function anchorRevisedSrdMonsterNumericTables(catalog){
  const rows=catalog["2024"];
  if(!Array.isArray(rows))return catalog;
  return {...catalog,"2024":rows.map(row=>{
    if(row.src||row.ed||row.hb||row.ref||row.pend||row.shadow||row.recoveryId||
      row.referenceOnly||row.referenceSummary||row.rulesSummary||
      row.monsterContentStatus==="reference_only"||!Object.hasOwn(receipts,row.n))return row;
    const [page,cr,ac,hp,hd,init,scores,saves]=receipts[row.n];
    const fix=Object.hasOwn(discrepancies,row.n)?discrepancies[row.n]:{};
    if(!same([row.cr,row.ac,row.hp,row.hd,row.init],[cr,ac,hp,hd,init])||
       !same(row.scores,fix.scores??scores)||
       !same(row.saves??[],fix.saves??saves)||
       (row.srdRulesPage&&String(row.srdRulesPage)!==String(page)))return row;
    return {...row,srdRulesPage:String(page),...(fix.scores?{scores:[...scores]}:{}),
      ...(fix.saves?{saves:[...saves]}:{})};
  })};
}

/* Revised D&D SRD 5.2.1 from Wizards of the Coast, CC BY 4.0.
   https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
   The source includes 30 legendary stat blocks. These nine had no explicit
   printed budget in the imported catalog. Other records stay untouched. */
const receipts = {
  Kraken: [23,2,"303",4,62000],
  Lich: [21,3,"304",4,41000],
  "Mummy Lord": [15,3,"309–310",4,15000],
  Solar: [21,2,"326–327"],
  "Sphinx of Lore": [11,2,"327–328",4,8400],
  "Sphinx of Valor": [17,2,"328",4,20000],
  Tarrasque: [30,2,"331–332"],
  Unicorn: [5,2,"334"],
  Vampire: [13,2,"335–336",4,11500],
};

// The original spell lists remain intact. Restore only the exact qualifiers
// after the printed spell names within their respective stat blocks.
const castAtPrintedLevel = {
  Lich: [["Fireball",5],["Lightning Bolt",5]],
  "Mummy Lord": [["Insect Plague",7]]
};
const vampireActions = {
  Multiattack: "Multiattack (Vampire Form Only)",
  Bite: "Bite (Bat or Vampire Form Only)"
};
const vampireRestRecharge="Charm (Recharge after a Short or Long Rest)";
const vampirePrintedRecharge="Charm (Recharge 5–6)";
function restoreLevels(actions, casts) {
  return actions.map(action=>{
    const [label, text]=action;
    if(label!=="Spellcasting") return action;
    let restored=text;
    for(const [spell,level] of casts) {
      restored=restored.replace(new RegExp(`\\b${spell}(?! \\(level \\d+ version\\))`),`${spell} (level ${level} version)`);
    }
    return restored===text?action:[label,restored];
  });
}
export function restoreRevisedSrdBossRules(catalog) {
  if (!Array.isArray(catalog["2024"])) return catalog;
  return {...catalog,"2024":catalog["2024"].map(row=>{
    if (!Object.hasOwn(receipts,row.n) || row.src || row.recoveryId || row.ref ||
        row.referenceOnly || row.referenceSummary || row.rulesSummary || row.pend ||
        row.hb || row.shadow || row.monsterContentStatus==="reference_only") return row;
    const [cr,legendaryCount,page,legLair,xpLair]=receipts[row.n];
    if (row.cr!==cr || row.legend?.length!==legendaryCount ||
        (row.legN!=null && row.legN!==3) ||
        (row.legLair!=null && row.legLair!==legLair) ||
        (row.xpLair!=null && row.xpLair!==xpLair)) return row;
    const out={...row,legN:3,srdRulesPage:page,...(legLair==null?{}:{legLair,xpLair})};
    if(Object.hasOwn(castAtPrintedLevel,row.n)) out.actions=restoreLevels(row.actions,castAtPrintedLevel[row.n]);
    if(row.n==="Vampire") {
      out.actions=row.actions.map(a=>Object.hasOwn(vampireActions,a[0])?[vampireActions[a[0]],a[1]]:a);
      out.bonus=row.bonus.map(a=>a[0]===vampireRestRecharge?[vampirePrintedRecharge,a[1]]:a);
    }
    return out;
  })};
}

/* Wizards of the Coast, SRD 5.2.1, CC BY 4.0.
   https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
   Pin the exact imported heading, section and printing before restoring the
   published recharge/requirement marker. Preserve the original action text. */
const rest="Recharge after a Short or Long Rest";
const rules={
  Basilisk:["bonus",`Petrifying Gaze (Recharge 4-6) (${rest})`,"Petrifying Gaze (Recharge 4–6)","262"],
  "Blink Dog":["bonus",`Teleport (Recharge 4-6) (${rest})`,"Teleport (Recharge 4–6)","266"],
  "Centaur Trooper":["bonus",`Trampling Charge (${rest})`,"Trampling Charge (Recharge 5–6)","272"],
  "Clay Golem":["bonus",`Hasten (${rest})`,"Hasten (Recharge 5–6)","274"],
  Cloaker:["bonus",`Phantasms (${rest}) (${rest})`,`Phantasms (${rest})`,"274"],
  Drider:["bonus",`Magic of the Spider Queen (${rest})`,"Magic of the Spider Queen (Recharge 5–6)","281"],
  "Frost Giant":["bonus",`War Cry (${rest})`,"War Cry (Recharge 5–6)","285–286"],
  Incubus:["bonus",`Nightmare (${rest})`,"Nightmare (Recharge 6)","301"],
  Marilith:["bonus",`Teleport (${rest})`,"Teleport (Recharge 5–6)","306"],
  Medusa:["bonus",`Petrifying Gaze (${rest})`,"Petrifying Gaze (Recharge 5–6)","306–307"],
  Nalfeshnee:["bonus",`Horror Nimbus (${rest})`,"Horror Nimbus (Recharge 5–6)","310"],
  "Night Hag":["actions","Nightmare Haunting (1/Day)","Nightmare Haunting (1/Day; Requires Soul Bag)","311"],
  Roc:["bonus",`Swoop (${rest})`,"Swoop (Recharge 5–6)","320"],
  "Stone Golem":["bonus",`Slow (${rest})`,"Slow (Recharge 5–6)","330"],
};

export function restoreRevisedSrdResourceHeadings(catalog) {
  if(!Array.isArray(catalog["2024"])) return catalog;
  return {...catalog,"2024":catalog["2024"].map(row=>{
    if (!Object.hasOwn(rules,row.n) || row.src || row.recoveryId || row.ref || row.referenceOnly ||
        row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
        row.monsterContentStatus==="reference_only") return row;
    const [field,oldLabel,label,page]=rules[row.n];
    if(row[field]?.filter(([n])=>n===oldLabel).length!==1)return row;
    return {...row,[field]:row[field].map(a=>a[0]===oldLabel?[label,a[1]]:a),srdRulesPage:row.srdRulesPage||page};
  })};
}

/* Wizards of the Coast, SRD 5.2.1, CC BY 4.0.
   https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
   Source-specific qualifiers only. Spell frequency, DC, choice and order are
   left unchanged. Boss-specific levels from Lich and Mummy Lord are handled
   by the boss receipt alongside the rest of their restored rules. */
const source = {
  "Ancient Black Dragon": ["265",{"Vitriolic Sphere":"level 5 version"}],
  "Ancient Blue Dragon": ["267",{"Shatter":"level 3 version"}],
  Efreeti: ["283",{"Wall of Fire":"level 7 version"}],
  "Green Hag": ["295",{"Ray of Sickness":"level 3 version"}],
  "Guardian Naga": ["296",{"Cure Wounds":"level 6 version","Flame Strike":"level 6 version"}],
  Mage: ["305",{"Fireball":"level 4 version","Mage Armor":"included in AC"}],
  Archmage: ["305",{"Lightning Bolt":"level 7 version","Cone of Cold":"level 9 version",
    "Mage Armor":"included in AC","Mind Blank":"cast before combat"}],
  "Night Hag": ["311",{"Magic Missile":"level 4 version"}],
  Oni: ["312–313",{"Charm Person":"level 2 version"}],
  "Spirit Naga": ["329",{"Hold Person":"level 3 version","Lightning Bolt":"level 4 version"}],
};

export function restoreRevisedSrdCastingQualifiers(catalog) {
  if(!Array.isArray(catalog["2024"])) return catalog;
  return {...catalog,"2024":catalog["2024"].map(row=>{
    if (!Object.hasOwn(source,row.n) || row.src || row.recoveryId || row.ref || row.referenceOnly ||
        row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
        row.monsterContentStatus==="reference_only" || !Array.isArray(row.actions)) return row;
    const [page,qualifiers]=source[row.n];
    let changed=false;
    const actions=row.actions.map(action=>{
      const [name,text]=action;
      if(name!=="Spellcasting"||typeof text!=="string") return action;
      const restored=text.split("\n").filter(line=>row.n!=="Oni" || !/^\s*-\s+\*\*At Will:\*\*\s*$/.test(line))
        .map(line=>{
          if(!/^\s*-\s+\*\*(?:At Will|\d+\/Day(?: Each)?):\*\*/.test(line)) return line;
          for(const [spell, qualifier] of Object.entries(qualifiers)) {
            // Only a complete, unqualified list entry, never a different spell
            // starting with the same words or a deliberate existing qualifier.
            line=line.replace(new RegExp(`(^|[:* ,])${spell}(?=\\s*(?:,|$))`),`$1${spell} (${qualifier})`);
          }
          return line;
        }).join("\n");
      if(restored===text)return action;
      changed=true;
      return [name,restored];
    });
    return changed?{...row,actions,srdRulesPage:row.srdRulesPage||page}:row;
  })};
}

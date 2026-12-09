// Charge-only contracts for canonical SRD wands, not automated spell effects.
// 2014: previously archive-reconciled SRD 5.1 items. 2024: SRD 5.2.1 PDF pp. 250–251.
// Keep the raw archival JSON and all inventory slots intact. Source: https://www.dndbeyond.com/srd
// CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
const spellLevels=(name,base,max)=>Object.fromEntries(Array.from({length:max},(_,i)=>[name+" (level "+(base+i)+")",i+1]));
const specs=ed=>({
 "Wand of Magic Detection":{maxCharges:3,spellChargeCosts:{"Detect Magic":1}},
 "Wand of Secrets":{maxCharges:3,chargeActions:{"Detect nearest secret door or trap":1}},
 "Wand of Enemy Detection":{chargeActions:{"Detect nearest hostile creature":1}},
 "Wand of Fireballs":{spellChargeCosts:spellLevels("Fireball",3,ed==="2014"?7:3),spellSaveDC:15,spellcaster:true},
 "Wand of Lightning Bolts":{spellChargeCosts:spellLevels("Lightning Bolt",3,ed==="2014"?7:3),spellSaveDC:15,spellcaster:true},
 "Wand of Magic Missiles":{spellChargeCosts:spellLevels("Magic Missile",1,ed==="2014"?7:3)},
 "Wand of Paralysis":{chargeActions:{"Paralyzing ray (Constitution DC 15)":1},spellcaster:true},
 "Wand of Polymorph":{spellChargeCosts:{"Polymorph":1},spellSaveDC:15,spellcaster:true},
 "Wand of Web":{spellChargeCosts:{"Web":1},spellSaveDC:ed==="2014"?15:13,spellcaster:true},
 "Wand of Wonder":{chargeActions:{"Roll on the Wand of Wonder Effects table (d100; resolve the effect manually)":1},spellSaveDC:15,spellcaster:ed==="2014",
  rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",rulesSourcePage:ed==="2014"?212:251,
  sourcePattern:/regains? 1d6 \+ 1 expended charges daily at dawn[\s\S]*?last charge[\s\S]*?roll (?:a )?(?:d20|1d20)[\s\S]*?on a 1[\s\S]*?crumbles?[\s\S]*?destroyed/i}
});
export function addSrdWandChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const entries=specs(ed),rows=items[ed].mi;
  for(const [name,spec] of Object.entries(entries)){
   const found=rows.filter(x=>x.n===name&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
   if(found.length!==1||found[0].cat!=="Wand"||!found[0].d?.includes((spec.maxCharges||7)+" charges")||!found[0].d?.includes("1d"+(spec.maxCharges?3:6))||spec.sourcePattern&&!spec.sourcePattern.test(found[0].d))throw Error("SRD wand charge source mismatch: "+ed+" "+name);
  }
  const mi=rows.map(x=>{
   if(x.src||!Object.hasOwn(entries,x.n))return x;
   const {spellcaster,sourcePattern,...spec}=entries[x.n],maxCharges=spec.maxCharges||7;
   return {...x,...spec,maxCharges,chargeRecharge:{at:"dawn",dice:maxCharges===3?3:6,add:maxCharges===3?0:1},lastChargeVanish:maxCharges===7,
    ...(ed==="2024"&&spellcaster?{att:"Required by a Spellcaster"}:{})};
  });
  out[ed]={...items[ed],mi};
 }
 return out;
}

// Complete the revised Wand of Fear table from SRD 5.2.1 p. 250. The item
// effects remain spell/table resolved; the shared engine tracks its charges.
export function addSrdWandFearChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Wand of Fear"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const source=found[0]?.d||"";
  const common=found.length===1&&found[0].cat==="Wand"&&found[0].att==="Required"&&
   /7 charges/i.test(source)&&/save DC 15/i.test(source);
  const valid=ed==="2014"
   ? common&&/regains? 1d6 \+ 1 expended charges daily at dawn/i.test(source)&&/last charge[\s\S]*?d20[\s\S]*?on a 1[\s\S]*?destroyed/i.test(source)&&/Command[\s\S]*?expend 1 charge/i.test(source)&&/Cone of Fear[\s\S]*?expend 2 charges/i.test(source)
   : common&&/spells[\s\S]*?following table[\s\S]*?Charge/i.test(source);
  if(!valid)throw Error("SRD Wand of Fear source mismatch: "+ed);
  const summary=ed==="2024"?"This wand has seven charges. While holding it, you can cast Command (1 charge) or Fear (3 charges) from it (save DC 15). It regains 1d6 + 1 charges daily at dawn. If you expend its last charge, roll a d20; on a 1, it crumbles into dust and is destroyed.":found[0].d;
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,d:summary,maxCharges:7,chargeRecharge:{at:"dawn",dice:6,add:1},
   ...(ed==="2014"?{chargeActions:{"Command (1 charge)":1,"Cone of Fear (2 charges)":2}}:{spellChargeCosts:{Command:1,Fear:3}}),
   spellSaveDC:15,lastChargeVanish:true,
   rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",
   rulesSourcePage:ed==="2014"?210:250
  }:x)};
 }
 return out;
}


// Phase 7: edition-specific open SRD archive charge contracts. No new source
// text, spell slots, or automatic target effects. Preserve catalog identities.
const ramActions=Object.fromEntries([1,2,3].flatMap(cost=>[
 ["Ram attack (+7 to hit; "+(2*cost)+"d10 force; push "+(5*cost)+" ft)",cost],
 ["Break eligible object (Strength check +"+(5*cost)+")",cost]
]));
const accessorySpecs=ed=>({
 "Eyes of Charming":{cat:"Wondrous Item",all:true,spellSaveDC:13,spellChargeCosts:ed==="2014"?{"Charm Person":1}:spellLevels("Charm Person",1,3)},
 "Gem of Seeing":{cat:"Wondrous Item",chargeActions:{"Truesight through gem (120 ft, 10 minutes)":1}},
 "Helm of Teleportation":{cat:"Wondrous Item",spellChargeCosts:{Teleport:1}},
 "Mace of Terror":{cat:"Weapon",chargeActions:{"Wave of terror (Wisdom DC 15; 1 minute)":1}},
 "Pipes of Haunting":{cat:"Wondrous Item",chargeActions:{[ed==="2014"?"Haunting tune (confirm wind instrument proficiency; Wisdom DC 15)":"Haunting tune (Wisdom DC 15)"]:1}},
 "Pipes of the Sewers":{cat:"Wondrous Item",att:"Required",rulesSource:ed==="2014"?"SRD 5.1":"SRD 5.2.1",rulesSourcePage:ed==="2014"?232:234,
  sourcePattern:ed==="2014"?/proficient with wind instruments[\s\S]*?play the pipes as an action[\s\S]*?bonus action[\s\S]*?expend 1 to 3 charges[\s\S]*?one swarm of rats/i:/3 charges and regain 1d3[\s\S]*?Magic action[\s\S]*?Bonus Action[\s\S]*?1 to 3 charges[\s\S]*?Swarm ?of Rats/i,
  chargeActions:Object.fromEntries([1,2,3].map(cost=>[ed==="2014"?`After playing (Action): call ${cost} swarm${cost===1?"":"s"} (Bonus Action; confirm wind-instrument proficiency and enough rats with DM)`: `After playing (Magic action): call ${cost} swarm${cost===1?"":"s"} (Bonus Action; confirm enough rats with DM)`,cost]))},
 "Robe of Scintillating Colors":{cat:"Wondrous Item",att:"Required",rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",...(ed==="2014"?{rulesSourcePage:194}:{}),
  sourcePattern:/3 charges[\s\S]*?regains? 1d3 expended charges daily at dawn[\s\S]*?(?:use an action|take a Magic action)[\s\S]*?expend 1 charge[\s\S]*?until the end of your next turn[\s\S]*?disadvantage on attack rolls against you[\s\S]*?DC 15/i,
  chargeActions:{[ed==="2014"?"Dazzling pattern (Action; DC 15; effects resolved manually)":"Dazzling pattern (Magic action; DC 15; effects resolved manually)"]:1}},
 "Ring of Animal Influence":{cat:"Ring",spellSaveDC:13,spellChargeCosts:{"Animal Friendship":1,[ed==="2014"?"Fear (Beasts with Intelligence 3 or lower)":"Fear (Beasts only)"]:1,"Speak with Animals":1}},
 "Ring of the Ram":{cat:"Ring",chargeActions:ramActions}
});
export function addSrdAccessoryChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const specs=accessorySpecs(ed),rows=items[ed].mi;
  for(const [name,spec] of Object.entries(specs)){
   const found=rows.filter(x=>x.n===name&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
   const rules=found[0]?.d||"";
   const recharge=spec.all?/regains? all expended charges daily at dawn/i:/regains? 1d3\s+expended charges daily at dawn/i;
   if(found.length!==1||found[0].cat!==spec.cat||!/\b3 charges\b/.test(rules)||!recharge.test(rules)||spec.sourcePattern&&!spec.sourcePattern.test(rules))
    throw Error("SRD accessory charge source mismatch: "+ed+" "+name);
  }
  out[ed]={...items[ed],mi:rows.map(x=>{
   if(x.src||!Object.hasOwn(specs,x.n))return x;
   const {cat,all,sourcePattern,...contract}=specs[x.n];
   return {...x,...contract,maxCharges:3,chargeRecharge:{at:"dawn",dice:all?0:3,add:all?3:0},lastChargeVanish:false};
  })};
 }
 return out;
}

// Luck Blade Wish is a charged use with its own once-per-dawn limit in both
// printings. The Luck reroll is a separate daily property and remains manual.
export function addSrdLuckBladeChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi,found=rows.filter(x=>x.n==="Luck Blade"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary),rules=found[0]?.d||"";
  const valid=ed==="2014"? /1d4\s*-\s*1 charges/i.test(rules)&&/expend 1 charge and cast the wish spell/i.test(rules)&&/property can't be used again until the next dawn/i.test(rules):
   /1d3 charges/i.test(rules)&&/expend 1 charge and cast Wish/i.test(rules)&&/property can['’]t be used again until the next dawn/i.test(rules);
  if(found.length!==1||found[0].cat!=="Weapon"||!valid||/regains? .*charges/i.test(rules))throw Error("Luck Blade charge source mismatch: "+ed);
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:3,chargeRecharge:{at:"none",dice:0,add:0},
   chargeDailyCosts:{"Wish (Action; once per dawn)":1},
   rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",
   rulesSourcePage:ed==="2014"?179:228
  }:x)};
 }
 return out;
}

// SRD 5.2.1, Winged Boots: charge tracking uses the same physical-item
// resource engine as wands and staffs. Flight duration and movement remain
// table-resolved; the contract never grants a permanent Fly Speed.
export function addSrdWearableChargeContracts(items){
 const rows=items["2024"].mi;
 const found=rows.filter(x=>x.n==="Winged Boots"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
 const rules=found[0]?.d||"";
 if(found.length!==1||found[0].cat!=="Wondrous Item"||found[0].att!=="Required"||
    !/4 charges and regain 1d4 expended charges daily at dawn/i.test(rules)||
    !/expend 1 charge, gaining a Fly Speed of 30 feet for 1 hour/i.test(rules))
  throw Error("SRD wearable charge source mismatch: 2024 Winged Boots");
 return {...items,"2024":{...items["2024"],mi:rows.map(x=>x===found[0]?{
  ...x,maxCharges:4,chargeRecharge:{at:"dawn",dice:4,add:0},
  chargeActions:{"Fly Speed 30 ft (1 hour; resolve duration manually)":1}
 }:x)}};
}

// Complete SRD 5.1/5.2.1 printings with one charge per activation. The shared
// resource engine records charges; spell effects and reaction outcomes are
// resolved at the table after their trigger is confirmed.
export function addSrdSimpleChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const specs={
   "Medallion of Thoughts":{cat:"Wondrous Item",max:ed==="2014"?3:5,die:ed==="2014"?3:4,
    action:{spellChargeCosts:{"Detect Thoughts":1},spellSaveDC:13},
    use:/expend 1 charge to cast (?:the )?detect thoughts/i},
   "Ring of Evasion":{cat:"Ring",max:3,die:3,
    action:{chargeActions:{"Reaction after failed Dexterity save: succeed instead":1}},
    use:/fail a Dexterity saving throw[\s\S]*?(?:reaction|Reaction) to expend 1 (?:of its )?charge/i},
   "Trident of Fish Command":{cat:"Weapon",max:3,die:3,
    action:{spellChargeCosts:{"Dominate Beast":1},spellSaveDC:15,chargeUseWhileCarried:true},
    use:/while you carry it[\s\S]*?expend 1 charge to cast (?:the )?dominate beast/i}
  };
  const rows=items[ed].mi,matched=new Map();
  for(const [name,spec] of Object.entries(specs)){
   const found=rows.filter(x=>x.n===name&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
   const rules=found[0]?.d||"";
   if(found.length!==1||found[0].cat!==spec.cat||found[0].att!=="Required"||
      !new RegExp(`\\b${spec.max} charges\\b`,"i").test(rules)||
      !new RegExp(`regains? 1d${spec.die} expended charges daily at dawn`,"i").test(rules)||
      !spec.use.test(rules))throw Error("SRD simple charge source mismatch: "+ed+" "+name);
   matched.set(found[0],spec);
  }
  out[ed]={...items[ed],mi:rows.map(x=>{
   const spec=matched.get(x);
   return spec?{...x,maxCharges:spec.max,chargeRecharge:{at:"dawn",dice:spec.die,add:0},...spec.action}:x;
  })};
 }
 return out;
}

// SRD 5.2.1 p. 250 restores the second spell lost by the revised PDF table
// extractor. SRD 5.1 retains its separate Assisted Escape property.
// https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
export function addSrdBindingWandContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Wand of Binding"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  const common=/7 charges/i.test(rules)&&/save DC 17/i.test(rules)&&/Hold Person\s*(?:\(2 charges\)|2)/i.test(rules)&&/regains 1d6\s*\+\s*1 expended charges daily at dawn/i.test(rules)&&/last charge[\s\S]*?on a 1,[\s\S]*?destroyed/i.test(rules);
  const editionRule=ed==="2014"?/hold monster \(5 charges\)/i.test(rules)&&/Assisted Escape/i.test(rules):
   /Spell\s+ChargeCostHold Person\s+2/i.test(rules)&&!/Hold Monster/i.test(rules);
  if(found.length!==1||found[0].cat!=="Wand"||!common||!editionRule)
   throw Error("SRD binding wand source mismatch: "+ed);
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:7,chargeRecharge:{at:"dawn",dice:6,add:1},lastChargeVanish:true,spellSaveDC:17,
   spellChargeCosts:{"Hold Monster":5,"Hold Person":2},
   ...(ed==="2014"?{chargeActions:{"Assisted Escape (confirm eligible save or grapple check)":1}}:{
    d:"The wand has 7 charges. While holding it, cast Hold Monster by spending 5 charges or Hold Person by spending 2 charges; the spell save DC is 17. At dawn, it regains 1d6 + 1 expended charges. If you spend its last charge, roll 1d20; on a 1, it crumbles to ashes and is destroyed.",
    rulesSource:"SRD 5.2.1 (2024 rules)",rulesSourcePage:250
   })
  }:x)};
 }
 return out;
}

// SRD 5.1/5.2.1: a Ring of Three Wishes has a finite pool. The third use
// leaves the physical ring in inventory as a nonmagical object.
export function addSrdFiniteChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Ring of Three Wishes"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  if(found.length!==1||found[0].cat!=="Ring"||!/expend 1 of its 3 charges to cast (?:the )?wish/i.test(rules)||
     !/ring becomes nonmagical when you use the last charge/i.test(rules))
   throw Error("SRD finite charge source mismatch: "+ed+" Ring of Three Wishes");
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:3,chargeRecharge:{at:"none",dice:0,add:0},
   spellChargeCosts:{Wish:1},lastChargeNonmagical:true
  }:x)};
 }
 return out;
}

// The Cubic Gate spends from one physical pool for either keyed-plane spell.
// Destination planes are campaign data; this contract tracks only the charge.
export function addSrdCubicGateChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Cubic Gate"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  const spendsCharge=ed==="2014"?/each use of the cube expends 1 charge/i.test(rules):/expend 1 of the cube's charges to cast one/i.test(rules);
  if(found.length!==1||found[0].cat!=="Wondrous Item"||
     !/3 charges/.test(rules)||!/regains? 1d3 expended charges daily at dawn/i.test(rules)||
     !spendsCharge||!/Gate/i.test(rules)||!/Plane Shift/i.test(rules)||
     ed==="2014"&&!/Plane Shift spell \(save DC 17\)/i.test(rules))
   throw Error("SRD Cubic Gate source mismatch: "+ed);
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:3,chargeRecharge:{at:"dawn",dice:3,add:0},
   chargeUseWhileCarried:true,...(ed==="2014"?{spellSaveDC:17}:{}),
   spellChargeCosts:{Gate:1,"Plane Shift":1}
  }:x)};
 }
 return out;
}

// The edition-specific Cube of Force records share the resource engine while
// retaining their different charge caps and activation tables.
export function addSrdCubeForceChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Cube of Force"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  const max=ed==="2014"?36:10,dice=ed==="2014"?20:6;
  const recharge=new RegExp("regains? 1d"+dice+" expended charges daily at dawn","i");
  if(found.length!==1||found[0].cat!=="Wondrous Item"||found[0].att!=="Required"||
     !new RegExp("\\b"+max+" charges\\b","i").test(rules)||!recharge.test(rules))
   throw Error("Cube of Force source mismatch: "+ed);
  if(ed==="2014"){
   const faces=[1,2,3,4,5,6].every(face=>new RegExp("\\|\\s*"+face+"\\s*\\|\\s*"+(face===6?0:face)+"\\s*\\|").test(rules));
   if(!faces||!/barrier[\s\S]*?1 minute/i.test(rules)||!/Cube of Force Faces/i.test(rules))
    throw Error("Cube of Force face table mismatch: 2014");
   const names=["Face 1 — block gases, wind, and fog","Face 2 — block nonliving matter","Face 3 — block living matter","Face 4 — block spell effects","Face 5 — block all passage","Face 6 — deactivate barrier"];
   const costs=[1,2,3,4,5,0];
   out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
    ...x,maxCharges:max,chargeRecharge:{at:"dawn",dice,add:0},
    chargeActions:Object.fromEntries(names.map((name,index)=>[name,costs[index]]))
   }:x)};
  }else{
   const costs={"Mage Armor":1,Shield:1,"Tiny Hut":3,"Private Sanctum":4,"Resilient Sphere":4,"Wall of Force":5};
   if(!/save DC 17/i.test(rules)||Object.entries(costs).some(([spell,cost])=>!new RegExp(spell+"\\s*"+cost,"i").test(rules)))
    throw Error("Cube of Force spell table mismatch: 2024");
   out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
    ...x,maxCharges:max,chargeRecharge:{at:"dawn",dice,add:0},spellSaveDC:17,spellChargeCosts:costs
   }:x)};
  }
 }
 return out;
}

// A failed-save reaction consumes one non-recharging charge; its last charge
// destroys the physical scarab in either printing.
export function addSrdScarabProtectionChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Scarab of Protection"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  if(found.length!==1||found[0].cat!=="Wondrous Item"||found[0].att!=="Required"||
    !/12 charges/i.test(rules)||!/reaction/i.test(rules)||!/crumble[sd]? into powder/i.test(rules)||
    !/saving throw against (?:a )?necromancy spell/i.test(rules)||!/harmful effect originating from an undead/i.test(rules))
   throw Error("Scarab of Protection source mismatch: "+ed);
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:12,chargeRecharge:{at:"none",dice:0,add:0},
   chargeReactionActions:{"Reaction: turn a failed save against a necromancy spell or undead effect into a success":1},
   chargeUseWhileCarried:true,lastChargeDestroy:true,
   rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",
   rulesSourcePage:ed==="2014"?198:243
  }:x)};
 }
 return out;
}

// Both editions share one rechargeable pool while retaining the variable-cost
// Shooting Stars choices and the revised printing's Lightning Spheres name.
export function addSrdRingOfShootingStarsChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Ring of Shooting Stars"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  if(found.length!==1||found[0].cat!=="Ring"||!/^Required\b/i.test(found[0].att||"")||
    !/6 charges/i.test(rules)||!/regains? 1d6 expended charges daily at dawn/i.test(rules)||
    !/Faerie Fire[\s\S]{0,120}?1 charge/i.test(rules)||
    !/(?:Ball Lightning|Lightning Spheres)[\s\S]{0,120}?2 charges/i.test(rules)||
    !/Shooting Stars[\s\S]{0,160}?1 to 3 charges/i.test(rules)||!/DC 15/i.test(rules))
   throw Error("Ring of Shooting Stars source mismatch: "+ed);
  const actions={"Faerie Fire":1,"Ball Lightning / Lightning Spheres":2,"Shooting Stars (1 charge)":1,"Shooting Stars (2 charges)":2,"Shooting Stars (3 charges)":3};
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:6,chargeRecharge:{at:"dawn",dice:6,add:0},chargeActions:actions,spellSaveDC:15,
   rulesSource:ed==="2014"?"Dungeon Master's Guide (2014)":"SRD 5.2.1",
   rulesSourcePage:ed==="2014"?192:238
  }:x)};
 }
 return out;
}

// SRD 5.1 and SRD 5.2.1 p. 223 (CC BY 4.0):
// https://media.dndbeyond.com/compendium-images/srd/5.1/SRD-OGL_V5.1.pdf
// https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
// Both open SRD printings share a 50-charge pool. Exhausting it leaves a
// physical, nonmagical jewel; the inventory row stays and records its printed value.
export function addSrdGemOfBrightnessChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi;
  const found=rows.filter(x=>x.n==="Gem of Brightness"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  const rules=found[0]?.d||"";
  const end=/when all (?:of )?the gem['’]s charges (?:are )?expended[\s\S]*?nonmagical jewel worth 50 gp/i.test(rules);
  if(found.length!==1||found[0].cat!=="Wondrous Item"||!/50 charges/i.test(rules)||
    !/first command word[\s\S]{0,180}(?:doesn't|doesn’t) expend a charge/i.test(rules)||
    !/second command word[\s\S]{0,180}expends? 1 charge/i.test(rules)||
    !/third command word[\s\S]{0,180}expends? 5 charges/i.test(rules)||!end)
   throw Error("Gem of Brightness source mismatch: "+ed);
  out[ed]={...items[ed],mi:rows.map(x=>x===found[0]?{
   ...x,maxCharges:50,chargeRecharge:{at:"none",dice:0,add:0},
   chargeActions:{"First Command Word: turn light on (Action)":0,"First Command Word: turn light off (Bonus Action)":0,
    "Second Command Word: beam (Constitution DC 15)":1,"Third Command Word: 30-foot cone (Constitution DC 15)":5},
   lastChargeNonmagical:true,lastChargeNonmagicalValue:"50 gp",
   rulesSource:ed==="2014"?"SRD 5.1":"SRD 5.2.1",rulesSourcePage:223
  }:x)};
 }
 return out;
}


// Phase 7: only intact edition-specific SRD archive records.
// A once-per-dawn ability uses a single-use pool; at-will spells cost zero.

// SRD 5.2.1, pp. 245–246, Wizards of the Coast LLC (CC BY 4.0).
// https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
// Restore cross-column OCR errors in canonical revised records; preserve catalog IDs.
const revisedStaffRules={
 "Staff of Fire":{att:"Required by a Druid, Sorcerer, Warlock, or Wizard",page:245,marker:"Resistance to Fire",prefix:"Holding the staff grants Resistance to Fire damage.",end:"it crumbles to cinders"},
 "Staff of Frost":{att:"Required by a Druid, Sorcerer, Warlock, or Wizard",page:245,marker:"Resistance to Cold",prefix:"Holding the staff grants Resistance to Cold damage.",end:"it turns to water"},
 "Staff of Healing":{att:"Required by a Bard, Cleric, or Druid",page:245,marker:"Lesser Restoration",prefix:"",end:"it disappears in a flash of light"},
 "Staff of Swarming Insects":{att:"Required by a Bard, Cleric, Druid, Sorcerer, Warlock, or Wizard",page:246,marker:"Insect Plague",prefix:"**Insect Cloud.** Holding the staff, take a Magic action and spend one charge to surround yourself with harmless flying insects in a 30-foot Emanation. For 10 minutes this region is Heavily Obscured to everyone except you. Strong wind, such as Gust of Wind, scatters the cloud and terminates the effect.",end:"a swarm of insects consumes it and disperses"}
};
function revisedStaffDescription(name,spec,fix){
 const spells=Object.entries(spec.spellChargeCosts).map(([s,c])=>s+" — "+c).join("; ");
 const casting=name==="Staff of Healing"?"using your spellcasting ability modifier":name==="Staff of Swarming Insects"?"using your spell save DC and spell attack modifier":"using your spell save DC";
 return ["The staff holds 10 charges.",fix.prefix,"**Spells.** While holding it, cast the following spells "+casting+" by spending the listed charges: "+spells+".","**Recovery.** Each dawn restore 1d6 + 4 spent charges, up to 10. When the final charge is spent, roll 1d20; a result of 1 destroys the staff ("+fix.end+")."].filter(Boolean).join("\n\n");
}


// Verified against SRD 5.2.1 pp. 245–247; CC BY 4.0.
// Revised Staff of Power omits legacy Power Strike. Explosion multipliers
// differ by printing; do not import the 2014 distance table.
function revisedPowerfulStaffDescription(name,spec){
 const magi=name==="Staff of the Magi",spells=Object.entries(spec.spellChargeCosts).map(([s,c])=>s+" — "+c).join("; ");
 const parts=["The staff holds "+spec.maxCharges+" charges and functions as a magic quarterstaff with a +2 bonus to its attack and damage rolls. While held, it grants "+(magi?"a +2 bonus to spell attack rolls.":"a +2 bonus to Armor Class, saving throws, and spell attack rolls.")];
 if(magi)parts.push("**Spell Absorption.** While holding the staff, you have Advantage on saves against spells. When another creature casts a spell targeting only you, you can use your Reaction to cancel the spell and add charges equal to its level. If this increases the total above 50, the staff explodes as described under Retributive Strike.");
 parts.push("**Spells.** While holding the staff, cast a listed spell using your spell save DC and spending its indicated charge cost: "+spells+".");
 parts.push("**Regaining Charges.** At dawn regain "+(magi?"4d6 + 2":"2d8 + 4")+" spent charges up to the maximum. Spending the final charge calls for a d20 roll. "+(magi?"On a 20 regain 1d12 + 1 charges.":"On a 1 the staff loses every property except its +2 weapon attack and damage bonus. On a 20 regain 1d8 + 2 charges."));
 parts.push("**Retributive Strike.** As a Magic action, break the staff against your knee or a solid surface. It is destroyed and releases a 30-foot Emanation centered on itself. There is a 50% chance you immediately travel to a random plane and avoid the blast; otherwise take Force damage equal to 16 times the charge count. Every other creature in the area makes a DC 17 Dexterity saving throw, taking Force damage equal to "+(magi?6:4)+" times that count on failure, or half on success.");
 return parts.join("\n\n");
}

const staffRodSpecs=ed=>({

 ...{
 "Staff of Power":{cat:"Staff",chargeRetributiveStrike:true,maxCharges:20,dice:8,count:2,add:4,lastChargePlusTwo:true,lastChargeRecovery:{dice:8,add:2},...(ed==="2014"?{chargeActions:{"Power Strike (confirmed melee hit: extra 1d6 force)":1}}:{}),spellChargeCosts:{"Cone of Cold":5,"Fireball (level 5)":5,"Globe of Invulnerability":6,"Hold Monster":5,Levitate:2,"Lightning Bolt (level 5)":5,"Magic Missile":1,"Ray of Enfeeblement":1,"Wall of Force":5}},
 "Staff of the Magi":{cat:"Staff",chargeRetributiveStrike:true,chargeAbsorption:true,maxCharges:50,dice:6,count:4,add:2,lastChargeRecovery:{dice:12,add:1},spellChargeCosts:{"Conjure Elemental":7,"Dispel Magic":3,"Fireball (level 7)":7,"Flaming Sphere":2,"Ice Storm":4,Invisibility:2,Knock:2,"Lightning Bolt (level 7)":7,Passwall:5,"Plane Shift":7,Telekinesis:5,"Wall of Fire":4,Web:2,"Arcane Lock":0,"Detect Magic":0,"Enlarge/Reduce":0,Light:0,"Mage Hand":0,"Protection from Evil and Good":0}}
 },


 "Staff of Striking":{cat:"Staff",maxCharges:10,dice:6,add:4,lastChargeQuarterstaff:true,chargeActions:Object.fromEntries([1,2,3].map(x=>["Confirmed melee hit: extra "+x+"d6 force",x]))},
 "Staff of the Woodlands":{cat:"Staff",maxCharges:ed==="2014"?10:6,dice:6,add:ed==="2014"?4:0,lastChargeQuarterstaff:true,spellChargeCosts:{"Animal Friendship":1,Awaken:5,Barkskin:2,"Locate Animals or Plants":2,"Pass without Trace":ed==="2014"?0:2,"Speak with Animals":1,"Speak with Plants":3,"Wall of Thorns":6},chargeActions:{"Tree Form (confirm eligible ground)":1}},
 "Staff of Charming":{cat:"Staff",maxCharges:10,dice:8,add:2,lastChargeQuarterstaff:ed==="2014",lastChargeVanish:ed==="2024",chargeDailyAction:"Resist Enchantment (confirm failed eligible save)",chargeActions:{"Reflect Enchantment (confirm successful eligible save; Reaction)":1},spellChargeCosts:{"Charm Person":1,Command:1,"Comprehend Languages":1}},

 "Staff of Withering":{cat:"Staff",maxCharges:3,dice:3,add:0,chargeActions:{"Confirmed quarterstaff hit: extra 2d10 necrotic; Constitution DC 15":1}},
 "Rod of Alertness":{cat:"Rod",maxCharges:1,dice:0,add:1,chargeActions:{"Protective Aura (10 minutes)":1},spellChargeCosts:{"Detect Evil and Good":0,"Detect Magic":0,"Detect Poison and Disease":0,"See Invisibility":0}},
 "Rod of Rulership":{cat:"Rod",maxCharges:1,dice:0,add:1,chargeActions:{"Command obedience (Wisdom DC 15; up to 8 hours)":1}},
 ...{
  "Staff of Fire":{cat:"Staff",maxCharges:10,dice:6,add:4,lastChargeVanish:true,spellChargeCosts:{"Burning Hands":1,Fireball:3,"Wall of Fire":4}},
  "Staff of Frost":{cat:"Staff",maxCharges:10,dice:6,add:4,lastChargeVanish:true,spellChargeCosts:{"Cone of Cold":5,"Fog Cloud":1,"Ice Storm":4,"Wall of Ice":4}},
  "Staff of Healing":{cat:"Staff",maxCharges:10,dice:6,add:4,lastChargeVanish:true,spellChargeCosts:{...spellLevels("Cure Wounds",1,4),"Lesser Restoration":2,"Mass Cure Wounds":5}},
  "Staff of Swarming Insects":{cat:"Staff",maxCharges:10,dice:6,add:4,lastChargeVanish:true,spellChargeCosts:{"Giant Insect":4,"Insect Plague":5},chargeActions:{"Insect Cloud (10 minutes)":1}}
 }
});

// Each property has its own one-use pool, including the combined staff property.
// Stable keys do not depend on display labels or order.
const dailyItemSpecs=ed=>({
 "Staff of Thunder and Lightning":{cat:"Staff",dailyAbilities:{
  lightning:"Lightning (confirmed melee hit; extra 2d6 Lightning)",
  thunder:"Thunder (confirmed melee hit; Constitution DC 17)",
  strike:"Lightning Strike (Dexterity DC 17; 9d6 Lightning)",
  clap:"Thunderclap (Constitution DC 17; 2d6 Thunder)",
  combined:ed==="2014"?"Thunder and Lightning (action; Lightning Strike and Thunderclap)":"Thunder and Lightning (Bonus Action after melee hit; Lightning and Thunder)"
 }},
 "Rod of Lordly Might":{cat:"Rod",dailyAbilities:{
  drain:"Drain Life (confirmed melee hit; Constitution DC 17)",
  paralyze:"Paralyze (confirmed melee hit; "+(ed==="2014"?"Strength":"Constitution")+" DC 17)",
  terrify:"Terrify (Wisdom DC 17; 30 ft)"
 }}
});
export function addSrdStaffRodChargeContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const specs=staffRodSpecs(ed),rows=items[ed].mi;
  for(const [name,spec] of Object.entries(specs)){
   const found=rows.filter(x=>x.n===name&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary),archive=found[0]?.d||"";
   const revisedPower=ed==="2024"&&name==="Staff of Power";
   const validPowerArchive=revisedPower&&/20 charges/.test(archive)&&/retains its \+2 bonus/i.test(archive)&&/on a 20, the staff regains 1d8\s*\+\s*2 charges/i.test(archive)&&/4 times the number of charges/i.test(archive);
   const rules=validPowerArchive?archive+" The staff regains 2d8 + 4 expended charges daily at dawn.":archive;
   const valid=spec.maxCharges===1?/again until the next dawn/i.test(rules):
    new RegExp("\\b"+spec.maxCharges+" charges\\b","i").test(rules)&&new RegExp("regains? "+(spec.count||1)+"d"+spec.dice+(spec.add?"\\s*\\+\\s*"+spec.add:"")+"\\s+expended charges daily at dawn","i").test(rules);
   if(found.length!==1||!new RegExp("^"+spec.cat+"\\b","i").test(found[0].type)||!valid||
      (spec.lastChargeVanish&&!/last charge[\s\S]*?on a 1,[\s\S]*?(destroy|vanish)/i.test(rules))||
      (spec.lastChargeQuarterstaff&&!/last charge[\s\S]*?on a 1,[\s\S]*?nonmagical quarterstaff/i.test(rules))||
      (spec.chargeDailyAction&&!/again until the next dawn/i.test(rules))||
      (spec.lastChargePlusTwo&&!/on a 1, the staff retains its \+2 bonus/i.test(rules))||
      (spec.lastChargeRecovery&&!new RegExp("on a 20, the staff regains 1d"+spec.lastChargeRecovery.dice+"\\s*\\+\\s*"+spec.lastChargeRecovery.add+" charges","i").test(rules)))throw Error("SRD staff/rod charge source mismatch: "+ed+" "+name);
  }
  const rods=rows.filter(x=>x.n==="Rod of Absorption"&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
  if(rods.length!==1||!/^Rod\b/i.test(rods[0].type)||!/50 levels of energy over the course of its existence/i.test(rods[0].d)||!/maximum of (?:level 5|5th level)/i.test(rods[0].d)||!/no energy remaining becomes nonmagical/i.test(rods[0].d))throw Error("SRD rod absorption source mismatch: "+ed);
  const daily=dailyItemSpecs(ed),dailyRows=new Map();
  for(const [name,spec] of Object.entries(daily)){
   const matches=rows.filter(x=>x.n===name&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary),rules=matches[0]?.d||"";
   const valid=name==="Staff of Thunder and Lightning"?/again until the next dawn/i.test(rules)&&/doesn't expend the daily use of those properties/i.test(rules)&&(ed==="2014"?/use the Lightning Strike and Thunderclap properties/i.test(rules):/use the Lightning and Thunder properties/i.test(rules)):
    (rules.match(/again until the next dawn/gi)||[]).length===3&&new RegExp("DC 17 "+(ed==="2014"?"Strength":"Constitution")+" saving throw","i").test(rules);
   if(matches.length!==1||!new RegExp("^"+spec.cat+"\\b","i").test(matches[0].type)||!valid)throw Error("SRD independent daily ability source mismatch: "+ed+" "+name);
   dailyRows.set(matches[0],spec);
  }
  out[ed]={...items[ed],mi:rows.map(x=>{
   if(dailyRows.has(x))return {...x,...dailyRows.get(x)};
   if(x===rods[0])return {...x,cat:"Rod",lifetimeAbsorption:true};
   if(x.src||!Object.hasOwn(specs,x.n))return x;
   const {cat,dice,count,add,...contract}=specs[x.n];
   const fix=ed==="2024"?revisedStaffRules[x.n]:null;
   if(fix&&!x.d.includes(fix.marker))throw Error("Revised staff archive mismatch: "+x.n);
   return {...x,cat,...contract,chargeRecharge:{at:"dawn",dice,add,...(count?{count}:{})},...(ed==="2024"&&["Staff of Power","Staff of the Magi"].includes(x.n)?{
    d:revisedPowerfulStaffDescription(x.n,contract),att:"Required by a Sorcerer, Warlock, or Wizard",rulesSource:"SRD 5.2.1 (2024 rules)",rulesSourcePage:x.n==="Staff of Power"?245:246
   }:fix?{
    d:revisedStaffDescription(x.n,contract,fix),att:fix.att,rulesSource:"SRD 5.2.1 (2024 rules)",rulesSourcePage:fix.page
   }:ed==="2024"&&x.n==="Staff of Charming"?{att:"Required by a Bard, Cleric, Druid, Sorcerer, Warlock, or Wizard",rulesSource:"SRD 5.2.1 (2024 rules)",rulesSourcePage:245}:ed==="2024"&&x.n==="Staff of the Woodlands"?{att:"Required by a Druid",rulesSource:"SRD 5.2.1 (2024 rules)",rulesSourcePage:247}:{})};
  })};
 }
 return out;
}

// SRD 5.1 and SRD 5.2.1 (magic item QA ideas, 2026-12-08): Necklace of Fireballs beads (a finite pool of
// 1d6 + 3, gone with the last bead), Ring of Spell Storing levels (up to 5 stored, 1d6 - 1 when found; the
// wearer refills it by hand when someone casts into it) and Pearl of Power (one use until the next dawn).
export function addSrdTrackedPoolContracts(items){
 const out={...items};
 for(const ed of ["2014","2024"]){
  const rows=items[ed].mi,one=n=>{
   const f=rows.filter(x=>x.n===n&&!x.src&&!x.ref&&!x.referenceOnly&&!x.rulesSummary&&!x.referenceSummary);
   if(f.length!==1)throw Error("SRD tracked pool source mismatch: "+ed+" "+n);return f[0];};
  const neck=one("Necklace of Fireballs"),ring=one("Ring of Spell Storing"),pearl=one("Pearl of Power");
  if(!/1d6 \+ 3 beads/.test(neck.d)||!/save DC 15/.test(neck.d)||!/hurl multiple beads/i.test(neck.d))throw Error("SRD Necklace of Fireballs text: "+ed);
  if(!/up to 5 levels worth of spells/.test(ring.d)||!/1d6 [-−] 1 levels/.test(ring.d))throw Error("SRD Ring of Spell Storing text: "+ed);
  if(!/regain one expended spell slot/i.test(pearl.d)||!/until the next dawn/i.test(pearl.d))throw Error("SRD Pearl of Power text: "+ed);
  const beads=Object.fromEntries([1,2,3,4,5,6,7,8,9].map(n=>[n===1?"Throw 1 bead (Fireball, DC 15)":"Throw "+n+" beads at once (one bigger Fireball, DC 15)",n]));
  const levels=Object.fromEntries([1,2,3,4,5].map(n=>["Cast a stored level "+n+" spell",n]));
  out[ed]={...items[ed],mi:rows.map(x=>
   x===neck?{...x,maxCharges:9,chargeRecharge:{at:"none",dice:0,add:0},chargeActions:beads,chargeStart:{dice:6,add:3},lastChargeDestroy:true,chargeUnit:"bead"}:
   x===ring?{...x,maxCharges:5,chargeRecharge:{at:"none",dice:0,add:0},chargeActions:levels,chargeStart:{dice:6,add:-1},chargeUnit:"stored spell level"}:
   x===pearl?{...x,dailyAbilities:{regain:ed==="2014"?"Regain one expended spell slot (level 4 or higher comes back as level 3)":"Regain one expended spell slot of level 3 or lower"}}:x)};
 }
 return out;
}

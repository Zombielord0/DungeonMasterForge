/* Phase 6 Priority 1C. Existing legacy infusion runtime and 2014 SRD beasts.
   Do not derive a Multiattack sequence or unprinted attack riders. */
function legacyCompanionAttackContract(link){
  if(link?.key!=="beast14"||edOf(link.pc)!=="2014")return null;
  const level=companionLevel(link.pc,"beast14"),form=link.stats.form;
  // A positional legacy ID is not evidence of an exact printing.
  if(typeof form!=="string"||link.pc.subCompanions?.beast14?.form!==form)return null;
  let ref;try{ref=JSON.parse(form);}catch{return null;}
  if(!Array.isArray(ref)||ref.length!==4||ref[0]!=="2014"||ref[1]!=="")return null;
  const B=beastForm(form),m=B?.m;
  if(!m||m.src||monsterReferenceOnly(m)||bsPrintingRef(m,"2014")!==form||m.type!=="beast"||!Number.isFinite(m.cr)||m.cr>0.25||!Number.isInteger(level)||level<3)return null;
  const attacks=link.stats.attackOptions;
  if(!Array.isArray(attacks)||!attacks.length||attacks.some(a=>!Number.isInteger(a.hit)||typeof a.damage!=="string"||! /^(?:[1-9]\d*d[1-9]\d*(?:[+-]\d+)?|\d+)$/.test(a.damage)))return null;
  return {attacks,level,max:level>=11?2:1,multiattack:level>=11&&(m.actions||[]).some(a=>Array.isArray(a)&&/^multiattack$/i.test(a[0]))};
}
function companionAreaEvasion(target,ability,noneOnSave){
  if(ability!=="dex"||noneOnSave||target?.foe?.summoned?.companion!=="homunculus")return false;
  const m=target.foe,e=target.encounter,c=target.campaign;
  if(!c||!e||e.status!=="Active"||!e.enemies?.includes(m)||m.summoned.edition!=="2014"||!encounterCreaturePresent(m,e,c)||m.hp<=0)return false;
  const link=encounterCompanionState(m,c);
  if(!link||link.key!=="homunculus"||edOf(link.pc)!=="2014")return false;
  return !(Array.isArray(m.conds)?m.conds:[]).some(cd=>COND_INCAP.includes(cd?.k));
}
function companionEvasionDamage(amount,saveOk){
  if(!Number.isSafeInteger(amount)||amount<0||typeof saveOk!=="boolean")return null;
  return saveOk?0:Math.floor(amount/2);
}

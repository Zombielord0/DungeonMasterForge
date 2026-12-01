/* Phase 6 Priority 1B: track the existing class-companion contracts in encounters.
   This does not certify source text or implement owner action expenditure.
   Complex legacy Beast Master Multiattack sequences remain manual. */
function companionActionContract(m,c){
  if(!m?.summoned?.companion||m.summoned.ended)return null;
  const link=encounterCompanionState(m,c);if(!link)return null;
  const {pc,key,stats}=link;
  if(key==="beast14"){
    const legacy=legacyCompanionAttackContract(link);if(!legacy)return null;
    return {...link,stats:{...stats,attacks:legacy.max},level:legacy.level,legacy,steel:false,independent:false,replaceAttack:false};
  }
  if(!["primal","primal14","steel","steel24","drake","wildfire","homunculus"].includes(key))return null;
  if(!Number.isInteger(stats.attacks)||stats.attacks<1||stats.attacks>2||!Number.isInteger(stats.hit)||!/^\d+d\d+(?:[+-]\d+)?$/.test(stats.damage))return null;
  const level=companionLevel(pc,key);if(!Number.isInteger(level)||level<1)return null;
  const steel=["steel","steel24"].includes(key);
  return {...link,level,steel,independent:["primal14","steel","steel24","homunculus"].includes(key),replaceAttack:["primal","primal14"].includes(key)||key==="steel24"&&level>=5};
}
function companionActionBudget(m,e,contract){
  if(!contract||!Number.isSafeInteger(e?.round)||e.round<1)return null;
  const s=m.summoned.companionActions;
  const blank={round:e.round,action:null,command:null,attacksUsed:0,pending:false,reactionSpent:false};
  if(s==null)return blank;
  if(!Number.isSafeInteger(s.round)||s.round<1||s.round>e.round||![null,"attack","repair","dodge","other"].includes(s.action)||![null,"bonus","replace","independent","ownerAction"].includes(s.command)||!Number.isInteger(s.attacksUsed)||s.attacksUsed<0||s.attacksUsed>contract.stats.attacks||typeof s.pending!=="boolean"||typeof s.reactionSpent!=="boolean"||s.pending&&!s.attacksUsed||s.attacksUsed&&s.action!=="attack"||s.action==="attack"&&s.command===null)return null;
  if(contract.legacy&&(s.command!==null&&s.command!=="ownerAction"||s.pending&&(!Number.isInteger(s.pendingIndex)||!contract.legacy.attacks[s.pendingIndex])))return null;
  return s.round===e.round?{...s}:{...blank,reactionSpent:s.reactionSpent};
}
function companionActionOptions(m,e,c){
  const k=companionActionContract(m,c),s=companionActionBudget(m,e,k);
  if(!k||!s||e.status!=="Active"||!e.turn||!e.enemies.includes(m)||e.bossKit?.state?.pending||m.hp<=0||!encounterCreaturePresent(m,e,c))return [];
  if((Array.isArray(m.conds)?m.conds:[]).some(cd=>COND_INCAP.includes(cd?.k)))return [];
  const ops=[];
  // Reactions can occur between turns. The DM confirms the actual trigger.
  if(!s.reactionSpent){ops.push("otherReaction");if(k.steel)ops.push("deflect");if(k.key==="drake")ops.push("infused");if(k.key==="homunculus")ops.push("channel");}
  const turn=m.summoned.duringOwner?m.summoned.ownerId:m.id;
  if(e.turn!==turn)return ops;
  if(!s.action){
    if(s.command!=="replace")ops.push("dodge");
    if(s.command&&s.command!=="replace")ops.push("otherAction");
    if(!s.command){ops.push(k.legacy?"commandOwnerAction":"commandBonus");if(k.replaceAttack)ops.push("commandReplace");
      // The DM attests owner incapacity; no automatic inference from stale conditions.
      if(k.independent)ops.push("commandIndependent");
    }
    if(s.command){ops.push("attackAction");if(k.legacy?.multiattack)ops.push("legacyMultiattack");
      if(k.key==="wildfire"&&Number.isInteger(k.stats.dc)&&Number.isInteger(k.pc.prof))ops.push("fieryTeleport");
      const spent=k.pc.used?.steelRepair??0;
      if(k.steel&&s.command!=="replace"&&Number.isInteger(spent)&&spent>=0&&spent<3)ops.push("repairSelf","repairOther");
    }
  }
  if(s.action==="attack"){
    if(s.pending)ops.push("hit","critical","finish");
    else if(s.attacksUsed<k.stats.attacks){
      if(k.legacy)k.legacy.attacks.forEach((a,i)=>ops.push("attackRoll:"+i,"attackManual:"+i));
      else ops.push("attackRoll","attackManual");
    }
  }
  return ops;
}
function companionActionApply(m,e,c,op){
  if(!companionActionOptions(m,e,c).includes(op))return {ok:false,message:"Unavailable: check command, companion turn, conditions and remaining resources."};
  const k=companionActionContract(m,c),s=companionActionBudget(m,e,k);let result=null,message="",sheetChanged=false;
  if(k.legacy&&/^(attackRoll|attackManual):\d+$/.test(op)){
    const [kind,index]=op.split(":");s.pendingIndex=Number(index);
    const a=k.legacy.attacks[s.pendingIndex];
    if(kind==="attackRoll")result=rollDice("1d20"+sgn(a.hit));
    s.attacksUsed++;s.pending=true;message=a.name+" attempt recorded; confirm hit, critical or miss.";
    m.summoned.companionActions=s;return {ok:true,message,result,sheetChanged};
  }
  switch(op){
    case "commandOwnerAction":s.command="ownerAction";message="Owner action confirmed; resolve any permitted owner weapon attack manually.";break;
    case "legacyMultiattack":s.action="other";message="Printed Multiattack selected instead of individual attacks; resolve its exact sequence manually.";break;
    case "commandBonus":case "commandReplace":case "commandIndependent":s.command={commandBonus:"bonus",commandReplace:"replace",commandIndependent:"independent"}[op];message="DM confirmed command/payment or independent action; no owner resource auto-spent.";break;
    case "dodge":case "otherAction":s.action=op==="dodge"?"dodge":"other";message="Action recorded; confirm eligibility and resolve effects manually.";break;
    case "attackAction":s.action="attack";message="Attack action recorded.";break;
    case "fieryTeleport":
      result=rollDice("1d6"+sgn(k.pc.prof));
      s.action="other";
      message="Fiery Teleportation recorded. Move the spirit and chosen willing creatures within 5 ft to visible vacant spaces up to 15 ft away. Creatures within 5 ft of its departure point make a Dexterity save (DC "+k.stats.dc+") or take "+result.total+" Fire damage. Confirm positions, saves and damage manually.";
      break;
    case "attackRoll":case "attackManual":if(op==="attackRoll")result=rollDice("1d20"+sgn(k.stats.hit));s.attacksUsed++;s.pending=true;message="Attack attempt recorded; confirm hit, critical or miss.";break;
    case "hit":case "critical":{
      const selected=k.legacy?k.legacy.attacks[s.pendingIndex]:k.stats;
      let expr=selected.damage;
      if(op==="critical")expr=expr.replace(/^(\d+)d/,(_,n)=>(2*Number(n))+"d");
      result=rollDice(expr);s.pending=false;delete s.pendingIndex;message="Confirmed attack damage ("+selected.type+"); apply separately with riders.";break;
    }
    case "finish":s.pending=false;delete s.pendingIndex;message="Miss or externally resolved attack recorded.";break;
    case "repairSelf":case "repairOther":{
      const modifier=k.key==="steel24"?k.pc.mods.int:k.pc.prof;
      if(!Number.isInteger(modifier))return {ok:false,message:"Repair modifier unavailable."};
      result=rollDice("2d8"+sgn(modifier));
      if(op==="repairSelf"&&!companionSetHP(k.pc,k.key,k.stats.current+Math.max(0,result.total)))return {ok:false,message:"Companion HP update failed; no use spent."};
      k.pc.used=k.pc.used||{};k.pc.used.steelRepair=(k.pc.used.steelRepair??0)+1;
      if(op==="repairSelf")encounterCompanionState(m,c);
      s.action="repair";sheetChanged=true;message=op==="repairSelf"?"Repair self applied to owner’s sheet; one shared use spent.":"Repair use spent; apply healing to the confirmed eligible target manually.";break;
    }
    case "deflect":case "infused":case "channel":case "otherReaction":
      if(op==="infused")result=rollDice("1d6");
      if(op==="deflect"&&k.level>=15&&Number.isInteger(k.pc.mods?.int))result=rollDice("1d4"+sgn(k.pc.mods.int));
      s.reactionSpent=true;message={deflect:"Deflect Attack confirmed; impose disadvantage and apply eligible improved damage manually.",infused:"Infused Strikes confirmed; apply the drake’s elemental damage manually.",channel:"Channel Magic reaction confirmed; resolve the qualifying touch spell manually.",otherReaction:"Reaction recorded; resolve its effect manually."}[op];break;
  }
  m.summoned.companionActions=s;return {ok:true,message,result,sheetChanged};
}
// Reactions refresh at the companion's actual turn start, not at the round boundary.
// Initial initiative rerolls call fightOnTurn with prevTurn=null; preserve spent reactions.
function companionActionsOnTurn(e,prevTurn){
  if(!prevTurn||!e.turn)return;
  for(const m of e.enemies||[]){const s=m.summoned,history=s?.companionActions;
    if(!s?.companion||s.ended||!history||typeof history.reactionSpent!=="boolean")continue;
    if(e.turn===(s.duringOwner?s.ownerId:m.id))history.reactionSpent=false;
  }
}
function rebaseCompanionActions(e,newRound,c){
  for(const m of e.enemies||[]){const saved=m.summoned?.companionActions;if(!saved)continue;
    const k=companionActionContract(m,c),state=companionActionBudget(m,e,k);if(!state)continue;
    m.summoned.companionActions={...state,round:newRound};
  }
}
function companionActionsHTML(m,e,c){
  const k=companionActionContract(m,c),s=companionActionBudget(m,e,k);
  if(!k||!s)return '<p class="hint">No supported action tracking contract; resolve manually.</p>';
  const labels={commandBonus:"Confirm owner paid Bonus Action",commandReplace:"Confirm owner replaced one attack",commandIndependent:"Confirm incapacitated owner: independent action",dodge:"Record Dodge",otherAction:"Record other permitted action",attackAction:"Begin Attack action",fieryTeleport:"Fiery Teleportation",attackRoll:"Roll attack (normal)",attackManual:"Record external attack",hit:"Confirmed hit: damage",critical:"Confirmed critical: damage",finish:"Miss / resolved manually",repairSelf:"Confirm Repair self",repairOther:"Confirm Repair eligible target",deflect:"Confirm Deflect Attack trigger",infused:"Confirm Infused Strikes trigger",channel:"Confirm Channel Magic trigger",otherReaction:"Record other reaction"};
  labels.commandOwnerAction="Confirm owner paid Action";labels.legacyMultiattack="Record printed Multiattack (manual sequence)";
  if(k.legacy)k.legacy.attacks.forEach((a,i)=>{labels["attackRoll:"+i]=a.name+" · roll attack";labels["attackManual:"+i]=a.name+" · external roll";});
  const left=k.steel?` · Repair ${Math.max(0,3-(k.pc.used?.steelRepair??0))}/3 remaining`:"";
  return `<div class="fight-add"><h3>Companion action tracking</h3><p>Round ${s.round} · ${esc(s.action||"Action available")} · ${s.attacksUsed}/${k.stats.attacks} attacks · Reaction ${s.reactionSpent?"spent":"available"}${left}</p>${companionActionOptions(m,e,c).map(op=>`<button type="button" class="btn sm" data-ea="companionAction" data-companion-action="${op}" data-eid="${esc(e.id)}" data-mid="${esc(m.id)}">${esc(labels[op])}</button>`).join("")}<p class="hint">Confirm payment, independent-action eligibility, targets and reaction triggers at the table. Owner action expenditure and special effects are manual. Do not repeat these actions using the separate sheet controls.</p></div>`;
}

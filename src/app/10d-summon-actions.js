/* Phase 6: verified SRD 5.2.1 p.166 Draconic Spirit turn controls.
   This work includes material from the System Reference Document 5.2.1
   (SRD 5.2.1) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd.
   The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0
   International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
   No action rules are inferred from reference-only PHB summaries. */
function summonDragonIdentity(m){
  const s=m?.summoned;return !!s&&!s.companion&&s.edition==="2024"&&s.source===""&&s.spell==="Summon Dragon";
}
function summonDragonContract(m) {
  const s=m?.summoned, st=s?.stats;
  if(!summonDragonIdentity(m)||st?.form!=="Dragon"||!Number.isInteger(s.slot)||s.slot<5||s.slot>9)return null;
  const attacks=Math.floor(s.slot/2),modifier=4+s.slot;
  if(st.attacks!==attacks||st.rendDamage!=="1d6+"+modifier||st.breathDamage!=="2d6"||st.breathUses!==1)return null;
  return {attacks,modifier,attackBonus:Number.isInteger(st.attackBonus)?st.attackBonus:null};
}
function summonDragonBudget(m,e) {
  const contract=summonDragonContract(m);
  if(!contract||!Number.isSafeInteger(e?.round)||e.round<1)return null;
  const saved=m.summoned.actionEconomy;
  if(saved==null)return {round:e.round,action:null,rendUsed:0,pending:false,breathUsed:false};
  // Fail closed for malformed saved state rather than restoring spent resources.
  if(!Number.isSafeInteger(saved.round)||saved.round<1||saved.round>e.round||![null,"multiattack","rend","breath","dodge","other"].includes(saved.action)||!Number.isInteger(saved.rendUsed)||saved.rendUsed<0||typeof saved.pending!=="boolean"||typeof saved.breathUsed!=="boolean")return null;
  const max=saved.action==="multiattack"?contract.attacks:saved.action==="rend"?1:0;
  if(saved.rendUsed>max||saved.pending&&!saved.rendUsed||saved.breathUsed&&!["multiattack","breath"].includes(saved.action))return null;
  return saved.round===e.round?{...saved}:{round:e.round,action:null,rendUsed:0,pending:false,breathUsed:false};
}
function summonDragonActionOptions(m,e,c) {
  const contract=summonDragonContract(m),state=summonDragonBudget(m,e);
  if(!contract||!state||e.status!=="Active"||e.turn!==m.id||!e.enemies.includes(m)||e.bossKit?.state?.pending||!encounterCreaturePresent(m,e,c)||m.hp<=0)return [];
  if((Array.isArray(m.conds)?m.conds:[]).some(cd=>COND_INCAP.includes(cd?.k)))return [];
  if(!state.action)return ["multiattack","singleRend","singleBreath","dodge","other"];
  if(state.pending)return ["rendDamage","rendCritical","finishRend"];
  const max=state.action==="multiattack"?contract.attacks:state.action==="rend"?1:0, ops=[];
  if(state.rendUsed<max){if(contract.attackBonus!==null)ops.push("rendAttack");ops.push("rendManual");}
  if(["multiattack","breath"].includes(state.action)&&!state.breathUsed)ops.push("breathDamage");
  return ops;
}
function summonDragonAction(m,e,c,op) {
  if(!summonDragonActionOptions(m,e,c).includes(op))return {ok:false,message:"Action unavailable; check the summon’s turn, conditions and remaining uses."};
  const state=summonDragonBudget(m,e),contract=summonDragonContract(m);let result=null,message="";
  switch(op){
    case "multiattack":state.action="multiattack";message="Multiattack recorded; resolve Rend attacks and Breath Weapon.";break;
    case "singleRend":state.action="rend";message="Single Rend action recorded.";break;
    case "singleBreath":state.action="breath";message="Breath Weapon action recorded.";break;
    case "dodge":state.action="dodge";message="Dodge recorded; adjudicate its effects manually.";break;
    case "other":state.action="other";message="Other action recorded; resolve its rules manually.";break;
    case "rendAttack":result=rollDice("1d20"+sgn(contract.attackBonus));state.rendUsed++;state.pending=true;message="Rend attack (normal roll); confirm hit or miss.";break;
    case "rendManual":state.rendUsed++;state.pending=true;message="External Rend attack recorded; confirm its result.";break;
    case "rendDamage":case "rendCritical":result=rollDice((op==="rendCritical"?"2d6":"1d6")+"+"+contract.modifier);state.pending=false;message="Rend piercing damage; apply the confirmed result manually.";break;
    case "finishRend":state.pending=false;message="Miss or manually resolved Rend recorded.";break;
    case "breathDamage":result=rollDice("2d6");state.breathUsed=true;message="Breath Weapon; use cast-selected damage type and Dexterity saves, half on success. Apply manually.";break;
  }
  m.summoned.actionEconomy=state;
  return {ok:true,message,result};
}
// Initiative reset renumbers the encounter, not a spent action in the same round.
function rebaseSummonActions(e,newRound){
  for(const m of e.enemies||[]){
    const saved=m.summoned?.actionEconomy;if(!saved||!summonDragonContract(m))continue;
    if(!summonDragonBudget(m,e))continue; // preserve malformed state; do not silently grant a new action
    if(saved.round===e.round)m.summoned.actionEconomy={...saved,round:newRound};
    else delete m.summoned.actionEconomy;
  }
}
function summonDragonActionsHTML(m,e,c){
  const state=summonDragonBudget(m,e),contract=summonDragonContract(m);
  if(!contract)return '<p class="hint">Exact SRD summon statistics unavailable. Resolve its actions manually; automated rolls are disabled.</p>';
  if(!state)return '<p class="hint">Action history is unavailable; resolve manually without resetting counters.</p>';
  const choices=summonDragonActionOptions(m,e,c);
  const labels={multiattack:"Confirm command: Multiattack",singleRend:"Confirm command: Rend",singleBreath:"Confirm command: Breath Weapon",dodge:"Record Dodge",other:"Record other action",rendAttack:"Roll Rend attack (normal)",rendManual:"Record externally rolled Rend",rendDamage:"Confirmed hit: roll damage",rendCritical:"Confirmed critical: roll damage",finishRend:"Miss / resolved manually",breathDamage:"Roll Breath Weapon damage"};
  const max=state.action==="multiattack"?contract.attacks:state.action==="rend"?1:0;
  return `<div class="fight-add"><h3>Draconic Spirit action tracking</h3><p>Round ${state.round} · ${esc(state.action||"Action available")} · Rend ${state.rendUsed}/${max} · Breath ${state.breathUsed?"used":state.action==="multiattack"||state.action==="breath"?"available":"—"}</p>${choices.map(op=>`<button type="button" class="btn sm" data-ea="summonRoll" data-summon-roll="${op}" data-eid="${esc(e.id)}" data-mid="${esc(m.id)}">${esc(labels[op])}</button>`).join("")}<p class="hint">On the spirit’s turn, confirm its caster's verbal command; otherwise it Dodges. Commands do not spend the caster’s action. Damage, targets, advantage/disadvantage, special effects and reactions remain manual. Breath type is chosen when casting. No daily or recharge limit is inferred.</p></div>`;
}

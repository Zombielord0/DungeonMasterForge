/* Encounter-owned summoned allies. Only actual supported cast-result dialogs
   may offer tracking; this is not a stat-block recovery or action automation. */
function encounterAlly(m){return !!(m?.fungal||m?.summoned);}
/* a summoned ally without a published stat block (spell spirits, class companions); C6.3 creatures keep theirs */
function allyStatic(m){return !!m?.summoned&&!m.summoned.creature;}
function encounterAllyOwner(m){return m.fungal?.ownerId||m.summoned?.ownerId;}
function summonEncounterPresent(m,e,c){
  const s=m.summoned;if(!s)return true;
  if(s.companion){
    if(s.ended||["Done","Complete","Completed"].includes(e?.status))return false;
    return !!encounterCompanionState(m,c);
  }
  if(s.ended||m.hp<=0||["Done","Complete","Completed"].includes(e?.status))return false;
  if(s.endRound!=null&&(+e.round||1)>=s.endRound)return false;
  const owner=c?.party?.find(p=>p.id===s.ownerId&&p.pcId===s.pcId);
  if(c&&!owner)return false;
  const pc=typeof PCS!=="undefined"?PCS.roster?.find(p=>p.id===s.pcId):null;
  if(pc?.death?.dead)return false;
  if(s.concentration&&pc&&(pc.conc?.spell!==s.spell||pc.conc?.since!==s.concentration))return false;
  return true;
}
function encounterCreaturePresent(m,e,c){return fungalZombiePresent(m,e)&&summonEncounterPresent(m,e,c);}
function summonTrackChoices(pc){
  if(!pc?.id||Store.readOnly||window.Portal?.cloud&&!Portal.isDM())return [];
  return Store.list().flatMap(c=>{
    const owners=(c.party||[]).filter(p=>p.pcId===pc.id);
    if(owners.length!==1)return [];
    return (c.encounters||[]).filter(e=>e.status==="Active").map(e=>({c,e,owner:owners[0]}));
  });
}
function summonTrackingForms(sp,ed,slot,caster){
  const spirit=summonSpiritDefinition(sp,ed);
  if(!spirit)return [];
  return Object.keys(spirit.forms).flatMap(form=>{
    const stats=summonSpiritStats(sp,ed,slot,form);
    if(!stats)return [];
    return [{form,name:spirit.name+(form==="Dragon"?"":" ("+form+")"),ac:stats.ac,hp:stats.hp,attacks:stats.attacks,attackBonus:Number.isInteger(caster?.atk)?caster.atk:null,dc:Number.isInteger(caster?.dc)?caster.dc:null,
      rendDamage:stats.rendDamage||null,breathDamage:stats.breathDamage||null,breathUses:stats.breathUses||null}];
  });
}
function summonTrackHTML(pc,sp,ed,slot,concentration,caster){
  ACTX.summonTracking=null;
  const choices=summonTrackChoices(pc);if(!choices.length)return "";
  const forms=summonTrackingForms(sp,ed,slot,caster);if(!forms.length)return "";
  ACTX.summonTracking={id:uid("castSummon"),pcId:pc.id,spell:sp.n,source:sp.src||"",edition:ed,slot,concentration:concentration||null,forms,added:false};
  return `<div class="card"><h3>Track summoned ally in an encounter</h3><p class="hint">Select the form to transfer its calculated AC and maximum HP. Confirm duration and initiative timing. The encounter owns its HP; this does not cast again or automate its attacks.</p>
  <label>Encounter<select id="summonTrackEncounter">${choices.map(({c,e})=>`<option value="${esc(JSON.stringify([c.id,e.id]))}">${esc(c.name+" — "+e.name)}</option>`).join("")}</select></label>
  <label>Creature / form<select id="summonTrackForm">${forms.map(f=>`<option value="${esc(f.form)}">${esc(f.name)} · AC ${f.ac} · HP ${f.hp}</option>`).join("")}</select></label>
  <label>Remaining rounds (optional)<input id="summonTrackRounds" type="number" min="1" max="600" step="1" placeholder="Manual expiry"></label>
  <label><input id="summonTrackConfirm" type="checkbox"> Confirm this summon acts immediately after the caster and these are its actual statistics</label>
  <button type="button" class="btn sm primary" data-summon-track>Add summoned ally</button><p role="status" data-summon-track-status></p></div>`;
}
function summonTrackRecord(c,e,owner,cast,values){
  const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
  if(!cast||cast.added||!owner||owner.pcId!==cast.pcId||e.status!=="Active"||!c.party?.some(p=>p.id===owner.id&&p.pcId===cast.pcId)||e.enemies.some(m=>m.summoned?.castId===cast.id))return null;
  const form=Array.isArray(cast.forms)?cast.forms.find(f=>f.form===values.form):null;
  if(Array.isArray(cast.forms)&&!form)return null;
  if(form)values={...values,name:form.name,ac:form.ac,hp:form.hp};
  if(!values.confirm||typeof values.name!=="string"||!values.name.trim()||values.name.length>120||!integer(values.ac,0,99)||!integer(values.hp,1,9999)||values.rounds!==null&&!integer(values.rounds,1,600))return null;
  return {id:uid("summoned"),name:values.name.trim(),stat:"",statEdition:cast.edition,cr:0,xp:0,ac:values.ac,hp:values.hp,max:values.hp,init:"",cond:"",boss:false,
    summoned:{castId:cast.id,ownerId:owner.id,pcId:cast.pcId,spell:cast.spell,source:cast.source,edition:cast.edition,slot:cast.slot,...(form?{stats:{...form}}:{}),concentration:cast.concentration,endRound:values.rounds===null?null:(+e.round||1)+values.rounds,ended:false}};
}
function summonTrackApply(){
  const cast=ACTX.summonTracking,pc=ACTX.c,status=$("[data-summon-track-status]");
  const say=msg=>{if(status)status.textContent=msg;};
  if(!cast||cast.added||pc?.id!==cast.pcId)return say("This cast has already been tracked or is unavailable.");
  if(cast.concentration&&(pc.conc?.since!==cast.concentration||pc.conc?.spell!==cast.spell))return say("This cast's concentration has ended.");
  let ids;try{ids=JSON.parse($("#summonTrackEncounter").value);}catch{return say("Choose an encounter.");}
  const choice=summonTrackChoices(pc).find(({c,e})=>c.id===ids[0]&&e.id===ids[1]);
  if(!choice)return say("The linked active encounter is unavailable.");
  if(Store.list().some(c=>(c.encounters||[]).some(e=>e.enemies.some(m=>m.summoned?.castId===cast.id))))return say("This cast is already tracked.");
  const number=id=>{const input=$(id);return input?.value.trim()?Number(input.value):null;};
  const m=summonTrackRecord(choice.c,choice.e,choice.owner,cast,{form:$("#summonTrackForm").value,rounds:number("#summonTrackRounds"),confirm:$("#summonTrackConfirm").checked});
  if(!m)return say("Choose the form and confirm initiative; optional rounds must be 1–600.");
  choice.e.enemies.push(m);Store.save(choice.c);cast.added=true;
  $("[data-summon-track]").disabled=true;say("Added "+m.name+" to "+choice.e.name+". No additional casting resource spent.");
  rerenderEnc(choice.c,choice.e);
}

function summonEncounterRoll(m,kind){
  const s=m?.summoned?.stats;
  if(!s||m.hp<=0)return null;
  if(kind==="attack"&&Number.isInteger(s.attackBonus))return rollDice("1d20"+sgn(s.attackBonus));
  if(kind==="rend"&&/^1d6\+\d+$/.test(s.rendDamage||""))return rollDice(s.rendDamage);
  if(kind==="breath"&&s.breathDamage==="2d6")return rollDice("2d6");
  return null;
}


// Sheet-owned companions use an instance key so a new summon cannot inherit a stale encounter link.
function encounterCompanionState(m,c){
  const s=m?.summoned;if(!s?.companion||s.ended)return null;
  if(c&&!c.party?.some(p=>p.id===s.ownerId&&p.pcId===s.pcId))return null;
  const pc=PCS.roster.find(p=>p.id===s.pcId),saved=pc?.subCompanions?.[s.companion];
  if(!saved||saved.encounterInstance!==s.instance)return null;
  const stats=companionState(pc,s.companion);
  if(!stats||stats.pending||stats.current<=0)return null;
  m.hp=stats.current;m.max=stats.hp;m.ac=stats.ac;
  return {pc,stats,key:s.companion};
}
function encounterCompanionHP(m,c,hp){
  const link=encounterCompanionState(m,c);
  if(!link||!companionSetHP(link.pc,link.key,hp))return false;
  const saved=link.pc.subCompanions?.[link.key];
  m.hp=saved?Math.max(0,Math.min(m.max,+saved.hp||0)):0;
  pcPersist();return true;
}
// Compare against authoritative current campaign state plus other campaigns.
function encounterCompanionLinkConflict(campaigns,c,e,record,s){
  if(!s?.companion||!s.instance||!s.pcId)return false;
  const current=campaigns.filter(k=>k.id!==c.id).concat(c);
  return current.some(k=>(k.encounters||[]).some(en=>en.status==="Active"&&
    (en.enemies||[]).some(m=>!(k.id===c.id&&en.id===e.id&&m.id===record?.id)&&
      !m.summoned?.ended&&m.summoned?.pcId===s.pcId&&m.summoned?.instance===s.instance)));
}
// Re-rolling initiative changes the round numbering, not the time remaining.
function rebaseSummonExpiry(e,newRound){
  const oldRound=+e.round||1;
  for(const m of e.enemies||[]){
    const s=m.summoned;if(!s||s.companion||s.ended||s.endRound==null)continue;
    if(s.endRound<=oldRound)s.ended=true;
    else s.endRound=newRound+(s.endRound-oldRound);
  }
}
function encounterCompanionRecord(c,e,owner,pc,key){
  const saved=pc?.subCompanions?.[key],stats=saved&&companionState(pc,key);
  if(!stats||stats.pending||stats.current<=0||e.status!=="Active"||owner?.pcId!==pc.id||!c.party?.some(p=>p.id===owner.id&&p.pcId===pc.id))return null;
  if(!saved.encounterInstance)saved.encounterInstance=uid("companionInstance");
  if(e.enemies.some(m=>!m.summoned?.ended&&m.summoned?.pcId===pc.id&&m.summoned?.instance===saved.encounterInstance))return null;
  return {id:uid("companionAlly"),name:stats.name,stat:"",statEdition:edOf(pc),cr:0,xp:0,ac:stats.ac,hp:stats.current,max:stats.hp,init:"",cond:"",boss:false,
    summoned:{companion:key,instance:saved.encounterInstance,ownerId:owner.id,pcId:pc.id,spell:stats.name,edition:edOf(pc),duringOwner:["primal","primal14","steel24","beast14","reanimated"].includes(key),ended:false}};
}
function companionEncounterDialog(pc,key){
  const choices=summonTrackChoices(pc),stats=companionState(pc,key);
  if(!stats||stats.pending||stats.current<=0||!choices.length){toast("A living companion and linked active encounter are required.");return;}
  ACTX.c=pc;ACTX.companionTracking=key;
  actDialog(`<h3 id="actTitle">Track ${esc(stats.name)}</h3><p class="hint">Links the existing companion; HP and recovery remain on its owner's sheet. No summoning resource is spent. Confirm placement and command timing manually.</p><label>Encounter<select id="companionTrackEncounter">${choices.map(({c,e})=>`<option value="${esc(JSON.stringify([c.id,e.id]))}">${esc(c.name+" — "+e.name)}</option>`).join("")}</select></label><button class="btn primary" type="button" data-companion-track>Link existing companion</button><button class="btn" type="button" data-actclose>Cancel</button>`);
}
function companionEncounterApply(){
  const pc=ACTX.c,key=ACTX.companionTracking,saved=pc?.subCompanions?.[key];
  let ids;try{ids=JSON.parse($("#companionTrackEncounter").value);}catch{return;}
  const choice=summonTrackChoices(pc).find(({c,e})=>c.id===ids[0]&&e.id===ids[1]);
  if(!choice||!saved)return toast("Companion or linked encounter unavailable.");
  if(saved.encounterInstance&&encounterCompanionLinkConflict(Store.list(),choice.c,choice.e,null,{companion:key,pcId:pc.id,instance:saved.encounterInstance}))return toast("This companion is already linked to an active encounter.");
  const m=encounterCompanionRecord(choice.c,choice.e,choice.owner,pc,key);
  if(!m)return toast("Unable to link the selected companion.");
  pcPersist();choice.e.enemies.push(m);Store.save(choice.c);actClose();rerenderEnc(choice.c,choice.e);toast(m.name+" linked without spending a resource.");
}


// Use explicit runtime contracts only. PHB summary spirits are not complete
// stat blocks; a missing defense/save must not be treated as proof of absence.
function encounterAllyRules(m,c){
  const s=m?.summoned;if(!s||s.ended)return null;
  if(!s.companion){
    if(s.edition!=="2024"||s.source!==""||s.spell!=="Summon Dragon"||s.stats?.form!=="Dragon"||!Number.isInteger(s.slot)||s.slot<5||s.slot>9)return null;
    return {scores:[19,14,17,10,14,14],saveBonuses:[4,2,3,0,2,2],imm:[],res:["acid","cold","fire","lightning","poison"],vul:[],conditionImm:["charmed","frightened","poisoned"],edition:"2024"};
  }
  const link=encounterCompanionState(m,c);if(!link)return null;
  const {pc,stats,key}=link,p=pc.prof;
  const scores=stats.scores;
  if(!Array.isArray(scores)||scores.length!==6||!scores.every(Number.isFinite)||!Number.isInteger(p))return null;
  const base=scores.map(v=>Math.floor((v-10)/2));
  const profile={scores,edition:s.edition,saveBonuses:null,conditionImm:[]};
  if(["primal","primal14","steel24"].includes(key))profile.saveBonuses=base.map(v=>v+p);
  if(key==="steel")profile.saveBonuses=base.map((v,i)=>v+([1,2].includes(i)?p:0));
  if(key==="homunculus")profile.saveBonuses=base.map((v,i)=>v+(i===1?p:0));
  if(key==="reanimated")profile.saveBonuses=base;
  if(["steel","steel24","homunculus"].includes(key)){
    Object.assign(profile,{imm:["poison"],res:[],vul:[],conditionImm:key==="homunculus"?["exhaustion","poisoned"]:["charmed","exhaustion","poisoned"]});
  }else if(key==="reanimated"){
    Object.assign(profile,{imm:["lightning"],res:["necrotic","poison"],vul:[],conditionImm:["charmed","exhaustion","poisoned"]});
  }else if(key==="wildfire"){
    Object.assign(profile,{imm:["fire"],res:[],vul:[],conditionImm:["charmed","frightened","grappled","prone","restrained"]});
  }else if(key==="drake"&&["acid","cold","fire","lightning","poison"].includes(String(stats.form).toLowerCase())){
    // Higher-level reaction-based resistance is conditional; leave nonimmune damage manual.
    profile.knownImmunity=[String(stats.form).toLowerCase()];
  }
  return profile;
}
function encounterAllySaveBonus(m,c,ab){
  const r=encounterAllyRules(m,c),i=["str","dex","con","int","wis","cha"].indexOf(ab);
  const bonus=r?.saveBonuses?.[i];return Number.isFinite(bonus)?bonus:null;
}
function encounterAllyDamageProfile(m,c){
  const r=encounterAllyRules(m,c);
  return r&&(Array.isArray(r.knownImmunity)||Array.isArray(r.imm)&&Array.isArray(r.res)&&Array.isArray(r.vul))?r:null;
}

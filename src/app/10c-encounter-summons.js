/* Encounter-owned summoned allies. Only actual supported cast-result dialogs
   may offer tracking; this is not a stat-block recovery or action automation. */
function encounterAlly(m){return !!(m?.fungal||m?.summoned);}
function encounterAllyOwner(m){return m.fungal?.ownerId||m.summoned?.ownerId;}
function summonEncounterPresent(m,e,c){
  const s=m.summoned;if(!s)return true;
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
function summonTrackHTML(pc,sp,ed,slot,concentration){
  ACTX.summonTracking=null;
  const choices=summonTrackChoices(pc);if(!choices.length)return "";
  ACTX.summonTracking={id:uid("castSummon"),pcId:pc.id,spell:sp.n,source:sp.src||"",edition:ed,slot,concentration:concentration||null,added:false};
  return `<div class="card"><h3>Track summoned ally in an encounter</h3><p class="hint">Copy the chosen form's AC and maximum HP from the stat preview above. Confirm the spell's form, duration and initiative rule. The encounter owns its HP; this does not cast again or automate its attacks.</p>
  <label>Encounter<select id="summonTrackEncounter">${choices.map(({c,e})=>`<option value="${esc(JSON.stringify([c.id,e.id]))}">${esc(c.name+" — "+e.name)}</option>`).join("")}</select></label>
  <label>Creature / form<input id="summonTrackName" maxlength="120" placeholder="Enter chosen form"></label>
  <label>Armor class<input id="summonTrackAC" type="number" min="0" max="99" step="1"></label>
  <label>Maximum HP<input id="summonTrackHP" type="number" min="1" max="9999" step="1"></label>
  <label>Remaining rounds (optional)<input id="summonTrackRounds" type="number" min="1" max="600" step="1" placeholder="Manual expiry"></label>
  <label><input id="summonTrackConfirm" type="checkbox"> Confirm this summon acts immediately after the caster and these are its actual statistics</label>
  <button type="button" class="btn sm primary" data-summon-track>Add summoned ally</button><p role="status" data-summon-track-status></p></div>`;
}
function summonTrackRecord(c,e,owner,cast,values){
  const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
  if(!cast||cast.added||!owner||owner.pcId!==cast.pcId||e.status!=="Active"||!c.party?.some(p=>p.id===owner.id&&p.pcId===cast.pcId)||e.enemies.some(m=>m.summoned?.castId===cast.id))return null;
  if(!values.confirm||typeof values.name!=="string"||!values.name.trim()||values.name.length>120||!integer(values.ac,0,99)||!integer(values.hp,1,9999)||values.rounds!==null&&!integer(values.rounds,1,600))return null;
  return {id:uid("summoned"),name:values.name.trim(),stat:"",statEdition:cast.edition,cr:0,xp:0,ac:values.ac,hp:values.hp,max:values.hp,init:"",cond:"",boss:false,
    summoned:{castId:cast.id,ownerId:owner.id,pcId:cast.pcId,spell:cast.spell,source:cast.source,edition:cast.edition,slot:cast.slot,concentration:cast.concentration,endRound:values.rounds===null?null:(+e.round||1)+values.rounds,ended:false}};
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
  const m=summonTrackRecord(choice.c,choice.e,choice.owner,cast,{name:$("#summonTrackName").value,ac:number("#summonTrackAC"),hp:number("#summonTrackHP"),rounds:number("#summonTrackRounds"),confirm:$("#summonTrackConfirm").checked});
  if(!m)return say("Enter the actual form, AC, HP and confirm initiative; optional rounds must be 1–600.");
  choice.e.enemies.push(m);Store.save(choice.c);cast.added=true;
  $("[data-summon-track]").disabled=true;say("Added "+m.name+" to "+choice.e.name+". No additional casting resource spent.");
  rerenderEnc(choice.c,choice.e);
}

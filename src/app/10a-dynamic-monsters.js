/* Phase 6: arithmetic-only preview for formula-based legacy book references.
   Source identity must match the catalog's edition, book, name and page. This
   does not promote reference rows to playable monsters or certify their rules. */
const summonReferenceFormulas = [
  ["tce",109,"Aberrant Spirit",4,11,40,10],
  ["tce",109,"Bestial Spirit",2,11,30,5,{Air:{hp:20},Land:{},Water:{}}],
  ["tce",110,"Celestial Spirit",5,11,40,10,{Avenger:{},Defender:{ac:2}}],
  ["tce",111,"Construct Spirit",4,13,40,15],
  ["ftd",21,"Draconic Spirit",5,14,50,10],
  ["tce",111,"Elemental Spirit",4,11,50,10],
  ["tce",112,"Fey Spirit",3,12,30,10],
  ["tce",112,"Fiendish Spirit",6,12,50,15,{Demon:{},Devil:{hp:40},Yugoloth:{hp:60}}],
  ["tce",114,"Shadow Spirit",3,11,35,15],
  ["tce",114,"Undead Spirit",3,11,30,10,{Ghostly:{},Putrid:{},Skeletal:{hp:20}}]
];
const companionReferenceFormulas = [
  ["tce",61,"Beast of the Land","Ranger",13,5,5,0,true,8],
  ["tce",61,"Beast of the Sea","Ranger",13,5,5,0,true,8],
  ["tce",61,"Beast of the Sky","Ranger",13,4,4,0,true,6],
  ["tce",29,"Dancing Item","Bard",16,10,5,0,false,0],
  ["ftd",15,"Drake Companion","Ranger",14,5,5,0,true,10],
  ["erlw",62,"Homunculus Servant","Artificer",13,1,1,1,false,4],
  ["tce",22,"Homunculus Servant","Artificer",13,1,1,1,false,4],
  ["erlw",61,"Steel Defender","Artificer",15,2,5,1,false,8],
  ["tce",19,"Steel Defender","Artificer",15,2,5,1,false,8],
  ["tce",40,"Wildfire Spirit","Druid",13,5,5,0,false,0]
];
function dynamicMonsterReference(entry) {
  if (entry?.kind !== "Monster" || (entry.ed || "2014") !== "2014") return null;
  const matches = row => row[0] === entry.src && row[1] === entry.page && row[2] === entry.name;
  const summon = summonReferenceFormulas.find(matches);
  if (summon) {
    const [, , , min, ac, hp, scale, variants] = summon;
    return {kind:"spell",min,ac,hp,scale,variants:variants||null,hd:entry.name==="Draconic Spirit"?10:0};
  }
  const companion = companionReferenceFormulas.find(matches);
  if (!companion) return null;
  const [, , , cls, ac, hp, scale, int, pb, hd] = companion;
  return {kind:"class",cls,ac,hp,scale,int:!!int,pb,hd};
}
function dynamicMonsterStats(contract, inputs={}) {
  if (!contract) return null;
  const integer = (v,min,max) => typeof v==="number" && Number.isInteger(v) && v>=min && v<=max;
  if (contract.kind==="spell") {
    const level=inputs.spellLevel;
    if (!integer(level,contract.min,9)) return null;
    if (contract.variants && !Object.hasOwn(contract.variants,inputs.variant)) return null;
    const v=contract.variants?contract.variants[inputs.variant]:{};
    return {ac:contract.ac+level+(v.ac||0),hp:(v.hp??contract.hp)+contract.scale*(level-contract.min),hd:contract.hd?level+"d"+contract.hd:null};
  }
  if (contract.kind!=="class" || !integer(inputs.classLevel,1,20) ||
      (contract.pb&&!integer(inputs.pb,2,6)) || (contract.int&&!integer(inputs.intMod,-5,10))) return null;
  const hp=contract.hp+contract.scale*inputs.classLevel+(contract.int?inputs.intMod:0);
  if(hp<1)return null; // Do not invent a minimum that the source metadata does not specify.
  return {ac:contract.ac+(contract.pb?inputs.pb:0),hp,hd:contract.hd?inputs.classLevel+"d"+contract.hd:null};
}
function dynamicMonsterReferenceHTML(entry) {
  const c=dynamicMonsterReference(entry); if(!c) return "";
  const field=(name,label,min,max)=>`<label>${esc(label)} <input data-dynamic-input="${name}" type="number" min="${min}" max="${max}" step="1" placeholder="—"></label>`;
  const variant=c.variants?`<label>Form <select data-dynamic-input="variant"><option value="">Choose form</option>${Object.keys(c.variants).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select></label>`:"";
  return `<section class="card" data-dynamic-monster="${esc(JSON.stringify({kind:"Monster",ed:entry.ed||"2014",src:entry.src,page:entry.page,name:entry.name}))}">
    <h3>Scaling stat preview</h3><p class="hint">Reference only. Calculates AC, maximum HP and listed Hit Dice from the catalog's numeric formulas. Confirm the printing and summoning eligibility in your source; other statistics and abilities are not calculated. Not a playable stat block.</p>
    <div class="row" style="flex-wrap:wrap;gap:8px">${c.kind==="spell"?field("spellLevel","Spell slot level",c.min,9):field("classLevel",c.cls+" level",1,20)}${c.pb?field("pb","Proficiency bonus",2,6):""}${c.int?field("intMod","Intelligence modifier",-5,10):""}${variant}</div>
    <p data-dynamic-result role="status">Enter the required values.</p></section>`;
}
document.addEventListener("input", event=>{
  const field=event.target.closest?.("[data-dynamic-input]"), root=field?.closest("[data-dynamic-monster]");
  if(!root)return;
  let entry;try{entry=JSON.parse(root.dataset.dynamicMonster);}catch{return;}
  const inputs={};
  for(const input of root.querySelectorAll("[data-dynamic-input]"))inputs[input.dataset.dynamicInput]=input.tagName==="SELECT"?input.value:input.value===""?NaN:Number(input.value);
  const result=dynamicMonsterStats(dynamicMonsterReference(entry),inputs);
  root.querySelector("[data-dynamic-result]").textContent=result?`AC ${result.ac} · Maximum HP ${result.hp}${result.hd?" · Hit Dice "+result.hd:""}`:"Enter valid values and choose the form when required.";
});

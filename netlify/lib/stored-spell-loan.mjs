/* Server-owned stored-spell bookkeeping. The character data remains the only
 * inventory record; the reserved marker and the existing counter are written
 * in the same versioned update. Never copy the effect to the holder's sheet. */
import { classLevel, isGestalt } from "../../src/character-progression.mjs";

export const LOAN_FIELD = "campaignStoredSpellLoan";
export class StoredSpellError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new StoredSpellError(status, message); };
const record = x => x && typeof x === "object" && !Array.isArray(x);
const idOk = x => typeof x === "string" && /^[\w-]{1,64}$/.test(x);
const artificerLevel = d => Number(classLevel({...d,multi:Array.isArray(d.multi)?d.multi.filter(record):[]},"Artificer")) || 0;
const label = (x, fallback) => typeof x === "string" && x.trim() ? x.trim().slice(0, 120) : fallback;

export function loanSpell(data) {
  const s=data?.artificerStored;
  if(!record(data)||isGestalt(data)||!record(s)||s.handoff||!idOk(s.iid)||!["2014","2024"].includes(s.ed)||
      (data.ed||"2014")!==s.ed||artificerLevel(data)<11||
      typeof s.name!=="string"||!s.name.trim()||s.name.length>120||!Number.isInteger(s.max)||s.max<2||s.max>100)return null;
  const items=Array.isArray(data.inv)?data.inv.filter(i=>i?.id===s.iid&&Number(i.qty)===1):[];
  if(items.length!==1)return null;
  const n=Number(data.used?.artificerStored??0);
  if(!Number.isInteger(n)||n<0||n>s.max)return null;
  // Copy the sheet's spellcasting statistics rather than using the holder's.
  const int=Number(data.mods?.int),prof=Number(data.prof);
  if(!Number.isInteger(int)||int< -10||int>20||!Number.isInteger(prof)||prof<1||prof>20)return null;
  return { name:s.name, iid:s.iid, edition:s.ed, max:s.max, spent:n,
    dc:8+int+prof, attack:int+prof, item:label(items[0].n,"Stored object"), usedThisTurn:s.usedThisTurn===true, generation:idOk(s.generation)?s.generation:"" };
}

const fingerprint = x => x && JSON.stringify([x.edition,x.name,x.iid,x.max,x.generation]);
export function currentLoan(data) {
  const mark=data?.[LOAN_FIELD],spell=loanSpell(data);
  if(!record(mark)||!idOk(mark.id)||!idOk(mark.holderId)||typeof mark.holderOwner!=="string"||
     !["offered","accepted","recalled"].includes(mark.phase)||!spell||mark.effect!==fingerprint(spell))return null;
  return {mark,spell};
}

export function stripClientLoan(data) {
  delete data[LOAN_FIELD];
  if(data.artificerStored?.handoff){
    delete data.artificerStored;
    if(record(data.used))delete data.used.artificerStored;
  }
  return data;
}

export function preserveLoanOnSheetSave(previous, next) {
  stripClientLoan(next);
  const loan=currentLoan(previous);
  if(!loan)return next;
  const target=loanSpell({...next, used:{...next.used,artificerStored:loan.spell.spent}});
  if(fingerprint(target)!==loan.mark.effect){
    const sourceStillCarried=Array.isArray(next.inv)&&next.inv.filter(i=>i?.id===loan.spell.iid&&Number(i.qty)===1).length===1;
    // Expiry or destruction can remove the source during a regular sheet save.
    if(!sourceStillCarried&&!target){
      delete next.artificerStored;
      if(record(next.used))delete next.used.artificerStored;
      return next;
    }
    if(loan.mark.phase!=="recalled")fail(409,"Recall the campaign stored spell before replacing it.");
    return next;
  }
  next[LOAN_FIELD]=loan.mark;
  next.used={...next.used,artificerStored:loan.spell.spent};
  if(loan.spell.usedThisTurn)next.artificerStored.usedThisTurn=true;
  else delete next.artificerStored.usedThisTurn;
  return next;
}

export function loanView(source, holder, actor) {
  const loan=currentLoan(source?.data);
  if(!loan||!source.in_party||source.deleted_at)return null;
  const owner=source.owner_id===actor;
  const eligible=holder&&!holder.deleted_at&&holder.in_party&&holder.id===loan.mark.holderId&&
    holder.owner_id===loan.mark.holderOwner&&holder.is_member===true&&!isGestalt(holder.data);
  const recipient=!!eligible&&holder.owner_id===actor&&loan.mark.phase!=="recalled";
  if(!owner&&!recipient)return null;
  const {mark,spell}=loan;
  return { id:mark.id, sourceId:source.id, sourceName:label(source.data.name,"Artificer"),
    holderId:mark.holderId, holderName:eligible?label(holder.data.name,"Character"):null,
    phase:mark.phase==="recalled"||eligible?mark.phase:"unavailable", version:source.version,
    owner, recipient, edition:spell.edition, item:spell.item, spell:spell.name,
    max:spell.max, remaining:spell.max-spell.spent, dc:spell.dc, attack:spell.attack,
    usedThisTurn:spell.usedThisTurn };
}

export function changeLoan({source, holder, actor, command, makeId}) {
  if(!source||source.deleted_at||!source.in_party||source.is_member!==true)fail(404,"Stored-spell source is not in this party.");
  const owner=actor===source.owner_id;
  const action=command?.action;
  if(!["offer","accept","recall","decline","use","nextTurn"].includes(action))fail(400,"Unknown stored-spell action.");
  const loan=currentLoan(source.data), spell=loanSpell(source.data);
  const mark=loan?.mark;
  const holderEligible=holder&&!holder.deleted_at&&holder.in_party&&holder.is_member===true&&
    holder.id!==source.id&&idOk(holder.id)&&record(holder.data)&&!isGestalt(holder.data);
  const recipient=holderEligible&&holder.id===mark?.holderId&&holder.owner_id===mark.holderOwner&&holder.owner_id===actor;
  if(["offer","recall"].includes(action)?!owner:(!recipient&&!(owner&&mark?.phase==="recalled"&&["use","nextTurn"].includes(action))))fail(403,"This stored spell is not available to this character.");
  if(!Number.isInteger(command.version)||command.version!==source.version)fail(409,"The stored spell changed; refresh and try again.");
  if(!spell)fail(409,"There is no eligible stored spell on the saved Artificer sheet.");
  const data=structuredClone(source.data);
  if(action==="offer"){
    if(!holderEligible||holder.id!==command.holderId)fail(400,"Choose another saved Standard character in this party.");
    if(mark&&mark.phase!=="recalled")fail(409,"Recall the current offer before handing it off again.");
    if(spell.spent>=spell.max)fail(409,"There are no stored-spell uses left.");
    data[LOAN_FIELD]={ id:makeId(), holderId:holder.id, holderOwner:holder.owner_id, phase:"offered",effect:fingerprint(spell) };
    return {data, requireHolder:true};
  }
  if(!loan||command.loanId!==mark.id)fail(409,"This stored-spell offer has changed or ended.");
  if(action==="recall"||action==="decline"){
    if(action==="decline"&&mark.phase!=="offered")fail(409,"Only a pending offer can be declined.");
    data[LOAN_FIELD].phase="recalled";
    return {data,requireHolder:action==="decline"};
  }
  if(action==="accept"){
    if(mark.phase!=="offered")fail(409,"Only a pending offer can be accepted.");
    data[LOAN_FIELD].phase="accepted";
    return {data,requireHolder:true};
  }
  if(!(mark.phase==="accepted"&&recipient||mark.phase==="recalled"&&owner))fail(409,"The stored spell cannot be used before the holder accepts.");
  if(action==="nextTurn"){
    if(spell.edition!=="2024"||!spell.usedThisTurn)fail(409,"There is no turn restriction to clear.");
    delete data.artificerStored.usedThisTurn;
  }else{
    if(spell.spent>=spell.max)fail(409,"There are no stored-spell uses left.");
    if(spell.edition==="2024"&&spell.usedThisTurn)fail(409,"Wait until the previous user’s next turn.");
    data.used={...data.used,artificerStored:spell.spent+1};
    if(spell.edition==="2024")data.artificerStored.usedThisTurn=true;
  }
  return {data,requireHolder:mark.phase==="accepted"};
}

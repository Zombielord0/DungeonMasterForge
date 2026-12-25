/* 05b-fight.js: the fight window (2026-11-25, owner's request): a full-screen view of one encounter with everyone in
   initiative order, conditions for foes and heroes (picked from a list, with how they end and their saving throw),
   reminders that wait for Saved / Failed, and concentration that links a spell to the conditions it caused.
   It sits on <body> over any tab (the Dungeon Map's Run this fight opens it there) and runs the encounter's own
   handlers itself (encClick for data-ea, onEncField for data-ef), so those buttons and fields work in it unchanged.
   Design: docs/superpowers/specs/2026-11-25-fight-window-design.md. Check: npm run test:fight. */
const FIGHT = { eid: null, sel: null, sheet: null, minimized: false };
const FIGHT_ENDS = [["removed", "Until removed"], ["saveEnd", "Save at the end of each of its turns"], ["saveStart", "Save at the start of each of its turns"], ["rounds", "After a number of rounds"], ["endNext", "At the end of its next turn"], ["startNext", "At the start of its next turn"]];
const FIGHT_ABS = [["str", "STR"], ["dex", "DEX"], ["con", "CON"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]];
const fightConds = () => [...CONDS.map(([k, l]) => [k, l]), ["exhaustion", "Exhaustion"]];
const fightCondLabel = k => (fightConds().find(x => x[0] === k) || [k, cap1(k)])[1];
const fightEd = () => (currentSourceRules() || {}).edition || "2024";

/* ---- who is in the fight: foes (foe:<enemy id>) and heroes (pc:<party id>) ---- */
function fightWho(c, e, key) {
  const [t, id] = String(key || "").split(":");
  if (t === "foe") { const m = e.enemies.find(x => x.id === id); return m && encounterCreaturePresent(m,e,c) ? { t, id, key, m, name: m.name } : null; }
  if (t === "pc") { const pt = (c.party || []).find(x => x.id === id); if (!pt) return null; const pc = pt.pcId ? partyPCById(pt.pcId) : null; return { t, id, key, pt, pc, name: pc ? pc.name : pt.name || "Hero" }; }
  return null;
}
function fightAll(c, e) {
  const init = new Map(encOrder(c, e).map(o => [(o.foe ? "foe:" : "pc:") + o.key, o.init]));
  const rows = [...e.enemies.filter(m=>encounterCreaturePresent(m,e,c)).map(m => "foe:" + m.id), ...(c.party || []).map(p => "pc:" + p.id)].map(k => fightWho(c, e, k)).filter(Boolean);
  rows.forEach(r => r.init = init.has(r.key) ? init.get(r.key) : r.m?.summoned?.duringOwner ? init.get("pc:"+r.m.summoned.ownerId)??null : null);
  const order = encOrder(c, e).map(o => (o.foe ? "foe:" : "pc:") + o.key);
  return rows.sort((a, b) => (a.init === null) - (b.init === null) || (order.includes(a.key)?order.indexOf(a.key):a.m?.summoned?.duringOwner?order.indexOf("pc:"+a.m.summoned.ownerId)+0.5:order.length)-(order.includes(b.key)?order.indexOf(b.key):b.m?.summoned?.duringOwner?order.indexOf("pc:"+b.m.summoned.ownerId)+0.5:order.length));
}
function fightTurnKey(c, e) { if (!e.turn) return null; return e.enemies.some(m => m.id === e.turn) ? "foe:" + e.turn : "pc:" + e.turn; }
function fightCondList(e, w) { if (w.t === "foe") return w.m.conds = Array.isArray(w.m.conds) ? w.m.conds : []; e.pcConds = e.pcConds || {}; return e.pcConds[w.id] = Array.isArray(e.pcConds[w.id]) ? e.pcConds[w.id] : []; }

/* ---- adding and removing conditions; a hero's go on their character sheet too ---- */
function fightBreakConcentration(c, e, w, condition) {
  if (!COND_INCAP.includes(condition)) return;
  const ids = Object.entries(e.casts || {}).filter(([,cast]) => cast.by === w.key).map(([id]) => id);
  for (const id of ids) fightEndCast(c,e,id,`${w.name} is ${fightCondLabel(condition)}`);
  if (w.t === "foe" && w.m.conc) { const id=w.m.conc.castId; w.m.conc=null; e.prompts=(e.prompts||[]).filter(p=>p.type!=="conc"||p.castId!==id); }
  if (w.t === "pc" && w.pc && w.pc.conc) { delete w.pc.conc; delete w.pc.concCheck; pcPersist(); }
  if (w.t === "pc") e.prompts=(e.prompts||[]).filter(p=>p.type!=="pcconc"||p.who!==w.key);
}

function fightAddCond(c, e, w, cd) {
  if(w.t==="pc"&&speciesConditionProtection(w.pc,cd.k,cd.cause))return null;
  if(w.t==="pc"&&w.pc&&itemConditionImmunities(w.pc).includes(cd.k)){toast(w.name+" is immune to "+fightCondLabel(cd.k)+".");return null;}
  if(w.t==="foe"&&allyStatic(w.m)&&encounterAllyRules(w.m,c)?.conditionImm.includes(cd.k)){toast(w.name+" is immune to "+fightCondLabel(cd.k)+".");return null;}
  cd = Object.assign({ id: uid("fc") }, cd);
  if (cd.ends === "rounds") cd.untilRound = (e.round || 1) + Math.max(1, +cd.rounds || 1);
  fightCondList(e, w).push(cd);
  if (w.t === "pc" && w.pc) { if (cd.k === "exhaustion") w.pc.exh = Math.min(6, exhOf(w.pc) + 1); else w.pc.conds = { ...(w.pc.conds || {}), [cd.k]: true }; pcPersist(); }
  fightBreakConcentration(c,e,w,cd.k);
  return cd;
}
function fightRemoveCond(c, e, w, id) {
  const list = fightCondList(e, w), cd = list.find(x => x.id === id); if (!cd) return null;
  list.splice(list.indexOf(cd), 1);
  e.prompts = (e.prompts || []).filter(p => p.condId !== id); /* its waiting save reminder goes too */
  if (w.t === "pc" && w.pc) {
    if (cd.k === "exhaustion") w.pc.exh = Math.max(0, exhOf(w.pc) - 1);
    else if (!list.some(x => x.k === cd.k)) { const cs = { ...(w.pc.conds || {}) }; delete cs[cd.k]; w.pc.conds = cs; }
    pcPersist();
  }
  return cd;
}
/* a spell's casting ends (concentration lost, the caster down, a new concentration spell): its conditions go */
function fightEndCast(c, e, castId, why) {
  const cast = (e.casts || {})[castId]; if (!cast) return;
  const freed = [];
  for (const w of fightAll(c, e)) for (const cd of fightCondList(e, w).filter(x => x.castId === castId)) { fightRemoveCond(c, e, w, cd.id); freed.push(`${w.name} (${fightCondLabel(cd.k)})`); }
  const by = fightWho(c, e, cast.by);
  if (by && by.t === "foe" && by.m.conc && by.m.conc.castId === castId) by.m.conc = null;
  if (by && by.t === "pc" && by.pc && by.pc.conc && by.pc.conc.spell === cast.spell) { delete by.pc.conc; delete by.pc.concCheck; pcPersist(); }
  delete e.casts[castId];
  e.prompts = (e.prompts || []).filter(p => p.castId !== castId);
  toast(`${cast.spell} ends${why ? ` (${why})` : ""}.${freed.length ? ` Freed: ${freed.join(", ")}.` : ""}`);
}
/* keep the fight in step with the heroes' sheets and the foes' hit points */
function fightSync(c, e) {
  let changed = false;
  for (const [id, cast] of Object.entries(e.casts || {})) {
    const by = fightWho(c, e, cast.by);
    if (!by) { fightEndCast(c, e, id, "its caster left the fight"); changed = true; continue; }
    if (by.t === "pc" && by.pc && (by.pc.conc || {}).spell !== cast.spell) { fightEndCast(c, e, id, `${by.name}'s concentration ended`); changed = true; } /* no sheet (or not loaded yet): the cast is tracked here only */
    else if (by.t === "foe" && by.m.hp <= 0) { fightEndCast(c, e, id, `${by.name} is down`); changed = true; }
  }
  /* The sheet owns the queue. Keep one prompt per hero for its current first save. */
  const heroes=fightAll(c,e).filter(w=>w.t==="pc"&&w.pc);
  const current=new Map(heroes.map(w=>[w.key,pendingConcentrationChecks(w.pc)[0]]));
  const seen=new Set();
  const prompts=(e.prompts||[]).filter(p=>{
    if(p.type!=="pcconc")return true;
    const check=current.get(p.who);
    if(!check||p.checkId!==check.id||seen.has(p.who))return false;
    seen.add(p.who);return true;
  });
  if(prompts.length!==(e.prompts||[]).length){e.prompts=prompts;changed=true;}
  for(const w of heroes){
    const check=current.get(w.key);
    if(!check||seen.has(w.key))continue;
    (e.prompts=e.prompts||[]).push({id:uid("fp"),type:"pcconc",who:w.key,checkId:check.id,dc:check.dc,text:`${w.name}: Concentration save (CON) DC ${check.dc} to keep ${w.pc.conc.spell}`});
    changed=true;
  }
  if (changed) Store.save(c);
}

/* ---- Next turn: end-of-turn and start-of-turn saves, conditions that end by themselves ---- */
// A configured boss owns exactly one resistance pool. Other foes use their exact stat printing.
function fightLegendaryResistance(c,e,w){
  if(w?.t!=="foe"||!(w.m.hp>0))return null;
  const boss=e.bossKit;
  if(boss?.config?.owner&&boss.config.owner===w.m.id){
    const max=boss.config.resistance,left=boss.state?.resistance;
    return Number.isSafeInteger(max)&&max>0&&Number.isSafeInteger(left)&&left>=0&&left<=max?{max,left,boss:true}:null;
  }
  const mon=fightMonster(w.m,c)?.mon;
  if(!mon||monsterReferenceOnly(mon))return null;
  const traits=(mon.traits||[]).filter(x=>Array.isArray(x)&&typeof x[0]==="string"&&/^Legendary Resistance\b/i.test(x[0]));
  if(traits.length!==1)return null;
  const match=/^Legendary Resistance\s*\((\d+)\s*\/\s*Day(?:,?\s*or\s*\d+\s*\/\s*Day in (?:Lair|Domain))?\)\.?$/i.exec(traits[0][0].trim());
  const max=match?Number(match[1]):0,used=w.m.legendaryResistanceUsed??0;
  if(!Number.isSafeInteger(max)||max<1||max>20||!Number.isSafeInteger(used)||used<0||used>max)return null;
  return {max,left:max-used,boss:false};
}
/* QA 2026-12-19: legendary actions for any monster that has them (the boss kit keeps its own count) */
function fightLegendaryActionMax(c,m){
  const mon=fightMonster(m,c)?.mon;
  if(!mon||monsterReferenceOnly(mon)||!(mon.legend||[]).length)return 0;
  return Number.isInteger(mon.legN)&&mon.legN>=0?mon.legN:3;
}
function fightSpendLegendaryResistance(c,e,w){
  const pool=fightLegendaryResistance(c,e,w);
  if(!pool||pool.left<=0)return false;
  if(pool.boss)e.bossKit.state.resistance--;
  else w.m.legendaryResistanceUsed=pool.max-pool.left+1;
  return true;
}

// Previewing a save does not spend resources or alter character sheets. DM confirms the outcome.
function fightSaveSpec(c,e,p){
  const w=fightWho(c,e,p.who);if(!w)return null;
  const cd=p.type==="save"?fightCondList(e,w).find(x=>x.id===p.condId):null;
  const ab=p.type==="save"?cd?.save?.ab:"con",dc=p.type==="save"?cd?.save?.dc:p.dc;
  return fightSaveTargetSpec(c,e,w,ab,dc,p.type==="pcconc"||p.type==="conc",{spellSave:!!cd?.src?.spell});
}
function fightSaveTargetSpec(c,e,w,ab,dc,conc=false,context={}){
  if(!w||!FIGHT_ABS.some(([k])=>k===ab)||!Number.isSafeInteger(dc)||dc<1)return null;
  if(w.t==="pc"){
    if(!w.pc)return null;
    const bonus=pcSaveBonus(w.pc,ab),state=rollState(w.pc,"save",ab,{conc,...context});
    if(!Number.isFinite(bonus)||!Number.isFinite(state.pen))return null;
    return {w,ab,dc,bonus,state,conc};
  }
  const f=fightMonster(w.m,c),mon=allyStatic(w.m)?encounterAllyRules(w.m,c):f?.mon;
  if(!mon||monsterReferenceOnly(mon))return null;
  const index=FIGHT_ABS.findIndex(([k])=>k===ab),score=mon.scores?.[index];
  const label=ab.toLowerCase(),listed=(mon.saves||[]).filter(x=>typeof x==="string"&&x.trim().slice(0,3).toLowerCase()===label);
  if(listed.length>1||listed.length&&!/^[a-z]{3}\s+[+-]?\d+$/i.test(listed[0].trim()))return null;
  const bonus=allyStatic(w.m)?encounterAllySaveBonus(w.m,c,ab):listed.length?Number(listed[0].trim().split(/\s+/)[1]):Number.isFinite(score)?Math.floor((score-10)/2):NaN;
  if(!Number.isFinite(bonus))return null;
  const conds=Array.isArray(w.m.conds)?w.m.conds:[],on=k=>conds.some(x=>x.k===k),state={adv:[],dis:[],fail:"",pen:0};
  if(["str","dex"].includes(ab))state.fail=["paralyzed","petrified","stunned","unconscious"].find(on)||"";
  if(ab==="dex"&&on("restrained"))state.dis.push("restrained");
  const exhaustion=conds.filter(x=>x.k==="exhaustion").length,ed=w.m.statEdition||f?.ed||normalizeSourceRules(c?.sourceRules)?.edition||"2024";
  if(ed==="2014"&&exhaustion>=3)state.dis.push("exhaustion");
  if(ed==="2024")state.pen=-2*exhaustion;
  return {w,ab,dc,bonus,state,conc};
}
function fightSavePreview(spec,chosen="normal",roller=d20){
  if(!spec)return null;
  const {state,ab,dc,bonus,w,conc}=spec;
  if(state.fail)return {ok:false,text:"Automatically fails ("+state.fail+")"};
  const adv=state.adv.length>0||chosen==="adv",dis=state.dis.length>0||chosen==="dis";
  const mode=adv===dis?"normal":adv?"adv":"dis",dice=mode==="normal"?[roller()]:[roller(),roller()];
  const pc=w.pc;
  if(pc&&(hasHalflingLuck(pc)&&pc.halflingLuck!==false||tomeLineage(pc,"catfolk","Malkin")&&ab==="dex"&&pc.halflingLuck!==false)){
    const i=dice.indexOf(1);if(i>=0)dice[i]=roller();
  }
  const raw=mode==="adv"?Math.max(...dice):mode==="dis"?Math.min(...dice):dice[0];
  const total=fightSaveTotal(spec,raw);
  return {ok:total>=dc,raw,mode,text:`${ab.toUpperCase()} save: ${dice.join(" / ")} (${mode}), total ${total} vs DC ${dc} — ${total>=dc?"success":"failure"}`};
}
/* the d20 that counts, plus the save's bonus and the floors some features give (Starry Form dragon, Indomitable Might) */
function fightSaveTotal(spec,raw){
  const {ab,bonus,state,w,conc}=spec,pc=w.pc;
  const keep=pc&&conc&&ab==="con"&&starryForm(pc)==="dragon"?Math.max(10,raw):raw;
  let total=keep+bonus+state.pen;
  if(pc&&ab==="str"&&edOf(pc)==="2024"&&classFeatureLevel(pc,"Barbarian")>=18)total=Math.max(total,+pc.scores.str||0);
  return total;
}

// Save roll results live on the prompt, so redraws and sync cannot offer a free reroll.
function fightSaveResource(spec,p,kind){
  const pc=spec?.w.pc;
  if(!pc||spec.state.fail||pc.death?.dead)return null;
  if(kind==="lucky"){
    if(p.saveRoll||edOf(pc)!=="2024")return null;
    const r=revisedLuckyResource(pc);
    return r&&resLeft(pc,r)>0?r:null;
  }
  if(kind==="lucky14"){
    /* 2014 Lucky (C8.2): after the roll, before the outcome, spend a point to roll another d20 and use either die */
    if(!p.saveRoll||p.saveRoll.lucky14||!Number.isSafeInteger(p.saveRoll.raw)||edOf(pc)!=="2014")return null;
    const r=pcResources(pc).find(x=>x.key==="luckfeat");
    return r&&resLeft(pc,r)>0?r:null;
  }
  if(kind==="indom"){
    if(!p.saveRoll||p.saveRoll.ok!==false||p.saveRoll.indom||!classFeatureLevel(pc,"Fighter"))return null;
    const r=pcResources(pc).find(x=>x.key==="indom");
    return r&&resLeft(pc,r)>0?r:null;
  }
  return null;
}
function fightResourceSave(spec,p,kind,chosen="normal",roller=d20){
  const r=fightSaveResource(spec,p,kind);
  if(!r)return null;
  const pc=spec.w.pc;
  if(kind==="lucky14"){
    const die=roller(),raw=Math.max(p.saveRoll.raw,die),total=fightSaveTotal(spec,raw);
    pc.used||={};pc.used[r.key]=Math.max(0,+pc.used[r.key]||0)+1;
    return {...p.saveRoll,ok:total>=spec.dc,raw,lucky14:true,text:`Lucky: extra d20 ${die}, uses ${raw}, total ${total} vs DC ${spec.dc} — ${total>=spec.dc?"success":"failure"}`};
  }
  const mode=kind==="indom"?p.saveRoll.chosen:chosen;
  const state={...spec.state,adv:[...spec.state.adv],dis:[...spec.state.dis]};
  if(kind==="lucky"||kind==="indom"&&p.saveRoll.lucky)state.adv.push("Lucky feat");
  const extra=kind==="indom"&&edOf(pc)==="2024"?classFeatureLevel(pc,"Fighter"):0;
  const result=fightSavePreview({...spec,state,bonus:spec.bonus+extra},mode,roller);
  if(!result)return null;
  pc.used||={};pc.used[r.key]=Math.max(0,+pc.used[r.key]||0)+1;
  if(kind==="lucky")delete pc.luckyNext;
  return {...result,chosen:mode,indom:kind==="indom",lucky:kind==="lucky"||!!p.saveRoll?.lucky,text:(kind==="indom"?"Indomitable"+(extra?" (+"+extra+")":""):"Lucky")+": "+result.text};
}

function fightOnTurn(c, e, prevTurn, prevRound) {
  if (!e.turn) return; /* the same creature again (one left standing) counts as its turn ending, then starting */
  const key = id => e.enemies.some(m => m.id === id) ? "foe:" + id : "pc:" + id;
  const prev = prevTurn ? fightWho(c, e, key(prevTurn)) : null, cur = fightWho(c, e, key(e.turn)), notes = [];
  if (cur && cur.t === "foe") { delete cur.m.legLeft; /* legendary actions come back */
    if (cur.m.hidden && cur.m.revealOnTurn) { delete cur.m.revealOnTurn; foeHideApply(e, [cur.m], false); notes.push(`${cur.name} is revealed to players`); } }
  /* QA 2026-12-17: one waiting reminder per creature and condition, not a new copy each round */
  const ask = (w, cd, when) => (e.prompts = e.prompts || []).some(p => p.type === "save" && p.who === w.key && p.condId === cd.id) || e.prompts.push({ id: uid("fp"), type: "save", who: w.key, condId: cd.id, castId: cd.castId || null,
    text: `${w.name}, ${when} of turn: ${(cd.save || {}).ab ? cd.save.ab.toUpperCase() : "a"} save${(cd.save || {}).dc ? ` DC ${cd.save.dc}` : ""} to end ${fightCondLabel(cd.k)}${cd.src && (cd.src.spell || cd.src.name) ? ` (${[cd.src.spell, cd.src.name].filter(Boolean).join(" · ")})` : ""}` });
  if (prev) for (const cd of [...fightCondList(e, prev)]) {
    if (cd.ends === "saveEnd") ask(prev, cd, "end");
    if (cd.ends === "endNext" && cd.seenStart) { fightRemoveCond(c, e, prev, cd.id); notes.push(`${prev.name} is no longer ${fightCondLabel(cd.k)}`); }
  }
  if (cur) for (const cd of [...fightCondList(e, cur)]) {
    if (cd.ends === "startNext") { fightRemoveCond(c, e, cur, cd.id); notes.push(`${cur.name} is no longer ${fightCondLabel(cd.k)}`); continue; }
    cd.seenStart = true;
    if (cd.ends === "saveStart") ask(cur, cd, "start");
  }
  if (cur?.t === "pc") pcEconTurnStart(e, cur); /* C8.3: a hero's action, bonus action and reaction come back */
  if(cur?.pc&&azerothSpecies(cur.pc,"goblin"))delete cur.pc.wowFuryTurn;
  if(prev?.pc&&wowLineage(prev.pc,"troll")==="Zandalari Troll"&&prev.pc.wowZandalariPending){delete prev.pc.wowZandalariPending;prev.pc.heroicInspiration=true;notes.push(prev.name+" gains Heroic Inspiration from Zandalari lineage");}
  if(cur?.pc&&endEncounterRavenQueenBlessing(c,e,cur.pc))notes.push(`${cur.name}'s Raven Queen resistance ends`);
  if ((e.round || 0) > (prevRound || 0)) for (const w of fightAll(c, e)) for (const cd of [...fightCondList(e, w)]) if (cd.untilRound && e.round >= cd.untilRound) { fightRemoveCond(c, e, w, cd.id); notes.push(`${w.name}'s ${fightCondLabel(cd.k)} ran out`); }
  if (prevTurn && cur?.t === "foe") notes.push(...foeTurnStart(c, e, cur.m)); /* C6.2 */
  companionActionsOnTurn(e,prevTurn);
  bossOnTurn(c,e,prevTurn,prevRound);
  if (notes.length) toast(notes.join(". ") + ".");
  notes.filter(n => /recharge/i.test(n)).forEach(n => combatRecordNote(e, n)); /* the combat log keeps the recharge rolls too (QA 2026-12-19) */
}
/* damage to a foe that's concentrating */
const FIGHT_DAMAGE_TYPES = ["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];
// Only unqualified stat-block lists are machine-resolved. Anything else needs the DM's final amount.
function fightDefenseTypes(value) {
  const parts=Array.isArray(value)?value:[value??""];
  if(parts.some(x=>typeof x!=="string"))return null;
  const names=parts.flatMap(x=>x.toLowerCase().trim().split(/[,;]|\band\b/)).map(x=>x.trim()).filter(x=>x&&x!=="—"&&x!=="-"&&x!=="none");
  return names.every(x=>FIGHT_DAMAGE_TYPES.includes(x))?new Set(names):null;
}
/* a monster's defense line, clause by clause (C6 QA-7; C6.2 2026-12-08): plain damage types always apply. A clause
   that depends on the hit ("from nonmagical attacks not made with silvered weapons", "from magical weapons", "damage
   from spells") is kept with its rule and resolved by fightClauseApplies from the damage source the DM picks.
   A clause it can't read ("see swarm resilience", "only when in ethereal form") leaves its types, or every type, to the DM.
   Condition lines ("poisoned (condition)") aren't damage defenses. */
const FIGHT_MATERIALS = [["silvered", /\bsilver(ed)?\b|nonsilver/], ["adamantine", /\badamantine\b/], ["cold iron", /\bcold[- ]iron\b/]];
function fightClauseRule(clause) {
  const c = clause.replace(/&amp;?/g, "&"), bare = c.replace(/\bcold[- ]iron\b/g, "iron");
  const types = FIGHT_DAMAGE_TYPES.filter(t => new RegExp("\\b" + t + "\\b").test(bare));
  if (/\bfrom magic(al)? weapons wielded by\b/.test(c) && types.length) return { types, rule: "magicalAsk" }; /* who wields it is the DM's call */
  if (/\((only|when|while)\b|\bdesignated\b|\bwielded by\b|\bunder the effect\b|\bmetal weapons\b|\bsee\b/.test(c)) return { types, rule: "ask" };
  if (/\bfrom spells\b/.test(c)) return { types: types.length ? types : FIGHT_DAMAGE_TYPES, rule: "spell" };
  if (!types.length) return null;
  const nonmagic = /\bnon[- ]?magic(al)?\b|\bnonmagical\//.test(c), except = FIGHT_MATERIALS.filter(([, re]) => re.test(c)).map(([m]) => m);
  /* "from nonmagical attacks made with silvered weapons" (no "not"): the clause is ONLY for that material */
  if (nonmagic) return { types, rule: "nonmagical", except, only: except.length > 0 && /\bmade (with|of|from)\b/.test(c) && !/\bnot made\b|\bn[o']t\b|\baren't\b|\bnon-?silver/.test(c) };
  if (/\bfrom magic(al)? weapons\b/.test(c)) return { types, rule: "magical" };
  if (except.length && /\battacks?\b|\bweapons?\b/.test(c)) return { types, rule: "attack", except };
  return { types, rule: "ask" };
}
/* does a qualified clause cover this hit? true, false, or null (the DM decides) */
function fightClauseApplies(q, options = {}) {
  const ctx = options.context || "other", mat = options.material || "";
  if (q.rule === "ask" || ctx === "other") return null;
  if (q.rule === "spell") return ctx === "spell";
  if (ctx === "spell") return false;
  const excepted = !!mat && (q.except || []).includes(mat);
  if (q.rule === "nonmagical" && q.only) return ctx === "magicalAttack" ? false : excepted && ctx === "nonmagicalAttack" ? true : ctx === "nonmagicalAttack" ? false : null;
  if (q.rule === "nonmagical") return ctx === "magicalAttack" || excepted ? false : ctx === "nonmagicalAttack" ? true : null;
  if (q.rule === "attack") return !excepted;
  if (q.rule === "magicalAsk") return ctx === "magicalAttack" || ctx === "attack" ? null : false;
  if (q.rule === "magical") return ctx === "magicalAttack" ? true : ctx === "nonmagicalAttack" ? false : null;
  return null;
}
function fightDefenseParse(value) {
  if (Array.isArray(value)) value = value.every(x => typeof x === "string") ? value.join(", ") : 0; /* summoned allies keep lists */
  if (value != null && typeof value !== "string") return null;
  const plain = new Set(), ask = new Set(), q = [];
  for (const clause of String(value || "").toLowerCase().split(";").map(x => x.trim()).filter(x => x && !["—", "-", "none"].includes(x))) {
    if (/\(conditions?\)/.test(clause)) continue;
    const items = clause.split(/,|\band\b/).map(x => x.trim()).filter(Boolean);
    if (items.every(x => FIGHT_DAMAGE_TYPES.includes(x))) { items.forEach(x => plain.add(x)); continue; }
    const rule = fightClauseRule(clause);
    if (!rule) return null;
    if (!rule.types.length) return null; /* "see swarm resilience": nothing named, so every type is the DM's */
    q.push(rule);
    if (rule.rule === "ask") rule.types.forEach(x => ask.add(x));
  }
  return { plain, ask, q };
}
/* how one defense list treats this hit: "yes", "no" or null (ask the DM) */
function fightDefenseHas(d, type, options) {
  if (d.plain.has(type)) return "yes";
  let unsure = false;
  for (const q of d.q.filter(q => q.types.includes(type))) { const a = fightClauseApplies(q, options); if (a === true) return "yes"; if (a === null) unsure = true; }
  return unsure ? null : "no";
}
/* "see Swarm Resilience": read the named trait (Black Flag style) and use the damage defenses it states, under the list
   the trait says (resistant / immune), when the trait is unconditional. A trait that depends on where it is, a choice or
   the moon keeps the line unreadable, so the DM decides. */
function fightSeeTraits(mon) {
  const lists = { imm: [], res: [], vul: [] }; let changed = false;
  for (const k of ["imm", "res", "vul"]) {
    let v = mon[k]; if (Array.isArray(v)) v = v.every(x => typeof x === "string") ? v.join(", ") : v;
    if (typeof v !== "string" || !/\bsee\b/i.test(v)) { lists[k].push(v); continue; }
    for (const clause of v.split(";").map(x => x.trim()).filter(Boolean)) {
      const ref = clause.match(/^see\s+(.+?)\s*$/i);
      const trait = ref && (mon.traits || []).find(t => { const n = Array.isArray(t) ? t[0] : t?.n || t?.name; return typeof n === "string" && n.toLowerCase() === ref[1].toLowerCase(); });
      const text = trait && String(Array.isArray(trait) ? trait[1] : trait.d || trait.text || "");
      if (!text || /^(while|under|when|if)\b|\b(choice|one type|one of|varies)\b/i.test(text)) { lists[k].push(clause); continue; }
      /* a sentence that adds its own condition ("from nonmagical attacks", "unless…") stays with the DM (C6 review) */
      const sentences = text.split(/(?<=\.)\s+/).filter(x => /\b(resistan|immune|vulnerab)/i.test(x));
      if (sentences.some(x => /\b(non-?magical|magical|unless|except|from|silver(ed)?|while|if|when)\b/i.test(x))) { lists[k].push(clause); continue; }
      changed = true;
      for (const [re, to] of [[/\b(?:resistant|resistance) to ([^.]*?) damage\b/gi, "res"], [/\bimmune to ([^.]*?) damage\b/gi, "imm"], [/\bvulnerab(?:le|ility) to ([^.]*?) damage\b/gi, "vul"]])
        for (const m of text.matchAll(re)) { const types = FIGHT_DAMAGE_TYPES.filter(t => new RegExp("\\b" + t + "\\b").test(m[1].toLowerCase().replace(/\bcold[- ]iron\b/g, ""))); if (types.length) lists[to].push(types.join(", ")); }
    }
  }
  if (!changed) return mon;
  const join = a => a.filter(x => x != null && x !== "").join("; ");
  return { ...mon, imm: join(lists.imm), res: join(lists.res), vul: join(lists.vul) };
}
function fightTypedFoeDamage(mon, amount, type, options={}) {
  if(!Number.isSafeInteger(amount)||amount<0)return null;
  if(!type)return amount; // existing manual entry is already adjusted
  if(!mon||!FIGHT_DAMAGE_TYPES.includes(type))return null;
  if(mon.knownImmunity)return mon.knownImmunity.includes(type)?0:null;
  mon=fightSeeTraits(mon);
  const imm=fightDefenseParse(mon.imm),res=fightDefenseParse(mon.res),vul=fightDefenseParse(mon.vul);
  if(!imm||!res||!vul)return null;
  const i=fightDefenseHas(imm,type,options);if(i===null)return null;if(i==="yes")return 0;
  const r=fightDefenseHas(res,type,options),v=fightDefenseHas(vul,type,options);if(r===null||v===null)return null;
  let n=r==="yes"&&options.bypassType!==type?Math.floor(amount/2):amount;
  if(v==="yes")n*=2;
  return Number.isSafeInteger(n)?n:null;
}
// Combine identical types before rounding resistance; the first occurrence fixes ward allocation order.
function fightCreatureDamageProfile(m,c){return allyStatic(m)?encounterAllyDamageProfile(m,c):fightMonster(m,c)?.mon;}
function fightDamageParts(parts) {
  if(!Array.isArray(parts)||!parts.length||parts.length>13)return null;
  const grouped=new Map();let total=0;
  for(const p of parts){
    if(!p||!FIGHT_DAMAGE_TYPES.includes(p.type)||!Number.isSafeInteger(p.amount)||p.amount<=0)return null;
    total+=p.amount;if(!Number.isSafeInteger(total)||total>Math.floor(Number.MAX_SAFE_INTEGER/2))return null;
    grouped.set(p.type,(grouped.get(p.type)||0)+p.amount);
  }
  return [...grouped].map(([type,amount])=>({type,amount}));
}
function fightParseDamageParts(input) {
  if(typeof input!=="string"||input.length>300)return null;
  const parts=input.toLowerCase().split("+").map(s=>{
    const m=s.trim().match(/^(\d+)\s+([a-z]+)$/);
    return m?{amount:Number(m[1]),type:m[2]}:null;
  });
  return fightDamageParts(parts);
}
function fightMixedFoeDamage(mon,parts,options={}) {
  const grouped=fightDamageParts(parts);if(!grouped)return null;
  let total=0;
  for(const p of grouped){
    const adjusted=fightTypedFoeDamage(mon,p.amount,p.type,options);
    if(adjusted===null)return null;total+=adjusted;
  }
  return total;
}

// All encounter foe damage, including spell/ability dialogs, uses the same encounter hooks.
function fightApplyFoeDamage(c,e,m,amount) {
  if(!Number.isSafeInteger(amount)||amount<=0)return false;
  if(m.summoned?.companion)return encounterCompanionHP(m,c,m.hp-amount);
  m.hp=Math.max(0,m.hp-amount);
  bossPhase(e);
  fightOnFoeDamage(c,e,m,amount);
  return true;
}

function fightOnFoeDamage(c, e, m, amount) {
  if (!m.conc || !Number.isFinite(+amount) || +amount <= 0) return;
  if (m.hp <= 0) { fightEndCast(c, e, m.conc.castId, `${m.name} is down`); return; }
  const dc = concentrationDamageDC(normalizeSourceRules(c?.sourceRules)?.edition || "2024", amount);
  (e.prompts = e.prompts || []).push({ id: uid("fp"), type: "conc", who: "foe:" + m.id, castId: m.conc.castId, dc, text: `${m.name}: Concentration save (CON) DC ${dc} to keep ${m.conc.spell}` });
}
function fightReset(c, e) {
  for (const id of Object.keys(e.casts || {})) fightEndCast(c, e, id, "the fight was reset"); /* heroes stop concentrating too */
  for (const w of fightAll(c, e)) if (w.t === "pc") {
    for (const cd of [...fightCondList(e, w)]) fightRemoveCond(c, e, w, cd.id);
    if(w.pc)endEncounterRavenQueenBlessing(c,e,w.pc);
  }
  e.enemies.forEach(m => { m.conds = []; m.conc = null; delete m.legendaryResistanceUsed; delete m.econ; }); e.prompts = []; e.casts = {}; delete e.pcEcon;
  if(e.bossKit)e.bossKit=bossFresh(e.bossKit.config);
}

/* ---- what's filled in for you: the caster's DC and spells, and the spell's save, condition, timing and concentration ---- */
function fightMonster(m, c) {
  if(allyStatic(m))return null; // Confirmed encounter stats are not a published static creature (C6.3 creatures are).
  const entry = campaignCreature(c, m.stat);
  const stored = m.statRef || (m.statEdition && entry?.ed !== m.statEdition) ? null : entry;
  if (stored && (!stored.ed || stored.ed === "custom")) {
    if (stored.statBlock) return { mon: stored.statBlock, ed: "custom" };
    if (stored.text) return { text: stored.text, ed: "custom" };
  }
  const preferred = c ? campaignEdition(c) : "2024"; /* the campaign's rules, or its party's (C6.4) */
  const explicit = m.statEdition || stored?.ed;
  const editions = explicit ? [explicit] : [preferred, preferred === "2014" ? "2024" : "2014"];
  for (const ed of editions) {
    if (ed !== "2014" && ed !== "2024") continue;
    const pool = dmData("monsterData")[ed] || [];
    // Saved campaign entries must not resolve to an unrelated positional row or book.
    const mon = stored?.ed ? bsSavedPrinting(stored, pool, ed) :
      m.statRef ? pool.filter(x => bsPrintingRef(x, ed) === m.statRef) : monByName(pool, m.stat);
    const resolved = Array.isArray(mon) ? (mon.length === 1 ? mon[0] : null) : mon;
    if (resolved) return { mon: resolved, ed };
  }
  if (stored?.text) return { text: stored.text, ed: stored.ed };
  return null;
}
const fightMonText = f => f.mon ? [...(f.mon.traits || []), ...(f.mon.actions || []), ...(f.mon.bonus || []), ...(f.mon.reacts || []), ...(f.mon.legend || [])].map(([n, t]) => `${n} ${t}`).join("\n") : f.text;
function fightCasterDC(c, e, key) {
  const w = fightWho(c, e, key); if (!w) return null;
  if (w.t === "pc") return w.pc && w.pc.spell ? +w.pc.spell.dc || null : null;
  const f = fightMonster(w.m, c); if (!f || monsterReferenceOnly(f.mon) || /reference only — incomplete or unapproved rules/i.test(f.text||"")) return null; const t = fightMonText(f);
  const r = /spell save DC\s*(\d+)/i.exec(t); return r ? +r[1] : null;
}
function fightCasterEdition(c, w) {
  if (w?.pc) return edOf(w.pc);
  if (w?.t === "foe") {
    const ed = w.m.statEdition || fightMonster(w.m, c)?.ed;
    if (ed === "2014" || ed === "2024") return ed;
  }
  return normalizeSourceRules(c?.sourceRules)?.edition || "2024";
}
function fightSpellCatalog(ed, rules) {
  spLoad();
  return (SP.data[ed] || []).filter(s => !s.pend && !s.ref && !s.referenceOnly && sourceAllowed(rules, s.src, s.hb));
}
function fightSpellsAll(ed, rules) {
  return [...new Set(fightSpellCatalog(ed, rules).map(s => s.n))].sort();
}
function fightCasterSpells(c, e, key) {
  const w = fightWho(c, e, key); if (!w) return [];
  if (w.t === "pc") return w.pc ? (w.pc.prepared || []).map(p => p.n).filter(Boolean) : [];
  const f = fightMonster(w.m, c); if (!f || monsterReferenceOnly(f.mon) || /reference only — incomplete or unapproved rules/i.test(f.text||"")) return []; const t = fightMonText(f).toLowerCase();
  return fightSpellsAll(fightCasterEdition(c, w), normalizeSourceRules(c?.sourceRules)).filter(n => {
    const i = t.indexOf(n.toLowerCase());
    if (i < 0) return false;
    // A spell name must be a whole phrase, not a substring of another word.
    const phrase = n.toLowerCase();
    let start = i;
    while (start >= 0) {
      if (!/[a-z0-9]/.test(t[start - 1] || "") && !/[a-z0-9]/.test(t[start + phrase.length] || "")) return true;
      start = t.indexOf(phrase, start + 1);
    }
    return false;
  });
}
/* QA 2026-12-19: spells whose text names conditions that aren't what they cause (Heroism's immunity, Haste's lethargy…). cond "" = no condition of its own */
const FIGHT_SPELL_CONDS = {
  "sleep": { cond: "unconscious", ab: "", ends: "removed" }, "heroism": { cond: "" }, "faerie fire": { cond: "" }, "protection from evil and good": { cond: "" },
  "calm emotions": { cond: "" }, "haste": { cond: "" }, "bless": { cond: "" }, "bane": { cond: "" }, "hold person": { cond: "paralyzed", ab: "wis", ends: "saveEnd" },
  "hold monster": { cond: "paralyzed", ab: "wis", ends: "saveEnd" }, "tasha's hideous laughter": { cond: "incapacitated", ab: "wis", ends: "saveEnd" }
};
function fightSpellInfo(name, ed, rules) {
  name = String(name || "").trim().toLowerCase(); if (!name) return null;
  const matches = fightSpellCatalog(ed, rules).filter(x => x.n.toLowerCase() === name);
  const s = matches.length === 1 ? matches[0] : null;
  if (!s) return null;
  const text = String(s.d || ""), sv = String(s.sv || "").toLowerCase();
  const abName = /(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw/i.exec(text);
  const ab = FIGHT_ABS.some(([k]) => k === sv) ? sv : abName ? abName[1].slice(0, 3).toLowerCase() : "";
  /* a condition the spell inflicts: not one it is immune to, ends, removes or can't benefit from (QA, 2026-12-19) */
  const inflicts = k => { const re = new RegExp(`\\b${k}\\b`, "ig"); let m; while ((m = re.exec(text))) { const before = text.slice(Math.max(0, m.index - 40), m.index); if (!/immun|\bend|remov|no longer|can't be|cannot be|benefit|\bnot\b/i.test(before)) return true; } return false; };
  const cond = (CONDS.find(([k]) => inflicts(k)) || [""])[0];
  const ends = /end of each of its turns/i.test(text) ? "saveEnd" : /start of each of its turns/i.test(text) ? "saveStart" : cond ? "removed" : "removed";
  const du = String(s.du || "").toLowerCase(), n = parseInt(du.replace(/[^0-9]/g, "")) || 1;
  const rounds = /minute/.test(du) ? n * 10 : /round/.test(du) ? n : /hour/.test(du) ? n * 600 : 0;
  const fix = FIGHT_SPELL_CONDS[s.n.toLowerCase().replace(/’/g, "'")];
  if (fix) return { n: s.n, ab: "ab" in fix ? fix.ab : ab, cond: fix.cond, noCond: !fix.cond, ends: fix.ends || (fix.cond ? ends : "removed"), conc: !!s.co, rounds };
  return { n: s.n, ab, cond, ends, conc: !!s.co, rounds };
}

/* ---- the window ---- */
function fightChip(e, w, cd) {
  const why = [cd.save && cd.save.ab ? `${cd.save.ab.toUpperCase()} ${cd.save.dc || ""}`.trim() : "", cd.ends === "rounds" && cd.untilRound ? `until round ${cd.untilRound}` : cd.ends === "endNext" ? "ends end of its next turn" : cd.ends === "startNext" ? "ends start of its next turn" : "", cd.src && cd.src.spell ? cd.src.spell : "", cd.src && cd.src.name ? cd.src.name : ""].filter(Boolean).join(" · ");
  return `<span class="fight-chip" title="${esc(why)}">${esc(fightCondLabel(cd.k))}${why ? ` <small>${esc(why)}</small>` : ""}<button type="button" class="fight-x" data-frm="${esc(cd.id)}" data-fwho="${esc(w.key)}" aria-label="Remove ${esc(fightCondLabel(cd.k))} from ${esc(w.name)}">✕</button></span>`;
}
function fightCharacterHP(pc) {
  const max = +pc.hp || 0, current = pc.hpCur;
  return current == null || current === "" || !Number.isFinite(+current) ? max : +current;
}
function fightRowHTML(c, e, w, turnKey) {
  const conds = fightCondList(e, w);
  let hp, max, ac, extra = "", conc = null;
  if (w.t === "foe") { hp = w.m.hp; max = w.m.max; ac = w.m.ac; conc = w.m.conc && w.m.conc.spell; if(w.m.summoned?.companion)extra='<span class="fight-chip">Class companion</span>';else if(w.m.summoned)extra='<span class="fight-chip">Summoned ally</span>';else if(w.m.fungal)extra='<span class="fight-chip">Fungal Infestation ally</span>';else if(w.m.npc)extra=`<button type="button" class="fight-chip" data-fnpc="${esc(w.m.npc)}" title="Open this NPC">NPC ↗</button>`;
    if(!w.m.summoned&&!w.m.fungal&&!(e.bossKit?.config?.owner===w.m.id)){
      const lr=fightLegendaryResistance(c,e,w); if(lr)extra+=`<button type="button" class="fight-chip" data-ea="legres" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" title="Spend one Legendary Resistance">Legendary Resistance ${lr.left}/${lr.max} −</button>`;
      const la=fightLegendaryActionMax(c,w.m); if(la)extra+=`<button type="button" class="fight-chip" data-ea="legact" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" title="Use one legendary action. They come back at the start of this creature's turn.">Legendary actions ${w.m.legLeft??la}/${la} −</button>`;
    }
    if (hp <= 0 && max && !w.m.summoned && !w.m.fungal) extra += w.m.looted ? `<span class="fight-chip" title="Its Loot entry is on the Loot tab">💰 In Loot</span>` : `<button type="button" class="fight-chip" data-ea="foeloot" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" title="Add a Loot entry for what this foe carried (to the campaign's Loot tab)">💰 Add its loot</button>`; }
  else if (w.pc) { max = +w.pc.hp || 0; hp = fightCharacterHP(w.pc); ac = w.pc.ac; conc = w.pc.conc && w.pc.conc.spell; const D = w.pc.death || {}; if (hp === 0) extra = `<span class="fight-chip down">${D.dead ? "Dead" : D.stable ? "Stable" : `Dying ${+D.s || 0}✓ ${+D.f || 0}✗`}</span>`; }
  const pct = max ? Math.max(0, Math.min(100, Math.round(hp / max * 100))) : 0;
  const quick = `<select data-fqk="${esc(w.key)}" aria-label="Add a condition to ${esc(w.name)}"><option value="">+ Condition</option>${fightConds().map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>`;
  const dmg = w.t === "foe" ? `<select class="fight-dtype" data-fdamage-type="${esc(w.m.id)}" aria-label="Damage type for ${esc(w.name)}"><option value="">Final (manual)</option>${FIGHT_DAMAGE_TYPES.map(type=>`<option value="${type}">${cap1(type)}</option>`).join("")}</select><div class="fight-dmg"><input type="number" min="0" data-amt="${esc(w.m.id)}" placeholder="0" aria-label="Amount for ${esc(w.name)}"><button class="btn sm danger" type="button" data-ea="dmg" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" title="Damage">−</button><button class="btn sm" type="button" data-ea="heal" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" title="Heal">+</button></div>`
    : w.pc ? `<select class="fight-dtype" data-fpcdamage-type="${esc(w.pc.id)}" aria-label="Damage type for ${esc(w.name)}"><option value="">Final (manual)</option>${FIGHT_DAMAGE_TYPES.map(type=>`<option value="${type}">${cap1(type)}</option>`).join("")}</select><div class="fight-dmg"><input type="number" min="0" data-pgamt="${esc(w.pc.id)}" placeholder="0" aria-label="Amount for ${esc(w.name)}"><button class="btn sm danger" type="button" data-pg="damage" data-pc="${esc(w.pc.id)}" title="Damage">−</button><button class="btn sm" type="button" data-pg="heal" data-pc="${esc(w.pc.id)}" title="Heal">+</button></div>` : "";
  return `<div class="fight-row ${w.t} ${w.t === "foe" && w.m.hidden ? "foe-hidden" : ""} ${turnKey === w.key ? "cur" : ""} ${FIGHT.sel === w.key ? "sel" : ""} ${hp <= 0 && max ? "down" : ""}" data-fkey="${esc(w.key)}">
    <div class="fight-init">${w.init === null ? "–" : w.init}</div>
    <div class="fight-main"><button type="button" class="fight-name" data-fsel="${esc(w.key)}" aria-controls="fightDetails" aria-pressed="${FIGHT.sel === w.key}">${esc(w.name)}</button>
      ${max ? `<div class="hpbar"><span style="width:${pct}%"></span></div>` : ""}
      <div class="fight-chips">${extra}${w.t === "foe" && w.m.hidden ? `<span class="fight-chip foe-hid-tag">🙈 Hidden from players</span>` : ""}${conc ? `<span class="fight-chip conc">◎ ${esc(conc)}</span>` : ""}${conds.map(cd => fightChip(e, w, cd)).join("")}${w.t === "foe" && w.m.cond ? `<span class="fight-chip note">${esc(w.m.cond)}<button type="button" class="fight-x" data-frm="note" data-fwho="${esc(w.key)}" aria-label="Clear the note">✕</button></span>` : ""}${quick}</div></div>
    <div class="fight-side">${w.t === "foe" && !w.m.summoned && !w.m.fungal ? foeHideBtn(e, w.m) : ""}${w.t === "foe" && w.m.hidden && !w.m.summoned && !w.m.fungal ? `<button class="icon-btn" type="button" data-ea="revealOnTurn" data-eid="${esc(e.id)}" data-mid="${esc(w.m.id)}" aria-pressed="${!!w.m.revealOnTurn}" title="${w.m.revealOnTurn ? "Will be revealed when its turn comes. Click to cancel." : "Reveal it automatically when its turn comes"}">⏱${w.m.revealOnTurn ? " ✓" : ""}</button>` : ""}${ac !== undefined ? `AC ${esc(ac)}` : ""}${max ? ` · ${hp}/${max} HP` : w.t === "pc" ? "no saved sheet" : ""}${dmg}</div></div>`;
}
function fightCharacterHTML(pc) {
  const signed = value => value != null && value !== "" && Number.isFinite(+value) ? sgn(+value) : "—";
  const canChange = fightCanChangePC(pc), hp = fightCharacterHP(pc), death = pc.death || { s: 0, f: 0 };
  const stats = [
    ["AC", pc.ac ?? "—"],
    ["HP", `${hp}/${+pc.hp || 0}`],
    ["Speed", pc.speed == null || pc.speed === "" ? "—" : `${pc.speed} ft`],
    ["Initiative", signed(pc.init)],
    ["Passive Perception", pc.passive ?? "—"]
  ];
  const spells = sheetPreparedSpells(pc).filter(p => p.n).sort((a, b) => (+a.l || 0) - (+b.l || 0));
  const casting = pc.spell ? [pc.spell, ...(pc.spell.others || [])] : [];
  const attacks = (pc.attacks || []).filter(a => a?.name);
  return `<div class="statblock fight-character">
    <div class="fight-character-top">
      <p class="sb-sub">${esc([raceLabel(pc), classLine(pc), pc.subclass, `${edOf(pc)} rules`].filter(Boolean).join(" · "))}</p>
      <button type="button" class="btn sm" data-fsheet>Open full character sheet</button>
    </div>
    <div class="fight-stats">${stats.map(([label, value]) => label === "HP" ? `<span><b>${label}</b> ${esc(value)}${+pc.hpTemp > 0 ? ` (+${+pc.hpTemp} temp)` : ""}${canChange ? ` · Temp <input class="fight-hp-temp" type="number" min="0" step="1" value="${Math.max(0, Math.trunc(+pc.hpTemp || 0))}" data-fight-hp-temp="${esc(pc.id)}" aria-label="${esc(pc.name)} temporary hit points">` : ""}</span>` : `<span><b>${label}</b> ${esc(value)}</span>`).join("")}</div>
    ${hp === 0 && !death.dead && pc.samuraiDeathTurn !== "pending" ? `<div class="fight-death-adjust" role="group" aria-label="Manually adjust ${esc(pc.name)} death saves"><span>Death saves ${+death.s || 0} successes · ${+death.f || 0} failures</span><button type="button" class="btn sm" data-fight-death-adjust="s" data-pc="${esc(pc.id)}" ${canChange && +death.s < 3 ? "" : "disabled"}>Add success</button><button type="button" class="btn sm" data-fight-death-adjust="f" data-pc="${esc(pc.id)}" ${canChange && +death.f < 3 ? "" : "disabled"}>Add failure</button></div>` : ""}
    ${pc.conc?.spell ? `<p>◎ Concentrating on <b>${esc(pc.conc.spell)}</b></p>` : ""}
    <div class="abil">${FIGHT_ABS.map(([key, label]) => `<div class="ab"><div class="n">${label}</div><div class="m">${signed(pc.mods?.[key])}</div><div class="s">${esc(pc.scores?.[key] ?? "—")}</div><div class="sv">Save ${signed(pcSaveBonus(pc, key))}</div></div>`).join("")}</div>
    ${defHTML(pc)}
    ${attacks.length ? `<h4 class="sb-h">Attacks</h4>${attacks.map((a,i) => `<p>${atkLine(a)}${canChange&&!a.save?` <button type="button" class="btn sm" data-fight-crit="${i}" title="Confirm this hit was critical; roll doubled critical damage">Crit dmg</button>`:""}</p>`).join("")}` : ""}
    ${casting.length || spells.length ? `<h4 class="sb-h">Spells</h4>
      ${casting.map(s => `<p>${casting.length > 1 ? `<b>${esc(s.cls || pc.cls)}</b> · ` : ""}Spell save DC <b>${esc(s.dc)}</b> · Spell attack <b>${signed(s.atk)}</b></p>`).join("")}
      ${spells.length ? `<p>${spells.map(p => esc(p.n)).join(", ")}</p>` : ""}` : ""}
    ${pc.feats?.length || pc.traits?.length ? `<details class="fight-features"><summary class="sb-h">Features &amp; traits</summary>${featuresListHTML(pc, false)}</details>` : ""}
  </div>`;
}
function fightNowHTML(c, e, w) {
  if (!w) return `<p class="muted">Pick someone in the turn order.</p>`;
  let body = "";
  if (w.t === "foe") {
    const f = fightMonster(w.m, c);
    if(w.m.summoned?.companion){
      const link=encounterCompanionState(w.m,c),s=link?.stats;
      const btn=(op,label)=>`<button type="button" class="btn sm" data-ea="companionFightRoll" data-companion-roll="${esc(op)}" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">${esc(label)}</button>`;
      body=s?`<p>Class companion of ${esc(link.pc.name)} · AC ${s.ac} · HP ${s.current}/${s.hp} · ${esc(s.speed)}. ${w.m.summoned.duringOwner?"Acts on the owner’s turn.":"Acts immediately after the owner."} HP is linked to its character sheet.</p><p>${esc(s.scores.join(" / "))} (STR / DEX / CON / INT / WIS / CHA)</p><p>${s.notes.filter(Boolean).map(esc).join("<br>")}</p>${link.key==="beast14"&&!legacyCompanionAttackContract(link)?s.attackOptions.map((a,i)=>btn("attack:"+i,a.name+" attack")+btn("damage:"+i,a.name+" damage")).join(""):companionActionsHTML(w.m,e,c)}<p class="hint">Confirm commands, targets, damage types and riders manually. Use the owner’s sheet for special abilities and recovery.</p>`:"<p>Companion unavailable.</p>";
      body+=`<button type="button" class="btn sm" data-ea="summonEnd" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">Unlink companion</button>`;
    }else if(w.m.summoned?.creature){
      const s=w.m.summoned, owner=(c.party||[]).find(p=>p.id===s.ownerId);
      body=`<p>${esc(s.spell)} · summoned by ${esc(owner?.name||"its owner")} · ${esc(s.edition)} rules. ${s.ownInit?"Rolls its own initiative.":s.duringOwner?"Acts on its owner’s turn.":"Acts after its owner."} An ally: no XP. Its owner commands it; resolve that by the spell.</p>`
        +`<button type="button" class="btn sm" data-ea="summonEnd" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">Dismiss</button>`;
    }else if(w.m.summoned){
      const s=w.m.summoned, stats=s.stats;
      const rollBtn=(kind,label)=>`<button type="button" class="btn sm" data-ea="summonRoll" data-summon-roll="${kind}" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">${label}</button>`;
      body=`<p>${esc(s.spell)} · ${esc(s.edition)} rules · slot ${esc(s.slot)} · AC ${esc(w.m.ac)} · HP ${esc(w.m.hp)}/${esc(w.m.max)}. Acts after its owner. Resolve the complete spell stat block and conditional effects manually.</p>${summonDragonIdentity(w.m)?summonDragonActionsHTML(w.m,e,c):stats?`<p>Multiattack: ${esc(stats.attacks)} · Spell attack ${stats.attackBonus==null?"—":sgn(stats.attackBonus)} · Save DC ${stats.dc??"—"}</p>${stats.attackBonus!=null?rollBtn("attack","Roll spell attack"):""}${stats.rendDamage?rollBtn("rend","Roll Rend damage"):""}${stats.breathDamage?rollBtn("breath","Roll Breath damage"):""}<p class="hint">Rolls only. Confirm action availability, targets, damage type, saves and effects manually.</p>`:""}<button type="button" class="btn sm" data-ea="summonEnd" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">End summon</button>`;
    }else if(w.m.fungal){
      const button=(action,label)=>`<button type="button" class="btn sm" data-ea="${action}" data-eid="${esc(e.id)}" data-mid="${esc(w.id)}">${label}</button>`;
      body=`<p>Follows its owner’s turn. It obeys mental commands and can only take the Attack action to make one melee attack. If eligible, resolve Undead Fortitude and adjust HP after the save.</p>
        ${w.m.hp>0?button("fungalSlam","Roll Slam")+button("fungalDamage","Roll damage"):""}`;
    }
    const edNote = fightEditionNote(c, w.m); if (edNote) body += `<p class="hint">${esc(edNote)}</p>`;
    body += foeTurnHTML(c, e, w); /* C6.2: action, bonus action, reaction and limited powers */
    if (f?.mon) body += bsSbHTML(f.mon, f.ed === "custom" ? normalizeSourceRules(c.sourceRules)?.edition || "2024" : f.ed) + bookLine(f.mon, "monster"); /* its book and page, as in the Monster Manual (QA 2026-12-17) */
    else if (f?.text) body += `<div class="statblock"><p>${esc(f.text).replace(/\n/g, "<br>")}</p></div>`;
    else if(!allyStatic(w.m))body += `<p class="muted">No stat block found for ${esc(w.m.stat || w.name)}.</p>`;
  }
  else if (w.pc) body = pcTurnHTML(c, e, w) + fightCharacterHTML(w.pc); /* C8.3 */
  else body = `<p class="muted">${esc(w.name)} has no saved character sheet.</p>`;
  const casters = fightAll(c, e);
  return `<h3 tabindex="-1">${esc(w.name)}</h3>${body}
    ${w.t==="foe"||w.pc?`<div class="fight-add"><h3>Mixed damage (one hit)</h3><label>Damage components<input id="fightMixedDamage" type="text" maxlength="300" placeholder="12 slashing + 6 fire" autocomplete="off"></label><label>Damage source<select id="fightDamageContext"><option value="other">Other / unconfirmed</option><option value="attack">Confirmed attack hit (magic not known)</option><option value="nonmagicalAttack">Confirmed nonmagical weapon attack hit</option><option value="magicalAttack">Confirmed magical attack hit</option><option value="spell">A spell (not a weapon attack)</option></select></label><label>Weapon made of<select id="fightMaterial"><option value="">Ordinary</option><option value="silvered">Silvered</option><option value="adamantine">Adamantine</option><option value="cold iron">Cold iron</option></select></label><label>Confirmed resistance bypass<select id="fightBypassType"><option value="">None</option>${FIGHT_DAMAGE_TYPES.map(type=>`<option value="${type}">${cap1(type)}</option>`).join("")}</select></label><p class="hint">One amount and type per component. Confirm the damage source for Heavy Armor Master. Select a bypass only when an applicable feature (such as Elemental Adept or Poisoner) ignores resistance; immunity still applies. Pick the damage source and the weapon's metal so defenses like “from nonmagical attacks not made with silvered weapons” are worked out; other conditional defenses or uncertain ward interactions require manual resolution.</p><button class="btn sm danger" type="button" data-fmix="${esc(w.key)}">Apply mixed damage</button></div>`:""}
    <div class="fight-add"><h3>Add a condition to ${esc(w.name)}</h3>
      <div class="fight-form">
        <label>Condition<select id="fcCond">${fightConds().map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        ${w.pc&&(speciesMagicalSleepProtection(w.pc)||speciesExhaustionProtection(w.pc))?`<label>Condition cause<select id="fcCause">${[...(speciesExhaustionProtection(w.pc)?WARFORGED_EXHAUSTION_CAUSES:WARFORGED_UNCONSCIOUS_CAUSES.slice(0,1)),...WARFORGED_UNCONSCIOUS_CAUSES.slice(1)].map(([key,label])=>`<option value="${key}">${key==="other"?"Other / unspecified":esc(label)}</option>`).join("")}</select></label>`:""}
        <label>Caster<select id="fcCaster"><option value="">Other / none</option>${casters.map(x => `<option value="${esc(x.key)}">${esc(x.name)}</option>`).join("")}</select></label>
        <label>Spell<input type="text" id="fcSpell" list="fcSpellList" placeholder="e.g. Hold Person" autocomplete="off"></label>
        <label>Ends<select id="fcEnds">${FIGHT_ENDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        <label>Rounds<input type="number" id="fcRounds" min="1" value="10"></label>
        <label>Save<select id="fcAb"><option value="">—</option>${FIGHT_ABS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        <label>DC<input type="number" id="fcDC" min="1" max="40" placeholder="—"></label>
        <label class="chk-inline"><input type="checkbox" id="fcConc"> Concentration</label>
      </div><datalist id="fcSpellList"></datalist>
      <p class="hint" id="fcHint"></p>
      <button class="btn primary" type="button" id="fcAdd">Add</button></div>`;
}
function fightRender({ keepAmounts = false } = {}) {
  if (FIGHT.sheet) return;
  let box = $("#fightWin");
  const c = curCamp(), e = c && FIGHT.eid && findEnc(c, FIGHT.eid);
  if (!e) { fightClose(); return; }
  fightSync(c, e);
  /* over any tab (the Dungeon Map's Run this fight opens it there), so it handles the encounter's buttons and fields itself */
  if (!box) {
    box = document.createElement("div"); box.id = "fightWin"; box.className = "fight-win"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Fight");
    box.addEventListener("click", encClick); box.addEventListener("input", ev => onEncField(ev, false)); box.addEventListener("change", ev => onEncField(ev, true));
  }
  if (box.parentNode !== document.body) document.body.append(box);
  box.hidden = false;
  document.documentElement.classList.toggle("fight-open", !FIGHT.minimized);
  box.classList.toggle("fight-minimized", FIGHT.minimized);
  fightDockUpdate();
  box.setAttribute("role", FIGHT.minimized || fightDocked() ? "region" : "dialog");
  if (FIGHT.minimized || fightDocked()) box.removeAttribute("aria-modal"); else box.setAttribute("aria-modal", "true"); /* Tab stays inside a full-screen fight (modalTrap, 01-core.js) */
  keepAmounts ||= FIGHT.minimized;
  const all = fightAll(c, e), turnKey = fightTurnKey(c, e);
  if (!all.some(w => w.key === FIGHT.sel)) FIGHT.sel = (all.find(w => w.key === turnKey) || all[0])?.key || null;
  const rolled = e.enemies.some(m => m.init !== "" && m.init !== null);
  /* QA 2026-12-17: once foes have rolled, a hero with no initiative still gets a box, or they'd never get a turn */
  const pcBlank = p => { const v = (e.pcInit || {})[p.id]; return v === undefined || v === null || v === ""; };
  const initParty = (c.party || []).slice(); /* QA 2026-12-19: every hero's box stays, so a mistyped initiative can be fixed */
  const notes = typeof e.notes === "string" ? e.notes.trim() : "";
  const prompts = e.prompts || [], p0 = prompts[0], saveSpec=p0&&fightSaveSpec(c,e,p0);
  const lr=p0&&["save","conc"].includes(p0.type)?fightLegendaryResistance(c,e,fightWho(c,e,p0.who)):null;
  const lucky=saveSpec&&fightSaveResource(saveSpec,p0,"lucky"),lucky14=saveSpec&&fightSaveResource(saveSpec,p0,"lucky14"),indom=saveSpec&&fightSaveResource(saveSpec,p0,"indom");
  const conc = Object.values(e.casts || {}), sheetConc = fightSheetConcentration(c, e);
  const keepSel = FIGHT.formFor === FIGHT.sel, keep = keepSel ? Object.fromEntries(["fcCond", "fcEnds", "fcCaster", "fcSpell", "fcRounds", "fcAb", "fcDC", "fcCause", "fightMixedDamage", "fightDamageContext", "fightBypassType"].map(id => [id, $("#" + id)?.value])) : {}, keepConc = keepSel && $("#fcConc")?.checked;
  const detailsScroll = keepSel ? $("#fightDetails")?.scrollTop : 0;
  const featuresOpen = keepSel && $("#fightDetails .fight-features")?.open;
  const amountKey = input => input.dataset.amt ? "foe:" + input.dataset.amt : "pc:" + input.dataset.pgamt;
  const amountSelector = "input[data-amt], input[data-pgamt]";
  const amounts = keepAmounts ? new Map($$(amountSelector, box).map(input => [amountKey(input), input.value])) : null;
  const damageTypeKey=input=>input.dataset.fdamageType!==undefined?"foe:"+input.dataset.fdamageType:"pc:"+input.dataset.fpcdamageType;
  const damageTypeSelector="select[data-fdamage-type], select[data-fpcdamage-type]";
  const damageTypes = keepAmounts ? new Map($$(damageTypeSelector,box).map(input=>[damageTypeKey(input),input.value])) : null;
  const slim = rolled && matchMedia("(max-width:600px)").matches && FIGHT.slim !== false; /* phones: the controls start folded so the header isn't a third of the screen (QA 2026-12-19) */
  box.innerHTML = `<div class="fight-top${slim ? " fight-top-slim" : ""}">
      <div class="ru-fight-title"><span class="ru-encounter-icon" aria-hidden="true"></span><div><span class="ru-fight-eyebrow">Encounters</span><h2>${esc(e.name)}</h2></div></div>
      <div class="ru-fight-turn"><span class="ru-fight-round">${e.round ? `Round <b>${e.round}</b>` : "Not started"}</span>
        <button class="btn sm" type="button" data-ea="prev" data-eid="${esc(e.id)}" ${e.round ? "" : "disabled"} title="Go back one turn">◀ Previous turn</button>
        <button class="btn sm primary" type="button" data-ea="next" data-eid="${esc(e.id)}" ${encOrder(c, e).length ? "" : "disabled"}>Next turn ▶</button><button class="btn sm fight-top-toggle" type="button" data-ftop="toggle" aria-expanded="${slim ? "false" : "true"}">${slim ? "Controls ▾" : "Controls ▴"}</button></div>
      <button class="btn sm ru-fight-resume" type="button" data-fmin="resume">Resume fight</button>
      <div class="ru-fight-utility" role="group" aria-label="Encounter controls">
        ${foeHideBarHTML(e, c)}
        ${rolled ? "" : `<button class="btn sm primary" type="button" data-ea="roll" data-eid="${esc(e.id)}">🎲 Roll enemy initiative</button>`}
        <button class="btn sm" type="button" data-farea="open">💥 Area effect</button>
        <button class="btn sm" type="button" data-ea="tv" data-eid="${esc(e.id)}">${(HOST.enc?.eid === e.id || ruDisplayIs("fight","eid",e.id)) ? "📺 Off TV" : "📺 Show on TV"}</button>
        <label class="chk-inline" title="One initiative roll for each kind of monster, so all the goblins act together"><input type="checkbox" data-ef="groupInit" data-eid="${esc(e.id)}" ${e.groupInit ? "checked" : ""}> Group by monster</label>
        ${fxToggleHTML("chk-inline")}
        ${window.Portal?.linkedTrackerId?.() === c.id ? `<button class="btn sm" type="button" data-ea="players" data-eid="${esc(e.id)}" title="Show the turn order on your players' phones. Monsters show as Bloodied or Down, never their HP.">${playersFight(c.id, e.id) ? "📱 Off players' phones" : "📱 Show players"}</button>` : ""}
        <button class="btn sm primary" type="button" data-ea="complete" data-eid="${esc(e.id)}" title="Finish the fight: mark it Done and offer to award its XP">✔ Complete combat</button>
        ${combatUndoAvailable(e) ? `<button class="btn sm" type="button" data-ea="undo" data-eid="${esc(e.id)}">↶ Undo</button>` : ""}
        <button class="btn sm" type="button" data-ru-fight-display>Separate player turn order</button>
        <button class="btn sm" type="button" data-ru-fight-console>Pop out fight</button>
        <button class="btn sm" type="button" data-fmin="minimize" title="Return to the map or encounter without closing the fight">Minimize</button>
        <button class="btn sm" type="button" data-fclose="1">✕ Close</button>
      </div></div>
    ${initParty.length ? `<div class="pc-init"><span class="muted">Heroes' initiative${rolled && (c.party || []).some(pcBlank) ? " (some missing)" : ""}:</span>${initParty.map(p => `<label>${esc(p.name || "Hero")} <input type="number" data-ef="pcinit" data-eid="${esc(e.id)}" data-pid="${esc(p.id)}" value="${esc((e.pcInit || {})[p.id] ?? "")}"></label>`).join("")}</div>` : ""}
    ${p0 ? `<div class="fight-rem" role="status">⏳ <span>${esc(p0.text)}</span>${prompts.length > 1 ? `<span class="muted">(+${prompts.length - 1} more)</span>` : ""}<span class="sp"></span>
      ${saveSpec?`<select id="fightSaveMode" aria-label="Additional saving throw advantage or disadvantage"><option value="normal">No additional modifier</option><option value="adv">Advantage</option><option value="dis">Disadvantage</option></select><button class="btn sm" type="button" data-froll="${esc(p0.id)}" ${p0.saveRoll?"disabled":""}>Roll save</button>${lucky?`<button class="btn sm" type="button" data-fresource="lucky" data-fpid="${esc(p0.id)}">Roll with Lucky (${resLeft(saveSpec.w.pc,lucky)} left)</button>`:""}${lucky14?`<button class="btn sm" type="button" data-fresource="lucky14" data-fpid="${esc(p0.id)}">Lucky: roll another d20 (${resLeft(saveSpec.w.pc,lucky14)} left)</button>`:""}${indom?`<button class="btn sm" type="button" data-fresource="indom" data-fpid="${esc(p0.id)}">Indomitable reroll (${resLeft(saveSpec.w.pc,indom)} left)</button>`:""}<span data-froll-result role="status">${p0.saveRoll?esc(p0.saveRoll.text)+". Confirm outcome.":""}</span>`:""}
${lr?`<button class="btn sm" type="button" data-fp="resist" data-fpid="${esc(p0.id)}" ${lr.left&&p0.saveRoll?.ok!==true?"":"disabled"} title="Confirm this save failed and expend one use to succeed instead">Failed → Legendary Resistance (${lr.left}/${lr.max})</button>`:""}
      <button class="btn sm fight-ok" type="button" data-fp="ok" data-fpid="${esc(p0.id)}">${p0.type === "save" ? "Saved" : "Kept"}</button><button class="btn sm danger" type="button" data-fp="fail" data-fpid="${esc(p0.id)}">${p0.type === "save" ? "Failed" : "Lost"}</button></div>` : ""}
    <div class="fight-cols">
      <div class="card fight-order"><h3>Turn order</h3>${all.map(w => fightRowHTML(c, e, w, turnKey)).join("") || `<p class="muted">No one in this fight yet.</p>`}</div>
      <div class="card fight-now" id="fightDetails">${FIGHT.area && FIGHT.area.eid === e.id ? areaHTML(c, e) : fightNowHTML(c, e, fightWho(c, e, FIGHT.sel))}</div>
      <div class="card fight-right">
        ${notes ? `<section class="ru-fight-notes" aria-labelledby="ruFightNotes"><h3 id="ruFightNotes">Encounter notes</h3><p>${esc(notes)}</p></section>` : ""}
        ${bossPanel(c,e)}<h3>Concentration</h3>${conc.length || sheetConc.length ? conc.map(x => { const by = fightWho(c, e, x.by); return `<p>◎ <b>${esc(by ? by.name : "?")}</b>: ${esc(x.spell)}</p>`; }).join("") + sheetConc.map(w => `<p>◎ <b>${esc(w.name)}</b>: ${esc(w.pc.conc.spell)} <span class="muted">(cast from the sheet)</span></p>`).join("") : `<p class="muted">No one is concentrating.</p>`}
        <h3>Log</h3>${combatHistory(e).length ? `<ol class="plain fight-log">${combatHistory(e).slice(0, 12).map(r => `<li>${esc(r.label)}${r.undone ? ' <span class="muted">· undone</span>' : ""}</li>`).join("")}</ol>` : `<p class="muted">Nothing yet.</p>`}</div>
    </div>`;
  /* what was typed in Add a condition survives a redraw (damage, a sync), for the same creature */
  for (const [id, v] of Object.entries(keep)) if (v !== undefined && $("#" + id)) $("#" + id).value = v;
  if (keepConc && $("#fcConc")) $("#fcConc").checked = true;
  FIGHT.formFor = FIGHT.sel;
  fightFormUpdate(c, e);
  if (featuresOpen && $("#fightDetails .fight-features")) $("#fightDetails .fight-features").open = true;
  if (detailsScroll) $("#fightDetails").scrollTop = detailsScroll;
  if (amounts) for (const input of $$(amountSelector, box)) input.value = amounts.get(amountKey(input)) ?? "";
  if(damageTypes)for(const input of $$(damageTypeSelector,box))input.value=damageTypes.get(damageTypeKey(input))??"";
  fxFightRows(e, box, all, turnKey); /* 13c1-fx.js: hit, heal, drop and new-turn animations, after the drawing */
}
function fightFormUpdate(c, e) {
  const caster = $("#fcCaster")?.value || "", dl = $("#fcSpellList"); if (!dl) return;
  const mine = caster ? fightCasterSpells(c, e, caster) : [];
  const ed = fightCasterEdition(c, caster ? fightWho(c, e, caster) : null);
  const all = fightSpellsAll(ed, normalizeSourceRules(c?.sourceRules));
  dl.innerHTML = [...mine, ...all.filter(n => !mine.includes(n))].slice(0, 2000).map(n => `<option value="${esc(n)}">`).join("");
  $("#fcRounds").closest("label").hidden = $("#fcEnds").value !== "rounds";
}
function fightOpen(eid) {
  if (FIGHT.sheet) fightClose();
  if (FIGHT.eid === eid && FIGHT.minimized) { fightMinimize(false); return; }
  FIGHT.eid = eid; FIGHT.sel = null; FIGHT.formFor = null; FIGHT.minimized = false;
  fightRemember();
  fightRender();
  /* Next turn is disabled before initiative is rolled, and a disabled button can't take focus (QA 2026-12-17) */
  const first = [...document.querySelectorAll("#fightWin [data-ea='next'], #fightWin [data-ea='roll'], #fightWin button, #fightWin input, #fightWin select")].find(b => !b.disabled && b.getClientRects().length);
  first?.focus({ preventScroll: true });
  const c = curCamp(), e = c && findEnc(c, eid);
  if (!extraMonstersReady && e?.enemies.some(m => {
    if(allyStatic(m))return false;
    const f = fightMonster(m, c);
    return !f || (!f.mon && f.ed !== "custom");
  })) {
    const cid = c.id;
    dmLoadExtraMonsters().then(ok => {
      if (ok && FIGHT.eid === eid && curCamp()?.id === cid && !FIGHT.sheet) fightRender({ keepAmounts: true });
    });
  }
}
/* C6.4: in a 2024 campaign, say when a foe's stat block comes from the 2014 rules (no free 2024 version, or an older
   encounter made before the 2024 name was used) */
function fightEditionNote(c, m) {
  if (!m || m.summoned || m.statEdition || campaignEdition(c) !== "2024") return ""; /* not when the DM chose 2014 stats */
  const f = fightMonster(m, c); if (f?.ed !== "2014") return "";
  const alt = renamed2024(m.stat);
  return alt ? `These are the 2014 rules' stats. The 2024 version is called ${alt}: add it from the Monster Manual to use it.`
    : `These are the 2014 rules' stats: the free 2024 rules have no ${m.stat}.`;
}
/* beside the map (2026-12-17): while the Dungeon Map's Run screen is open on a wide screen, the fight window takes the right side and the map stays usable on the left */
function fightDocked() { return !!(FIGHT.eid && !FIGHT.minimized && !FIGHT.sheet && document.getElementById("view-map")?.classList.contains("map-run") && location.hash === "#map" && innerWidth >= 1100); }
function fightDockUpdate() { document.documentElement.classList.toggle("fight-docked", fightDocked()); }
function fightDockSync() { if (!FIGHT.eid) return; const was = document.documentElement.classList.contains("fight-docked"); fightDockUpdate(); if (was !== document.documentElement.classList.contains("fight-docked")) fightRender({ keepAmounts: true }); }
window.addEventListener("hashchange", fightDockSync);
window.addEventListener("resize", fightDockSync);
function fightMinimize(minimized) {
  FIGHT.minimized = minimized;
  fightRender({ keepAmounts: true });
  $(minimized ? "#fightWin [data-fmin=resume]" : "#fightWin [data-fmin=minimize]")?.focus({ preventScroll: true });
}
/* QA 2026-12-19: the open fight comes back after a reload (this tab only) */
function fightRemember() { try { const c = curCamp(); if (FIGHT.eid && c) sessionStorage.setItem("dmforge.fightOpen.v1", JSON.stringify({ cid: c.id, eid: FIGHT.eid })); else sessionStorage.removeItem("dmforge.fightOpen.v1"); } catch (_) {} }
function fightRestore(tries = 0) {
  let r = null; try { r = JSON.parse(sessionStorage.getItem("dmforge.fightOpen.v1") || "null"); } catch (_) {}
  if (!r || FIGHT.eid) return;
  const c = Store.get && Store.get(r.cid), e = c && findEnc(c, r.eid);
  if (e && e.status !== "Done" && curCamp()?.id === c.id) { fightOpen(r.eid); return; }
  if (tries < 20) setTimeout(() => fightRestore(tries + 1), 500); else { try { sessionStorage.removeItem("dmforge.fightOpen.v1"); } catch (_) {} }
}
window.addEventListener("load", () => setTimeout(() => fightRestore(0), 800));
function fightClose() {
  FIGHT.area = null;
  FIGHT.eid = null; FIGHT.sheet = null; FIGHT.minimized = false; fightRemember();
  $("#fightSheetReturn").hidden = true;
  $("#fightWin")?.remove();
  document.documentElement.classList.remove("fight-open", "fight-docked");
}
function fightFocusDetails() {
  const details = $("#fightDetails");
  if (matchMedia("(max-width:900px)").matches && details) {
    /* the sticky header (.fight-top) would cover the top of the panel: stop the scroll just below it (QA 2026-12-19) */
    const top = document.querySelector("#fightWin .fight-top"), h = top ? top.getBoundingClientRect().height : 0;
    details.style.scrollMarginTop = h ? Math.ceil(h) + 6 + "px" : "";
    details.scrollIntoView({ block: "start" });
  }
  details?.querySelector("h3")?.focus({ preventScroll: true });
}
function fightOpenSheet(c, pc) {
  const hash = location.hash;
  FIGHT.sheet = { cid: c.id, hash, scroll: scrollY, mapFrom: hash === "#map" && MAPMODE.m === "run" ? MAPMODE.from : null };
  $("#fightWin").hidden = true;
  delete $("#fightWin").dataset.fxSeen; /* 13c1-fx.js: coming back from the sheet doesn't replay its changes */
  document.documentElement.classList.remove("fight-open", "fight-docked");
  RC.id = pc.id; CB.on = false; forgeOpen(false);
  const back = $("#fightSheetReturn");
  back.hidden = false;
  history.replaceState(history.state, "", "#roster");
  route();
  window.scrollTo({ top: 0, behavior: "instant" });
  if (!document.body.classList.contains("phone-table")) showResult("#sheetJump");
  back.focus({ preventScroll: true });
}
function fightReturnToEncounter() {
  const sheet = FIGHT.sheet;
  if (!sheet) return;
  const c = Store.get(sheet.cid);
  if (!findEnc(c, FIGHT.eid)) { fightClose(); toast("This encounter is no longer available."); return; }
  FIGHT.sheet = null;
  $("#fightSheetReturn").hidden = true;
  activeId = c.id;
  history.replaceState(history.state, "", sheet.hash || location.pathname + location.search);
  if (sheet.mapFrom) { mapMode("run"); MAPMODE.from = sheet.mapFrom; }
  route();
  if ($("#fightWin")?.hidden) fightRender();
  window.scrollTo({ top: sheet.scroll, behavior: "instant" });
  fightFocusDetails();
}

/* ---- events: the window's own controls; the encounter's buttons (data-ea, data-ef) are handled by the Tracker ---- */
$("#fightSheetReturn").addEventListener("click", fightReturnToEncounter);
document.addEventListener("click", e => {
  const open = e.target.closest("[data-fopen]"); if (open) { fightOpen(open.dataset.fopen); return; }
  const box = e.target.closest("#fightWin"); if (!box) return;
  const c = curCamp(), en = c && findEnc(c, FIGHT.eid); if (!en) return;
  const ftop = e.target.closest("[data-ftop]");
  if (ftop) { const t = $("#fightWin .fight-top"); if (t) { const slim = t.classList.toggle("fight-top-slim"); FIGHT.slim = slim; ftop.textContent = slim ? "Controls ▾" : "Controls ▴"; ftop.setAttribute("aria-expanded", String(!slim)); } return; }
  const minimize = e.target.closest("[data-fmin]");
  if (minimize) { fightMinimize(minimize.dataset.fmin === "minimize"); return; }
  if (e.target.closest("[data-fclose]")) { fightClose(); return; }
  const npcGo = e.target.closest("[data-fnpc]"); if (npcGo) { if (typeof npcGroups === "function" && !npcGroups().some(g => g.lib === npcGo.dataset.fnpc)) { toast("That NPC has been deleted"); return; } fightClose(); worldGoNpc(npcGo.dataset.fnpc); return; }
  const sel = e.target.closest("[data-fsel]"); if (sel) { FIGHT.sel = sel.dataset.fsel; fightRender(); fightFocusDetails(); return; }
  if (e.target.closest("[data-fsheet]")) {
    const w = fightWho(c, en, FIGHT.sel);
    if (w?.pc) fightOpenSheet(c, w.pc);
    return;
  }
  const critical=e.target.closest("[data-fight-crit]");
  if(critical){
    const selected=fightWho(c,en,FIGHT.sel),pc=selected?.t==="pc"?selected.pc:null;
    const attack=pc?.attacks?.[+critical.dataset.fightCrit];
    if(!pc||!attack||attack.save||!fightCanChangePC(pc)){toast("Only the DM or this hero's player can roll for that sheet.");return;}
    const total=rollDamage(pc,`${attack.name} damage`,attack,true);
    if(total!==null){combatRecordNote(en,`${pc.name}: ${attack.name} critical damage roll · ${total} damage`);pcPersist();Store.save(c);rerenderEnc(c,en);}
    fightRender();return;
  }
  const deathAdjust=e.target.closest("[data-fight-death-adjust]");
  if(deathAdjust){
    const pc=standardPCById(deathAdjust.dataset.pc),selected=fightWho(c,en,FIGHT.sel);
    if(!pc||selected?.t!=="pc"||selected.pc?.id!==pc.id||!fightCanChangePC(pc)){toast("Only the DM or this hero's player can change that sheet.");return;}
    const before=combatSnapshot(en),concentrationBefore=combatConcentrationSnapshot(c,en,pc.id),track=deathAdjust.dataset.fightDeathAdjust;
    if(!deathSaveAdjust(pc,track))return;
    pcRecompute(pc);pcPersist();combatRecord(en,before,`${pc.name}: manually added a death-save ${track==="s"?"success":"failure"}`,concentrationBefore,c);
    Store.save(c);rerenderEnc(c,en);fightRender();renderTracker();return;
  }
  const econ=e.target.closest("[data-fecon],[data-fpower],[data-fpower-back]");
  if(econ){
    const w=fightWho(c,en,FIGHT.sel);if(!w||w.t!=="foe"||!foeEconOK(w.m))return;
    const before=combatSnapshot(en);let ok=false,label="";
    if(econ.dataset.fecon){ok=foeEconToggle(w.m,econ.dataset.fecon);label=`${w.name}: ${econ.dataset.fecon} ${foeEcon(w.m).used[econ.dataset.fecon]?"used":"ready again"}`;}
    else if(econ.dataset.fpower){ok=foePowerUse(c,en,w.m,econ.dataset.fpower);label=`${w.name} used ${econ.dataset.fpower}`;if(!ok){toast(`${econ.dataset.fpower} is used up.`);fightRender();return;}}
    else{ok=foePowerRestore(c,en,w.m,econ.dataset.fpowerBack);label=`${w.name}: restored ${econ.dataset.fpowerBack}`;}
    if(!ok)return;
    combatRecord(en,before,label);Store.save(c);rerenderEnc(c,en);fightRender();return;
  }
  const mixed=e.target.closest("[data-fmix]");
  if(mixed){
    const w=fightWho(c,en,mixed.dataset.fmix);
    if(!w||w.key!==FIGHT.sel)return;
    const input=$("#fightMixedDamage"),parts=fightParseDamageParts(input?.value);
    if(!parts){toast("Enter positive whole damage components, such as 12 slashing + 6 fire.");return;}
    const options={context:$("#fightDamageContext")?.value||"other",material:$("#fightMaterial")?.value||"",bypassType:$("#fightBypassType")?.value||""};
    if(options.bypassType&&!parts.some(p=>p.type===options.bypassType)){toast("The bypass type must match an entered damage component.");return;}
    if(w.t==="pc"){
      if(!w.pc)return;
      const plan=pcMixedDamagePlan(w.pc,parts,options);
      if(!plan){toast("Conditional defenses need DM adjudication. Pick Final (manual) as the damage type.");return;}
      input.value="";$("#fightDamageContext").value="other";$("#fightMaterial").value="";$("#fightBypassType").value="";
      toast(combatApplyPCDamage(c,en,w.pc,0,{damageParts:parts,...options}));
      fightRender();renderTracker();return;
    }
    const amount=fightMixedFoeDamage(fightCreatureDamageProfile(w.m,c),parts,options);
    if(amount===null){toast("This needs the DM: pick the damage source (and the weapon's metal) for conditional defenses, or enter the final amount with Final (manual) as the damage type.");return;}
    input.value="";$("#fightDamageContext").value="other";$("#fightMaterial").value="";$("#fightBypassType").value="";
    const before=combatSnapshot(en),concentrationBefore=combatConcentrationSnapshot(c,en,w.m.summoned?.companion?w.m.summoned.pcId:null);
    if(fightApplyFoeDamage(c,en,w.m,amount))combatRecord(en,before,w.name+" took "+amount+" mixed damage",concentrationBefore,c);
    Store.save(c);toast(w.name+" takes "+amount+" mixed damage after defenses.");rerenderEnc(c,en);fightRender();return;
  }
  const rm = e.target.closest("[data-frm]");
  if (rm) {
    const w = fightWho(c, en, rm.dataset.fwho); if (!w) return;
    const before = combatSnapshot(en);
    if (rm.dataset.frm === "note") w.m.cond = "";
    else fightRemoveCond(c, en, w, rm.dataset.frm);
    combatRecord(en, before, `Removed a condition from ${w.name}`); Store.save(c); rerenderEnc(c, en); fightRender(); return;
  }
  const rollButton=e.target.closest("[data-froll]");
  if(rollButton){
    const p=(en.prompts||[])[0];
    if(!p||p.id!==rollButton.dataset.froll||p.saveRoll){fightRender();return;}
    const chosen=$("#fightSaveMode")?.value||"normal";
    const result=fightSavePreview(fightSaveSpec(c,en,p),chosen);
    if(!result){toast("Save information is incomplete; resolve manually.");return;}
    const before=combatSnapshot(en);
    p.saveRoll={...result,chosen};
    combatRecord(en,before,"Rolled save: "+result.text);
    Store.save(c);rerenderEnc(c,en);fightRender();return;
  }
  const resourceButton=e.target.closest("[data-fresource]");
  if(resourceButton){
    const p=(en.prompts||[])[0];
    if(!p||p.id!==resourceButton.dataset.fpid){fightRender();return;}
    const spec=fightSaveSpec(c,en,p),pc=spec?.w.pc;
    if(!pc||p.type==="pcconc"&&pendingConcentrationChecks(pc)[0]?.id!==p.checkId){fightRender();return;}
    const before=combatSnapshot(en),concentrationBefore=combatConcentrationSnapshot(c,en,pc.id);
    const result=fightResourceSave(spec,p,resourceButton.dataset.fresource,$("#fightSaveMode")?.value||"normal");
    if(!result){toast("That saving throw resource is unavailable.");return;}
    p.saveRoll=result;
    pcPersist();combatRecord(en,before,pc.name+": "+result.text,concentrationBefore,c);
    Store.save(c);rerenderEnc(c,en);fightRender();return;
  }
  const fp = e.target.closest("[data-fp]");
  if (fp) {
    const p = (en.prompts || [])[0]; if (!p||p.id!==fp.dataset.fpid) {fightRender();return;}
    const before = combatSnapshot(en), resist=fp.dataset.fp==="resist", ok = fp.dataset.fp === "ok"||resist, w = fightWho(c, en, p.who);
    if(p.type==="pcconc"&&(!w?.pc||pendingConcentrationChecks(w.pc)[0]?.id!==p.checkId)){fightRender();return;}
    const concentrationBefore=combatConcentrationSnapshot(c,en);
    if(resist&&(p.saveRoll?.ok===true||!["save","conc"].includes(p.type)||!fightSpendLegendaryResistance(c,en,w))){toast("Legendary Resistance is unavailable.");return;}
    en.prompts = en.prompts.slice(1);
    if (p.type === "save" && ok && w) { const cd = fightRemoveCond(c, en, w, p.condId); if (cd) toast(`${w.name} is no longer ${fightCondLabel(cd.k)}.`); }
    if (p.type === "conc" && !ok) fightEndCast(c, en, p.castId, `${w ? w.name : "the caster"} lost concentration`);
    if(p.type==="pcconc"&&w?.pc){
      const cast=Object.entries(en.casts||{}).find(([,x])=>x.by===w.key&&x.spell===w.pc.conc?.spell);
      if(resolveConcentrationCheck(w.pc,p.checkId,ok)){
        pcPersist();
        if(!ok){if(cast)fightEndCast(c,en,cast[0],`${w.name} lost concentration`);else toast(`${w.name} stops concentrating.`);}
      }
      fightSync(c,en);
    }
    combatRecord(en, before, `${w ? w.name : "Someone"}: ${resist?"used Legendary Resistance to succeed":p.type === "save" ? (ok ? "saved" : "failed the save") : ok ? "kept concentration" : "lost concentration"}`,concentrationBefore,c);
    Store.save(c); rerenderEnc(c, en); fightRender(); return;
  }
  if (e.target.id === "fcAdd") {
    const w = fightWho(c, en, FIGHT.sel); if (!w) return;
    const k = $("#fcCond").value, ends = $("#fcEnds").value, ab = $("#fcAb").value, dc = parseInt($("#fcDC").value) || null, casterKey = $("#fcCaster").value, spell = $("#fcSpell").value.trim(), concOn = $("#fcConc").checked;
    const cause=$("#fcCause")?.value||"other",protection=w.t==="pc"&&speciesConditionProtection(w.pc,k,cause);
    if(protection){toast(protection);return;}
    if(w.t==="foe"&&allyStatic(w.m)&&encounterAllyRules(w.m,c)?.conditionImm.includes(k)){toast(w.name+" is immune to "+fightCondLabel(k)+".");return;}
    const caster = casterKey ? fightWho(c, en, casterKey) : null;
    const before = combatSnapshot(en), concentrationBefore = combatConcentrationSnapshot(c,en);
    let castId = null;
    if (caster && spell && concOn) {
      en.casts = en.casts || {};
      const same = Object.entries(en.casts).find(([, x]) => x.by === caster.key && x.spell.toLowerCase() === spell.toLowerCase());
      if (same) castId = same[0];
      else {
        for (const [id, x] of Object.entries(en.casts)) if (x.by === caster.key) fightEndCast(c, en, id, `${caster.name} starts concentrating on ${spell}`);
        castId = uid("cast"); en.casts[castId] = { by: caster.key, spell };
        if (caster.t === "foe") caster.m.conc = { spell, castId };
        else if (caster.pc) { concStart(caster.pc, spell); pcPersist(); }
      }
    }
    fightAddCond(c, en, w, { k, ends, cause, rounds: parseInt($("#fcRounds").value) || 1, save: ab || dc ? { ab, dc } : null, src: caster || spell ? { by: caster ? caster.key : null, name: caster ? caster.name : "", spell } : null, castId });
    combatRecord(en, before, `${w.name} is ${fightCondLabel(k)}${spell ? ` (${spell})` : ""}`,concentrationBefore,c);
    Store.save(c); rerenderEnc(c, en); fightRender(); return;
  }
});
document.addEventListener("change", e => {
  const box = e.target.closest && e.target.closest("#fightWin"); if (!box) return;
  const c = curCamp(), en = c && findEnc(c, FIGHT.eid); if (!en) return;
  if(e.target.matches("[data-fight-hp-temp]")){
    const pc=standardPCById(e.target.dataset.fightHpTemp),selected=fightWho(c,en,FIGHT.sel);
    if(!pc||selected?.t!=="pc"||selected.pc?.id!==pc.id||!fightCanChangePC(pc)){fightRender();toast("Only the DM or this hero's player can change that sheet.");return;}
    const input=e.target,current=Math.max(0,Math.trunc(+pc.hpTemp||0)),value=input.valueAsNumber;
    if(!Number.isSafeInteger(value)||value<0){input.value=String(current);toast("Temporary hit points must be a whole number of zero or more.");return;}
    if(value===current)return;
    const before=combatSnapshot(en),concentrationBefore=combatConcentrationSnapshot(c,en,pc.id);
    if(value===0||value>current)delete pc.armorerFieldSuit;
    pc.hpTemp=value;if(value===0)endSymbioticEntity(pc);
    pcRecompute(pc);pcPersist();combatRecord(en,before,`${pc.name}: temporary hit points ${current} → ${value}`,concentrationBefore,c);
    Store.save(c);rerenderEnc(c,en);fightRender();renderTracker();return;
  }
  if (e.target.dataset.fqk) {
    const w = fightWho(c, en, e.target.dataset.fqk), k = e.target.value; if (!w || !k) return;
    const before = combatSnapshot(en), concentrationBefore = combatConcentrationSnapshot(c,en);
    if(!fightAddCond(c, en, w, { k, ends: "removed" }))return;
    combatRecord(en, before, `${w.name} is ${fightCondLabel(k)}`,concentrationBefore,c); Store.save(c); rerenderEnc(c, en); fightRender(); return;
  }
  if (e.target.id === "fcCaster" || e.target.id === "fcSpell") {
    const casterKey = $("#fcCaster").value, caster = casterKey ? fightWho(c, en, casterKey) : null;
    if (e.target.id === "fcCaster") { const dc = fightCasterDC(c, en, casterKey); if (dc) $("#fcDC").value = dc; fightFormUpdate(c, en); }
    const ed = fightCasterEdition(c, caster);
    const info = fightSpellInfo($("#fcSpell").value, ed, normalizeSourceRules(c.sourceRules));
    if (info) {
      $("#fcAb").value = info.ab || ""; $("#fcCond").value = info.cond || "";
      $("#fcEnds").value = info.ends === "removed" && info.rounds ? "rounds" : info.ends; if (info.rounds) $("#fcRounds").value = info.rounds;
      $("#fcConc").checked = info.conc;
      const dc = fightCasterDC(c, en, casterKey); if (dc) $("#fcDC").value = dc;
      $("#fcHint").textContent = info.noCond ? `${info.n} has no condition of its own. The caster and duration are filled in; pick a condition only if you want a reminder.` : `Filled in from ${info.n} (${ed})${caster ? ` and ${caster.name}` : ""}. Change anything before Add.`;
    } else {
      $("#fcHint").textContent = $("#fcSpell").value.trim() ? `No unique complete spell found for ${ed}. Enter the effect manually.` : "";
    }
    fightFormUpdate(c, en); return;
  }
  if (e.target.id === "fcEnds") fightFormUpdate(c, en);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && FIGHT.eid && !FIGHT.sheet && !FIGHT.minimized && !(fightDocked() && !(e.target.closest && e.target.closest("#fightWin"))) && !document.querySelector('dialog[open], #modal.open, [id$="Modal"].open, #newsPanel:not([hidden])') && !(e.target.closest && e.target.closest("input, select, textarea"))) fightClose(); });

/* 13a-gear-ac-speed.js: My Characters: inventory and equipped weapons (pcAttacks), fighting styles and armor training, armor class (pcAC) and speed (pcSpeed). */

/* ======================= My Characters (saved characters, editable) ======================= */
const RC = { id: null };
/* the selected character: a saved one, or the newly forged draft (currentPC, not saved yet) */
const pcIsDraft = c => !!c && c === currentPC && !PCS.roster.some(x => x.id === c.id);
/* the character last opened in this browser tab, so a refresh comes back to it (sessionStorage: per tab, gone when it closes) */
const RC_LAST = "dmforge.rcLast";
function rcSessionKey() {
  const scope = window.Portal?.characterScope?.();
  if (scope) return RC_LAST + ":" + scope;
  // Before authentication, don't overwrite a signed-in sheet choice with the temporary local roster.
  try { if (localStorage.getItem("dmforge.offline") === "1") return RC_LAST + ":device"; } catch { }
  return null;
}
function rcRemember(id) {
  const key = rcSessionKey();
  try { if (key) sessionStorage.setItem(key, id); } catch { }
}
function rosterCur() {
  if (currentPC && RC.id === currentPC.id) return currentPC;
  let last = null;
  try {
    const key = rcSessionKey();
    if (key) last = sessionStorage.getItem(key) || sessionStorage.getItem(RC_LAST); // old saves used a single slot
  } catch { }
  return PCS.roster.find(c => c.id === RC.id) || (last && PCS.roster.find(c => c.id === last)) || PCS.roster[0] || currentPC || null;
}
function applyCoreSkillChoices(c){
  // Remove only proficiency/expertise that this feature itself supplied.
  for(const s of c.skills||[]){
    if(s.scholarGranted){s.x=false;delete s.scholarGranted;}
    if(s.primalGranted){s.p=false;s.x=false;delete s.primalGranted;}
    if(s.loreGranted){s.p=false;s.x=false;delete s.loreGranted;}
    if(s.orderGranted){s.p=false;s.x=false;delete s.orderGranted;}
    if(s.envoyExpert){s.x=false;delete s.envoyExpert;}
    if(s.envoyGranted){s.p=false;s.x=false;delete s.envoyGranted;}
    if(s.peaceGranted){s.p=false;s.x=false;delete s.peaceGranted;}
    if(s.glamourGranted){s.p=false;s.x=false;delete s.glamourGranted;}
    if(s.archerGranted){s.p=false;s.x=false;delete s.archerGranted;}
    if(s.xgeTrainingGranted){s.p=false;s.x=false;delete s.xgeTrainingGranted;}
    if(s.decadentGranted){s.p=false;s.x=false;delete s.decadentGranted;}
    if(s.humanSkilledGranted){s.p=false;s.x=false;delete s.humanSkilledGranted;}
    if(s.repeatSkilledGranted){s.p=false;s.x=false;delete s.repeatSkilledGranted;}
    if(s.generalFeatExpert){s.x=false;delete s.generalFeatExpert;}
    if(s.generalFeatProf){s.p=false;s.x=false;delete s.generalFeatProf;}
    for(const f of ["invGranted","shadGranted","catGranted","moonGranted"])if(s[f]){s.p=false;s.x=false;delete s[f];}
    if(s.tomeChoiceGranted){s.p=false;s.x=false;delete s.tomeChoiceGranted;}
    if(s.efotaVersatilityGranted){s.p=false;s.x=false;delete s.efotaVersatilityGranted;}
    if(s.gearAcumenExpert){s.x=false;delete s.gearAcumenExpert;}
    if(s.gearAcumenGranted){s.p=false;s.x=false;delete s.gearAcumenGranted;}
    if(s.domainExpert){s.x=false;delete s.domainExpert;}
    if(s.domainGranted){s.p=false;s.x=false;delete s.domainGranted;}
  }
  if(typeof bardSubSkills==="function")bardSubSkills(c);
  if(characterSubclassLevel(c,"Bard","College of Lore")>=3){const options=new Set(CHOICES["Lore Bonus Proficiencies"].opts(c).map(x=>x[0]));for(const name of [...new Set(choiceOf(c,"Lore Bonus Proficiencies"))].filter(n=>options.has(n)).slice(0,3)){const s=c.skills.find(x=>x.s===name);if(s&&!s.p){s.p=true;s.loreGranted=true;}}}
  const skills=c.skills||[],choose=(name,flag)=>{const s=skills.find(x=>x.s===name);if(s&&!s.p){s.p=true;s[flag]=true;}};
  if(characterSubclassLevel(c,"Cleric","Order Domain")){
    const selection=choiceOf(c,"Order Bonus Proficiency")[0]||choiceOf(c,"Bonus Proficiencies")[0];
    if(["Intimidation","Persuasion"].includes(selection))choose(selection,"orderGranted");
  }
  clericDomainSkills(c);
  if(characterSubclassLevel(c,"Fighter","Purple Dragon Knight (Banneret)")>=7){
    const p=skills.find(s=>s.s==="Persuasion");
    if(p){
      if(!p.p){p.p=true;p.envoyGranted=true;}
      else{const selected=choiceOf(c,"Royal Envoy")[0];if(["Animal Handling","Insight","Intimidation","Performance"].includes(selected))choose(selected,"envoyGranted");}
      if(!p.x){p.x=true;p.envoyExpert=true;}
    }
  }
  for(const [key,flag] of [["Implement of Peace","peaceGranted"],["Otherworldly Glamour","glamourGranted"]]){
    const rule=CHOICES[key],selected=choiceOf(c,key)[0];
    if(rule.n(c)>0&&rule.opts(c).some(([id])=>id===selected))choose(selected,flag);
  }
  const training=CHOICES["Cavalier or Samurai Training"],trained=choiceOf(c,"Cavalier or Samurai Training")[0];
  if(training.n(c)&&training.opts(c).some(([id])=>id===trained))choose(trained,"xgeTrainingGranted");
  if(arcaneArcherLevel(c)>=3){
    const rule=CHOICES["Arcane Archer Skill"],opts=rule.opts(c),max=rule.n(c);
    if(revisedArcaneArcher(c))for(const skill of ["Arcana","Nature"])choose(skill,"archerGranted");
    for(const skill of [...new Set(choiceOf(c,"Arcane Archer Skill"))].filter(name=>opts.some(([id])=>id===name)).slice(0,max))choose(skill,"archerGranted");
  }
  if(isLegacyGith(c,"Githyanki")){
    const selected=choiceOf(c,"Decadent Mastery proficiency")[0];
    if(ALL_SKILLS.includes(selected))choose(selected,"decadentGranted");
  }
  for(const [key] of TOME_SKILL_CHOICES){
    const rule=CHOICES[key],allowed=new Set(rule.opts(c).map(([id])=>id));
    for(const skill of [...new Set(choiceOf(c,key))].filter(id=>allowed.has(id)).slice(0,rule.n(c)))choose(skill,"tomeChoiceGranted");
  }
  if(azerothSpecies(c,"haranir"))for(const skill of ["Nature","Survival"])choose(skill,"tomeChoiceGranted");
  if(revisedEberronSpecies(c,"kalashtar")&&ALL_SKILLS.includes(c.efotaDreamSkill))choose(c.efotaDreamSkill,"tomeChoiceGranted");
  if(revisedEberronSpecies(c,"khoravar")&&ALL_SKILLS.includes(c.efotaVersatility))choose(c.efotaVersatility,"efotaVersatilityGranted");
  for(const skill of gearAcumenValues(c))if(ALL_SKILLS.includes(skill))choose(skill,"gearAcumenGranted");
  if(tomeLineage(c,"gearforged","Human Chassis")){
    const selected=gearAcumenExpertise(c),s=skills.find(x=>x.s===selected&&x.p&&!x.x);
    if(s){s.x=true;s.gearAcumenExpert=true;}
  }
  if(edOf(c)!=="2024")return;
  const apply=(key,flag,attr,cls,level,eligible)=>{
    if((cls==="Wizard"?classFeatureLevel(c,cls):clsLv(c,cls))<level)return;
    const selected=choiceOf(c,key)[0],s=(c.skills||[]).find(x=>x.s===selected&&eligible(x));
    if(s){s[attr]=true;s[flag]=true;}
  };
  apply("Primal Knowledge","primalGranted","p","Barbarian",3,s=>!s.p&&CLASS_DATA.Barbarian.skills[0].includes(s.s));
  for(const skill of humanSkilledValues(c))if(ALL_SKILLS.includes(skill))choose(skill,"humanSkilledGranted");
  for(const g of repeatFeatEntries(c,"Skilled"))for(const skill of repeatSkilledValues(c,g))if(ALL_SKILLS.includes(skill))choose(skill,"repeatSkilledGranted");
  apply("Scholar","scholarGranted","x","Wizard",2,s=>s.p&&!s.x&&["Arcana","History","Investigation","Medicine","Nature","Religion"].includes(s.s));
  applyGeneralSkillFeats(c);
}
function applyGeneralSkillFeats(c){
  if(edOf(c)!=="2024")return;
  const skills=c.skills||[];
  const chosen=(key)=>{const rule=CHOICES[key],id=choiceOf(c,key)[0];return rule.n(c)&&rule.opts(c).some(([x])=>x===id)?skills.find(s=>s.s===id):null;};
  const trained=chosen("Feat: Skill Expert");
  if(trained&&!trained.p){trained.p=true;trained.generalFeatProf="Skill Expert";}
  for(const name of ["Keen Mind","Observant"]){
    const s=chosen("Feat: "+name);if(!s)continue;
    if(!s.p){s.p=true;s.generalFeatProf=name;}else if(!s.x){s.x=true;s.generalFeatExpert=name;}
  }
  const expert=chosen("Skill Expert expertise");if(expert&&expert.p&&!expert.x){expert.x=true;expert.generalFeatExpert="Skill Expert";}
  if(featTaken(c,"Boon of Skill")){
    for(const s of skills)if(!s.p){s.p=true;s.generalFeatProf="Boon of Skill";}
    const selected=chosen("Feat: Boon of Skill");if(selected&&!selected.x){selected.x=true;selected.generalFeatExpert="Boon of Skill";}
  }
}
function pcRecompute(c) {
  artilleristCannonCleanup(c);
  alchemistElixirCleanup(c);
  if(c.cartographerAtlas&&!cartographerAtlasActive(c))delete c.cartographerAtlas;
  artificerInfusionCleanup(c);
  companionCleanup(c);
  syncStarDruid(c);
  syncRuneKnight(c);
  syncDragonbornBreath(c);
  syncSpeciesForm(c);
  if(revisedRavenloftSpecies(c,"reborn")||c.rthwEnduranceGranted)syncRebornEndurance(c);
  if(azerothSpecies(c,"draenei")||c.wowEredarGranted){
    syncEredarResistance(c);
    if(Array.isArray(c.prepared))syncGrantedSpells(c);
  }
  if(c.active?.["Symbiotic Entity"]&&!sporesActive(c))endSymbioticEntity(c);
  if(c.active?.["Fighting Spirit"]&&(c.death?.dead||xgeFighterLevel(c,"Samurai")<3))delete c.active["Fighting Spirit"];
  if(c.samuraiDeathTurn&&(c.death?.dead||xgeFighterLevel(c,"Samurai")<18))endSamuraiDeathTurn(c);
  wizardSubclassCleanup(c);
  const IS = itemScores(c); if (Object.keys(IS.from).length) { c.itemScores = Object.fromEntries(Object.keys(IS.from).map(a => [a, IS.scores[a]])); c.itemScoreFrom = IS.from; } else { delete c.itemScores; delete c.itemScoreFrom; }
  itemHpApply(c);
  const m = {}; AB.forEach(a => m[a] = mod(effScore(c, a))); c.mods = m; const SB = subBonusOf(c);
  c.init = m.dex + (c.initBonus ?? ((c.feats || []).some(f => !f.warlockLesson && f.f === "Feat: Alert") ? (edOf(c) === "2024" ? c.prof : 5) : 0)) + warlockLessonAlertBonus(c) + paladinInitBonus(c) + tacticalWitInit(c) + SB.init + (SB.athlete ? Math.ceil(c.prof / 2) : 0) + (clsLv(c,"Bard") >= 2 && edOf(c) === "2014" ? Math.floor(c.prof / 2) : 0) + rogueInitBonus(c);
  const jack = clsLv(c,"Bard")>=2;
  rogueSkillReset(c); applyCoreSkillChoices(c); rogueSkillGrants(c);
  const courtierBonus=xgeFighterLevel(c,"Samurai")>=7?m.wis:0;
  c.skills.forEach(s => s.v = m[s.ab] + (s.x ? c.prof * 2 : s.p ? c.prof : jack ? Math.floor(c.prof / 2) : 0) + athleteBonus(SB, s, c.prof) + orderCheckBonus(c,s.s) + (s.ab==="cha"&&characterSubclassLevel(c,"Ranger","Fey Wanderer")>=3?Math.max(1,m.wis):0) + (s.s==="Persuasion"?courtierBonus:0));
  const per = c.skills.find(s => s.s === "Perception"); c.passive = 10 + (per ? per.v : m.wis) + (edOf(c)==="2014"&&featTaken(c,"Observant")?5:0);
  const C = CLASS_DATA[c.cls];
  if (c.kitMoved) c.attacks = pcAttacks(c);
  else if (C) {
    const w = C.wpn, wm = c.cls === "Monk" ? Math.max(m.str, m.dex) : m[w[2]];
    const ab = c.atkBonus || 0;
    c.attacks = (c.attacks || []).map(a => a.name === w[0] ? { ...a, hit: wm + c.prof + ab, dmg: `${w[1]}${wm ? sgn(wm) : ""}` } : a.name === "Unarmed strike" ? { ...a, hit: wm + c.prof + ab, dmg: ((String(a.dmg).match(/^\d+d\d+/) || ["1d4"])[0]) + sgn(wm) } : a);
  }
  if(!c.kitMoved){
    c.attacks=(c.attacks||[]).filter(a=>!["Psychic Blade","Psychic Blade (bonus action)"].includes(a.name));
    if(characterSubclassLevel(c,"Rogue","Soulknife")>=3){
      const bm=Math.max(m.str,m.dex),ab=m.dex>m.str?"dex":"str";
      for(const [name,die] of [["Psychic Blade","1d6"],["Psychic Blade (bonus action)","1d4"]])c.attacks.push({name,hit:bm+c.prof,die,mod:bm,dmg:die+sgn(bm),type:"psychic",prof:true,melee:true,ab,alt:"thrown 60 ft"+(edOf(c)==="2024"?"; Vex":"")});
    }
  }
  if (c.spell) { const b = c.spell.bonus || 0, IB = itemSpellBonus(c); for (const s of [c.spell,...(c.spell.others || [])]) { if (!AB.includes(s.ab)) continue; s.dc = 8 + c.prof + m[s.ab] + b + IB.dc; s.atk = c.prof + m[s.ab] + b + IB.atk + artificerFocusAttackBonus(c); } }
  pcACApply(c);
}
function pcLevelTo(c, lv, previousChannelPools = revisedChannelPools(c)) {
  if (CharacterProgression.isGestalt(c)) throw new Error("Gestalt advancement is unavailable.");
  if(Array.isArray(c.bonusFeats)&&!humanSpeciesFeatEligible(edOf(c),c.race,c.sub))
    c.bonusFeats=c.bonusFeats.filter(b=>b?.source!=="humanSpecies");
  const hand = { ac: c.acManual ? [c.ac, c.acSrc] : null, speed: c.speedManual ? c.speed : null }; /* hand-set AC and speed survive the rebuild */
  const n = generateCharacter({ seed: c.seed || c.id, name: c.name, race: c.race, ed: edOf(c), sub: c.sub || (c.race === "Dragonborn" && c.ancestry) || "none", ancestry: c.ancestry || undefined, cls: c.cls, bg: c.bg, level: lv, subclass: c.subclass || "none", asiPicks: c.asiPicks || undefined, bonusFeats: c.bonusFeats || undefined, bgAsiLegacy: c.bgAsiLegacy || undefined, ...pcKeep(c), method: c.method || "array", bonus: c.bonus || "flex", custom: c.customData || undefined });
  ["level", "base", "scores", "mods", "rolls", "prof", "saves", "skills", "hp", "ac", "acSrc", "speed", "init", "passive", "attacks", "spell", "feats", "extras", "hd", "traits", "initBonus", "atkBonus", "hbSig", "res", "imm", "vul", "cimm", "sadv", "subHp", "subSpd", "subSaveGrants", "samuraiSaveGrant", "hbAc", "hbSpeed", "skilled", "expertOrder", "speciesSkill", "speciesBonusSkill", "halfElfSkillChoices", "totalLevel", "mcSkills", "hdList", "subclassPrints", "speciesSize"].forEach(k => c[k] = n[k]);
  if (hand.ac) [c.ac, c.acSrc] = hand.ac;
  if (hand.speed !== null) c.speed = hand.speed;
  channelOnLevelChange(c, n, previousChannelPools);
  delete c.warlockLessonToughHp; // the rebuilt HP above does not include its old contribution
  c.hpCur = n.hp; delete c.hpItemAdj; delete c.itemScores; delete c.itemScoreFrom; /* the rebuilt HP has no item part yet; pcRecompute adds it again */
  if (Array.isArray(c.prepared)) syncGrantedSpells(c);
  c.hpCur = c.hp; // preserve the existing advancement behavior of starting from new max HP
  c.init = n.init + warlockLessonAlertBonus(c) + paladinInitBonus(c);
  if (c.kitMoved) { c.attacks = pcAttacks(c); pcACApply(c); }
}
/* ---- equipment: the starting kit lives in the inventory; equipped weapons make the attack list ---- */
const EQ_COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, twenty: 20 };
const eqKey = t => String(t || "").toLowerCase().replaceAll("’","'").replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
const eqSing = w => w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w; // "handaxes" -> "handaxe"
const eqSing2 = w => /(ch|sh|x)es$/.test(w) ? w.slice(0, -2) : eqSing(w);         // "torches" -> "torch"
// standard gear of an edition, found by name in any word order and singular or plural ("Two handaxes", "Crossbow, light")
function eqGear(ed, name) {
  itLoad();
  const L = IT.data[ed === "2014" ? "2014" : "2024"].filter(x => x.kind === "gear" && !x.archiveManual), k = eqKey(name), ks = eqKey(k.split(" ").map(eqSing).join(" "));
  const alias = { "shield wooden": "shield", "bolt": "bolt crossbow", "knive small":"knife small", "knife small":"knife small" };
  const ks2 = eqKey(k.split(" ").map(eqSing2).join(" "));
  // Equivalent gear only. Never silently choose an arbitrary focus or equate a unique trinket.
  const equivalent = {"pen":["Ink pen"],"costume":["Costume","Clothes, costume"],"clothes common dark":["Common Clothes","Clothes, common"],"hooded iron lantern wrought":["Lantern, hooded"],"half plate":["Half Plate Armor","Half-Plate Armor"]};
  return L.find(x => eqKey(x.n) === k) || (equivalent[k]||[]).map(n=>L.find(x=>eqKey(x.n)===eqKey(n))).find(Boolean) || L.find(x => eqKey(x.n) === ks) || L.find(x => eqKey(x.n) === ks2) || L.find(x => eqKey(x.n.split(/\s+/).map(eqSing).join(" ")) === ks)
    || (alias[ks] ? L.find(x => [alias[ks], eqSing(alias[ks])].includes(eqKey(x.n.split(/\s+/).map(eqSing).join(" ")))) : null) || null;
}
const eqIsWeapon = x => !!(x && x.kind === "gear" && (x.st || []).some(([k]) => k === "Damage"));
const eqIsArmor = x => !!(x && x.kind === "gear" && /Armor$|^Shield$/.test(x.cat));
// "Longbow + 20 arrows" -> [{n:"Longbow",qty:1},{n:"Arrows",qty:20}]; "Two daggers" -> Dagger ×2
function eqParseKit(line, ed) {
  return String(line).split(/\s+\+\s+/).map(part => {
    let t = part.trim(), qty = 1;
    const m = t.match(/^(\d+|a|an|one|two|three|four|five|six|ten|twenty)\s+(.+)$/i);
    if (m) { qty = /^\d+$/.test(m[1]) ? +m[1] : EQ_COUNT[m[1].toLowerCase()]; t = m[2]; }
    const g = eqGear(ed, t);
    return { n: g ? g.n : t.charAt(0).toUpperCase() + t.slice(1), qty: !m&&g?.packQty?g.packQty:qty, g };
  });
}
// move an older character's starting-equipment list into its inventory, once
function pcInvUpgrade(c) {
  c.inv = c.inv || [];
  if (c.kitMoved) return false;
  const ed = edOf(c);
  (c.kit || []).forEach(line => eqParseKit(line, ed).forEach(({ n, qty, g }) => {
    const ex = c.inv.find(i => !i.artificerOrigin&&i.n.toLowerCase() === n.toLowerCase()&&(!g?.packQty||i.ammunitionUnits===true));
    if (ex) { ex.qty = (+ex.qty || 0) + qty; return; }
    c.inv.push({ id: uid("i"), ref: g ? g.id : undefined, n, qty, w: g ? (g.w || 0)/(g.packQty||1) : 0, ...(g?.packQty?{ammunitionUnits:true}:{}), att: false, attuned: false, value: g ? g.c+(g.packQty?" per "+g.packQty:"") : undefined, note: "", eq: eqIsWeapon(g) || eqIsArmor(g) });
  }));
  c.kit = []; c.kitMoved = true;
  if (+c.startGold && !c.goldAdded) { c.coins = c.coins || { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }; c.coins.gp = (+c.coins.gp || 0) + +c.startGold; c.goldAdded = true; }
  return true;
}
// which standard weapon an inventory item is: its Items-tab entry, else a weapon named in its name, notes or magic type
function eqWeaponOf(i, ed) {
  itLoad();
  const ref = inventoryCatalogItem(i, ed);
  if (ref?.archiveManual) return null;
  if (inventoryIsStaff(ref)) return inventoryStaffIsWeapon(ref) ? eqGear(ed, "Quarterstaff") : null;
  const W = IT.data[ed === "2014" ? "2014" : "2024"].filter(eqIsWeapon);
  const forms = x => { const n = x.n.toLowerCase(), m = n.match(/^(.+), (.+)$/); return m ? [n, `${m[2]} ${m[1]}`] : [n]; };
  const hits = t => { t = String(t || "").toLowerCase(); return W.filter(x => forms(x).some(f => new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(t))); };
  const best = L => L.sort((a, b) => b.n.length - a.n.length)[0];
  const chosen = i.baseWeapon && inventoryWeaponChoices(ref, ed).find(x => x.n === i.baseWeapon);
  if (chosen) return chosen;
  { const L = hits(i.n); if (L.length) return best(L); }
  if (eqIsWeapon(ref)) return ref;
  { const L = hits(i.note); if (L.length) return best(L); }
  if (ref && ref.type) { const L = hits(ref.type); if (L.length === 1) return L[0]; }
  // Older imports sometimes kept the name of a staff but omitted its gear type.
  if ((!ref || ref.kind === "custom") && /(?:^staff of\b|\bstaff$)/i.test(String(ref?.n || i.n || "").trim()) && inventoryStaffIsWeapon(ref)) return eqGear(ed, "Quarterstaff");
  return null;
}
/* 2014 domains with Divine Strike at Cleric level 8 (2d8 from 14) and the damage they add */
const DIVINE_STRIKE_2014 = { "Life Domain": "radiant", "Nature Domain": "cold, fire or lightning (your choice)", "Tempest Domain": "thunder", "Trickery Domain": "poison", "War Domain": "of the weapon's type", "Forge Domain": "fire", "Twilight Domain": "radiant", "Order Domain": "psychic", "Death Domain": "necrotic" };
function clericDivineStrike(c) {
  const lv = clsLv(c, "Cleric"); if (!lv) return null;
  if (edOf(c) === "2024") return lv >= 7 && hasChoice(c, "Blessed Strikes", "Divine Strike") ? { dice: lv >= 14 ? "2d8" : "1d8", type: "radiant or necrotic" } : null;
  const sub = Object.keys(DIVINE_STRIKE_2014).find(n => characterSubclassLevel(c, "Cleric", n) >= 8);
  return sub ? { dice: lv >= 14 ? "2d8" : "1d8", type: DIVINE_STRIKE_2014[sub] } : null;
}
/* Potent Spellcasting: the 2014 Knowledge, Light, Grave, Peace and Arcana domains at Cleric level 8, or the 2024 Blessed Strikes choice at 7 */
function clericPotentSpellcasting(c) {
  const lv = clsLv(c, "Cleric"); if (!lv) return false;
  if (edOf(c) === "2024") return lv >= 7 && hasChoice(c, "Blessed Strikes", "Potent Spellcasting");
  return ["Knowledge Domain", "Light Domain", "Grave Domain", "Peace Domain", "Arcana Domain"].some(n => characterSubclassLevel(c, "Cleric", n) >= 8);
}
/* subclasses that give martial weapon proficiency (2014 Tempest and War Domains, the College of Valor) (owner's Tempest cleric, 2026-11-26) */
const SUB_MARTIAL = [["Tempest Domain", 1], ["War Domain", 1], ["College of Valor", 3]];
/* the 2024 War Domain has no martial-weapon proficiency (only the 2014 one does) */
const subMartialOk = (c, s) => !(s === "War Domain" && edOf(c) === "2024");
/* 2014 subclasses' Bonus Proficiencies (Xanathar's, Tasha's, the Dungeon Master's Guide): [subclass, class level, armor, martial weapons, one weapon] */
const SUB_TRAINING_2014 = [["Forge Domain", 1, "heavy"], ["Order Domain", 1, "heavy"], ["Twilight Domain", 1, "heavy", true], ["Death Domain", 1, "", true],
  ["The Hexblade", 1, "medium shield", true], ["College of Swords", 3, "medium", false, "scimitar"]];
/* the class level of the class that has this subclass (the main class or a multiclass), or 0 */
const subclassOwnerLevel = (c, sub) => Math.max(0, ...[{ lv: c.level, subclass: c.subclass }, ...(c.multi || [])].filter(x => x && x.subclass === sub).map(x => +x.lv || 0));
/* the Hexblade is a 2014 book subclass a 2024 Warlock can take too: its Hex Warrior (from level 3 there) still gives these proficiencies (Warlock QA, 2026-12-17) */
const SUB_TRAINING_2024_LEGACY = [["The Hexblade", 3, "medium shield", true]];
const subTraining2014 = c => (edOf(c) === "2014" ? SUB_TRAINING_2014 : SUB_TRAINING_2024_LEGACY).filter(([sub, lv]) => subclassOwnerLevel(c, sub) >= lv);
function eqProficient(c, w) {
  if(!w||typeof w.cat!=="string"||typeof w.n!=="string")return false;
  if (CharacterProgression.isGestalt(c)) return gbWeaponProficient(c, w); /* both classes combined (07d4) */
  if (/^Simple/.test(w.cat) || w.cat === "Arcane Foci") return true;
  const name=w.n.toLowerCase()==="crossbow, hand"?"hand crossbow":w.n.toLowerCase();
  if(speciesWeaponTraining(c).some(weapon=>weapon.toLowerCase()===name))return true;
  if(edOf(c)==="2024"&&/Martial/.test(w.cat)&&featTaken(c,"Martial Weapon Training"))return true;
  if(edOf(c)==="2014"&&legacyWeaponMasterValues(c).some(n=>eqKey(n)===eqKey(w.n)))return true;
  if(/Martial/.test(w.cat)&&(revisedOrder(c,"Cleric")==="Protector"||revisedOrder(c,"Druid")==="Warden"))return true;
  if(/Martial/.test(w.cat)&&battleSmithLevel(c)>=3)return true;
  if (/Martial/.test(w.cat) && [{ cls: c.cls, lv: c.level, subclass: c.subclass }, ...(c.multi || [])].some(x => x && SUB_MARTIAL.some(([s, lv]) => s === x.subclass && (+x.lv || 0) >= lv && subMartialOk(c, s)))) return true;
  if (/Martial/.test(w.cat) && subTraining2014(c).some(t => t[3] || t[4] === name)) return true;
  const props = ((w.st.find(([k]) => k === "Properties") || [])[1] || "");
  if (["Barbarian", "Fighter", "Paladin", "Ranger"].includes(baseClassOf(c.cls)) || (c.multi || []).some(x => MC_MARTIAL.includes(baseClassOf(x.cls)))) return true;
  if (w.n === "Shortsword" && (c.multi || []).some(x => x.cls === "Monk")) return true;
  if (edOf(c)==="2024"&&c.cls==="Rogue")return /Martial/.test(w.cat)&&/Finesse|Light/.test(props);
  if (edOf(c)==="2024"&&c.cls==="Bard")return false;
  if (["Rogue", "Bard"].includes(c.cls)) return /Finesse|Light/.test(props) || /^(Longsword|Crossbow, hand|Hand Crossbow)$/.test(w.n);
  if (c.cls === "Druid") return w.n === "Scimitar";
  if (c.cls === "Monk") return w.n === "Shortsword" || (/Melee/.test(w.cat) && /Light/.test(props));
  return false;
}
/* Martial Arts (die, DEX for unarmed strikes and Monk weapons) works only without armor or a shield, for any character with Monk levels (QA Monk 2026-12-17). */
function monkMartialArts(c) {
  return clsLv(c, "Monk") >= 1 && !(c.inv || []).some(i => i.eq && (+i.qty || 0) > 0 && eqArmorOf(i, edOf(c)));
}
function eqAttack(c, i, w) {
  const st = k => ((w.st.find(([x]) => x === k) || [])[1] || ""), dmgTxt = st("Damage"), props = st("Properties");
  const dm = dmgTxt.match(/^(\d+(?:d\d+)?)\s+([a-z]+)/); if (!dm) return null;
  const m = c.mods, ranged = /Ranged/.test(w.cat), monk = monkMartialArts(c) && (edOf(c) === "2024" || !/Two-Handed|Heavy/i.test(props)) && (/Simple Melee/.test(w.cat) || w.n === "Shortsword" || (/Melee/.test(w.cat) && /Light/.test(props) && edOf(c) === "2024"));
  const ref = inventoryCatalogItem(i, edOf(c)), IR = itemRuleForAttack(i, ref), finesse = /\bFinesse\b/i.test(props) || !!IR.finesse;
  const pact=isPactWeapon(c,i,w),normalAb=finesse||monk?(m.dex>m.str?"dex":"str"):ranged?"dex":"str";
  const battleReady=battleSmithLevel(c)>=3&&choiceOf(c,"Battle Ready Ability")[0]==="Intelligence"&&!itemRulesIncomplete(ref)&&(ref?.kind==="magic"||artificerInfusions(c).includes(i));
  const ab=pact&&edOf(c)==="2024"&&choiceOf(c,"Pact Weapon Ability")[0]==="Charisma"||isHexWarriorWeapon(c,i,w)?"cha":battleReady?"int":normalAb;
  const infusion=artificerInfusionBonus(c,i,"weapon"), improvedPact=pact&&edOf(c)==="2014"&&hasChoice(c,"Eldritch Invocations","improved")&&!inventoryEnhancement(i,ref,"weapon")&&!infusion?1:0, magic = inventoryEnhancement(i, ref, "weapon")+infusion+improvedPact, needsAtt = inventoryNeedsAttunement(i, ref) && !i.attuned, bonus = needsAtt ? 0 : magic;
  const prof = pact||eqProficient(c, w), mod = m[ab] + bonus, hit = m[ab] + (prof ? c.prof : 0) + bonus;
  const two = (dmgTxt.match(/two-handed (\d+d\d+)/) || [])[1];
  const chosenType=choiceOf(c,"Pact Weapon Damage")[0],type=pact&&edOf(c)==="2024"&&["Necrotic","Psychic","Radiant"].includes(chosenType)?chosenType.toLowerCase():IR.dmgType||dm[2];
  const magicArrow=["Shortbow","Longbow"].includes(w.n)&&xgeFighterLevel(c,"Arcane Archer")>=7;
  const heavy=/\bHeavy\b/i.test(props);
  const penalty=heavy&&(edOf(c)==="2014"?["Tiny","Small"].includes(characterSpeciesSize(c)) : effScore(c,ranged?"dex":"str")<13);
  const itemDamage = (inventoryEffectActive(i, ref) ? customItemCombat(ref).extraDamage : "") || IR.extra || "";
  return { name: i.n, iid: i.id, hit, type, pact, two, ab, prof, magic, needsAtt, itemDamage, weaponName:w.n, abilityMod:m[ab], light:/\bLight\b/i.test(props), crossbow:/^(Hand|Light|Heavy) Crossbow$/i.test(w.n), heavy, reach:/\bReach\b/i.test(props), finesse, ammoUser: ranged && /\bAmmunition\b/i.test(props), ...(IR.tag ? { itemTag: IR.tag } : {}),
    ...(penalty?{weaponDisadvantage:edOf(c)==="2014"?"Heavy weapon on a Small or Tiny creature":`Heavy weapon requires ${ranged?"DEX":"STR"} 13`}:{}), mastery:activeMastery(c,w), melee: !ranged, twoH: /Two-Handed/.test(props), thrown: /Thrown/.test(props), mod, die: monk && +((dm[1].match(/d(\d+)/) || [])[1] || 0) < maDie(c) ? "1d" + maDie(c) : dm[1],
    ...(magicArrow?{altNote:"Magic Arrow can overcome resistance and immunity to nonmagical attacks and damage"}:gearLabel(i, w) !== i.n ? {altNote: w.n} : {}) };
}
/* ---- fighting styles, armor training, protective items and spell effects ---- */
const FIGHT_STYLES = {
  Archery: "+2 to attack rolls with ranged weapons (applied to your attacks).",
  "Blind Fighting": "Blindsight 10 ft.",
  Defense: "+1 AC while wearing armor (applied to your AC).",
  Dueling: "+2 damage with a melee weapon in one hand and no other weapon (applied when one one-handed melee weapon is equipped).",
  "Great Weapon Fighting": "Two-handed or versatile melee weapons held in two hands: reroll 1s and 2s on damage dice (2024: treat them as 3s).",
  Interception: "Reaction: reduce damage to an ally within 5 ft by 1d10 + proficiency bonus, while holding a shield or weapon.",
  Protection: "Reaction: impose disadvantage on an attack against an ally within 5 ft, while holding a shield.",
  "Thrown Weapon Fighting": "Draw a thrown weapon as part of the attack, and +2 damage when you hit with a ranged attack using a thrown weapon (shown as the thrown damage on those attacks).",
  "Two-Weapon Fighting": "Add your ability modifier to the damage of your off-hand attack.",
  "Unarmed Fighting": "Unarmed strikes deal 1d6 + STR (1d8 with both hands free), and 1d4 to a creature you grapple at the start of your turn."
};
/* 2024: the Paladin's Fighting Style may be Blessed Warrior and the Ranger's Druidic Warrior instead of a feat (PHB 2024).
   [name, spell list, text]. The cantrips are a choice under Features (CHOICES["Blessed Warrior Cantrips"]). */
const STYLE_ALTS_2024 = {
  Paladin: ["Blessed Warrior", "Cleric", "Two Cleric cantrips of your choice (choose them under Features). They count as Paladin spells and use Charisma. When you gain a Paladin level, you can swap one for another Cleric cantrip."],
  Ranger: ["Druidic Warrior", "Druid", "Two Druid cantrips of your choice (choose them under Features). They count as Ranger spells and use Wisdom. When you gain a Ranger level, you can swap one for another Druid cantrip."]
};
/* the class each Fighting Style slot comes from, in slot order ("" for Additional Fighting Style) */
const fightSlotClasses = c => [...(c.feats || []).filter(f => f.f === "Fighting Style").map(f => baseClassOf(f.mc || c.cls)), ...((c.feats || []).some(f => f.f === "Additional Fighting Style") ? [""] : [])];
const fightStyleText = k => Object.hasOwn(FIGHT_STYLES, k) ? FIGHT_STYLES[k] : (Object.values(STYLE_ALTS_2024).find(([n]) => n === k) || [])[2] || "";
/* the 2024 warrior option a class's own slot holds, or "" */
const styleAltChosen = (c, cls) => { const alt = STYLE_ALTS_2024[cls]; return alt && edOf(c) === "2024" && c.ruleset !== "gestalt" && fightSlotClasses(c).some((k, i) => k === cls && (c.fightStyles || [])[i] === alt[0]) ? alt[0] : ""; };
function fightStyleOptions(c, slot) {
  if (edOf(c) === "2024") { const alt = slot == null ? null : STYLE_ALTS_2024[fightSlotClasses(c)[slot]]; return [...Object.keys(FIGHT_STYLES), ...(alt ? [alt[0]] : [])]; }
  const lists = { Fighter: ["Archery", "Defense", "Dueling", "Great Weapon Fighting", "Protection", "Two-Weapon Fighting"], Paladin: ["Defense", "Dueling", "Great Weapon Fighting", "Protection"], Ranger: ["Archery", "Defense", "Dueling", "Two-Weapon Fighting"] };
  /* a multiclass character chooses from each of its classes' lists */
  const mine = [c.cls, ...(c.multi || []).map(x => x && baseClassOf(x.cls))].filter(k => lists[k]);
  if (mine.length > 1) return [...new Set(mine.flatMap(k => lists[k]))];
  if (c.cls === "Fighter" && mine.length <= 1) return [...lists.Fighter, ...FIGHTER_TASHA_STYLES.filter(k => FIGHT_STYLES[k] !== undefined)];
  return lists[c.cls] || ["Archery", "Defense", "Dueling", "Great Weapon Fighting", "Protection", "Two-Weapon Fighting"];
}
/* one slot per Fighting Style feature: a Fighter/Paladin multiclass gets one from each class (PHB multiclassing) */
const fightSlots = c => (c.feats || []).filter(f => f.f === "Fighting Style").length + ((c.feats || []).some(f => f.f === "Additional Fighting Style") ? 1 : 0);
const hasStyle = (c, n) => (c.fightStyles || []).slice(0, fightSlots(c)).includes(n);
// armor the character is trained in: class, subclass, species and feats
function armorTraining(c) {
  if (CharacterProgression.isGestalt(c)) return gbArmorTraining(c); /* both classes combined (07d2) */
  const ed = edOf(c), T = new Set(({ Barbarian: "light medium shield", Bard: "light", Cleric: "light medium shield", Druid: ed === "2024" ? "light shield" : "light medium shield", Fighter: "light medium heavy shield", Monk: "", Paladin: "light medium heavy shield", Ranger: "light medium shield", Rogue: "light", Sorcerer: "", Warlock: "light", Wizard: "" }[baseClassOf(c.cls)] || (CLASS_DATA[c.cls] && CLASS_DATA[c.cls].armorT) || "").split(" ").filter(Boolean));
  const sub = c.subclass || "", f = n => (c.feats || []).some(x => x.f.replace(/ \(.*$/, "") === "Feat: " + n);
  if (ed === "2014" && ["Life Domain", "Nature Domain", "Tempest Domain", "War Domain"].includes(sub) && c.level >= 1) T.add("heavy");
  if (sub === "College of Valor" && c.level >= 3) { T.add("medium"); T.add("shield"); }
  for (const t of subTraining2014(c)) t[2].split(" ").filter(Boolean).forEach(k => T.add(k));
  if ((c.traits || []).includes("Dwarven Armor Training")||isLegacyGith(c,"Githyanki")||tomeLineage(c,"gearforged","Dwarf Chassis")) { T.add("light"); T.add("medium"); }
  if(tomeLineage(c,"drow","Delver"))T.add("light");
  (c.multi || []).forEach(x => (MC_ARMOR[baseClassOf(x.cls)] || "").split(" ").filter(Boolean).forEach(k => T.add(k)));
  if(revisedOrder(c,"Cleric")==="Protector"||expansionSubclassLevel(c,"Artificer","Armorer")>=3)T.add("heavy");
  if(revisedOrder(c,"Druid")==="Warden")T.add("medium");
  if (f("Lightly Armored")) {T.add("light");if(ed==="2024")T.add("shield");}
  if (f("Moderately Armored")) {T.add("medium");if(ed==="2014")T.add("shield");}
  if (f("Heavily Armored")) T.add("heavy");
  return T;
}
const armorKind = a => a.cat === "Shield" ? "shield" : a.cat.split(" ")[0].toLowerCase();
// protective magic items, counted once equipped (and attuned where needed)
const PROT_ITEMS = [["ring of protection", 1, 1, false], ["cloak of protection", 1, 1, false], ["ioun stone of protection", 1, 0, false], ["ioun stone (protection)", 1, 0, false], ["bracers of defense", 2, 0, true]];
function protItems(c, armored) {
  const out = [];
  (c.inv || []).filter(i => i.eq && (+i.qty || 0) > 0).forEach(i => {
    const ref = inventoryCatalogItem(i, edOf(c));
    if (itemRulesIncomplete(ref)) return;
    if (ref?.kind === "custom") {
      const { armorBonus = 0, saveBonus = 0 } = customItemCombat(ref);
      if (!armorBonus && !saveBonus) return;
      const active = inventoryEffectActive(i, ref);
      out.push({ i, custom: true, ac: active ? armorBonus : 0, save: active ? saveBonus : 0, why: active ? "" : "attune to use" });
      return;
    }
    const t = (i.n + (i.variant ? ` (${i.variant})` : "")).toLowerCase(), P = PROT_ITEMS.find(([k]) => t.includes(k));
    if(P){
      const [, ac, save, noArmor] = P, needs = /ioun|ring|cloak|bracers/.test(t) && !i.attuned;
      out.push({ i, ac: needs || (noArmor && armored) ? 0 : ac, save: needs ? 0 : save, why: needs ? "attune to use" : noArmor && armored ? "only without armor or shield" : "" });
      return;
    }
    const match=String(ref?.d||"").match(/\+([1-3])\s+bonus to (?:(?:saving throws|saves)\b|(?:Armor Class|AC),\s*(?:saving throws|saves)\b)/i);
    if(!match)return;
    const active=inventoryEffectActive(i,ref);
    out.push({i,ac:0,save:active?+match[1]:0,why:active?"":"equip and attune to use"});
  });
  return out;
}
/* 2014 Artificer 20, Soul of Artifice: +1 to every saving throw per magic item you are attuned to (the 2024 Soul of Artifice has no such bonus) */
const soulOfArtificeSaves = c => edOf(c) === "2014" && !c.death?.dead && clsLv(c, "Artificer") >= 20 ? artificerAttunedCount(c) : 0;
/* Paladin Aura of Protection (level 6, both editions): the Paladin adds their Charisma modifier (minimum +1) to their own saves while conscious. */
const auraOfProtectionSaves = c => classFeatureLevel(c, "Paladin") >= 6 && !c.death?.dead && !(c.hpCur <= 0) ? Math.max(1, (c.mods || {}).cha || 0) : 0;
const itemSaveBonus = c => protItems(c, false).reduce((s, p) => s + p.save, 0) + soulOfArtificeSaves(c) + auraOfProtectionSaves(c);
/* Clear, single-type passive resistances from complete catalog items follow the same equip/attunement lifecycle. */
function itemResistanceTypes(c) {
  const out = new Set(), types = "acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder";
  (c.inv || []).forEach(i => {
    if (!i) return;
    const ed = edOf(c), ref = inventoryCatalogItem(i, ed);
    if (!inventoryEffectActive(i, ref)) return;
    // Both one- and multi-type text uses the active edition/source gate. The raw catalog may
    // contain an uncertified 2014 transcription, which must stay visible but never grant effects.
    const text = inventoryActiveRuleText(i, ref, ed);
    if (text) {
      const damageType = `(?:${types})`;
      const list = [...text.matchAll(new RegExp(`\\byou have resistance to (${damageType}(?:\\s*,\\s*(?:and\\s+)?${damageType}|\\s+and\\s+${damageType})*) damage\\b`, "gi"))];
      const clauses = [...text.matchAll(/\bresistance to\b/gi)];
      if (list.length === 1 && clauses.length === 1) {
        const sentenceStart = Math.max(text.lastIndexOf(".", list[0].index), text.lastIndexOf("!", list[0].index), text.lastIndexOf("?", list[0].index), text.lastIndexOf("\n", list[0].index)) + 1;
        const prefix = text.slice(sentenceStart, list[0].index).replace(/^\s*[-*•]\s*/, "").trim();
        const after = list[0].index + list[0][0].length;
        const sentenceEnd = text.slice(after).search(/[.!?\n]/);
        const suffix = sentenceEnd < 0 ? "" : text.slice(after, after + sentenceEnd).trim().replace(/\s+/g, " ");
        const directWearerClause = prefix === "" || /^while (?:you )?(?:wear|wearing|hold|holding) (?:this [a-z ]+|it|them),?$/i.test(prefix) ||
          /^in addition, while you hold (?:this [a-z ]+|the sword),$/i.test(prefix) ||
          /^while wearing this armor, you gain a \+1 bonus to (?:AC|Armor Class), you have advantage on saving throws against the Frightful Presence and breath weapons of dragons, and$/i.test(prefix) ||
          new RegExp(`^(?:${types}) resistance\\.$`, "i").test(prefix);
        const directContext = /^(?:|while you wear this armor|while wearing this armor|while wearing this (?:[a-z]+ )?ring|while you hold this staff|while holding this staff)$/i.test(suffix);
        const directPassiveTail = /^,?\s*and (?:you (?:have|are|gain)\b|can\s+(?!use\b|spend\b|expend\b|cast\b))/i.test(suffix) &&
          !/\b(?:if|when|while|until|unless|whenever|once|after|before|choose|can use|spend|expend|charge|cast)\b/i.test(suffix);
        const direct = directWearerClause && (directContext || directPassiveTail);
        const selected = direct ? [...list[0][1].matchAll(new RegExp(`\\b(${types})\\b`, "gi"))].map(match => match[1].toLowerCase()) : [];
        if (selected.length) selected.forEach(type => out.add(type));
      }
    }
    // SRD 5.1 Belt of Dwarvenkind: a wearer who isn't a dwarf has "Resistance against poison damage" (QA-2, 2026-12-08).
    if (ed === "2014" && ref?.kind === "magic" && !ref.src && /^belt of dwarvenkind$/i.test(String(ref.n || "").trim()) && c.race !== "Dwarf") out.add("poison");
    // The complete 2024 Ring of Elemental Command projection uses selected-plane shorthand.
    if (ed === "2024" && /^ring of elemental command \((?:air|earth|fire|water)\)$/i.test(String(i.n || "").trim())) {
      const text = inventoryActiveRuleText(i, ref, ed);
      const selected = [...text.matchAll(new RegExp(`\\bresist (${types}) damage\\b`, "gi"))];
      if (selected.length === 1) out.add(selected[0][1].toLowerCase());
    }
  });
  return [...out].sort();
}
/* Direct passive immunities from complete item text follow the same lifecycle and source guards. */
function itemDamageImmunities(c) {
  const out = new Set(), types = "acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder";
  const conditions = "blinded|charmed|deafened|exhaustion|frightened|grappled|incapacitated|invisible|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious";
  (c.inv || []).forEach(i => {
    if (!i) return;
    const ref = inventoryCatalogItem(i, edOf(c)), text = inventoryActiveRuleText(i, ref, edOf(c));
    if (!text) return;
    const found = [...text.matchAll(new RegExp(`\\byou have immunity to (?:(?:the (?:${conditions}) condition and )?)(${types}) damage\\b`, "gi"))];
    found.forEach(match => out.add(match[1].toLowerCase()));
    // The complete 2024 Ring of Elemental Command variant projection uses an owner-scoped shorthand.
    if (/^ring of elemental command \((?:air|earth|fire|water)\)$/i.test(String(i.n || "").trim())) {
      const projected = [...text.matchAll(new RegExp(`\\bhave immunity to (${types}) damage\\b`, "gi"))];
      projected.forEach(match => out.add(match[1].toLowerCase()));
    }
  });
  return [...out].sort();
}
/* Direct unconditional wearer vulnerabilities use the same guarded equipment lifecycle. */
function itemDamageVulnerabilities(c) {
  const out = new Set(), types = "acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder";
  (c.inv || []).forEach(i => {
    if (!i) return;
    const ref = inventoryCatalogItem(i, edOf(c)), text = inventoryActiveRuleText(i, ref, edOf(c));
    if (!text) return;
    const found = [...text.matchAll(new RegExp(`\\byou (?:have vulnerability to|are vulnerable to) (${types}) damage\\b`, "gi"))];
    found.forEach(match => out.add(match[1].toLowerCase()));
  });
  return [...out].sort();
}
function itemConditionImmunities(c) {
  const out = new Set(), conditions = "blinded|charmed|deafened|exhaustion|frightened|grappled|incapacitated|invisible|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious";
  (c.inv || []).forEach(i => {
    if (!i) return;
    const ref = inventoryCatalogItem(i, edOf(c)), text = inventoryActiveRuleText(i, ref, edOf(c));
    if (!text) return;
    const found = [...text.matchAll(new RegExp(`\\byou have immunity to the (${conditions}) condition\\b`, "gi"))];
    found.forEach(match => out.add(match[1].toLowerCase()));
  });
  return [...out].sort();
}
/* ---- armor class from equipped armor and shields ---- */
/* an item's name with the plain armor or weapon it is made from, when the name doesn't already say it: "Armor +1 (Plate Armor)" (C7 IDEA-5) */
const gearLabel = (i, base) => { const n = String(i.n || ""), b = String(base?.n || ""); return b && !n.toLowerCase().includes(b.toLowerCase().replace(/ armor$/, "")) ? `${n} (${b})` : n; };
const ARMOR_MAGIC = { "dwarven plate": 2, "dragon scale mail": 1, "elven chain": 1 };
// the standard armor (or shield) an inventory item is: its Items-tab entry, else armor named in its name, notes or magic type
function eqArmorOf(i, ed, ref = inventoryCatalogItem(i, ed)) {
  itLoad();
  if (ref?.archiveManual) return null;
  if (/^barding\b/i.test(ref?.n || i.n || "")) return null; /* a mount's armor, not the character's (QA-13) */
  const legacyArmor = customItemArmorHeading(ref);
  if (ref?.kind === "custom" && ref.cat && !/(^| )Armor$|^Shield$/.test(ref.cat) && !legacyArmor) return null;
  const catalogChoices = inventoryArmorChoices(ref, ed);
  const choices = catalogChoices.length || !legacyArmor ? catalogChoices : inventoryArmorChoices({ type: legacyArmor }, ed);
  const L = choices.length ? choices : IT.data[ed].filter(x => eqIsArmor(x) && !/^barding\b/i.test(x.n));
  const forms = x => { const n = x.n.toLowerCase(); return [n, n.replace(/ armor$/, "")]; };
  const hits = t => { t = String(t || "").toLowerCase(); return L.filter(x => forms(x).some(f => new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t))); };
  const chosen = choices.find(x => x.n === i.baseArmor);
  if (chosen) return chosen;
  const best = H => H.sort((a, b) => b.n.length - a.n.length)[0];
  { const H = hits(i.n); if (H.length) return best(H); }
  if (eqIsArmor(ref)) return ref;
  { const H = hits(i.note); if (H.length) return best(H); }
  if (choices.length) return choices.length === 1 ? choices[0] : null;
  if (ref && ref.type) { const H = hits(ref.type.replace(/^armor\s*/i, "")); if (H.length) return best(H); }
  return null;
}
function eqArmorBonus(i, ed) {
  const ref = inventoryCatalogItem(i, ed);
  if (ref?.archiveManual || itemRulesIncomplete(ref) || (inventoryNeedsAttunement(i, ref) && !i.attuned)) return 0;
  const t = (i.n + " " + (i.note || "")).toLowerCase(), named = inventoryEnhancement(i, ref, "armor");
  return named || Object.entries(ARMOR_MAGIC).reduce((v, [k, b]) => t.includes(k) ? b : v, 0);
}
function mediumArmorMasterFormula(c,armor,formula){
  if(armor&&formula?.dex&&formula.cap===2&&armorKind(armor)==="medium"&&effScore(c,"dex")>=16&&featTaken(c,"Medium Armor Master"))return {...formula,cap:3};
  return formula;
}
function pcWornArmor(c) {
  const ed = edOf(c), m = c.mods, eq = (c.inv || []).filter(i => i.eq && (+i.qty || 0) > 0);
  const equipped = eq.map(i => {
    const ref = inventoryCatalogItem(i, ed);
    const baseAC = inventoryEffectActive(i, ref) ? customItemCombat(ref).baseAC || itemRuleOf(i, ref)?.baseAC || null : null;
    return { i, a: eqArmorOf(i, ed, ref), baseAC };
  });
  const worn = equipped.filter(x => x.a);
  const val = x => {
    const raw = x.a.st.find(([key]) => key === "Armor Class")?.[1];
    let formula = x.baseAC || itemArmorClassFormula(String(raw || "").replace(/^\+/, ""));
    formula=mediumArmorMasterFormula(c,x.a,formula);
    return formula ? itemArmorClassValue(formula, m.dex) + eqArmorBonus(x.i, ed) + artificerInfusionBonus(c, x.i, "armor") : 0;
  };
  const body = worn.filter(x => x.a.cat !== "Shield").sort((a, b) => val(b) - val(a))[0], shield = worn.filter(x => x.a.cat === "Shield").sort((a, b) => val(b) - val(a))[0];
  return {body,shield,val,equipped,worn};
}
/* a worn shield fills the off-hand, so a ranged weapon carried beside a one-handed sword cannot be in the other hand (Dueling) */
const shieldHeldForStyle = c => pcWornArmor(c).shield != null;
function pcAC(c) {
  const ed=edOf(c),m=c.mods,{body,shield,val,equipped,worn}=pcWornArmor(c);
  const parts = [], warn = [], fx = c.fx || {}, T = armorTraining(c), F = pcFx(c);
  let ac, speedPen = 0, stealthDis = false, untrained = false;
  if (body) {
    ac = val(body); parts.push(`${gearLabel(body.i, body.a)} ${ac}`);
    const BR = itemRuleActive(body.i, inventoryCatalogItem(body.i, ed)) || {};
    if (!T.has(armorKind(body.a)) && !BR.trained) { untrained = true; warn.push(`not trained in ${armorKind(body.a)} armor: disadvantage on STR and DEX checks, saves and attacks, and no spellcasting`); }
    const req = armorerArcaneArmorActive(c,body.i.id) || BR.noStr ? 0 : +((body.a.st.find(([k]) => k === "Strength") || [])[1] || 0);
    if (req && effScore(c, "str") < req && !(edOf(c)==="2014"&&c.race==="Dwarf")) { speedPen = 10; warn.push(`STR ${effScore(c, "str")} is below ${body.a.n}'s ${req}: speed −10 ft`); }
    if (!BR.noStealth && (body.a.st.find(([k]) => k === "Stealth") || [])[1] === "Disadvantage") stealthDis = !(ed==="2014"&&armorKind(body.a)==="medium"&&featTaken(c,"Medium Armor Master"));
    if (hasStyle(c, "Defense")) { ac += 1; parts.push("Defense +1"); }
  }
  else {
    const opts = [[10 + m.dex, "No armor (10 + DEX)"]];
    if (fx.mageArmor) opts.push([13 + m.dex, "Mage Armor (13 + DEX)"]);
    for (const { i, a, baseAC } of equipped) {
      if (!a && baseAC) opts.push([itemArmorClassValue(baseAC, m.dex), `${i.n} (${itemArmorClassText(baseAC)})`]);
    }
    if (characterSubclassLevel(c,"Bard","College of Dance")>=3 && !shield) opts.push([10 + m.dex + m.cha, "Dazzling Footwork (10 + DEX + CHA)"]);
    F.acUnarm.forEach(o => opts.push(o));
    // 2014 multiclassing retains only the first acquired Unarmored Defense.
    // Revised AC calculations remain alternatives, never cumulative.
    const defenseClasses=[c.cls,...(c.multi||[]).map(x=>x.cls)].map(baseClassOf).filter(k=>k==="Barbarian"||k==="Monk");
    const allowed=ed==="2014"?defenseClasses.slice(0,1):defenseClasses;
    if (allowed.includes("Barbarian")) opts.push([10 + m.dex + m.con, "Unarmored Defense (10 + DEX + CON)"]);
    if (allowed.includes("Monk") && !shield) opts.push([10 + m.dex + m.wis, "Unarmored Defense (10 + DEX + WIS)"]);
    const B = subBonusOf(c); if (B.ac) opts.push(B.ac);
    const best = opts.sort((a, b) => b[0] - a[0])[0]; ac = best[0]; parts.push(`${best[1]} ${best[0]}`);
  }
  if (shield) {
    const sv = val(shield); ac += sv; parts.push(`${gearLabel(shield.i, shield.a)} +${sv}`);
    if (!T.has("shield")) { untrained = true; warn.push("not trained with shields: disadvantage on STR and DEX checks, saves and attacks, and no spellcasting"); }
  }
  protItems(c, !!(body || shield)).forEach(p => {
    if (p.custom && worn.some(x => x.i === p.i)) return;
    if (p.ac) { ac += p.ac; parts.push(`${p.i.n} +${p.ac}`); }
    else if (p.why) warn.push(`${p.i.n}: ${p.why}`);
  });
  for (const { i, rule } of itemRulesOn(c)) { if (rule.ac) { ac += rule.ac; parts.push(`${i.n} +${rule.ac}`); } if (rule.needsVariant) warn.push(`${i.n}: choose its kind in Item details`); }
  for (const { i, a } of equipped) if (!a && !/^barding\b/i.test(i.n) && inventoryArmorChoices(inventoryCatalogItem(i, ed), ed).length > 1) warn.push(`${i.n}: choose its base armor in Item details`);
  /* 2014 Dual Wielder: +1 AC while wielding a separate melee weapon in each hand (two equipped melee weapons, no shield) */
  if(ed==="2014"&&featTaken(c,"Dual Wielder")&&!shield&&generalFeatHeldWeapons(c).filter(w=>w.melee).length>=2){ac+=1;parts.push("Dual Wielder +1");}
  if(revisedEberronSpecies(c,"warforged")){ac+=1;parts.push("Integrated Protection +1");}
  if(wowLineage(c,"tauren")==="Taunka"){ac+=1;parts.push("Taunka +1");}
  if (+c.hbAc) { ac += +c.hbAc; parts.push(`homebrew ${sgn(+c.hbAc)}`); }
  if (+c.acBonus) { ac += +c.acBonus; parts.push(`Other ${sgn(+c.acBonus)}`); } /* the player's own extra AC (Other AC bonus on the sheet; imported from a file's misc AC) */
  if (fx.shieldOfFaith) { ac += 2; parts.push("Shield of Faith +2"); }
  if (fx.shield) { ac += 5; parts.push("Shield spell +5"); }
  if (fx.haste) { ac += 2; parts.push("Haste +2"); }
  F.ac.forEach(([v, l]) => { ac += v; parts.push(`${l} +${v}`); });
  if (fx.barkskin) { const min = ed === "2024" ? 17 : 16; if (ac < min) { parts.length = 0; parts.push(`Barkskin (at least ${min})`); ac = min; } }
  if (F.acMin && ac < F.acMin[0]) { parts.length = 0; parts.push(`${F.acMin[1]} (at least ${F.acMin[0]})`); ac = F.acMin[0]; }
  if (F.form) {
    ac = F.form.ac; parts.length = 0; parts.push(`${F.form.name} ${F.form.ac}${F.form.acNote ? ` (${F.form.acNote})` : ""}`); warn.length = 0; untrained = false; speedPen = 0; stealthDis = false;
    if (fx.shieldOfFaith) { ac += 2; parts.push("Shield of Faith +2"); } if (fx.shield) { ac += 5; parts.push("Shield spell +5"); } if (fx.haste) { ac += 2; parts.push("Haste +2"); }
  }
  return { ac, src: parts.join(" + "), warn: [...new Set(warn)], speedPen, stealthDis, untrained, bodyKind: body ? armorKind(body.a) : "", bodyId: F.form ? "" : body?.i?.id || "", shieldOn: !!shield };
}
/* ---- movement speed: species base, class and subclass features, feats, armor and spells ---- */
const featTaken = (c, n) => (c.feats || []).some(x => x.f.replace(/ \(.*$/, "") === "Feat: " + n);
const unarmoredMove = lv => lv >= 18 ? 30 : lv >= 14 ? 25 : lv >= 10 ? 20 : lv >= 6 ? 15 : lv >= 2 ? 10 : 0;
/* carrying: items × quantity, plus coins (50 to the pound); capacity STR × 15, doubled for Powerful Build */
function pcLoad(c) {
  const items = (c.inv || []).reduce((t, i) => t + invRowWeight(c, i) * (+i.qty || 0), 0), coins = Object.values(c.coins || {}).reduce((t, n) => t + (+n || 0), 0) / 50;
  const str = effScore(c, "str"), big = ((c.traits || []).includes("Powerful Build") ? 2 : 1)*(speciesFormActive(c,"Large Form")?2:1);
  return { lb: Math.round((items + coins) * 10) / 10, cap: str * (tomeLineage(c,"minotaur","Bhain Kwai")?20:15) * big, enc: str * 5 * big, heavy: str * 10 * big, variant: !!c.varEnc && edOf(c) === "2014" };
}
function pcSpeed(c, A) {
  A = A || pcAC(c);
  const ed = edOf(c), lv = c.level, fx = c.fx || {}, has = n => (c.feats || []).some(f => f.f === n);
  const freeAction = (c.inv || []).some(i => {
    if (!i.eq || +i.qty <= 0 || !i.attuned) return false;
    const ref=inventoryCatalogItem(i,ed);
    return !itemRulesIncomplete(ref) && /^ring of free action$/i.test(ref?.n || i.n);
  });
  const R = raceInfo(ed, c.race, c.sub), base = R.speed || 30, parts = [`${raceLabel(c)} ${base}`], other = [];
  let sp = base;
  if (freeAction) other.push("Difficult terrain costs no extra movement (Ring of Free Action)");
  const add = (n, v) => { if (v) { sp += v; parts.push(`${n} ${v > 0 ? "+" : "−"}${Math.abs(v)}`); } };
  const FF = pcFx(c);
  if (FF.form) {
    const f = FF.form; sp = f.sp.walk || 0; parts.length = 0; parts.push(`${f.name} ${sp}`);
    if (fx.longstrider) add("Longstrider", 10);
    const k = fx.haste ? 2 : 1; if (k > 1) { sp *= 2; parts.push("Haste ×2"); }
    ["fly", "swim", "climb", "burrow"].forEach(t => { if (f.sp[t]) other.push(`${t.charAt(0).toUpperCase() + t.slice(1)} ${f.sp[t] * k} ft`); });
    return { speed: sp, src: parts.join(" + "), other };
  }
  if (has("Unarmored Movement") && !A.bodyKind && !A.shieldOn) add("Unarmored Movement", unarmoredMove(clsLv(c, "Monk")));
  if (has("Fast Movement") && A.bodyKind !== "heavy") add("Fast Movement", 10);
  const roving=ed==="2024"&&clsLv(c,"Ranger")>=6;
  if(roving&&A.bodyKind!=="heavy")add("Roving",10);
  if(rogueSubLv(c,"Scout")>=9)add("Superior Mobility",10);
  if(armorerArcaneArmorActive(c,A.bodyId,"Infiltrator"))add("Infiltrator Arcane Armor",5);
  if (+c.hbSpeed) add("homebrew", +c.hbSpeed);
  if (featTaken(c, "Mobile")) add("Mobile", 10);
  if (featTaken(c, "Speedy")) add("Speedy", 10);
  if(revisedDragonmarkDefinition(c,"Mark of Passage"))add("Courier's Speed",5);
  if (ed==="2024"&&featTaken(c, "Boon of Speed")) add("Boon of Speed", 30);
  add("Aura of Alacrity", subBonusOf(c).speed);
  if (A.speedPen) add("heavy armor without the Strength", -A.speedPen);
  if (fx.longstrider) add("Longstrider", 10);
  const F = pcFx(c);
  F.speed.forEach(([v, l]) => add(l, v));
  if (fx.haste) { sp *= 2; parts.push("Haste ×2"); }
  if (F.mult !== 1) { sp *= F.mult; parts.push(`×${F.mult}`); }
  const LD = pcLoad(c);
  if (LD.variant && LD.lb > LD.heavy) add("heavily encumbered", -20); else if (LD.variant && LD.lb > LD.enc) add("encumbered", -10);
  if (LD.lb > LD.cap && sp > 5) { parts.push(`over carrying capacity: 5 ft`); sp = 5; }
  const xn = exhOf(c);
  if (xn && ed === "2024") add(`exhaustion ${xn}`, -5 * xn);
  if (xn >= 2 && xn < 5 && ed === "2014") { sp = Math.floor(sp / 2); parts.push("exhaustion: halved"); }
  const stop = ["grappled", "restrained", "paralyzed", "petrified", "unconscious", ...(ed === "2014" ? ["stunned"] : [])].find(k => condOn(c, k)) /* 2014 Stunned: "can't move" */ || (ed === "2014" && xn >= 5 ? "exhaustion" : "");
  if (stop) { sp = 0; parts.push(`${stop}: speed 0`); }
  sp = Math.max(0, sp);
  const mv = v => v === "speed" ? sp : v === "2speed" ? 2 * sp : v;
  const fly = Math.max(fx.fly ? 60 : 0, F.fly != null ? mv(F.fly) || 0 : 0), boots = itemRulesOn(c).find(x => x.rule.fly);
  if (boots && sp > fly) other.push(`Fly ${sp} ft (${boots.i.n})`); else if (fly) other.push(`Fly ${fly} ft`);
  for (const { rule } of itemRulesOn(c)) if (rule.flyNote) other.push(rule.flyNote);
  const spider=revisedRavenloftSpecies(c,"dhampir");
  const athlete=ed==="2024"&&featTaken(c,"Athlete");
  if (F.climb != null || roving || spider || athlete) other.push(`Climb ${stop?0:Math.max(roving||spider||athlete?sp:0,F.climb!=null?mv(F.climb):0)} ft`);
  if(featTaken(c,"Athlete"))other.push("Athlete: stand from Prone for 5 ft; running jumps need 5 ft of prior movement"+(ed==="2014"?"; climbing costs no extra movement":""));
  if(ed==="2024"&&featTaken(c,"Speedy"))other.push("Speedy: Dash removes extra Difficult Terrain costs for the rest of your turn; incoming Opportunity Attacks have disadvantage");
  if(spider&&totalLv(c)>=3)other.push("Spider Climb: hands-free movement on walls and ceilings");
  const depths=hasChoice(c,"Eldritch Invocations","depths");
  const seaDruid=characterSubclassLevel(c,"Druid","Circle of the Sea")>=6;
  if (R.swim || F.swim != null || roving || depths || seaDruid)
    other.push(`Swim ${stop?0:Math.max(roving||depths||seaDruid?sp:0,mv(F.swim)||0,mv(R.swim)||0)} ft`);
  if(speciesBreathesAirWater(c))other.push("Breathe air and water (species)");
  if (ed === "2014" && (c.race === ELEMENTAL_EVIL_GENASI||isMultiverseGenasi(c))) {
    if (c.sub === "Air Genasi" && !c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))) other.push("Hold your breath indefinitely (Unending Breath)");
    if (c.sub === "Earth Genasi") other.push(c.race===ELEMENTAL_EVIL_GENASI?"Earth or stone difficult terrain costs no extra movement (Earth Walk)":"Walking across difficult terrain on ground or a floor costs no extra movement (Earth Walk)");
  }
  if(halflingPassThrough(c,"Gargantuan"))other.push("Halfling Nimbleness: move through larger creatures' spaces; apply normal movement costs and do not end in an occupied space");
  if(tomeSpeciesTrait(c,"alseid","Quadruped"))other.push("Quadruped: ladders and stairs are difficult terrain; squeeze through humanoid-sized access openings");
  if(tomeSpeciesTrait(c,"alseid","Woodfriend"))other.push("Woodfriend: in forests, leave no tracks and know true north");
  if(tomeSpeciesTrait(c,"erina","Digger"))other.push("Burrow "+(stop?0:20)+" ft (earth and sand only; not mud, ice or rock)");
  if(tomeSpeciesTrait(c,"darakhul","Undead Vitality")||tomeSpeciesTrait(c,"gearforged","Construct Vitality"))other.push("No breathing required (species)");
  if(tomeSpeciesTrait(c,"minotaur","Labyrinth Sense"))other.push("Labyrinth Sense: retrace a previously traveled path without a check");
  if(tomeLineage(c,"minotaur","Bhain Kwai"))other.push("Wetland Dweller: no extra movement cost in mud or water up to waist depth");
  if(tomeLineage(c,"minotaur","Boghaid"))other.push("Highlander and Wooly: high-altitude adaptation and protection against cold weather");
  if(depths)other.push("Breathe underwater (Gift of the Depths)");
  if (ed === "2024" && characterSubclassLevel(c,"Rogue","Thief")>=3) other.push(`Climb ${sp} ft`);
  if (rogueSubLv(c,"Cat Burglar")>=3) other.push(`Climb ${sp} ft (Up, Over, and In)`);
  if (has("Unarmored Movement") && clsLv(c, "Monk") >= 9 && !A.bodyKind && !A.shieldOn) other.push("Run up walls and across liquids on your turn");
  return { speed: sp, src: parts.join(" + "), other };
}
function pcSpeedApply(c, A) {
  const S = pcSpeed(c, A);
  if (c.speedManual === undefined) { // characters saved before this: their speed counts as typed only if it isn't one the app worked out
    const R = raceInfo(edOf(c), c.race, c.sub), gen = [S.speed, R.speed, R.speed + (+c.subSpd || 0) - (+c.armSpd || 0)];
    c.speedManual = c.speed !== "" && c.speed !== undefined && !gen.includes(+c.speed);
  }
  c.speedAuto = S.speed; c.speedSrc = S.src; c.speedOther = S.other;
  if (!c.speedManual) c.speed = S.speed;
}
function rcSpeedLine(c) {
  if (c.speedAuto === undefined) return "";
  const other = (c.speedOther || []).length ? ` · ${c.speedOther.map(esc).join(" · ")}` : "";
  return c.speedManual
    ? `<p class="hint" style="margin:8px 0 0">Speed is set by hand to <b>${esc(c.speed)} ft</b>. Your features and gear give <b>${c.speedAuto} ft</b> (${esc(c.speedSrc)})${other}. <button class="btn sm" type="button" data-spdauto="1">Use calculated speed</button></p>`
    : `<p class="hint" style="margin:8px 0 0">Speed <b>${c.speedAuto} ft</b>: ${esc(c.speedSrc)}${other}.</p>`;
}
// keep the AC field in step with equipment unless it was typed in by hand
function pcACApply(c) {
  if (!c.kitMoved) return;
  const A = pcAC(c);
  armorerArcaneArmorCleanup(c,A.bodyId);
  if (c.acManual === undefined) { // characters saved before this: their AC counts as hand-set only if it matches none of the generated values
    const gen = [A.ac, c.acAuto, CLASS_DATA[c.cls] ? CLASS_DATA[c.cls].ac(c.mods)[0] : null, c.cls === "Sorcerer" ? 13 + c.mods.dex : null, (subBonusOf(c).ac || [])[0]];
    c.acManual = c.ac !== "" && c.ac !== undefined && !gen.includes(+c.ac);
  }
  c.acAuto = A.ac; c.acAutoSrc = A.src; c.acWarn = A.warn; c.acStealthDis = A.stealthDis; c.armorUntrained = A.untrained;
  pcSpeedApply(c, A);
  if (!c.acManual) { c.ac = A.ac; c.acSrc = A.src; }
}
const disMark = `<span class="dis" title="Disadvantage: armor or shield you aren't trained with">D</span>`;
function rcACLine(c) {
  if (!c.kitMoved || c.acAuto === undefined) return "";
  const fx = c.fx || {};
  const toggles = `<div class="row" style="flex-wrap:wrap;gap:6px 16px;margin-top:10px"><span class="muted" style="flex:0 0 auto;font-size:14px">Spell effects:</span>${[["mageArmor", "Mage Armor (13 + DEX, no armor)"], ["shieldOfFaith", "Shield of Faith (+2 AC)"], ["shield", "Shield (+5 AC)"], ["haste", "Haste (+2 AC, double speed)"], ["barkskin", `Barkskin (AC at least ${edOf(c) === "2024" ? 17 : 16})`], ["longstrider", "Longstrider (+10 ft)"], ["fly", "Fly (60 ft)"]].map(([k, l]) => `<label style="flex:0 1 auto;min-width:0;display:inline-flex;align-items:center;gap:6px;font-size:14px;cursor:pointer"><input type="checkbox" data-fx="${k}" ${fx[k] ? "checked" : ""}>${l}</label>`).join("")}</div>`;
  const warn = (c.acWarn || []).map(w => `<div class="enc" style="margin-top:6px">⚠ ${esc(w.charAt(0).toUpperCase() + w.slice(1))}.</div>`).join("") + (c.acStealthDis ? `<p class="hint" style="margin:6px 0 0">Your armor gives disadvantage on Stealth checks.</p>` : "");
  const other = `<label class="lbl ac-other">Other AC bonus <input type="number" data-acbonus="1" value="${esc(+c.acBonus || 0)}" min="-10" max="20" aria-label="Other AC bonus, for magic items or features the Forge doesn't count"></label>`;
  return toggles + other + warn + (c.acManual
    ? `<p class="hint" style="margin:10px 0 0">Armor class is set by hand to <b>${esc(c.ac)}</b>. Your equipment gives <b>${c.acAuto}</b> (${esc(c.acAutoSrc)}). <button class="btn sm" type="button" data-acauto="1">Use equipment AC</button></p>`
    : `<p class="hint" style="margin:10px 0 0">Armor class <b>${c.acAuto}</b>: ${esc(c.acAutoSrc)}.</p>`);
}
const ATK_F = { strMelee: a => a.melee && a.ab === "str", strWeapon: a=>a.ab==="str"&&(a.iid||a.unarmed), weapon: a => !!a.iid, meleeWeapon:a=>!!a.iid&&a.melee, melee: a => !!a.melee, ranged: a => !a.melee, unarmed: a => !!a.unarmed, all: () => true };
function revisedPolearmEligible(c,a){
  return edOf(c)==="2024"&&featTaken(c,"Polearm Master")&&!!a.iid&&a.melee&&!a.poleStrike&&(["spear","quarterstaff"].includes(String(a.weaponName).toLowerCase())||a.heavy&&a.reach);
}
function revisedHeavyMasteryEligible(c,a){
  return edOf(c)==="2024"&&featTaken(c,"Great Weapon Master")&&!!a.iid&&a.heavy&&!a.poleStrike&&!a.unarmed&&!a.beast&&!a.save;
}
function revisedPoleStrike(c,a){
  if(!revisedPolearmEligible(c,a))return null;
  const modifier=a.mod+(a.dmgB||0)+(a.duel||0);
  return {...a,name:a.name+" · Pole Strike",poleStrike:true,heavy:false,reach:a.reach,die:"1d4",type:"bludgeoning",dmg:"1d4"+(modifier?sgn(modifier):""),tags:(a.tags||[]).filter(t=>!t.startsWith("Mastery:")),alt:"Bonus Action only after a qualifying Attack-action attack; confirm timing and weapon in hand."};
}
function revisedDualWieldAttack(c,a,weapons,kind){
  if(edOf(c)!=="2024"||!a.iid||a.poleStrike||a.extraAttack||!a.die||!Number.isFinite(a.abilityMod))return null;
  const trigger=weapons.some(b=>b.iid&&b.iid!==a.iid&&b.light&&!b.poleStrike&&!b.extraAttack);
  if(!trigger)return null;
  const dual=kind==="dual"&&featTaken(c,"Dual Wielder")&&a.melee&&!a.twoH;
  const cross=kind==="crossbow"&&featTaken(c,"Crossbow Expert")&&a.crossbow&&a.light;
  if(!dual&&!cross)return null;
  // Remove only the positive ability modifier, not enchantment or other independent flat damage.
  const omit=dual&&!hasStyle(c,"Two-Weapon Fighting")?Math.max(0,a.abilityMod):0;
  const mod=a.mod+(a.dmgB||0)+(a.duel||0)-omit;
  return {...a,name:a.name+(dual?" · Dual Wielder":" · Light extra attack"),extraAttack:kind,heavy:false,dmg:/^\d*d\d+$/.test(a.die)?a.die+(mod?sgn(mod):""):String(Math.max(0,+a.die+mod)),alt:dual?"Confirm a different Light weapon Attack-action attack on your turn and an available Bonus Action.":"Confirm a different Light weapon Attack-action attack and its Light extra attack; apply Nick/Bonus Action timing at the table.",tags:(a.tags||[]).filter(t=>!t.startsWith("Mastery:"))};
}
function rangedFeatNotes(c,a){
  if(edOf(c)!=="2024"||!a.iid)return [];
  const notes=[];
  if(featTaken(c,"Sharpshooter")){notes.push("Sharpshooter: ranged weapon attacks ignore Half and Three-Quarters Cover");if(!a.melee)notes.push("no long-range or nearby-enemy disadvantage");}
  if(featTaken(c,"Crossbow Expert")&&a.crossbow)notes.push("Crossbow Expert: ignore Loading, load without a free hand, and ignore nearby-enemy disadvantage");
  return notes;
}
function unarmedStyleDie(c,attacks){
  return attacks.some(a=>a.iid&&!a.unarmed)||generalFeatShieldHeld(c)?6:8;
}
function greatWeaponStyleEligible(c,a){
  return hasStyle(c,"Great Weapon Fighting")&&!!a.iid&&a.melee&&a.twoH&&!a.poleStrike&&!a.extraAttack;
}
function armorerModelAttack(c){
 if(!c.armorerArcaneArmor)return null;
 const id=pcAC(c).bodyId, model=choiceOf(c,"Armor Model")[0];
 if(!armorerArcaneArmorActive(c,id,model))return null;
 const level=expansionSubclassLevel(c,"Artificer","Armorer"),revised=edOf(c)==="2024",improved=revised&&level>=9?1:0,perfected=revised&&level>=15;
 const stats=model==="Guardian"
    ? [revised?"Thunder Pulse":"Thunder Gauntlets",perfected?"1d10":"1d8","thunder","str",true,
       (revised?"":"Requires an empty gauntlet. ")+"Target has Disadvantage on attacks against others until your next turn starts."]
    :model==="Infiltrator"
    ? ["Lightning Launcher",perfected?"2d6":"1d6","lightning","dex",false,"90/300 ft. Add 1d6 Lightning to one launcher hit on each of your turns."]
    :model==="Dreadnaught"&&revised
    ? ["Force Demolisher",perfected?"2d6":"1d10","force","str",true,"Reach. On a hit, optionally move a target at least one size smaller up to 10 feet closer or farther."]
    :null;
 if(!stats)return null;
 const [name,die,type,physical,melee,altNote]=stats;
 const ab=c.mods.int>=c.mods[physical]?"int":physical,mod=c.mods[ab]+improved;
 return {name,iid:id,hit:mod+c.prof,die,mod,type,prof:true,melee,ab,altNote};
}
function pcAttacks(c) {
  const ed = edOf(c), out = [], SB = subBonusOf(c), m = c.mods, F = pcFx(c);
  if (F.form) {
    F.form.attacks.forEach(a => out.push({ ...a, altNote: F.form.magic ? "counts as magical" : "" }));
    F.attacks.forEach(a => out.push({ prof: true, ...a }));
    out.forEach(a => { a.tags = ["beast form"]; a.extra = []; a.dmgB = 0; });
    F.atk.forEach(x => out.filter(ATK_F[x.f] || ATK_F.all).forEach(a => { if (x.hit) a.hit += x.hit; if (x.dmg) a.dmgB += x.dmg; if (x.extra) a.extra.push(x.extra); if (x.adv || x.label) a.tags.push(x.adv || x.label); }));
    out.forEach(a => { const t = a.mod + a.dmgB; a.dmg = a.die ? a.die + (t ? sgn(t) : "") : String(Math.max(1, t)); a.alt = a.altNote || ""; });
    return out;
  }
  (c.inv || []).filter(i => i.eq && (+i.qty || 0) > 0).forEach(i => { const w = eqWeaponOf(i, ed), a = w && eqAttack(c, i, w); if (a) out.push(a); });
  out.push(...itemAmmoRows(c, out));
  const modelAttack=armorerModelAttack(c);if(modelAttack)out.push(modelAttack);
  const propulsion=artificerInfusionEquipped(c,"Arcane Propulsion Armor");
  if(propulsion){
    const ab=battleSmithLevel(c)>=3&&choiceOf(c,"Battle Ready Ability")[0]==="Intelligence"?"int":"str";
    out.push({name:"Arcane Propulsion gauntlet",iid:propulsion.id,hit:m[ab]+c.prof,die:"1d8",mod:m[ab],type:"force",prof:true,melee:true,thrown:true,ab,altNote:"Requires an empty hand. Thrown 20/60 ft, returns after the attack."});
  }
  if (monkMartialArts(c)) { const wm = Math.max(m.str, m.dex); out.push({ name: "Unarmed strike", hit: wm + c.prof, die: "1d" + maDie(c), mod: wm, type: "bludgeoning", prof: true, melee: true, unarmed: true, ab: m.dex > m.str ? "dex" : "str", ...(clsLv(c, "Monk") >= 6 ? { altNote: ed === "2024" ? "Empowered Strikes: may deal Force damage instead" : "Ki-Empowered Strikes: counts as magical" } : {}) }); }
  else if (!out.length||clsLv(c,"Monk")>=1||revisedRavenloftSpecies(c,"lupin")||featTaken(c,"Tavern Brawler")||hasStyle(c,"Unarmed Fighting")) out.push({ name: "Unarmed strike", hit: m.str + c.prof, die: "", mod: 1 + m.str, type: "bludgeoning", prof: true, melee: true, unarmed: true, ab: "str" });
  if(featTaken(c,"Tavern Brawler")){
    const strike=out.find(a=>a.unarmed&&a.name==="Unarmed strike");
    if(strike){
      // Preserve a larger Martial Arts die and the attack's existing ability modifier.
      if(!strike.die){strike.die="1d4";strike.mod=m.str;}
      if(ed==="2024")strike.tavernBrawlerReroll=true;
    }
  }
  if(hasStyle(c,"Unarmed Fighting")){
    const strike=out.find(a=>a.unarmed&&a.name==="Unarmed strike"),die=unarmedStyleDie(c,out);
    if(strike&&(!strike.die||+(strike.die.match(/d(\d+)/)?.[1]||0)<die)){strike.die="1d"+die;strike.mod=m.str;strike.hit=m.str+c.prof;strike.ab="str";}
  }
  if(revisedRavenloftSpecies(c,"lupin"))for(const strike of out.filter(x=>x.unarmed)){strike.type="slashing";strike.altNote="Feral Pounce: once per turn on an Attack-action hit, damage and Shove.";}
  if(featTaken(c,"Tavern Brawler"))for(const strike of out.filter(a=>a.unarmed&&a.name==="Unarmed strike")){
    const note=ed==="2024"?"Tavern Brawler: reroll damage dice showing 1 once; on an Attack-action hit, optionally push the target 5 ft once per turn.":"Tavern Brawler: after hitting on your turn, you may attempt a grapple as a bonus action.";
    strike.altNote=[strike.altNote,note].filter(Boolean).join(" ");
  }
  if(revisedRavenloftSpecies(c,"dhampir")){
    const ab=c.cls==="Monk"&&m.dex>m.str?"dex":"str";
    out.push({name:"Vampiric Bite",hit:m[ab]+c.prof,die:"1d4",mod:m.con,type:"piercing",prof:true,melee:true,unarmed:true,ab,altNote:"Unarmed Strike damage option; Constitution replaces the normal damage modifier. Empowerment requires actual piercing damage to a creature other than a Construct or Undead."});
  }
  if(azerothSpecies(c,"tauren"))out.push({name:"Tauren Horns",hit:m.str+c.prof,die:"1d6",mod:m.str,type:"piercing",prof:true,melee:true,unarmed:true,ab:"str",altNote:"Alternative damage option for an Unarmed Strike."});
  const natural=tomeNaturalStrike(c);
  if(natural)out.push(natural);
  if (characterSubclassLevel(c,"Rogue","Soulknife")>=3) {
    const bm = Math.max(m.str, m.dex), ab = m.dex > m.str ? "dex" : "str";
    out.push({ name: "Psychic Blade", hit: bm + c.prof, die: "1d6", mod: bm, type: "psychic", altNote: "thrown 60 ft"+(ed==="2024"?"; Vex; opportunity attack eligible":""), prof: true, melee: true, ab });
    out.push({ name: "Psychic Blade (bonus action)", hit: bm + c.prof, die: "1d4", mod: bm, type: "psychic", prof: true, melee: true, ab });
  }
  F.attacks.forEach(a => out.push({ prof: true, ...a }));
  const stature=armorerGiantStature(c);
  if(stature)for(const a of out.filter(a=>a.melee))a.altNote=[a.altNote,"Giant Stature: +"+stature.reach+" feet reach"].filter(Boolean).join(" ");
  out.forEach(a => { a.tags = a.itemTag ? [a.itemTag] : []; a.extra = a.itemDamage ? [a.itemDamage] : []; a.dmgB = 0; if (+c.atkBonus && (a.iid || a.unarmed)) { a.hit += +c.atkBonus; a.tags.push(`homebrew ${sgn(+c.atkBonus)}`); } });
  out.forEach(a=>{if(a.weaponDisadvantage)a.tags.push(`disadvantage (${a.weaponDisadvantage})`);});
  out.forEach(a=>{if(a.mastery)a.tags.push("Mastery: "+a.mastery+(classFeatureLevel(c,"Fighter")>=9?" (Tactical Master: Push, Sap or Slow may replace)":""));});
  if (SB.crit < 20) out.forEach(a => { if (a.iid || a.unarmed) a.crit = SB.crit; });
  // fighting styles
  const melee = out.filter(a => a.iid && a.melee);
  if (hasStyle(c, "Dueling") && melee.length === 1 && out.filter(a=>a.iid&&(a.melee||!shieldHeldForStyle(c))).length===1 && !melee[0].twoH) { melee[0].duel = 2; melee[0].tags.push("Dueling +2"); }
  if (hasStyle(c, "Archery")) out.filter(a => a.iid && !a.melee).forEach(a => { a.hit += 2; a.tags.push("Archery +2"); });
  if (hasStyle(c, "Thrown Weapon Fighting")) out.filter(a => a.thrown).forEach(a => { a.thrownB = 2; a.tags.push("Thrown Weapon Fighting +2"); });
  if (hasChoice(c, "Hunter's Prey", "colossus")) out.filter(a => a.iid).forEach(a => a.extra.push("1d8 vs wounded, once per turn"));
  for(const a of out.filter(a=>a.pact)){
    a.tags.push("Pact weapon");
    if(hasChoice(c,"Eldritch Invocations","thirst"))a.tags.push(hasChoice(c,"Eldritch Invocations","devouring")?"3 pact weapon attacks per Attack action":"2 pact weapon attacks per Attack action");
    if(hasChoice(c,"Eldritch Invocations","lifedrinker")){
      if(ed==="2014")a.extra.push(Math.max(1,m.cha)+" necrotic (Lifedrinker)");
      else a.extra.push("1d6 necrotic, psychic or radiant once per turn (Lifedrinker); optional Hit Die healing");
    }
  }
  // Radiant Strikes is an attack rider, never a separate spell-slot cost.
  if(ed==="2024"&&clsLv(c,"Paladin")>=11)out.filter(a=>a.unarmed||(a.iid&&a.melee)).forEach(a=>a.extra.push("1d8 radiant (Radiant Strikes)"));
  /* 2014 Improved Divine Smite (level 11): every melee weapon hit deals an extra 1d8 radiant; it does not apply to Unarmed Strikes. */
  if(ed==="2014"&&clsLv(c,"Paladin")>=11)out.filter(a=>a.iid&&a.melee).forEach(a=>a.extra.push("1d8 radiant (Improved Divine Smite)"));
  if(ed==="2024"&&clsLv(c,"Death Knight")>=11)out.filter(a=>a.unarmed||(a.iid&&a.melee)).forEach(a=>a.extra.push("1d8 necrotic (Runic Strikes)"));
  /* Cleric Divine Strike (2014 domain feature, or the 2024 Blessed Strikes choice) is a once-per-turn rider on weapon attacks */
  const strike=clericDivineStrike(c);
  if(strike)out.filter(a=>a.iid).forEach(a=>a.extra.push(`${strike.dice} ${strike.type} (Divine Strike, once per turn)`));
  // active abilities
  F.atk.forEach(x => out.filter(ATK_F[x.f] || ATK_F.all).forEach(a => { if (x.hit) a.hit += x.hit; if (x.dmg) a.dmgB += x.dmg; if (x.extra) a.extra.push(x.extra); if (x.adv) a.tags.push(x.adv); else if (x.label) a.tags.push(x.label); }));
  const A = pcAC(c);
  if (A.untrained) out.forEach(a => { if (["str", "dex"].includes(a.ab) || !a.ab) a.armorDis = true; });
  // final damage text
  out.forEach(a => {
    if (a.die === undefined) return;
    const t = a.mod + a.dmgB, alts = [];
    a.dmg = a.die ? a.die + (t + (a.duel || 0) ? sgn(t + (a.duel || 0)) : "") : String(Math.max(1, t));
    if (a.two) alts.push(`${a.two}${t ? sgn(t) : ""} two-handed`);
    if (a.thrownB) alts.push(`thrown ${a.die}${sgn(t + a.thrownB)}`);
    if (a.altNote) alts.push(a.altNote);
    a.alt = alts.join(", ");
  });
  for(const a of out.slice()){
    const notes=rangedFeatNotes(c,a);if(notes.length)a.alt=[a.alt,...notes].filter(Boolean).join(", ");
    if(revisedHeavyMasteryEligible(c,a))a.alt=[a.alt,"Heavy Weapon Mastery: +"+c.prof+" damage on a confirmed Attack-action hit on your turn"].filter(Boolean).join(", ");
    const pole=revisedPoleStrike(c,a);if(pole)out.push(pole);
  }
  const ordinary=out.filter(a=>a.iid&&!a.poleStrike&&!a.extraAttack&&!a.ammoRow);
  for(const a of ordinary)for(const kind of ["dual","crossbow"]){const extra=revisedDualWieldAttack(c,a,ordinary,kind);if(extra)out.push(extra);}
  const coldBlade=coldFireBladeAttack(c);if(coldBlade)out.push(coldBlade);
  return out;
}
const atkLine = a => `<b>${esc(a.name)}</b>: ${a.save ? esc(a.save) : `${esc(sgn(a.hit))} to hit`}, ${esc(a.dmg)}${a.type ? " " + esc(a.type) : ""} damage${(a.extra || []).length ? ` + ${a.extra.map(esc).join(" + ")}` : ""}${a.alt ? ` <span class="muted">(${esc(a.alt)})</span>` : ""}${(a.tags || []).map(t => ` <span class="tag">${esc(t)}</span>`).join("")}${a.crit ? ` <span class="tag">crit ${esc(a.crit)}–20</span>` : ""}${a.armorDis ? ` <span class="tag">disadvantage: armor</span>` : ""}${a.prof === false ? ` <span class="tag">not proficient</span>` : ""}${a.needsAtt ? ` <span class="tag">${a.magic ? `attune for +${esc(a.magic)}` : "magic requires attunement"}</span>` : ""}`;

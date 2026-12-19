/* 13c-dice-conditions-casting.js: My Characters: conditions, exhaustion, concentration, death saves, the dice roller and roll dock, and casting from the sheet. */

/* ---- conditions, exhaustion, concentration, death saves and the dice roller (My Characters) ---- */
const CONDS = [
  ["blinded", "Blinded", "You can't see; attack rolls against you have advantage and yours have disadvantage."],
  ["charmed", "Charmed", "You can't attack the charmer, and it has advantage on social checks against you."],
  ["deafened", "Deafened", "You can't hear and automatically fail checks that need hearing."],
  ["frightened", "Frightened", "Disadvantage on ability checks and attacks while the source is in sight; you can't move closer to it."],
  ["grappled", "Grappled", "Your speed is 0."],
  ["incapacitated", "Incapacitated", "You can't take actions or reactions. Concentration ends."],
  ["invisible", "Invisible", "Your attack rolls have advantage, and attacks against you have disadvantage."],
  ["paralyzed", "Paralyzed", "Incapacitated, speed 0, you fail STR and DEX saves, and hits within 5 ft are critical hits."],
  ["petrified", "Petrified", "Turned to stone: incapacitated, speed 0, you fail STR and DEX saves, and resist all damage."],
  ["poisoned", "Poisoned", "Disadvantage on attack rolls and ability checks."],
  ["prone", "Prone", "Disadvantage on your attacks; melee attacks against you have advantage. Standing up costs half your speed."],
  ["restrained", "Restrained", "Speed 0; disadvantage on your attacks and DEX saves; attacks against you have advantage."],
  ["stunned", "Stunned", "Incapacitated; you fail STR and DEX saves, and attacks against you have advantage."],
  ["unconscious", "Unconscious", "Incapacitated and prone, you drop what you hold, fail STR and DEX saves, and hits within 5 ft are critical hits."]
];
/* the full rules of a condition in the character's rule set (C5, 2026-12-08): SRD 5.1 for 2014, the SRD 5.2.1 glossary for 2024.
   SRD_CONDITION_RULES is written into the code by tools/build.mjs from data/srd-5.1-conditions.json and data/srd-2024-glossary.json */
function conditionRule(ed, k) { const set = SRD_CONDITION_RULES[ed === "2024" ? "2024" : "2014"]; return Object.hasOwn(set, k) ? set[k] : null; }
/* SRD rules text with its pipe tables drawn as real tables (QA, C5): text lines stay as written, a run of "| a | b |" lines becomes a table */
function srdTextHTML(text) {
  const out = []; let buf = [], tbl = [];
  const row = l => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(x => x.trim());
  const flushText = () => { const t = buf.join("\n").replace(/^\n+|\n+$/g, ""); if (t) out.push(`<div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(t)}</div>`); buf = []; };
  const flushTable = () => {
    const rows = tbl.filter(l => !/^\|[\s:|-]+\|$/.test(l.trim())).map(row);
    if (rows.length) out.push(`<div style="overflow-x:auto"><table class="srd-table"><thead><tr>${rows[0].map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    tbl = [];
  };
  for (const l of String(text || "").split("\n")) {
    if (/^\s*\|.*\|\s*$/.test(l)) { if (buf.length) flushText(); tbl.push(l); }
    else { if (tbl.length) flushTable(); buf.push(l); }
  }
  if (tbl.length) flushTable(); flushText();
  return out.join("");
}
function conditionRulesHTML(ed, k, label = "Full rules") {
  const r = conditionRule(ed, k); if (!r) return "";
  return `<details class="cond-rules"><summary>${esc(label)}</summary>${srdTextHTML(r.text)}<p class="hint">${ed === "2024" ? "SRD 5.2.1 rules glossary" : "SRD 5.1, Appendix PH-A"}, ${r.page.includes("–") ? "pp." : "p."} ${esc(r.page)} (CC BY 4.0).</p></details>`;
}
/* rule links (C5): the conditions a piece of rules text names, each with its full rules in that rule set */
function conditionLinksHTML(ed, text) {
  const t = String(text || ""), keys = [...CONDS.map(([k]) => k), "exhaustion"].filter(k => new RegExp(`\\b${k}\\b${k === "prone" ? "(?!\\s+(?:to|toward|towards)\\b)" : ""}`, "i").test(t) /* "prone to error" isn't the condition */);
  if (!keys.length) return "";
  return `<div class="cond-links"><p class="hint" style="margin-bottom:2px">Conditions named here (${ed === "2024" ? "2024" : "2014"} rules):</p>${keys.map(k => conditionRulesHTML(ed, k, k[0].toUpperCase() + k.slice(1))).join("")}</div>`;
}
const COND_INCAP = ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"];
const condOn = (c, k) => !!(c.conds || {})[k];
/* turn one of the 14 conditions on or off on a character (the sheet's buttons, the live table's chooser and Status panel):
   species protection, Unconscious's automatic flag, an incapacitating condition ending concentration, then pcRecompute.
   o.items: false skips item immunities (the sheet's own buttons, which never checked them). Doesn't save: callers do.
   Returns { ok: true, msg } (msg: a note to show, or "") or { ok: false, msg } when refused */
function pcCondToggle(c, k, on, cause = "other", o = {}) {
  if (!c || !CONDS.some(([x]) => x === k)) return { ok: false, msg: "That isn't a condition." };
  const protection = on && speciesConditionProtection(c, k, cause);
  if (protection) return { ok: false, msg: protection };
  if (on && o.items !== false && itemConditionImmunities(c).includes(k)) return { ok: false, msg: `${c.name || "This character"} is immune to ${k}.` };
  c.conds = { ...(c.conds || {}) }; if (on) c.conds[k] = true; else delete c.conds[k];
  if (k === "unconscious") delete c.condAuto;
  let msg = "";
  if (c.conds[k] && COND_INCAP.includes(k) && c.conc) { msg = `${cap1(k)}: concentration on ${c.conc.spell} ends.`; delete c.conc; delete c.concCheck; }
  pcRecompute(c);
  return { ok: true, msg };
}
const exhOf = c => clamp(+c.exh || 0, 0, 6);
const WARFORGED_EXHAUSTION_CAUSES=[["other","Other exhaustion (spell, effect, etc.)"],["dehydration","Dehydration"],["malnutrition","Malnutrition"],["suffocation","Suffocation"]];
const WARFORGED_UNCONSCIOUS_CAUSES=[["other","Other unconsciousness"],["magicalSleep","Magical sleep"]];
function speciesExhaustionProtection(c){
  if(!c)return "";
  return revisedEberronSpecies(c,"warforged")?"Tireless":everlastingSpecies(c)?"Everlasting":azerothSpecies(c,"earthen")?"Ingest Minerals":azerothSpecies(c,"mechagnome")?"Mechanical Nature":"";
}
function speciesMagicalSleepProtection(c){
  if(!c)return "";
  if(revisedEberronSpecies(c,"warforged"))return "Sentry’s Rest";
  if(everlastingSpecies(c))return "Everlasting";
  if(tomeSpeciesTrait(c,"drow","Fey Ancestry"))return "Fey Ancestry";
  // The two core Elf printings put this protection in different traits.
  if(coreElfTrance(c))return edOf(c)==="2014"?"Fey Ancestry":"Trance";
  if(edOf(c)==="2014"&&c.race==="Half-Elf"&&[null,undefined,"","none","Standard Half-Elf"].includes(c.sub)&&
     raceInfo("2014","Half-Elf",c.sub).traits.includes("Fey Ancestry"))return "Fey Ancestry";
  return "";
}
function speciesConditionProtection(c,condition,cause){
  if(!c)return "";
  const exhaustion=speciesExhaustionProtection(c);
  if(condition==="exhaustion"&&exhaustion&&(exhaustion==="Ingest Minerals"?cause==="malnutrition":["dehydration","malnutrition","suffocation"].includes(cause)))return exhaustion+": this cause does not give you Exhaustion.";
  const sleep=speciesMagicalSleepProtection(c);
  if(condition==="unconscious"&&cause==="magicalSleep"&&sleep)return sleep+": magical sleep cannot affect you.";
  return "";
}
function speciesArmorRemovalProtection(c,forced){
  return !!forced&&revisedEberronSpecies(c,"warforged")&&!c.death?.dead;
}
function exhText(c) {
  const n = exhOf(c); if (!n) return "";
  if (edOf(c) === "2024") return n >= 6 ? "Exhaustion 6: you die." : `Exhaustion ${n}: −${2 * n} to every d20 test and −${5 * n} ft speed.`;
  return ["", "Disadvantage on ability checks.", "Speed halved.", "Disadvantage on attacks and saves.", "Hit point maximum halved.", "Speed 0.", "You die."].slice(1, n + 1).map((t, i) => `${i + 1}: ${t}`).join(" ");
}
// what helps or hurts a roll right now: { adv: [why], dis: [why], fail: why, pen }
function rollState(c, kind, ab, o = {}) {
  const S = { adv: [], dis: [], fail: "", pen: 0 }, ed = edOf(c), n = exhOf(c), on = k => condOn(c, k);
  const sd = ab === "str" || ab === "dex";
  if (c.armorUntrained && sd && kind !== "init") S.dis.push("armor you aren't trained with");
  if (c.armorUntrained && kind === "init") S.dis.push("armor you aren't trained with");
  if (kind === "attack") {
    if(azerothSpecies(c,"troll")&&wowBloodied(c))S.adv.push("Bloodied Frenzy");
    ["blinded", "frightened", "poisoned", "prone", "restrained"].forEach(k => { if (on(k)) S.dis.push(k); });
    if (on("invisible")) S.adv.push("invisible");
    if (ed === "2014" && n >= 3) S.dis.push("exhaustion");
    if(sunlightSensitive(c)&&Object.hasOwn(SUNLIGHT_EXPOSURE,c.speciesSunlight))S.dis.push("Sunlight Sensitivity");
    (o.tags || []).filter(t => /^advantage/.test(t)).forEach(t => S.adv.push(t.replace(/^advantage\s*/, "").replace(/[()]/g, "") || "advantage"));
    (o.tags || []).filter(t=>/^disadvantage/.test(t)).forEach(t=>S.dis.push(t.replace(/^disadvantage\s*/, "").replace(/[()]/g,"")||"disadvantage"));
  }
  if (kind === "check" || kind === "init") {
    ["frightened", "poisoned"].forEach(k => { if (on(k)) S.dis.push(k); });
    if (ed === "2014" && n >= 1) S.dis.push("exhaustion");
    if (o.skill === "Stealth" && c.acStealthDis) S.dis.push("armor (Stealth)");
    if(kind==="check"&&ab==="dex"&&o.skill==="Stealth"&&c.armorerArcaneArmor&&armorerArcaneArmorActive(c,pcAC(c).bodyId,"Infiltrator"))S.adv.push("Infiltrator Arcane Armor");
    if (ab === "str" && isActive(c, "Rage") && !wearingHeavyArmor(c)) S.adv.push("Rage");
    if (kind === "check") for (const item of inventorySkillAdvantageSources(c, o.skill, ab, ed)) S.adv.push(`${item} (equipped)`);
  }
  if (kind === "save" && o.spellSave === true) for (const item of inventorySpellSaveAdvantageSources(c, ed)) S.adv.push(`${item} (equipped)`);
  if(ed==="2014"&&kind==="check"&&o.bgContext==="wickedAwareness"&&legacyBackgroundIs(c,"tdcs_recovered-cultist"))S.adv.push("Wicked Awareness");
  if(ed==="2024"&&kind==="check"&&ab==="cha"&&o.featContext==="Actor"&&["Deception","Performance"].includes(o.skill)&&featTaken(c,"Actor"))S.adv.push("Actor");
  if(ed==="2024"&&kind==="check"&&ab==="dex"&&o.featContext==="Skulker"&&o.skill==="Stealth"&&featTaken(c,"Skulker"))S.adv.push("Skulker");
  if(kind==="check"&&o.skill==="Perception"&&o.speciesCheck==="sunlitSight"&&sunlightSensitive(c))S.dis.push("Sunlight Sensitivity");
  if(kind==="check"&&o.skill==="Stealth"&&ab==="dex"&&o.speciesCheck==="rockyStealth"&&isScagLineage(c,"Gnome","Deep Gnome"))S.adv.push("Stone Camouflage");
  if(kind==="check"&&ab==="int"&&o.skill==="Arcana"&&o.speciesCheck==="planarArcana"&&tomeSpeciesTrait(c,"satarre","Keeper of Secrets"))S.adv.push("Keeper of Secrets");
  if(kind==="check"&&ab==="wis"&&o.skill==="Perception"&&tomeDormant(c))S.dis.push("Dormant state");
  if(kind==="check"&&ab==="dex"&&o.skill==="Stealth"&&o.speciesCheck==="morelCamouflage"&&tomeLineage(c,"mushroomfolk","Morel")&&c.tomeCamouflage)S.adv.push("Adaptable Camouflage");
  if(kind==="check"&&ab==="dex"&&o.skill==="Sleight of Hand"&&o.speciesCheck==="integratedConceal"&&Object.keys(gearIntegratedArms(c)).length)S.adv.push("Always Armed");
  if(kind==="save"&&o.deathSave&&tomeLineage(c,"drow","Fever-Bit"))S.adv.push("Deathly Resilience");
  if(kind==="save"&&o.deathSave&&revisedRavenloftSpecies(c,"reborn"))S.adv.push("Escaped Death");
  if(kind==="save"&&o.deathSave&&ed==="2024"&&featTaken(c,"Durable"))S.adv.push("Durable");
  if (kind === "init") {
    const has = f => (c.feats || []).some(x => x.f === f);
    if (has("Feral Instinct")) S.adv.push("Feral Instinct");
    if (artificerInfusionEquipped(c,"Helm of Awareness")) S.adv.push("Helm of Awareness");
    for (const item of inventoryInitiativeAdvantageSources(c, ed)) S.adv.push(`${item} (equipped)`);
    if (c.subclass === "Champion" && ed === "2024" && c.level >= 3) S.adv.push("Remarkable Athlete");
    if (c.subclass === "Assassin" && ed === "2024" && c.level >= 3) S.adv.push("Assassinate");
    rogueInitAdvantage(c, S);
  }
  { const LD = pcLoad(c); if (LD.variant && LD.lb > LD.heavy && ["str", "dex", "con"].includes(ab) && kind !== "init") S.dis.push("heavily encumbered"); }
  if (kind === "save") {
    if (sd) { const k = ["paralyzed", "petrified", "stunned", "unconscious"].find(on); if (k) S.fail = k; }
    if (ab === "dex" && on("restrained")) S.dis.push("restrained");
    if (ed === "2014" && n >= 3) S.dis.push("exhaustion");
    if (ab === "str" && isActive(c, "Rage") && !wearingHeavyArmor(c)) S.adv.push("Rage");
    if (o.conc && ab==="con" && featTaken(c, "War Caster")) S.adv.push("War Caster");
    if(o.conc&&ab==="con"&&hasChoice(c,"Eldritch Invocations","mind"))S.adv.push("Eldritch Mind");
    if(o.speciesSaveContext)S.adv.push(...speciesSaveSources(c,ab,o.speciesSaveContext));
    if(revisedEberronSpecies(c,"kalashtar")&&["wis","cha"].includes(ab))S.adv.push("Dual Mind");
  }
  if(kind==="check"&&o.escapeGrapple&&giantBuild(c))S.adv.push("Powerful Build");
  if(kind==="save"&&ab==="dex"&&classFeatureLevel(c,"Barbarian")>=2&&!COND_INCAP.some(on)&&(ed==="2024"||!on("blinded")&&!on("deafened")))S.adv.push("Danger Sense");
  if(kind==="save"&&ed==="2014"&&clsLv(c,"Artificer")>=20)S.pen+=artificerAttunedCount(c);
  if (ed === "2024" && n) S.pen = -2 * n;
  if(kind==="save"&&ed==="2024"&&["int","wis","cha"].includes(ab)&&c.traits?.includes("Gnomish Cunning"))
    S.adv.push("Gnomish Cunning");
  if(kind==="check"&&ab==="cha"&&revisedEberronSpecies(c,"changeling")&&["Small","Medium"].includes(c.efotaShape))S.adv.push("Shape-Shifter");
  if(kind==="check"&&ab==="wis"&&((c.sub==="Wildhunt Shifter"&&speciesFormActive(c,EBERRON_SHIFTING))||(c.sub==="Wildhunt"&&speciesFormActive(c,REVISED_SHIFT))))
    S.adv.push("Wildhunt Shifting");
  if(kind==="check"||kind==="save"){
    if(kind==="check"&&ab==="str"&&speciesFormActive(c,"Large Form"))S.adv.push("Large Form");
    if(ab==="str"&&runeKnightEffect(c,"might"))S.adv.push("Giant’s Might");
    if(ab==="str"&&armorerGiantStature(c)?.perfected)S.adv.push("Dreadnaught Giant Stature");
    if((ab==="str"||ab==="con")&&runeKnightEffect(c,"Frost"))S.pen+=2;
    if(kind==="save"&&o.poisoned&&runeKnightWorn(c,"Hill"))S.adv.push("Hill Rune");
    if(kind==="check"&&o.skill){
      for(const [name,rune] of Object.entries(KNIGHT_RUNES)){
        if(rune.skills?.includes(o.skill)&&runeKnightWorn(c,name))S.adv.push(`${name} Rune`);
      }
    }
  }
  return S;
}
const advMark = `<span class="advm" title="Advantage">A</span>`;
function rollMark(c, kind, ab, o) {
  const S = rollState(c, kind, ab, o);
  if (S.fail) return `<span class="dis" title="Automatically fails: ${esc(S.fail)}">✕</span>`;
  const a = S.adv.length, d = S.dis.length;
  return a && !d ? `<span class="advm" title="Advantage: ${esc(S.adv.join(", "))}">A</span>` : d && !a ? `<span class="dis" title="Disadvantage: ${esc(S.dis.join(", "))}">D</span>` : "";
}
/* the roller */
const ROLL = { mode: "normal", open: false };
const d20 = () => 1 + Math.floor(Math.random() * 20);
const hasHalflingLuck=c=>c.race==="Halfling"&&c.traits?.includes(edOf(c)==="2024"?"Luck":"Lucky");
/* o.share: share this roll whatever the tick says (the live table's dice button). o.die: the weapon's die, a hint for the roll animation on this screen only (13c1-fx.js), never saved or shared */
function rollLog(c, e, o) { c.rollLog = [{ t: Date.now(), ...e }, ...(c.rollLog || [])].slice(0, 30); pcPersist(); const d = $("#rollDock"); if (d) d.outerHTML = rollDockHTML(c); const ann = $("#rollAnnounce"); if (ann) ann.textContent = `${e.label || "Roll"}: ${e.total}`; /* screen readers hear each roll (QA 2026-12-17) */ if (window.Portal && Portal.rolled) Portal.rolled(c, e, o); if (typeof rollFx === "function") rollFx(e, o); }
/* signed in as a player: a tick in the roll dock shares rolls with the DM's activity feed and the live table (src/portal.js, Portal.rolled) */
const SHARE_ROLLS_KEY = "dmforge.shareRolls";
const rollShareHTML = () => window.Portal && Portal.cloud && !Portal.isDM() ? `<label class="check rd-share"><input type="checkbox" data-rdshare ${localStorage.getItem(SHARE_ROLLS_KEY) === "1" ? "checked" : ""}><span>Share my rolls with the DM and the live table</span></label>` : "";
// The rolled die remains in the log. Reliable Talent applies to proficient skill checks,
 // not attacks, saves, initiative, or nonproficient ability checks. Tool checks remain manual.
function skillCheckD20Floor(c,kind,skill,raw,proficient=false) {
  const level=clsLv(c,"Rogue"), qualifies=kind==="check"&&level>=(edOf(c)==="2024"?7:11)
    &&(proficient||(c.skills||[]).some(s=>s.s===skill&&(s.p||s.x)));
  return rogueInsightFloor(c,kind,skill,qualifies?Math.max(10,raw):raw);
}
function revisedLuckyResource(c){
  return edOf(c)==="2024"&&featTaken(c,"Lucky")?pcResources(c).find(r=>r.key==="luckfeat"):null;
}
function revisedLuckySpend(c){
  const r=revisedLuckyResource(c);
  if(!r||resLeft(c,r)<1)return false;
  c.used||={};c.used[r.key]=Math.max(0,+c.used[r.key]||0)+1;return true;
}
function luckyApplyNext(c,kind,S){
  if(!c.luckyNext||!["check","save","attack","init"].includes(kind))return false;
  delete c.luckyNext;
  if(S.fail||!revisedLuckySpend(c))return false;
  S.adv.push("Lucky feat");return true;
}
function revisedDragonmarkCheck(c,kind,ab,o={}){
 if(kind!=="check")return null;
 for(const n of Object.keys(REVISED_DRAGONMARKS)){const mark=revisedDragonmarkDefinition(c,n);if(!mark)continue;
   if(mark.skills.includes(o.skill)&&SKILLS[o.skill]===ab||mark.tools.some(t=>featTrainingName(t)===featTrainingName(o.markTool))||mark.artisanTools&&ARTISAN.some(t=>featTrainingName(t)===featTrainingName(o.markTool)))return mark;
 }
 return null;
}
function rollD20(c, label, bonus, kind, ab, o = {}) {
  const S = rollState(c, kind, ab, o);
  if (ROLL.mode === "adv") S.adv.push("chosen"); if (ROLL.mode === "dis") S.dis.push("chosen");
  ROLL.mode = "normal";
  const luckSpent=luckyApplyNext(c,kind,S);
  delete c.alertSwapReady;
  const mode = S.adv.length && !S.dis.length ? "adv" : S.dis.length && !S.adv.length ? "dis" : "normal";
  if (S.fail) { rollLog(o.logCharacter || c, { label, total: "Fail", kind, note: `automatically fails (${S.fail})`, fail: true }); toast(`${label}: automatically fails (${S.fail})`); return { fail: true }; }
  const dice = mode === "normal" ? [d20()] : [d20(), d20()];
  const curiosity=tomeLineage(c,"catfolk","Malkin")&&ab==="dex"&&["check","save"].includes(kind)&&c.halflingLuck!==false;
  const naturalOne=(hasHalflingLuck(c)&&c.halflingLuck!==false||curiosity)?dice.indexOf(1):-1;
  const lucky=naturalOne<0?null:(dice[naturalOne]=d20());
  const raw = mode === "adv" ? Math.max(...dice) : mode === "dis" ? Math.min(...dice) : dice[0];
  const starFloor=raw<10&&((kind==="check"&&["int","wis"].includes(ab))||(kind==="save"&&ab==="con"&&o.conc))&&starryForm(c)==="dragon";
  const keep=starFloor?10:skillCheckD20Floor(c,kind,o.skill,raw,o.proficient);
  const legacyMark=kind==="check"?legacyMarkChecks(c):null;
  const revisedMark=revisedDragonmarkCheck(c,kind,ab,o),mark=revisedMark||legacyMark;
  const markSkill=legacyMark?.skills.includes(o.skill)&&SKILLS[o.skill]===ab;
  const markSides=revisedMark?revisedMarkIntuitionDie(c,revisedMark):4;
  const markBonus=(revisedMark||legacyMark&&(markSkill||legacyMark.tools.includes(o.markTool)))?rollDice("1d"+markSides).total:0;
  const biteBonus=revisedRavenloftSpecies(c,"dhampir")&&["check","attack","init"].includes(kind)?Math.max(0,+c.rthwBiteBonus||0):0;
  if(biteBonus)delete c.rthwBiteBonus;
  if(kind==="init"){
    wowInitiative(c);
    if(edOf(c)==="2024"&&featTaken(c,"Boon of Fate")){c.used||={};c.used.boonFate=0;}
    if(edOf(c)==="2024"&&featTaken(c,"Alert")&&!c.death?.dead&&!COND_INCAP.some(k=>condOn(c,k)))c.alertSwapReady=true;
  }
  if(wowLineage(c,"troll")==="Zandalari Troll"&&raw===1)c.wowZandalariPending=true;
  const lorwynMove=kind==="init"?lorwynInitiativeMovement(c,mode):0;
  const atlasBonus=kind==="init"&&cartographerAtlasActive(c)?.carrying?rollDice("1d4").total:0;
  const ordinary=keep+bonus+S.pen+markBonus+biteBonus+atlasBonus;
  const indomitable=classFeatureLevel(c,"Barbarian")>=18&&ab==="str"&&(kind==="check"||edOf(c)==="2024"&&kind==="save");
  const total=indomitable?Math.max(ordinary,+c.scores.str||0):ordinary, crit = raw >= (o.crit || 20), fumble = raw === 1;
  const why = [...S.adv.map(x => "adv: " + x), ...S.dis.map(x => "dis: " + x), ...(lucky!=null?[`${curiosity?"Charmed Curiosity":"Halfling Luck"}: rerolled 1 to ${lucky}`]:[]), ...(keep!==raw?[`${starFloor?"Starry Form (Dragon)":"Reliable Talent"}: ${raw} treated as ${keep}`]:[]),...(markBonus?[mark.feature+": +"+markBonus+" (1d"+markSides+")"]:[]),...(biteBonus?["Vampiric Bite: +"+biteBonus]:[]),...(atlasBonus?["Adventurer’s Atlas: +"+atlasBonus+" (1d4)"]:[]),...(total!==ordinary?["Indomitable Might: total raised to Strength score"]:[])].join(", ");
  rollLog(o.logCharacter || c, { label, kind, d: dice, keep, bonus: bonus + S.pen + markBonus + biteBonus + atlasBonus, total, mode, crit: kind === "attack" && crit, fumble: kind === "attack" && fumble, nat20: keep === 20, note: [why,lorwynMove?"Unpredictable Movement: immediately move up to "+lorwynMove+" ft":""].filter(Boolean).join(", ") });
  if(kind==="init"&&typeof combatSetPlayerInitiative==="function")combatSetPlayerInitiative(o.logCharacter||c,total);
  toast(`${label}: ${total}${dice.length > 1 ? ` (${dice.join(" / ")}${mode === "adv" ? ", advantage" : ", disadvantage"})` : ` (d20 ${keep})`}${kind === "attack" && crit ? " — critical hit!" : kind === "attack" && fumble ? " — miss" : ""}`);
  if(lorwynMove)toast("Unpredictable Movement: immediately move up to "+lorwynMove+" ft.");
  return { total, keep, crit, fumble, mode, luckSpent, ...(lorwynMove?{lorwynMove}:{}) };
}
// damage: "1d8+3", "4", plus extra dice like "1d6 force vs marked"; a critical hit doubles every die
// One reroll per qualifying die. The replacement is kept, including another 1.
// Supply the roller for deterministic regression coverage.
function tavernBrawlerDamageDice(count,sides,roll){
  const rolls=[],rerolls=[];
  for(let i=0;i<count;i++){
    const first=roll(sides);
    if(first===1){const second=roll(sides);rolls.push(second);rerolls.push(second);}
    else rolls.push(first);
  }
  return {total:rolls.reduce((sum,n)=>sum+n,0),rolls,rerolls};
}
function savageAttackerEligible(c,a){
  return featTaken(c,"Savage Attacker")&&!c.savageAttackerUsed&&!!a.iid&&!a.unarmed&&!a.beast&&!a.save
    &&(edOf(c)==="2024"||a.melee)&&/^\d*d\d+([+-]\d+)?$/.test(String(a.dmg));
}
function savageAttackerDice(count,sides,roller){
  const first=Array.from({length:count},()=>roller(sides)),second=Array.from({length:count},()=>roller(sides));
  const sum=arr=>arr.reduce((t,n)=>t+n,0);
  return {first,second,total:Math.max(sum(first),sum(second))};
}
function piercerEligible(c,a){
  return edOf(c)==="2024"&&featTaken(c,"Piercer")&&String(a.type).toLowerCase()==="piercing"&&!a.save&&/^\d*d\d+([+-]\d+)?$/.test(String(a.dmg));
}
function piercerRerollDice(count,sides,roller){
  const dice=Array.from({length:count},()=>roller(sides)),old=Math.min(...dice),index=dice.indexOf(old);
  dice[index]=roller(sides);
  return {dice,old,replacement:dice[index],total:dice.reduce((sum,n)=>sum+n,0)};
}
function chargerDamageEligible(c,a){
  return edOf(c)==="2024"&&featTaken(c,"Charger")&&!c.chargerUsed&&a.melee&&!a.save&&!a.poleStrike&&!a.extraAttack;
}
function greatWeaponStyleDie(ed,sides,roller){
  const first=roller(sides);
  if(first>2)return first;
  return ed==="2024"?3:roller(sides);
}
function rollDamage(c, label, a, crit, options={}) {
  const piercer=piercerEligible(c,a),usePiercer=options.piercer===true&&piercer&&!c.piercerUsed;
  const useCharge=options.charge===true&&chargerDamageEligible(c,a);
  if(options.piercer&&!usePiercer||options.charge&&!useCharge)return null;
  const useSavage=options.savage===true&&savageAttackerEligible(c,a);
  if(options.savage&&!useSavage)return null;
  const useHeavy=options.heavyMastery===true&&revisedHeavyMasteryEligible(c,a);
  if(options.heavyMastery&&!useHeavy)return null;
  const parts = [String(a.dmg), ...(a.extra || []).map(x => (String(x).match(/^\+?\s*(\d+d\d+|\d+)/) || [])[1]).filter(Boolean)];
  let total = 0; const txt = [];
  parts.forEach((p,index) => {
    const mm=p.replace(/\s+/g,"").match(/^(\d*)d(\d+)([+-]\d+)?$/);
    if(mm){
      const count=(+mm[1]||1)*(crit?2:1),sides=+mm[2],mod=+(mm[3]||0);
      if(index===0&&useSavage){
        const r=savageAttackerDice(count,sides,n=>rollDice("1d"+n).total);
        total+=r.total+mod;c.savageAttackerUsed=true;
        txt.push("Savage Attacker: ["+r.first.join("+")+"] or ["+r.second.join("+")+"]; higher "+r.total+(mod?sgn(mod):""));
      }else if(index===0&&usePiercer){
        const r=piercerRerollDice(count,sides,n=>rollDice("1d"+n).total);
        total+=r.total+mod;c.piercerUsed=true;
        txt.push("Piercer: rerolled "+r.old+" to "+r.replacement+"; ["+r.dice.join("+")+"]"+(mod?sgn(mod):""));
      }else if(index===0&&greatWeaponStyleEligible(c,a)){
        const dice=Array.from({length:count},()=>greatWeaponStyleDie(edOf(c),sides,n=>rollDice("1d"+n).total));
        total+=dice.reduce((sum,n)=>sum+n,0)+mod;txt.push("Great Weapon Fighting: "+dice.join("+")+(mod?sgn(mod):""));
      }else if(index===0&&a.tavernBrawlerReroll&&edOf(c)==="2024"&&featTaken(c,"Tavern Brawler")){
        const r=tavernBrawlerDamageDice(count,sides,n=>rollDice("1d"+n).total);
        total+=r.total+mod;
        txt.push(r.rolls.join("+")+(mod?sgn(mod):"")+(r.rerolls.length?" (Tavern Brawler: rerolled "+r.rerolls.length+" one(s))":""));
      }else{
        const r=rollDice(`${count}d${sides}${mm[3]||""}`);
        total+=r.total;txt.push(r.text.split(": ").slice(1).join(": ")||r.text);
      }
    }else if(+p){total+=+p;txt.push(String(+p));}
  });
  if(useHeavy){total+=c.prof;txt.push("Heavy Weapon Mastery: +"+c.prof);}
  if(useCharge){const r=rollDice((crit?2:1)+"d8");total+=r.total;c.chargerUsed=true;txt.push("Charger: "+r.text);}
  if(crit&&piercer&&options.piercerCritical!==false){
    const sides=String(a.dmg).match(/^\d*d(\d+)/)?.[1],r=rollDice("1d"+sides);
    total+=r.total;txt.push("Piercer enhanced critical: "+r.text);
  }
  const savage=crit&&edOf(c)==="2014"&&c.race==="Half-Orc"&&a.iid&&a.melee&&c.traits?.includes("Savage Attacks")
    &&String(a.dmg).match(/^\d*d(\d+)/);
  if(savage){
    const extra=rollDice("1d"+savage[1]);
    total+=extra.total;
    txt.push("Savage Attacks: "+extra.text);
  }
  /* 2014 Barbarian: Brutal Critical adds 1 weapon die at level 9, 2 at 13 and 3 at 17 on a melee weapon critical hit */
  const bcl=crit&&edOf(c)==="2014"&&a.iid&&a.melee?classFeatureLevel(c,"Barbarian"):0,bcDice=bcl>=17?3:bcl>=13?2:bcl>=9?1:0,bcSides=String(a.dmg).match(/^\d*d(\d+)/)?.[1];
  if(bcDice&&bcSides){
    const extra=rollDice(bcDice+"d"+bcSides);
    total+=extra.total;
    txt.push("Brutal Critical: "+extra.text);
  }
  total = Math.max(0, total);
  rollLog(c, { label, total, note: `${crit ? "critical: dice doubled · " : ""}${txt.join(" · ")}`, dmg: true }, { die: +(String(a.dmg).match(/d(\d+)/) || [])[1] || 0 });
  toast(`${label}: ${total} damage${crit ? " (critical)" : ""}`);
  return total;
}
function rollDockHTML(c) {
  const L = c.rollLog || [];
  return `<div class="roll-dock ${ROLL.open ? "open" : ""}" id="rollDock" ${CharacterProgression.isGestalt(c) ? "data-gestalt-roll-dock" : ""} aria-label="Dice rolls">
    <div class="rd-head"><button type="button" class="btn sm" data-rdtoggle aria-expanded="${ROLL.open}">🎲 Rolls${L.length ? ` · ${esc(String(L[0].total))}` : ""}</button>
      <div class="seg rd-mode" role="radiogroup" aria-label="Next roll">${[["normal", "Normal"], ["adv", "Adv."], ["dis", "Dis."]].map(([v, l]) => `<label class="opt"><input type="radio" name="rollMode" value="${v}" ${ROLL.mode === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>
    ${ROLL.open ? rollShareHTML() + fxToggleHTML() : ""}
    ${ROLL.open&&pcUsesStandardRules(c)&&revisedLuckyResource(c)?`<label class="check rd-share"><input type="checkbox" data-lucky-next ${c.luckyNext?"checked":""} ${resLeft(c,revisedLuckyResource(c))||c.luckyNext?"":"disabled"}><span>Lucky: spend 1 point on next D20 Test (${resLeft(c,revisedLuckyResource(c))} left)</span></label>`:""}
    ${ROLL.open&&pcUsesStandardRules(c)&&(hasHalflingLuck(c)||tomeLineage(c,"catfolk","Malkin"))?`<label class="check rd-share"><input type="checkbox" data-halfling-luck ${c.halflingLuck!==false?"checked":""}><span>Reroll a natural 1 with ${tomeLineage(c,"catfolk","Malkin")?"Charmed Curiosity (Dexterity checks and saves)":"Halfling Luck"}</span></label>`:""}
    ${ROLL.open ? `<ol class="rd-list">${L.length ? L.map(e => `<li class="${e.crit || e.nat20 ? "crit" : ""} ${e.fumble ? "fumble" : ""}"><span class="rd-t">${new Date(e.t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> <b>${esc(e.label)}</b> <span class="rd-total">${esc(String(e.total))}</span>${e.d ? `<small>d20 ${esc(e.d.join(" / "))}${e.bonus ? ` ${esc(sgn(e.bonus))}` : ""}${e.mode && e.mode !== "normal" ? (e.mode === "adv" ? " · advantage" : " · disadvantage") : ""}</small>` : ""}${e.note ? `<small>${esc(e.note)}</small>` : ""}</li>`).join("") : `<li class="muted">Click a skill, save, ability, initiative or attack to roll.</li>`}</ol>${L.length ? `<button type="button" class="btn sm" data-rdclear style="margin-top:6px">Clear</button>` : ""}` : ""}</div>`;
}
/* hit points: damage at 0 counts as a death save failure; dropping to 0 knocks you out; damage asks for a concentration save */
function pcFellUnconscious(c){
  c.conds={...(c.conds||{}),unconscious:true};c.condAuto=true;endStarryForm(c);
  syncSpeciesForm(c);
  const notes=[`${c.name} falls unconscious`];
  if(c.conc){notes.push(`concentration on ${c.conc.spell} ends`);delete c.conc;delete c.concCheck;}
  return notes;
}
// 2014 has no damage-based concentration DC ceiling; revised rules cap it at 30.
function concentrationDamageDC(ed,dmg){
  const dc=Math.max(10,Math.floor(dmg/2));
  return ed==="2024"?Math.min(30,dc):dc;
}
// Keep the legacy scalar as the next DC for older saved sheets and existing UI.
function pendingConcentrationChecks(c){
  if(!c.conc||!c.concCheck)return [];
  if(Array.isArray(c.conc.checks)&&c.conc.checks.length)return c.conc.checks;
  return [{id:"legacy:"+String(c.conc.since||0)+":"+c.conc.spell+":"+c.concCheck,dc:c.concCheck}];
}
function enqueueConcentrationCheck(c,dc){
  if(!c.conc)return;
  c.conc.checks=[...pendingConcentrationChecks(c),{id:uid("conc"),dc}];
  c.concCheck=c.conc.checks[0].dc;
}
function resolveConcentrationCheck(c,id,ok){
  const checks=pendingConcentrationChecks(c);
  if(!checks.length||checks[0].id!==id)return false;
  if(!ok){delete c.conc;delete c.concCheck;}
  else if(checks.length>1){c.conc.checks=checks.slice(1);c.concCheck=c.conc.checks[0].dc;}
  else {delete c.conc.checks;delete c.concCheck;}
  return true;
}
function pcDamaged(c, dmg, wasZero, excess=0) {
  const notes = [];
  if (!dmg) return notes;
  c.death = c.death || { s: 0, f: 0 };
  // Check outright death before features (Relentless Endurance, the Samurai's and Artificer's) can offer recovery at 0 HP.
  /* massive damage (both rule sets): damage left over at 0 HP that equals the hit point maximum kills anyone outright */
  if(+c.hpCur===0&&+c.hp>0&&excess>=+c.hp){
    c.death={s:0,f:0,dead:true};notes.push(`${c.name} dies from massive damage`);
  }else if(wasZero&&!c.death.dead){
    if(c.samuraiDeathTurn==="pending")notes.push(...endSamuraiDeathTurn(c));
    c.death.f=Math.min(3,(+c.death.f||0)+1);c.death.stable=false;
    notes.push(`${c.name} takes a death save failure (${c.death.f}/3)`);
    if(c.death.f>=3){c.death.dead=true;notes.push(`${c.name} dies`);}
  }else if(!wasZero&&+c.hpCur===0&&!c.death.dead){
    c.death={s:0,f:0};notes.push(`${c.name} drops to 0 hit points`);
    if(samuraiDeathReady(c)){
      c.samuraiDeathTurn="pending";
      notes.push("Use or decline Strength before Death now");
    }else if(c.samuraiDeathTurn!=="active")notes.push(...pcFellUnconscious(c));
  }
  if(c.death.dead){
    delete c.samuraiDeathTurn;delete c.conc;delete c.concCheck;endStarryForm(c);
    artificerRecordDeath(c);companionOnOwnerDeath(c);
  }
  if(c.conc&&(+c.hpCur>0||c.samuraiDeathTurn)){
    if(edOf(c)==="2024"&&classFeatureLevel(c,"Ranger")>=13&&String(c.conc.spell).replaceAll("’","\x27").toLowerCase()==="hunter\x27s mark")notes.push("Relentless Hunter: damage cannot break Concentration on Hunter’s Mark");
    else {const dc=concentrationDamageDC(edOf(c),dmg);enqueueConcentrationCheck(c,dc);notes.push(`concentration save needed (CON, DC ${dc})`);}
  }
  return notes;
}
function pcHealed(c, wasZero) {
  if (wasZero && +c.hpCur > 0) { c.death = { s: 0, f: 0 }; if(c.samuraiDeathTurn==="pending")delete c.samuraiDeathTurn; if (c.condAuto && c.conds) { delete c.conds.unconscious; delete c.condAuto; } return [`${c.name} is back on their feet`]; }
  return [];
}
function deathSave(c) {
  if(c.samuraiDeathTurn==="pending"||c.death?.dead)return;
  c.death = c.death || { s: 0, f: 0 };
  const r = rollD20(c, "Death save", 0, "save", "", {deathSave:true}); if (r.fail) return;
  if (r.keep === 20) { c.hpCur = 1; pcHealed(c, true); toast(`Natural 20! ${c.name} regains 1 hit point.`); }
  else if (r.keep === 1) c.death.f = Math.min(3, c.death.f + 2);
  else if (r.total >= 10) c.death.s = Math.min(3, c.death.s + 1);
  else c.death.f = Math.min(3, c.death.f + 1);
  if (c.death.s >= 3) { c.death.stable = true; toast(`${c.name} is stable.`); }
  if (c.death.f >= 3) { c.death.dead = true; delete c.samuraiDeathTurn;delete c.conc;delete c.concCheck;artificerRecordDeath(c); companionOnOwnerDeath(c); toast(`${c.name} has died.`); }
}
function deathSaveAdjust(c, track) {
  if (!c || !["s", "f"].includes(track) || +c.hpCur !== 0 || c.hpCur === "" || c.samuraiDeathTurn === "pending" || c.death?.dead) return false;
  c.death = c.death || { s: 0, f: 0 };
  if ((+c.death[track] || 0) >= 3) return false;
  c.death[track] = Math.max(0, +c.death[track] || 0) + 1;
  if (track === "f") c.death.stable = false;
  else if (+c.death.s >= 3) c.death.stable = true;
  if (c.death.stable) toast(`${c.name} is stable.`);
  if (+c.death.f >= 3) {
    c.death.dead = true; delete c.samuraiDeathTurn; delete c.conc; delete c.concCheck;
    artificerRecordDeath(c); companionOnOwnerDeath(c); toast(`${c.name} has died.`);
  }
  return true;
}
function concSave(c) {
  const check=pendingConcentrationChecks(c)[0];if(!check)return;
  const dc = check.dc, spell=c.conc.spell, bonus = c.mods.con + (c.saves.includes("con") ? c.prof : 0) + itemSaveBonus(c);
  const r = rollD20(c, `Concentration (DC ${dc})`, bonus, "save", "con", { conc: true });
  const ok=!r.fail&&r.total>=dc;
  if(!resolveConcentrationCheck(c,check.id,ok))return;
  if (!ok) toast(`Concentration broken: ${spell} ends.`);
  else toast(`Concentration holds (${r.total} vs DC ${dc}).`);
}
function concStart(c, spell) { const old = c.conc && c.conc.spell; c.conc = { spell, since: Date.now() }; delete c.concCheck; return old && old !== spell ? `Concentration on ${old} ends.` : ""; }
// the conditions bar, exhaustion, concentration and dying, under the vitals
function rcStatusHTML(c) {
  const on = CONDS.filter(([k]) => condOn(c, k)), n = exhOf(c), D = c.death || { s: 0, f: 0 }, zero = +c.hpCur === 0 && c.hpCur !== "";
  const dots = (k, v) => [0, 1, 2].map(i => `<span class="ds ${i < v ? "on" : ""} ${k}" aria-hidden="true"></span>`).join("");
  return `<div class="status">
    <div class="cond-bar"><span class="lbl" style="margin:0">Conditions</span>${CONDS.map(([k, l, d]) => `<button type="button" class="cond ${condOn(c, k) ? "on" : ""}" data-cond="${k}" aria-pressed="${condOn(c, k)}" title="${esc(d)}">${l}</button>`).join("")}
      <span class="exh"><span class="lbl" style="margin:0">Exhaustion</span><button type="button" class="ctr-b" data-exh="-1" aria-label="Less exhaustion" ${n ? "" : "disabled"}>−</button><b>${n}</b><button type="button" class="ctr-b" data-exh="1" aria-label="More exhaustion" ${n < 6 ? "" : "disabled"}>+</button></span></div>
    ${on.length || n ? `<ul class="plain cond-notes">${on.map(([k, l, d]) => `<li><b>${l}:</b> ${esc(d)}${conditionRulesHTML(edOf(c), k)}</li>`).join("")}${n ? `<li><b>Exhaustion:</b> ${esc(exhText(c))}${conditionRulesHTML(edOf(c), "exhaustion")}</li>` : ""}</ul>` : ""}
    ${speciesExhaustionProtection(c)?`<p class="hint">${esc(speciesExhaustionProtection(c))}: specify the cause when adding Exhaustion or Unconscious. Other causes remain valid.</p>`:""}
    ${everlastingSpecies(c)?'<p class="hint">Everlasting: no sleep required; complete a long rest with four hours of conscious, motionless inactivity. Dehydration, malnutrition and suffocation do not cause exhaustion. Confirm elapsed game time at the table.</p>':""}
    ${tomeDormancyEligible(c)?`<label class="check"><input type="checkbox" data-tome-dormancy ${tomeDormant(c)?"checked":""} ${c.death?.dead?"disabled":""}><span>Dormant (semiconscious, disadvantage on Wisdom (Perception) checks)</span></label>`:""}
    ${sunlightSensitive(c)?`<label class="field">Direct sunlight<select data-species-sunlight><option value="">Neither character nor target</option>${Object.entries(SUNLIGHT_EXPOSURE).map(([key,label])=>`<option value="${key}" ${c.speciesSunlight===key?"selected":""}>${label}</option>`).join("")}</select></label>`:""}
    <div class="conc-row" id="sec-concentration"><span class="lbl" style="margin:0">Concentration</span>${c.conc ? `<span class="tag gold">${esc(c.conc.spell)}</span><button type="button" class="icon-btn" data-concend title="Stop concentrating" aria-label="Stop concentrating">✕</button>${c.concCheck ? `<button type="button" class="btn sm primary" data-concsave>🎲 CON save (DC ${c.concCheck})${pendingConcentrationChecks(c).length>1?` · ${pendingConcentrationChecks(c).length} pending`:""}</button>` : ""}` : `<input type="text" data-concset placeholder="Not concentrating" title="Type a spell to start concentrating on it" aria-label="Concentrating on (type a spell to start)" style="max-width:280px">`}</div>
    ${D.dead ? `<div class="dying dead"><b>☠ ${esc(c.name)} has died.</b> <button type="button" class="btn sm" data-revive>Revive with 1 HP</button></div>`
      : c.samuraiDeathTurn==="pending"?`<div class="dying"><b>Strength before Death is available.</b> Use or decline it under Abilities.</div>`
      : zero || D.s || D.f ? `<div class="dying"><b>${c.samuraiDeathTurn==="active"?"Strength before Death extra turn":D.stable ? "Stable at 0 HP" : "Dying"}</b><span class="dsr">Successes ${dots("s", D.s)}</span><span class="dsr">Failures ${dots("f", D.f)}</span>${D.stable ? "" : `<button type="button" class="btn sm primary" data-deathsave>🎲 Death save</button><button type="button" class="btn sm" data-stabilize>Stabilize</button>`}<button type="button" class="btn sm" data-death-adjust="s" ${+D.s >= 3 ? "disabled" : ""}>Add success</button><button type="button" class="btn sm" data-death-adjust="f" ${+D.f >= 3 ? "disabled" : ""}>Add failure</button></div>` : ""}
  </div>`;
}
/* ---- casting spells from the sheet: pick a slot, spend it, then roll what the spell does ---- */
const AB_WORD = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
// Published summaries and index shells remain searchable, never playable rules.
function spellRulesIncomplete(sp){
  if(!sp)return true;
  if(sp.ref||sp.referenceOnly||sp.referenceSummary||sp.rulesSummary||sp.shadow)return true;
  if(sp.hb)return false;
  const d=String(sp.d||"").trim();
  return !d||/^(?:loading\b|placeholder\b|reference only\b)/i.test(d)||/\b(?:not its rules text|rules text (?:is )?(?:unavailable|not included|not reproduced)|see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules)\b/i.test(d);
}
// Stable identity for published spell selections; never reuse numeric browser indices.
function spellCatalogKey(sp){
  return JSON.stringify([sp.hb?"homebrew":sp.src||"srd",sp.n,sp.page??null,sp.l]);
}
function spellByCatalogKey(ed,key){
  spLoad();
  const matches=(SP.data[ed]||[]).filter(s=>!s.shadow&&spellCatalogKey(s)===key);
  return matches.length===1?matches[0]:null;
}
function savedSpellRecord(p){
  if(!p||p.reference)return null;
  if(p.catalogKey)return spellByCatalogKey(p.ed,p.catalogKey);
  spLoad();
  const norm=n=>String(n).toLowerCase().replaceAll("’","'");
  const matches=(SP.data[p.ed]||[]).filter(s=>!s.shadow&&!s.srdSpell&&[s.n,...(s.aliases||[])].some(n=>norm(n)===norm(p.n))&&(p.l==null||s.l===p.l));
  return matches.length===1?matches[0]:null;
}
function preparedMatchesSpell(p,sp,ed){
  if(!p||!sp||p.ed!==ed)return false;
  if(p.catalogKey)return p.catalogKey===spellCatalogKey(sp);
  const record=savedSpellRecord(p);
  return !!record&&spellCatalogKey(record)===spellCatalogKey(sp);
}
function spellOf(ed, name) {
  spLoad();
  const local = SP.data[ed] || [];
  const normalized = String(name).toLowerCase().replaceAll("’", "'");
  const match = x => !x.shadow && !x.pend && [x.n, ...(x.aliases || [])].some(n => n.toLowerCase().replaceAll("’", "'") === normalized);
  const playable=x=>match(x)&&!spellRulesIncomplete(x);
  const exact = local.find(x => playable(x) && x.n === name);
  if (exact) return exact;
  const linked = local.find(x => match(x) && x.srdSpell);
  const canonical = linked && local.find(x => !x.src && !x.hb && !x.pend && !spellRulesIncomplete(x) && x.n === linked.srdSpell);
  if (canonical) return canonical;
  // Never borrow an unrequested edition, even for a saved character's missing spell.
  return local.find(playable) || local.find(match)
    || local.find(x => x.hb && x.pend && !x.shadow && String(x.n).toLowerCase().replaceAll("’", "'") === normalized)
    || null;
}
// Pending user homebrew is distinct from an incomplete published reference. Keep it usable
// only for its owning character, and do not expose it through public preparation pickers.
function spellCastBlocked(c, sp, ed) {
  if (spellRulesIncomplete(sp) || (sp.ed&&sp.ed!=="both"&&sp.ed!==ed) || !spellConditionalEligible(c,sp,ed)||isActive(c,"Rage")) return true;
  if (!sp.pend) return false;
  if (!sp.hb || !String(sp.d || "").trim()) return true;
  return !(c?.hbPending || []).some(e => e.kind === "spell" && !e.rejected &&
    (!e.ed || e.ed === "both" || e.ed === ed) && e.name === sp.n && e.desc === sp.d);
}
// Only exact published self-casts with an immediate, unconditional award.
// Target, turn-start and form-dependent awards need separate adjudication.
function selfSpellTempHP(sp, ed, slot, how) {
  if (!sp || sp.hb || spellRulesIncomplete(sp) || sp.l < 1 || !Number.isInteger(slot) || slot < sp.l || slot > 9) return null;
  const up = slot - sp.l, source = sp.src || "srd";
  if (sp.n === "False Life" && source === "srd" && sp.l === 1) {
    if (ed === "2024" && how === "invocation:vigor") return { amount: 12 };
    return { dice: (ed === "2024" ? "2d4+" : "1d4+") + (4 + 5 * up), expires: ed === "2014" };
  }
  if (sp.n === "Armor of Agathys" && source === "phb-" + ed && sp.l === 1) return { amount: 5 + 5 * up, expires: ed === "2014", retaliation: true };
  if (sp.n === "Syluné's Viper" && ed === "2024" && source === "hof" && sp.l === 3) return { amount: 15 + 5 * up, expires: true };
  return null;
}
function applySelfSpellTempHP(c, grant) {
  if (!grant) return "";
  const n = grant.amount ?? rollDice(grant.dice).total, applied = giveTemp(c, n);
  return (applied ? `Gained ${n} temporary HP.` : `Offered ${n} temporary HP; kept your existing ${+c.hpTemp || 0}. They don't stack. Edit Temp HP if you choose the new amount.`)
    + (grant.expires ? " Clear any remaining temporary HP from this cast when the spell ends." : "")
    + (grant.retaliation ? " Resolve retaliatory damage at the table." : "");
}
// what a spell does, read from its text: damage or healing dice, upcasting, cantrip growth, attack or save, area, number of rays or darts
function spellManualResolution(sp) { return !!(sp.rulesSummary || sp.manualRoll || sp.manualEffects); }
/* true when the spell's damage dice are a rider on later attacks, an effect on yourself, or a number tied to something else, not damage dealt by the cast */
const SPELL_WEAPON_BUFFS = new Set(["Holy Weapon", "Shadow Blade", "Flame Blade", "Spirit Shroud", "Elemental Weapon"]);
function spellRiderDamage(sp) {
  const d = String(sp.d || "") + " " + String(sp.h || "");
  return /\bextra\b|\bnext (?:melee |ranged )?(?:weapon )?(?:hit|attack)|until the spell ends|for the duration|while the spell lasts|\byou (?:suffer|take|inflict|deal)\b|\btaking\b|\byour (?:weapon|unarmed|attacks)\b|\bwhen you (?:hit|cast)\b|\beach time\b|\bwhenever\b|temporary hit points/i.test(d) && !/\bdarts?\b|\bdarts? hits?\b/i.test(d);
}
function spellPlan(sp) {
  const d = String(sp.d || ""), h = String(sp.h || "") + " " + d, P = { heal: false, dice: "", flat: 0, type: sp.dt || "", per: "", count: 1, countPer: 0, save: "", half: false, attack: sp.at || "", area: false, mod: false };
  if (spellManualResolution(sp)) return {...P,attack:"",manual:true};
  const heal = d.match(/regains?\s+(?:a number of\s+)?hit points equal to\s+(\d+d\d+)(\s*(?:\+|plus)\s*your spellcasting ability modifier)?/i)
    || d.match(/(?:regains?|restor(?:es?|ing))\s+(?:up to\s+)?(\d+d\d+)(?:\s*(?:\+|plus)\s*\d+)?\s+hit points/i);
  if (heal) { P.heal = true; P.dice = heal[1]; P.mod = !!heal[2]; }
  else {
    let dm = d.match(/(\d+d\d+)(?:\s*\+\s*(\d+))?\s+([A-Za-z]+)\s+damage/i);
    /* book reference spells (the owner's summaries, 2026-11-23) write "3d8 fire to each creature": the first dice before a damage type */
    const typed = sp.ref && d.match(/(\d+d\d+)(?:\s*\+\s*(\d+))?\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b/i);
    if (typed && (!dm || typed.index < dm.index)) dm = typed;
    if (!dm && !heal) { const plain = d.match(/\btakes?\s+(\d+d\d+)(?:\s*\+\s*(\d+))?\s+damage\b/i); if (plain) dm = [plain[0], plain[1], plain[2], P.type || ""]; }
    if (dm) { P.dice = dm[1]; P.flat = +(dm[2] || 0); if (!P.type && dm[3]) P.type = cap1(dm[3].toLowerCase()); }
  }
  const up = h.match(/(?:damage|healing)[^.]*?(?:increases?|rises?)\s+by\s+(\d+d\d+)\s+(?:for (?:each|every)|per)\s+(?:spell\s+)?(?:slot\s+)?level(?:\s+of\s+higher\s+spell\s+slot)?\s*(?:above|higher|beyond)?/i)
    || h.match(/\+(\d+d\d+)\s+(?:for (?:each|every)|per)\s+(?:spell\s+)?slot level above/i)
    || h.match(/(?:damage|healing)[^.]*?(?:increases?|rises?)\s+by\s+(\d+d\d+)\s+(?:for (?:each|every)|per)\s+(?:slot\s+)?level\b/i)
    || (sp.ref && String(sp.h || "").match(/\+(\d+d\d+)\b[^.]*?\bper (?:spell )?slot level above/i)); if (up) P.per = up[1].replace(/^(\d+)d[lI]0$/, "$1d10");
  /* "increases by 1d8 for every two slot levels above the 2nd": one extra die per two levels */
  if (!P.per) { const two = h.match(/(?:damage|healing)[^.]*?(?:increases?|rises?)\s+by\s+(\d+d\d+)\s+for every two\s+(?:spell\s+)?slot levels?/i); if (two) { P.per = two[1]; P.perStep = 2; } }
  /* flat healing ("restoring 70 Hit Points", +10 per slot level above): shown as a number to apply by hand */
  if (!P.dice && !P.heal) { const fh = d.match(/\b(?:regains?|restor(?:es?|ing)|heals?)\s+(?:up to\s+)?(\d+)\s+hit points/i); if (fh) { P.flatHeal = +fh[1]; const fp = h.match(/(?:healing|amount of healing)[^.]*?increases?\s+by\s+(\d+)\s+for each (?:spell )?slot level above/i); if (fp) P.flatHealPer = +fp[1]; } }
  const many = d.match(/\b(three|two|four)\s+(?:glowing\s+|fiery\s+)?(darts|rays|beams|bolts)\b/i);
  if (many) { P.count = { two: 2, three: 3, four: 4 }[many[1].toLowerCase()]; if (/(one more|one additional|additional)\s+(dart|ray|beam|bolt)/i.test(h)) P.countPer = 1; }
  /* "a melee spell attack against each of up to five creatures" (Steel Wind Strike): one attack roll and damage roll per target */
  const eachTarget = d.match(/spell attack against each of up to (two|three|four|five|six)\b/i) || d.match(/choose up to (two|three|four|five|six) creatures[^.]*?make an? (?:melee|ranged) spell attack against each/i);
  if (eachTarget && !many) P.count = { two: 2, three: 3, four: 4, five: 5, six: 6 }[eachTarget[1].toLowerCase()];
  const sv = (sp.sv || (d.match(/(strength|dexterity|constitution|intelligence|wisdom|charisma)\s+saving throw/i) || [])[1] || "").toLowerCase();
  P.save = AB_WORD[sv] || sv.slice(0, 3);
  P.half = /half as much damage|half damage|half (?:as much )?on (?:a )?success|halved on success/i.test(d);
  if (!P.attack) { const at = d.match(/make an? (ranged|melee) spell attack/i); if (at) P.attack = at[1].toLowerCase(); }
  P.area = /\b\d+-foot[- ](?:radius|cone|cube|line|sphere|emanation|cylinder|square)|\beach creature\b/i.test(d);
  P.cantripTiers = sp.l === 0 && /when you reach 5th level|cantrip upgrade|levels? 5 \(|(?:add|adds) (?:\d+d\d+|one (?:more )?die|an? (?:extra |additional )?die) at (?:character )?levels? 5|(?:rises?|increases?) (?:to|by)[^.]*?(?:at|when you reach)\s+(?:character )?levels? 5/i.test(h);
  return P;
}
// the dice for a cast at this slot level (cantrips grow with character level)
function spellTweak(c, sp, P) {
  if (P.manual) return P;
  if (sp.n === "Eldritch Blast") { const L = totalLv(c); P.count = 1 + (L >= 5) + (L >= 11) + (L >= 17); P.cantripTiers = false; }
  if(sp.l===0&&P.dice&&!P.heal&&Array.isArray(sp.c)&&sp.c.includes("Cleric")&&clericPotentSpellcasting(c))P.flat+=c.mods.wis;
  if(sp.l===0&&P.dice&&!P.heal&&invocationAffects(c,"agonizing",sp.n))P.flat+=c.mods.cha;
  return P;
}
function spellDice(c, sp, P, slot, caster = spellCaster(c, sp)) {
  if (!P.dice) return "";
  const [n, f] = P.dice.split("d").map(Number), lvl = totalLv(c), tier = P.cantripTiers ? 1 + (lvl >= 5) + (lvl >= 11) + (lvl >= 17) : 1;
  let count = n * tier, face = f;
  if (P.per && slot > sp.l) { const [pn, pf] = P.per.split("d").map(Number); if (pf === face) count += pn * Math.floor((slot - sp.l) / (P.perStep || 1)); }
  const flat = P.flat + (P.heal && P.mod ? c.mods[caster.ab] : 0);
  return `${count}d${face}${flat ? sgn(flat) : ""}`;
}
// Ritual entitlement is separate from the Ritual tag, slot access, and free uses.
const LEGACY_RITUAL_CLASSES=new Set(["Bard","Cleric","Druid","Wizard","Artificer"]);
function ritualCastingSources(c,sp,ed,quick=false){
  if(!sp?.ri||!sp.l||ed!==edOf(c)||spellRulesIncomplete(sp)||sp.pend)return [];
  if(quick&&ed!=="2024")return [];
  const grants=spellPreparationSources(c,sp.n,ed,sp), classes=pcCastClasses(c), sources=[];
  const classRitual=k=>ed==="2024"||LEGACY_RITUAL_CLASSES.has(baseClassOf(k.cls))||(baseClassOf(k.cls)==="Warlock"&&ancientSecretsActive(c));
  const eligible=k=>k.max>=sp.l&&spellClassListEligible(c,sp,ed,k);
  const manual=(c.prepared||[]).some(p=>!p.bookGrant&&!p.src&&preparedMatchesSpell(p,sp,ed));
  const add=g=>{if(!sources.some(x=>x.kind===g.kind&&x.name===g.name&&x.cls===g.cls&&x.feature===g.feature))sources.push(g);};
  if(manual)for(const k of classes)if(classRitual(k)&&eligible(k))add({kind:"class",name:k.cls,cls:k.cls});
  for(const g of grants){
    if(g.ritualOnly){if(!quick)add(g);continue;}
    // Innate/at-will and free-only invocation casts are not prepared rituals.
    if(g.innate||g.free==="invocation:depths")continue;
    if(g.slotClass&&!classes.some(k=>k.cls===g.slotClass&&classRitual(k)&&eligible(k)))continue;
    if(ed==="2024"){
      // Revised Eldritch Knight/Arcane Trickster selections use the historical "known" storage flag.
      const thirdPrepared=g.kind==="subclass"&&String(g.feature||"").startsWith("Spellcasting (")&&classes.some(k=>k.cls===g.cls&&k.third?.id&&k.max>=sp.l);
      if(!g.known||thirdPrepared)add(g);
      continue;
    }
    const owner=g.cls||g.slotClass;
    if(owner&&classes.some(k=>k.cls===owner&&classRitual(k)&&k.max>=sp.l))add(g);
  }
  if(!quick&&wizardBookContains(c,sp)&&isWizardBookSpell(c,sp)){
    const wizard=classes.find(k=>baseClassOf(k.cls)==="Wizard"&&k.max>=sp.l);
    if(wizard)add({kind:"class",name:wizard.cls,cls:wizard.cls,feature:ed==="2024"?"Ritual Adept":"Ritual Casting"});
  }
  return sources;
}
function spellCastSources(c,sp,how,ed){
  const grants=spellPreparationSources(c,sp.n,ed,sp);
  if(how==="ritual"||how==="featQuickRitual")return ritualCastingSources(c,sp,ed,how==="featQuickRitual").map(g=>({key:JSON.stringify([g.kind,g.name,g.cls,g.feature,g.book,g.ab]),source:g}));
  if(!grants.some(g=>g.kind==="species")||!(sp.l===0&&how==="free"||/^slot[1-9]$/.test(how)||how==="pact"))return [];
  const sources=grants.filter(g=>!g.ritualOnly&&(!sp.l||!g.innate)&&(!g.slotClass||pcCastClasses(c).some(k=>k.cls===g.slotClass)));
  if(c.prepared?.some(p=>!p.bookGrant&&preparedMatchesSpell(p,sp,ed))){
    for(const k of pcCastClasses(c)){
      if((sp.l?k.max>=sp.l:k.cantrips)&&spellClassListEligible(c,sp,ed,k)&&!sources.some(g=>g.cls===k.cls)){
        sources.push({kind:"class",name:k.cls,cls:k.cls});
      }
    }
  }
  return sources.map(g=>({key:JSON.stringify([g.kind,g.name,g.cls,g.feature,g.book,g.ab]),source:g}));
}
function spellCaster(c, sp, how, ed = edOf(c), selected) {
  if(sp.n==="Command"&&["majestyStart","majestyRepeat"].includes(how)&&majestyLevel(c)>=6)return {cls:"Bard",ab:"cha",dc:8+c.prof+c.mods.cha,atk:c.prof+c.mods.cha};
  if(how==="soulFragment"&&demonHunterOwner(c))return {cls:demonHunterOwner(c).cls,ab:"wis",dc:8+c.prof+c.mods.wis,atk:c.prof+c.mods.wis};
  const own = [...(c.spell ? [{ cls: c.spell.cls || c.cls, list: c.spell.list, ab: c.spell.ab, dc: c.spell.dc, atk: c.spell.atk }, ...(c.spell.others || [])] : [])];
  const sources = spellPreparationSources(c,sp.n,ed,sp);
  const options=spellCastSources(c,sp,how,ed), eligible=options.length?options.map(o=>o.source):sources;
  const source = (how==="potentDragonmark"&&potentDragonmarkSource(c,sp,ed)) || sources.find(g => how && g.free === how) || options.find(o=>o.key===selected)?.source
    || eligible.find(g => own.some(x => x.cls === g.cls))
    || eligible.find(g => g.kind === "feat" && !g.ritualOnly && !g.slotClass) || eligible[0];
  if(how==="ritual"&&source?.ritualBook&&source.kind==="class"){
    const ab=source.ab||"cha";
    return {cls:source.cls||source.name,ab,dc:8+c.prof+c.mods[ab],atk:c.prof+c.mods[ab],ritualBook:true};
  }
  if (source?.kind === "species" || source?.kind === "feat" || source?.kind==="subclass"&&source.innate&&source.ab) {
    const ab = source.ab || (source.name === "Aasimar" ? "cha" : speciesSpellAbility(c));
    const traitCast=source.free&&how===source.free;
    const usePsionics=source.psionic&&(traitCast||sp.l===0&&how==="free");
    return { cls: source.name, ab, dc: 8 + c.prof + c.mods[ab], atk: c.prof + c.mods[ab], ...(how==="ritual"&&source.ritualBook?{ritualBook:true}:{}), ...(source.legacyRitualAbilityUnspecified?{legacyRitualAbilityUnspecified:true}:{}),
      ...(source.kind==="feat"&&source.name==="Telekinetic"&&sp.n==="Mage Hand"?{telekineticHand:true,telekineticRange:ed==="2024"?60:30}:{}),
      ...(source.kind==="feat"&&source.name==="Telepathic"&&sp.n==="Detect Thoughts"&&traitCast?{telepathicFree:true}:{}),
      ...(source.kind==="species"&&source.book==="lfl"&&source.feature==="Cold Fire Magic"&&sp.n==="Flame Blade"?{coldFireBlade:true}:{}),
      ...(usePsionics?{psionic:true}:{}), ...(traitCast&&source.noMaterial?{noMaterial:true}:{}),
      ...(traitCast&&source.castingTime?{castingTime:source.castingTime}:{}),
      ...(traitCast&&source.noConcentration?{noConcentration:true,duration:source.duration}:{}),
      ...(traitCast&&source.restriction?{restriction:source.restriction}:{}) };
  }
  const caster=own.find(x => x.cls === source?.cls) || own.find(x => (sp.c || []).includes(x.cls) || (x.list && (sp.c || []).includes(x.list))) || own.find(x=>pcCastClasses(c).some(k=>k.cls===x.cls&&spellClassListEligible(c,sp,ed,k)&&(sp.l===0?k.cantrips:sp.l<=k.max))) || own[0] || { cls: "", ab: "int", dc: 8 + c.prof, atk: c.prof };
  return ed==="2024"&&baseClassOf(caster.cls)==="Sorcerer"&&isActive(c,"Innate Sorcery")&&(sp.c||[]).some(cls=>cls==="Sorcerer"||cls===caster.cls)?{...caster,dc:caster.dc+1,innateSorcery:true}:caster;
}
/* The spell window: the full rules, then (on My Characters) "Cast at level" buttons and Cast. `o.view`: rules only (the
   Characters tab, where slots aren't tracked). The picked choice is kept in the hidden #castSlot that castGo reads. */
const BOOK_FREE_CASTS = { "Rune Strike": "freeRuneStrike", "Find Steed": "freeFindSteed" };
function freeSpellResources(c, sp, ed, resources) {
  const keys = spellPreparationSources(c,sp.n,ed,sp).map(g => g.free).filter(Boolean);
  if (BOOK_FREE_CASTS[sp.n]) keys.push(BOOK_FREE_CASTS[sp.n]);
  if (ritualCastingSources(c,sp,ed,true).length) keys.push("featQuickRitual");
  return resources.filter(r => keys.includes(r.key));
}
/* Potent Dragonmark's slot casts only a spell prepared through the Dragonmark feat or Dragonmark Preparation */
function potentDragonmarkSource(c,sp,ed=edOf(c)){
 if(ed!==edOf(c)||!sp?.l||!potentDragonmark(c)||sp.l>potentSlotLevel(c))return null;
 const mark=potentDragonmarkMark(c);
 return spellPreparationSources(c,sp.n,ed,sp).find(g=>g.kind==="feat"&&g.book==="efota"&&(g.name===mark||g.name==="Potent Dragonmark"))||null;
}
function potentCastOptions(c,sp,ed=edOf(c)){
 const r=potentDragonmarkSource(c,sp,ed)&&pcResources(c).find(x=>x.key==="potentDragonmark");
 return r?[["potentDragonmark","Dragonmark slot ("+ordinal(potentSlotLevel(c))+")",resLeft(c,r)+" left per short or long rest",!resLeft(c,r)]]:[];
}
function majestyLevel(c){return characterSubclassLevel(c,"Bard","College of Glamour");}
function majestyActive(c){return majestyLevel(c)>=6&&c.conc?.spell==="Mantle of Majesty"&&c.conc?.feature==="majesty";}
function majestyCastOptions(c,sp,ed=edOf(c)){
 if(ed!==edOf(c)||sp?.n!=="Command"||majestyLevel(c)<6)return [];
 if(majestyActive(c))return [["majestyRepeat","Mantle of Majesty","Bonus Action · no slot; confirm another turn"]];
 const r=pcResources(c).find(r=>r.key===subAblKey("Mantle of Majesty"));
 return r?[["majestyStart","Activate Mantle of Majesty","Bonus Action · 1 minute Concentration",!resLeft(c,r)]]:[];
}
function majestyCast(c,how){
 const sp={n:"Command"};
 if(!majestyCastOptions(c,sp).some(x=>x[0]===how&&!x[3]))return null;
 if(how==="majestyStart"){
  c.used=c.used||{};const key=subAblKey("Mantle of Majesty");c.used[key]=(+c.used[key]||0)+1;
  const ended=concStart(c,"Mantle of Majesty");c.conc.feature="majesty";
  return [ended,"Mantle of Majesty active for 1 minute; end concentration at expiry or when broken."].filter(Boolean).join(" ");
 }
 return "Mantle of Majesty: bonus-action Command, no slot; confirm this turn's Bonus Action.";
}
const SUNLIGHT_CAST_UNAVAILABLE = "Unavailable in direct sunlight";
/* " · 9d6 fire" under a slot button when the spell's dice grow with the slot (cantrips and flat spells show nothing) */
function castDiceHint(c, sp, L) {
  try { const P = spellTweak(c, sp, spellPlan(sp)); if (P.manual || !P.dice || !P.per) return ""; return ` · ${spellDice(c, sp, P, L)}${P.type && !P.heal ? " " + P.type.toLowerCase() : ""}`; } catch { return ""; }
}
function castOpts(c, sp, ed = edOf(c)) {
  if (spellCastBlocked(c, sp, ed)) return [];
  const R = pcResources(c), opts = [];
  const sources = spellPreparationSources(c,sp.n,ed,sp);
  const grants = freeSpellResources(c, sp, ed, R).map(r => {
    const sunBlocked=c.speciesSunlight==="self"&&sources.some(source=>source.free===r.key&&source.blockedInSunlight);
    const status=sunBlocked?SUNLIGHT_CAST_UNAVAILABLE:r.max===Infinity?"no slot needed":`${resLeft(c,r)} left per ${r.recharge==="short"?"short or long":"long"} rest`;
    return [r.key,r.name,status,sunBlocked||!resLeft(c,r)];
  });
  if (sp.l === 0) return [["free", "Cantrip", "no slot needed"],...grants];
  const fragment=demonFragmentCast(c,sp,ed);
  if(fragment){
    const available=resLeft(c,R.find(r=>r.key==="soulFragments"));
    grants.push(["soulFragment",fragment.feature,`Spend ${fragment.cost} soul fragment${fragment.cost>1?"s":""} · ${available} left`,available<fragment.cost]);
  }
  const manual = c.prepared?.some(p => !p.bookGrant && preparedMatchesSpell(p,sp,ed));
  const ritualEligible=ritualCastingSources(c,sp,ed).length>0;
  if(wizardBookActive(c)&&isWizardBookSpell(c,sp)&&!manual&&!sources.length){return ritualEligible?[["ritual","As a spellbook ritual","no slot, 10 min longer"]]:[];}
  if(sources.length&&sources.every(g=>g.feature==="Mystic Arcanum")&&!manual)return grants;
  const featOnly = sources.length > 0 && sources.every(g => g.kind === "feat") && !manual;
  const ritual = ["ritual", "As a ritual", "no slot, 10 min longer"];
  if (!manual && sources.length && sources.every(g => g.innate || (g.slotClass && !pcCastClasses(c).some(k => k.cls === g.slotClass)))) {
    if (ritualEligible) grants.push(ritual);
    return grants;
  }
  R.filter(r => /^slot\d$/.test(r.key) && +r.key.slice(4) >= sp.l).forEach(r => { const L = +r.key.slice(4), left = resLeft(c, r); opts.push([r.key, ordinal(L), `${left} left${castDiceHint(c, sp, L)}`, !left]); });
  const pact = R.find(r => r.key === "pact"); if (pact) { const L = +(pact.name.match(/level (\d)/) || [])[1]; if (L >= sp.l) opts.push(["pact", `Pact slot (${ordinal(L)})`, `${resLeft(c, pact)} left`, !resLeft(c, pact)]); }
  const psionic=typeof sorcPsionicOption==="function"?sorcPsionicOption(c,sp,ed):null; if(psionic)opts.push(psionic);
  opts.push(...grants,...majestyCastOptions(c,sp,ed),...potentCastOptions(c,sp,ed));
  if (!manual&&sources.length&&sources.every(g=>g.kind==="species"&&g.book==="mpmm"&&g.name==="Genasi"))return ritualEligible?[...opts,ritual]:opts;
  if (ritualEligible) opts.push(ritual);
  if (!featOnly) opts.push(["free", "Without a slot", "a feature or item"]);
  return opts;
}
function demonFragmentCast(c,sp,ed=edOf(c)){
  if(ed!==edOf(c))return null;
  const level=demonHunterOwner(c)?.level||0;
  if(level>=3&&["Feather Fall","Jump"].includes(sp.n))return {feature:"Double Jump",cost:1,timing:"Use the spell’s normal casting time."};
  if(level>=11&&sp.n==="Counterspell")return {feature:"Disrupt",cost:2,timing:"Confirm the spell’s reaction trigger."};
  if(level>=11&&sp.n==="Throw Glaive")return {feature:"Warglaive Mastery",cost:1,timing:"Cast as a bonus action."};
  return null;
}
function castSlotLevel(c, sp, how, ed = edOf(c)) {
  if (/^slot\d$/.test(how)) return +how.slice(4);
  if (how === "pact") { const r = pcResources(c).find(x => x.key === "pact"); return r ? +(r.name.match(/level (\d)/) || [])[1] || sp.l : sp.l; }
  if (how === "potentDragonmark") return potentSlotLevel(c);
  return spellPreparationSources(c,sp.n,ed,sp).find(g => g.free === how)?.castLevel || sp.l;
}
// Life Domain healing (Disciple of Life, Blessed Healer, Supreme Healing) applies to parsed immediate healing in both printings.
function revisedLifeHealing(c,P,slot,how){
 const level=characterSubclassLevel(c,"Cleric","Life Domain");
 if(!level||!P.heal||P.manual||!P.dice)return {bonus:0,maximum:false,blessed:0};
 const paid=(/^slot[1-9]$/.test(how)||how==="pact"||how==="potentDragonmark")&&slot>=1&&slot<=9;
 return {bonus:paid?2+slot:0,maximum:level>=17,blessed:paid&&level>=6?2+slot:0};
}
// Healer's revised healing rerolls apply to healing dice, not ordinary rest or damage dice.
function healerHealingDice(count,sides,roller){
 const dice=[];let rerolls=0;
 for(let i=0;i<count;i++){
  const first=roller(sides);
  if(first===1){dice.push(roller(sides));rerolls++;}
  else dice.push(first);
 }
 return {total:dice.reduce((a,b)=>a+b,0),dice,rerolls};
}
function revisedHealer(c){return !!c&&edOf(c)==="2024"&&featTaken(c,"Healer");}
function greaterMarkHealingFloor(c,sp,ed=edOf(c)){
 return !!(c&&ed==="2024"&&ed===edOf(c)&&sp?.n==="Cure Wounds"&&!spellRulesIncomplete(sp)&&revisedGreaterMark(c,"Mark of Healing"));
}
function rollLifeHealing(expr,life,c=null,roller=n=>rollDice("1d"+n).total,markFloor=false){
 const m=String(expr).match(/^(\d+)d(\d+)([+-]\d+)?$/);
 let rr;
 if(life.maximum&&m)rr={total:+m[1]*+m[2]+ +(m[3]||0),text:expr+" (maximum dice)"};
 else if((revisedHealer(c)||markFloor)&&m){
  const count=+m[1],sides=+m[2],mod=+(m[3]||0);
  const r=revisedHealer(c)?healerHealingDice(count,sides,roller):{dice:Array.from({length:count},()=>roller(sides)),rerolls:0};
  const dice=markFloor?r.dice.map(n=>Math.max(Math.min(3,sides),n)):r.dice;
  rr={total:dice.reduce((a,b)=>a+b,0)+mod,text:dice.join("+")+(mod?sgn(mod):"")+(r.rerolls?" (Healer: rerolled "+r.rerolls+" one(s))":"")+(markFloor?" (Improved Healing: minimum 3 per die)":"")};
 }else rr=rollDice(expr);
 return {total:Math.max(0,rr.total+life.bonus),text:rr.text+(life.bonus?" + "+life.bonus+" (Disciple of Life)":"")};
}
function feySummonOption(c,sp,ed=edOf(c)){
  return ed===edOf(c)&&sp?.n==="Summon Fey"&&characterSubclassLevel(c,"Ranger","Fey Wanderer")>=11;
}
function summonSubclassCast(c,sp,ed){
  if(feySummonOption(c,sp,ed))return {feature:"Fey Reinforcements",control:"feyNoConcentration"};
  if(ed==="2024"&&sp?.n==="Summon Dragon"&&(draconicSorceryOwner(c)?.level||0)>=18)return {feature:"Dragon Companion",control:"dragonNoConcentration"};
  return null;
}
function feyTeleportOptions(c,sp,ed=edOf(c)){
  if(ed!==edOf(c)||sp?.n!=="Misty Step")return [];
  const out=[];
  if(characterSubclassLevel(c,"Ranger","Fey Wanderer")>=15)out.push("Misty Wanderer: optionally take a visible willing creature within 5 ft; choose a free space within 5 ft of your destination.");
  const l=ed==="2024"?characterSubclassLevel(c,"Warlock","Archfey Patron"):0;
  if(l>=3)out.push("Steps of the Fey: choose Refreshing Step (1d10 temporary HP to yourself or a visible creature within 10 ft) or Taunting Step (near departure, Wisdom save or disadvantage against others until your next turn)."+(l>=6?" You may instead use Disappearing Step (brief invisibility, ends on attack, damage or casting) or Dreadful Step (Wisdom save or 2d10 psychic within 5 ft of departure or arrival). Reaction casting after taking damage is available; confirm timing.":""));
  return out;
}
function coldFireBladeAttack(c){
  const blade=c.conc?.spell==="Flame Blade"&&c.conc.coldFireBlade;
  if(!lorwynSpecies(c,"rimekin")||!blade||!["int","wis","cha"].includes(blade.ab)||!Number.isInteger(blade.slot)||blade.slot<2||blade.slot>9)return null;
  const mod=c.mods[blade.ab],die=(blade.slot+1)+"d6";
  return {name:"Cold Fire Blade",hit:c.prof+mod,die,mod,dmg:die+(mod?sgn(mod):""),type:"cold",prof:true,melee:true,ab:blade.ab,tags:[],extra:[],alt:"Magic action; melee spell attack while concentrating. Confirm blade in hand; restore with a bonus action if dropped."};
}
function startColdFireBlade(c,caster,slot){
  if(!lorwynSpecies(c,"rimekin")||!caster.coldFireBlade||!["int","wis","cha"].includes(caster.ab)||!Number.isInteger(slot)||slot<2||slot>9)return false;
  if(c.conc?.spell!=="Flame Blade")concStart(c,"Flame Blade");
  c.conc.coldFireBlade={ab:caster.ab,slot};return true;
}
function revisedDragonmarkCastNote(c,sp){
  return totalLv(c)>=3&&revisedDragonmarkDefinition(c,"Mark of Handling")&&["Animal Friendship","Speak with Animals"].includes(sp.n)?"Monstrous Connections: may also target a Monstrosity with Intelligence 3 or lower; confirm target eligibility.":"";
}
function greaterMarkCastNote(c,sp,how,ed=edOf(c)){
 if(ed!=="2024"||ed!==edOf(c)||!sp||spellRulesIncomplete(sp))return "";
 if(how==="boonSiberys"&&boonSiberys(c))return "Boon of Siberys: cast without a spell slot or components.";
 /* any cast of the spell, once per Long Rest (the use is spent from the feature's counter) */
 if(how&&sp.n==="Comprehend Languages"&&revisedGreaterMark(c,"Mark of Scribing"))return "Inspired Scribing (once per Long Rest): up to three willing visible creatures within 30 ft also gain the spell, and you and they can speak telepathically within 1 mile for its duration. Spend the use under Abilities.";
 if(how&&sp.n==="Purify Food and Drink"&&revisedGreaterMark(c,"Mark of Hospitality")){const ab=greaterHospitalityAbility(c);
  return "Improved Hospitality (once per Long Rest): instead of the normal effect, each creature of your choice within 30 ft has its Exhaustion reduced by 1 and gains "+(c.prof+(ab?c.mods[ab]:0))+" temporary HP. Spend the use under Abilities.";}
 const base=sp.n==="See Invisibility"?"Mark of Detection":sp.n==="Hunter's Mark"?"Mark of Finding":sp.n==="Misty Step"?"Mark of Passage":sp.n==="Gust of Wind"?"Mark of Storm":sp.n==="Magic Weapon"?"Mark of Making":sp.n==="Invisibility"?"Mark of Shadow":"";
 if(!base||!revisedGreaterMark(c,base)||!how)return "";
 const source=spellPreparationSources(c,sp.n,ed,sp).find(g=>g.kind==="feat"&&g.book==="efota"&&g.name===base&&g.free===how);
 if(!source)return "";
 if(base==="Mark of Detection")return "Shared Detection: optionally share the effect with one visible creature within 30 ft for the spell's duration.";
 if(base==="Mark of Storm")return "Improved Storm: you have a Fly Speed of 60 feet while this Gust of Wind lasts.";
 if(base==="Mark of Making")return "Improved Making: cast as the level 3 version.";
 if(base==="Mark of Shadow")return "Improved Shadow: cast as the level 3 version.";
 if(base==="Mark of Passage")return "Inspired Passage: before teleporting, choose up to two willing visible creatures within 30 ft. Each may spend its Reaction to teleport up to 30 ft to a visible vacant space. Confirm targets and destinations manually.";
 const range=String(sp.r||"").match(/^(\d+)\s*(?:feet|foot|ft\.?|ft)$/i);
 return "Improved Finding: "+(range?"range "+(2*+range[1])+" ft":"double the normal range")+"; optionally deny the marked target benefits of Invisible until the spell ends. Confirm target and duration manually.";
}
function sourceCastNotes(caster,sp){
  const notes=[];
  if(caster.ritualBook)notes.push("Confirm the appropriate ritual book is in hand; normal components and ritual casting time apply.");
  if(caster.legacyRitualAbilityUnspecified)notes.push("Legacy subclass feature does not specify a spellcasting ability; resolve any ability-dependent effect with the DM.");
  if(caster.telekineticHand)notes.push("Telekinetic Mage Hand: no verbal or somatic components; optionally invisible. "+(caster.telekineticRange===60?"Range and maximum distance 60 ft.":"Confirm any legacy additional range at the table."));
  if(caster.telepathicFree)notes.push("Telepathic free Detect Thoughts: no spell components required.");
  if(caster.psionic){
    notes.push("Psionic casting uses no components.");
    if(sp.n==="Mage Hand")notes.push("The summoned hand is invisible.");
  }
  if(caster.coldFireBlade)notes.push("Cold Fire Magic: this blade deals cold instead of fire damage.");
  if(caster.noMaterial)notes.push("This trait cast requires no material component.");
  if(caster.noConcentration)notes.push("This trait cast does not require concentration; duration "+(caster.duration||"as stated")+".");
  if(caster.castingTime)notes.push(`Use a ${caster.castingTime.toLowerCase()} for this trait cast.`);
  if(caster.restriction)notes.push(caster.restriction+".");
  return notes;
}
function spellSniperNotes(c,sp,ed=edOf(c)){
  if(ed!==edOf(c)||ed!=="2024"||!featTaken(c,"Spell Sniper")||!(sp.at||spellPlan(sp).attack))return [];
  const m=String(sp.r||"").trim().match(/^(\d+)\s*(?:feet|foot|ft\.?|ft)$/i);
  return ["Spell Sniper: spell attacks ignore Half and Three-Quarters Cover and nearby-enemy disadvantage.",...(m&&+m[1]>=10?["Optional range "+(+m[1]+60)+" ft."]:[])];
}
function castPreview(c, sp, how, ed = edOf(c), selected) {
  const P = spellTweak(c, sp, spellPlan(sp)), K = spellCaster(c, sp, how, ed, selected), slot = castSlotLevel(c, sp, how, ed), up = Math.max(0, slot - sp.l);
  if(K.coldFireBlade)return `At ${ordinal(slot)}: conjure a cold blade with a bonus action. On a later Magic action, melee spell attack ${sgn(K.atk)}; ${slot+1}d6${c.mods[K.ab]?sgn(c.mods[K.ab]):""} cold on a hit. Concentration up to 10 minutes; confirm a free hand.`;
  const spirit=summonSpiritDefinition(sp,ed);
  const subclassCast=summonSubclassCast(c,sp,ed);
  if(spirit&&!spellManualResolution(sp))return `At ${ordinal(slot)}: summon ${spirit.name}; resolve its stat block and attacks after casting${subclassCast?" · no material component; optional one-minute non-concentration cast":sp.co?" · needs concentration":""}.`;
  const count = P.count + (P.countPer ? up : 0), parts = sourceCastNotes(K,sp);
  parts.push(...spellSniperNotes(c,sp,ed));
  const greaterNote=greaterMarkCastNote(c,sp,how,ed);if(greaterNote)parts.push(greaterNote);
  if(ed===edOf(c)){const markNote=revisedDragonmarkCastNote(c,sp);if(markNote)parts.push(markNote);}
  if(how==="featQuickRitual")parts.push("Quick Ritual: normal casting time, no spell slot; once per Long Rest.");
  if(["majestyStart","majestyRepeat"].includes(how))parts.push("Command as a Bonus Action; a creature Charmed by you automatically fails its save. Confirm timing and target.");
  if(arcaneWardCastEligible(c,sp,how,slot,ed))parts.push(arcaneWardExists(c)?"Restore up to "+2*slot+" Ward HP":"Optionally create an Arcane Ward ("+arcaneWardMax(c)+" HP)");
  if (spellManualResolution(sp) && sp.sv) parts.push(`${sp.sv.toUpperCase()} save DC ${K.dc}`);
  if (spellManualResolution(sp) && sp.at) parts.push(`Spell attack ${sgn(K.atk)}`);
  if (P.attack) parts.push(`Spell attack ${sgn(K.atk)}${K.innateSorcery?" with advantage":""}`); else if (P.save) parts.push(`${P.save.toUpperCase()} save against DC ${K.dc}`);
  if(how==="pactChainFamiliar"){
    parts.push("Pact of the Chain: cast as a Magic action; choose a permitted familiar form.");
    if(hasChoice(c,"Eldritch Invocations","investment"))parts.push("Investment of the Chain Master: "+(choiceOf(c,"Chain Master Movement")[0]||"choose Fly or Swim 40 feet")+"; familiar save DC "+K.dc+".");
  }
  if(["invocation:armor","invocation:vigor","invocation:ascend","invocation:leap","invocation:shadows"].includes(how))parts.push("Self only"+(how==="invocation:shadows"?"; confirm Dim Light or Darkness":""));
  const temp = selfSpellTempHP(sp, ed, slot, how);
  if (temp) parts.push(`${temp.amount ?? temp.dice} temporary HP to you on cast`);
  if (sp.n === "Heroism" && !sp.hb) parts.push("Temporary HP starts on each target’s turn, not on cast.");
  if(how==="freeContactPatron"&&sp.n==="Contact Other Plane")parts.push("Contact your patron; automatically succeed on the spell’s saving throw.");
  if (P.dice) parts.push(`${P.heal ? "heals" : "deals"} ${spellDice(c, sp, P, slot, K)}${P.type && !P.heal ? " " + P.type.toLowerCase() : ""}${count > 1 ? ` × ${count}` : ""}`);
  if (P.flatHeal && !P.manual) parts.push(`heals ${P.flatHeal + (P.flatHealPer || 0) * up} HP (apply by hand)`);
  if (!P.dice && !P.flatHeal && !P.manual && !sp.rulesSummary && /\d+d\d+\s+(?:[A-Za-z]+\s+)?damage|(?:regains?|restor\w+)\s+\d*d?\d+\s+hit points/i.test(String(sp.d || ""))) parts.push("dice not read automatically: roll from the spell text");
  const life=revisedLifeHealing(c,P,slot,how);
  if(life.bonus)parts.push("Disciple of Life +"+life.bonus+(ed==="2024"?" HP on casting turn":" HP"));
  if(life.maximum)parts.push("Supreme Healing: maximum healing dice");
  else if(P.heal&&!P.manual&&P.dice&&revisedHealer(c))parts.push("Healer: reroll healing dice showing 1 once");
  if(P.heal&&!P.manual&&P.dice&&greaterMarkHealingFloor(c,sp,ed))parts.push("Improved Healing: minimum 3 per healing die");
  if(life.blessed)parts.push("Blessed Healer: regain "+life.blessed+" HP if another creature is healed");
  if (sp.l && up && (P.per || P.countPer)) parts.push(`upcast +${up} level${up === 1 ? "" : "s"}`);
  if (sp.rulesSummary) parts.push("Resolve the spell’s effects using its sourcebook");
  if (sp.manualRoll || sp.manualEffects) parts.push("Resolve all rolls and effects manually using the complete spell rules");
  parts.push(...warlockSpellRiders(c,sp,P,ed));
  if(sp.l===0&&invocationAffects(c,"spear",sp.n))parts.push(ed==="2024"?"Eldritch Spear: +"+30*clsLv(c,"Warlock")+" ft range":"Eldritch Spear: 300 ft range");
  if(sp.l===0&&invocationAffects(c,"repel",sp.n))parts.push(ed==="2024"?"Repelling Blast: push Large or smaller target up to 10 ft on hit":"Repelling Blast: push target up to 10 ft on hit");
  if(subclassCast)parts.push("No material component; optional one-minute non-concentration cast");
  else if (sp.co) parts.push(`needs concentration${c.conc ? ` (ends ${c.conc.spell})` : ""}`);
  parts.push(...feyTeleportOptions(c,sp,ed));
  if(ed==="2024"&&characterSubclassLevel(c,"Wizard","Abjurer")>=10&&["Counterspell","Dispel Magic"].includes(sp.n))parts.push("Spell Breaker: record whether this cast stopped a spell to retain or refund its slot. Dispel Magic can use a Bonus Action; add proficiency to its ability check.");
  return (sp.l ? `At ${ordinal(slot)}: ` : "") + (parts.join(" · ") || "No dice to roll.");
}
function expertDivinationHTML(c,sp,how,ed){
 const opts=expertDivinationOptions(c,sp,how,castSlotLevel(c,sp,how,ed),ed);
 return opts.length?`<label class="hint">Expert Divination: recover one lower-level expended slot <select id="expertDivinationSlot"><option value="">Do not recover</option>${opts.map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join("")}</select></label>`:"";
}
function castSourceHTML(c,sp,how,ed,selected){
  const options=spellCastSources(c,sp,how,ed);
  if(options.length<2)return "";
  const fallback=spellCaster(c,sp,how,ed);
  const active=options.find(o=>o.key===selected)||options.find(o=>(o.source.cls||o.source.name)===fallback.cls)||options[0];
  return `<label>Casting source <select id="castSource">${options.map(o=>`<option value="${esc(o.key)}" ${o===active?"selected":""}>${esc(spellGrantLabel(o.source))} · ${esc(spellCaster(c,sp,how,ed,o.key).ab.toUpperCase())}</option>`).join("")}</select></label>`;
}
function castPick(how) {
  const c = ACTX.c, sp = ACTX.cast && spellByCatalogKey(ACTX.cast.ed,ACTX.cast.catalogKey); if (!c || spellCastBlocked(c, sp, ACTX.cast.ed)) return;
  const f = $("#castSlot"); if (f) f.value = how;
  $$("#actModal [data-castlv]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.castlv === how)));
  const group=$("#castSourceGroup");
  if(group)group.innerHTML=castSourceHTML(c,sp,how,ACTX.cast.ed,$("#castSource")?.value);
  const fx = $("#castFx"); if (fx) fx.textContent = castPreview(c, sp, how, ACTX.cast.ed,$("#castSource")?.value);
  const expert=$("#expertDivinationChoice");if(expert)expert.innerHTML=expertDivinationHTML(c,sp,how,ACTX.cast.ed);
  const go = $("#actModal [data-castgo]"); if (go) go.disabled = false;
  castSupportTargetsUpdate();
}
/* Party targets for support spells: an optional picker that only notes who was targeted. base = creatures at the
   spell's own level; perSlot = extra creatures per slot level above it, from the SRD 5.1 "At Higher Levels" and
   SRD 5.2 "Using a Higher-Level Spell Slot" text. by2024 / by2014 override an edition whose text differs.
   Heroism 2014 keeps perSlot: SRD 5.1 has the clause, though data/spells.json's 2014 entry lost it. */
const PARTY_SUPPORT_TARGET_RULES = Object.freeze({
  "Aid": { base: 3 }, "Bless": { base: 3, perSlot: 1 }, "Darkvision": { base: 1 },
  "Death Ward": { base: 1 }, "Enlarge/Reduce": { base: 1 }, "Enhance Ability": { base: 1, perSlot: 1 },
  "Fly": { base: 1, perSlot: 1 }, "Freedom of Movement": { base: 1, by2024: { perSlot: 1 } }, "Haste": { base: 1 },
  "Heroism": { base: 1, perSlot: 1 }, "Invisibility": { base: 1, perSlot: 1 }, "Longstrider": { base: 1, perSlot: 1 },
  "Magic Weapon": { base: 1 }, "Protection from Energy": { base: 1 }, "Protection from Evil and Good": { base: 1 },
  "Shield of Faith": { base: 1 }, "Warding Bond": { base: 1 }
});
function spellSupportTargetLimit(sp,slot=sp?.l||0,ed="2014") {
  const named=sp&&!sp.hb?PARTY_SUPPORT_TARGET_RULES[sp.n]:null;if(!named)return 0;
  const rule={...named,...(named["by"+ed]||{})};
  return rule.base+Math.max(0,(rule.perSlot||0)*((+slot||0)-(sp.l||0)));
}
function castSupportTargetsUpdate() {
  const group=$("#castSupportTargets");if(!group)return;
  const {ed}=ACTX.cast||{},sp=spellByCatalogKey(ed,ACTX.cast?.catalogKey),how=$("#castSlot")?.value;
  const max=sp?spellSupportTargetLimit(sp,castSlotLevel(ACTX.c,sp,how,ed),ed):0,boxes=$$('[data-cast-target]',group),selected=boxes.filter(x=>x.checked).length;
  for(const box of boxes)box.disabled=!box.checked&&selected>=max;
  const count=$("#castSupportTargetCount");if(count)count.textContent=selected>max?`${selected} selected · this slot allows ${max}; untick some`:`${selected} selected · up to ${max}`;
  /* the picker is optional (NPCs, summons, allies outside the party, a weapon): it only blocks a cast with too many ticked */
  const go=$("#actModal [data-castgo]");if(go&&how)go.disabled=selected>max;
}
function castSupportTargetsHTML(c,sp,how,ed) {
  if(!spellSupportTargetLimit(sp,castSlotLevel(c,sp,how,ed),ed))return "";
  const targets=typeof actTargets==="function"?actTargets(c).pcs:[];
  if(!targets.length)return "";
  return `<fieldset id="castSupportTargets" class="field" style="margin:10px 0 0"><legend>Party targets (optional)</legend><p class="hint" style="margin:2px 0 6px">Tick party members to name them in the cast, up to the spell’s limit. Leave them clear for an NPC, a summon, an object or anyone outside the party. Apply the effects on the target sheets.</p><div class="aoe-list">${targets.map(t=>`<label class="aoe-t"><input type="checkbox" data-cast-target="${esc(t.id)}"> ${esc(t.label)}</label>`).join("")}</div><small id="castSupportTargetCount" class="muted"></small></fieldset>`;
}
const ARMOR_CASTING_WARNING = "You can't cast spells while wearing armor or a shield you aren't trained with.";
function castDialog(c, ed, name, o = {}) {
  const reference = o.prepared?.reference?o.prepared:!o.prepared?c.prepared?.find(p => p.bookGrant && p.ed === ed && p.n === name && p.reference):null;
  if (reference) {
    characterReference(name, `<p>${grantedSpellStatus(reference.l,reference.sources)} · ${esc(reference.sources.map(spellGrantLabel).join(" / "))}</p>
      <p>See the sourcebook for the spell rules.</p>`, document.activeElement);
    return;
  }
  const sp = o.prepared?savedSpellRecord(o.prepared):o.catalogKey?spellByCatalogKey(ed,o.catalogKey):spellOf(ed,name);
  if(!sp){characterReference(name,"<p>The saved spell is missing or its printing is ambiguous. The entry is preserved. Remove and select the correct source from the spell list; no other printing or edition is substituted.</p>",document.activeElement);return;}
  ACTX.c = c; ACTX.cast = { ed, name, catalogKey:spellCatalogKey(sp), school:sp.s };
  const subclassCast=summonSubclassCast(c,sp,ed);
  const components=subclassCast?String(sp.cp||"").replace(/M/g,""):[sp.cp,sp.m?`(${sp.m})`:""].filter(Boolean).join(" ");
  const stats = [["Casting time", sp.t], ["Range", sp.r], ["Components", components], ["Duration", `${sp.co ? "Concentration, " : ""}${sp.du || ""}`]].filter(([, v]) => v);
  const higher=summonHigherRules(sp,ed);
  const rules = `<div class="spell-rules"><p class="muted" style="margin:2px 0 8px">${sp.l ? ordinal(sp.l) : "Cantrip"} · ${esc(String(sp.s || "").toLowerCase())}${sp.ri ? " · ritual" : ""}</p>
    <div class="sp-stats">${stats.map(([k, v]) => `<div><span>${esc(k)}</span>${esc(v)}</div>`).join("")}</div>
    <div class="spell-desc">${spFormat(sp.d || "")}${higher ? `<p><b>At higher levels.</b> ${esc(higher)}</p>` : ""}${summonSpiritHTML(sp,ed)}</div></div>`;
  let cast = "";
  if (spellCastBlocked(c, sp, ed)) cast = '<p class="hint">This spell is reference only or not available to this character. Complete rules or DM approval are required before casting.</p><button class="btn" type="button" data-actclose>Close</button>';
  else if (o.view || c.armorUntrained) cast = `<p class="hint" style="margin:10px 0 0">${esc(c.armorUntrained ? ARMOR_CASTING_WARNING : "Save the character to cast this and track spell slots.")}</p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Close</button></div>`;
  else {
    /* start on a real slot (or the cantrip); with none left, nothing is picked, so a free casting is always a choice */
    const opts = castOpts(c, sp, ed).filter(x=>o.featureOnly==="majesty"?x[0].startsWith("majesty"):true);
    const first = opts.find(x => !x[3] && x[0]===o.prefer)||opts.find(x => !x[3] && (sp.l === 0 || /^slot\d$|^pact$/.test(x[0])));
    const unavailable = opts.some(x => x[2] === SUNLIGHT_CAST_UNAVAILABLE) ? "Move out of direct sunlight to cast with Duergar Magic."
      : "No cast available. Finish a rest to regain uses.";
    cast = `<div class="cast-box"><div class="cast-h">${sp.l ? "Cast at level" : "Cast"}</div>${druidBeastCastWarning(c) ? `<p class="hint" id="beastCastWarning" style="margin:0 0 8px">${esc(druidBeastCastWarning(c))}</p>` : ""}
      ${sp.l || opts.length>1 ? `<div class="cast-lvs" role="group" aria-label="${sp.l?"Cast at level":"Casting method"}">${opts.map(([v, l, sub, dis]) => `<button type="button" class="cast-lv" data-castlv="${esc(v)}" aria-pressed="${!!(first && first[0] === v)}" ${dis ? "disabled" : ""}><b>${esc(l)}</b><span>${esc(sub)}</span></button>`).join("")}</div>` : ""}
      ${subclassCast?`<label class="hint"><input type="checkbox" id="${subclassCast.control}"> ${subclassCast.feature}: cast without concentration (duration 1 minute)</label>`:""}
      ${typeof sorcMetaHTML==="function"?sorcMetaHTML(c,sp,ed):""}
      ${wizardOverchannelOK(c,sp,ed)?`<label class="hint"><input type="checkbox" id="castOverchannel"> Overchannel: deal maximum damage (${overchannelWarn(c,sp)})</label>`:""}
      ${arcaneWardLevel(c)&&!arcaneWardExists(c)&&String(sp.s).toLowerCase()==="abjuration"&&sp.l>0?`<label class="hint"><input type="checkbox" id="createArcaneWard" checked> Create Arcane Ward if this casting qualifies</label>`:""}
      <div id="castSourceGroup">${first?castSourceHTML(c,sp,first[0],ed):""}</div>
      <div id="expertDivinationChoice">${first?expertDivinationHTML(c,sp,first[0],ed):""}</div>
      <input type="hidden" id="castSlot" value="${first ? esc(first[0]) : ""}">
      <p id="castFx" class="cast-fx">${esc(first ? castPreview(c, sp, first[0], ed) : opts.some(x => !x[3]) ? (opts.some(x => /^slot\d$|^pact$/.test(x[0])) ? "No slots left for this spell. Choose another way to cast." : "Choose how to cast this spell.") : unavailable)}</p>${first?castSupportTargetsHTML(c,sp,first[0],ed):""}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" type="button" data-actclose style="flex:0 0 auto">Close</button><button class="btn primary" type="button" data-castgo style="flex:0 0 auto" ${first ? "" : "disabled"}>✦ Cast</button></div>`;
  }
  const sources = spellPreparationSources(c,sp.n,ed,sp);
  const limits = sources.filter(source=>source.restriction)
    .map(source=>`${source.name} grant: ${source.restriction}.`);
  const preparation = sources.length ? `<p class="hint">${grantedSpellStatus(sp.l, sources)} · ${esc(sources.map(spellGrantLabel).join(" / "))}</p>${limits.length?`<p class="hint">${esc(limits.join(" "))}</p>`:""}` : "";
  actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p class="hint">${esc(sp.hb?"Homebrew":sp.src?dmBook(sp.src).name:srdSpellSource(ed))}</p>${preparation}${rules}${ccSpellHTML(c,sp,ed)}${cast}`);
  const m = $("#actBox"); if (m) m.classList.add("spell-box");
  castSupportTargetsUpdate();
}
function eredarHeroicPresence(c,sp,ed=edOf(c)){
  if(!azerothSpecies(c,"draenei")||ed!==edOf(c)||c.heroicInspiration||c.death?.dead)return false;
  if(!spellPreparationSources(c,sp.n,ed,sp).some(x=>x.kind==="species"&&x.book==="wow"&&x.feature==="Eredar Lineage"))return false;
  const r=pcResources(c).find(x=>x.key==="wowHeroicPresence");
  if(!r||!resLeft(c,r))return false;
  c.used||={};c.used[r.key]=(+c.used[r.key]||0)+1;c.heroicInspiration=true;return true;
}
function elementalSpellRoll(c,expr,type,roller=n=>rollDice("1d"+n).total){
  const energy=String(type||"").trim().toLowerCase(),types=elementalAdeptTypes(c);
  const m=String(expr).replace(/\s+/g,"").match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if(!types.includes(energy)||!m)return rollDice(expr);
  const n=+(m[1]||1),sides=+m[2],flat=+(m[3]||0);
  const raw=Array.from({length:n},()=>roller(sides)),dice=raw.map(x=>Math.max(2,x)),total=dice.reduce((t,x)=>t+x,0)+flat;
  return {total,text:expr+": "+dice.join(" + ")+(flat?sgn(flat):"")+" = "+total+" (Elemental Adept: "+raw.filter(x=>x===1).length+" one(s) treated as 2)"};
}
function boonRecallRoll(c,how,slot,roller=()=>rollDice("1d4").total){
  if(edOf(c)!=="2024"||!featTaken(c,"Boon of Spell Recall")||!(how==="pact"||/^slot[1-4]$/.test(how))||!Number.isInteger(slot)||slot<1||slot>4||!(+c.used?.[how]>0))return "";
  const n=roller();if(n===slot)c.used[how]=Math.max(0,+c.used[how]-1);
  return "Spell Recall: d4 rolled "+n+" against slot level "+slot+(n===slot?"; slot retained.":"; slot expended.");
}
function recordAberrantCast(c,sp,caster,ed){
 delete c.aberrantSurgeReady;delete c.aberrantInspirationReady;
 if(ed!==edOf(c)||!revisedAberrantMark(c))return "";
 if(sp.l===1&&caster.cls==="Aberrant Dragonmark"&&sp.n===aberrantSpellChoice(c,1)){c.aberrantSurgeReady=sp.n;return "Aberrant Surge: optional Hit Die effect available in Abilities immediately after this cast.";}
 if(sp.l===0&&greaterAberrantMark(c)){c.aberrantInspirationReady=true;return "Mark of Inspiration: optional Hit Die effect available in Abilities immediately after this cantrip.";}
 return "";
}
/* C8.3: every cast can be undone (13k-cast-undo.js) while nothing else on the sheet has changed */
function castGo() {
  const c = ACTX.c, spell = ACTX.cast?.name, cast = ACTX.cast;
  if (!c || !ACTX.cast) return castGoRun();
  const before = JSON.stringify(c);
  try { castGoRun(); }
  finally { if (JSON.stringify(c) !== before) { castUndoTake(c, before, spell); castUndoOffer(c); if (!$("#actModal.open") && location.hash === "#roster") renderRosterMain(); fxSpell(cast.school, cast.ed, cast.name); } }
}
/* Wizard school features that change one casting (Wizard QA, 2026-12-17). The sheet can't roll your damage, so they're reminders, and Overchannel's uses are counted. */
const wizSub=(c,ed,n14,n24)=>characterSubclassLevel(c,"Wizard",ed==="2024"?n24:n14);
const castBySlot=how=>/^slot\d$|^pact$/.test(how||"");
function wizardOverchannelOK(c,sp,ed){
  return !sp.hb&&+sp.l>=1&&+sp.l<=5&&wizSub(c,ed,"School of Evocation","Evoker")>=14&&/damage/i.test(String(sp.d||""));
}
function overchannelWarn(c,sp){
  const n=+c.overchannelUses||0;
  return n?"use number "+(n+1)+" since a long rest: you take "+(n+1)+"d12 necrotic damage per spell level, "+((n+1)*(+sp.l))+"d12 in all":"first use since a long rest: no ill effect";
}
function wizardCastNotes(c,sp,how,slot,ed){
  const out=[];if(sp.hb)return out;
  const school=String(sp.s||"").toLowerCase(),lv=+sp.l||0,viaSlot=castBySlot(how)||how==="free";
  const sub=n=>wizSub(c,ed,n[0],n[1]);
  const evo=sub(["School of Evocation","Evoker"]);
  if(lv===0&&evo>=(ed==="2024"?3:6)&&/saving throw/i.test(String(sp.d||"")))out.push("Potent Cantrip: if the target succeeds on its save against this cantrip, it still takes half the damage (no other effect).");
  const oc=$("#castOverchannel");
  if(oc&&oc.checked&&wizardOverchannelOK(c,sp,ed)){
    const n=+c.overchannelUses||0;c.overchannelUses=n+1;
    out.push("Overchannel: this spell deals maximum damage. "+(n?"Take "+(n+1)+"d12 necrotic damage per spell level ("+((n+1)*lv)+"d12 in all) right after the cast; it ignores resistance and immunity.":"First use since a long rest, so no ill effect."));
  }
  if(viaSlot&&school==="abjuration"&&sub(["School of Abjuration","Abjurer"])>=10&&ed==="2014"&&/counterspell|dispel magic/i.test(sp.n))out.push("Improved Abjuration: add "+sgn(c.prof)+" (proficiency bonus) to the ability check for this spell.");
  if(viaSlot&&school==="conjuration"&&lv>=1){
    if(ed==="2014"&&sub(["School of Conjuration"])>=14)out.push("Durable Summons: creatures you summon or create with this spell gain 30 temporary hit points.");
    if(ed==="2014"&&sub(["School of Conjuration"])>=10)out.push("Focused Conjuration: damage can't break your concentration on this spell.");
  }
  if(viaSlot&&school==="enchantment"&&lv>=1&&ed==="2014"){
    if(sub(["School of Enchantment"])>=10)out.push("Split Enchantment: if this spell targets only one creature, you can target a second creature too.");
    if(sub(["School of Enchantment"])>=14)out.push("Alter Memories: if this spell charmed a creature, one creature can be kept unaware it was charmed, and once before the spell ends you can use your action to make it forget 1 + CHA hours (INT save against your spell save DC).");
  }
  if(/^animate dead$/i.test(sp.n)&&ed==="2014"&&sub(["School of Necromancy"])>=6)out.push("Undead Thralls: target one extra corpse or pile of bones, your undead have extra hit points equal to your Wizard level, and add your proficiency bonus to their damage.");
  if(school==="necromancy"&&lv>=1&&sub(["School of Necromancy"])>=2&&ed==="2014")out.push("Grim Harvest: once per turn, if this spell kills a creature that isn't a construct or undead, regain "+(3*lv)+" hit points (three times the spell's level, as it is a necromancy spell).");
  if(/^(counterspell|dispel magic)$/i.test(sp.n)&&characterSubclassLevel(c,"Wizard","War Magic")>=6)out.push("Power Surge: if this succeeds in stopping or ending a spell, gain a stored surge (up to your INT modifier, minimum 1). Spend one when you hit a creature with a Wizard spell or cantrip to deal extra force damage equal to half your Wizard level.");
  return out;
}
function castGoRun() {
  const c = ACTX.c;
  if (c.armorUntrained) { toast(ARMOR_CASTING_WARNING); return; }
  if (!ACTX.cast) return;
  const beastWarn = druidBeastCastWarning(c); if (beastWarn) toast(beastWarn);
  const { ed, name, catalogKey } = ACTX.cast, sp = spellByCatalogKey(ed,catalogKey);
  if (spellCastBlocked(c, sp, ed)) { toast("Complete spell rules or DM approval are required before casting."); return; }
  const how = $("#castSlot").value, P = spellTweak(c, sp, spellPlan(sp)), R = pcResources(c), selected=$("#castSource")?.value;
  if(selected&&!spellCastSources(c,sp,how,ed).some(o=>o.key===selected)){toast("That casting source is unavailable");return;}
  const K=spellCaster(c,sp,how,ed,selected);
  if (!castOpts(c, sp, ed).some(o => o[0] === how && !o[3])) { toast("That cast is unavailable"); return; }
  c.used = c.used || {};
  const meta=typeof sorcMetaRead==="function"?sorcMetaRead(c,sp,ed,P):null;
  if(meta&&meta.err){toast(meta.err);return;}
  let slot = castSlotLevel(c, sp, how, ed);
  if(how==="psionic"){const sr=R.find(x=>x.key==="sorc"),need=sp.l+(meta?meta.cost:0);if(!sr||resLeft(c,sr)<need){toast("Not enough Sorcery Points ("+need+" needed)");return;}}
  const supportLimit=spellSupportTargetLimit(sp,slot,ed),targetBoxes=supportLimit?$$("#castSupportTargets [data-cast-target]:checked"):[],supportTargets=targetBoxes.map(box=>box.dataset.castTarget);
  if(supportTargets.length){ /* optional: no ticks casts as before */
    const available=new Set((typeof actTargets==="function"?actTargets(c).pcs:[]).map(t=>t.id));
    if(supportTargets.length>supportLimit||supportTargets.some(id=>!available.has(id))){toast(`Tick at most ${supportLimit} current party member${supportLimit===1?"":"s"} for this slot, or none.`);return;}
  }
  if (/^slot\d$/.test(how)) { const r = R.find(x => x.key === how); if (!r || resLeft(c, r) < 1) { toast("No slot of that level left"); return; } c.used[how] = (+c.used[how] || 0) + 1; slot = +how.slice(4); }
  else if (how === "pact") { const r = R.find(x => x.key === "pact"); if (!r || resLeft(c, r) < 1) { toast("No pact slot left"); return; } c.used.pact = (+c.used.pact || 0) + 1; slot = +(r.name.match(/level (\d)/) || [])[1] || sp.l; }
  else if (how === "potentDragonmark") { const r = R.find(x => x.key === "potentDragonmark"); if (!r || resLeft(c, r) < 1) { toast("No Dragonmark slot left"); return; } c.used.potentDragonmark = (+c.used.potentDragonmark || 0) + 1; slot = potentSlotLevel(c); }
  const grant = freeSpellResources(c, sp, ed, R).find(r => r.key === how);
  if (grant) {
    if (!resLeft(c, grant)) { toast("No free uses left until a rest"); return; }
    if (grant.max !== Infinity) c.used[how] = (+c.used[how] || 0) + 1;
  }
  const notes = [`${c.name} casts ${sp.n}${sp.l ? ` at level ${slot}` : ""}${how === "ritual" ? " as a ritual" : ""}.`];
  if(supportTargets.length){const names=supportTargets.map(id=>PCS.roster.find(pc=>"pc:"+pc.id===id)?.name).filter(Boolean);if(names.length)notes.push(`Targets: ${names.join(", ")}. Apply the spell’s effects to these party members.`);}
  if(how==="psionic")c.used.sorc=(+c.used.sorc||0)+sp.l;
  if(how==="psionic")notes.push("Psionic Sorcery: cast with "+sp.l+" Sorcery Points instead of a slot, with no verbal or somatic components.");
  if(meta)notes.push(...sorcMetaCommit(c,meta));
  notes.push(...sourceCastNotes(K,sp),...spellSniperNotes(c,sp,ed));
  const greaterNote=greaterMarkCastNote(c,sp,how,ed);if(greaterNote)notes.push(greaterNote);
  const aberrantNote=recordAberrantCast(c,sp,K,ed);if(aberrantNote)notes.push(aberrantNote);
  if(ed===edOf(c)){const markNote=revisedDragonmarkCastNote(c,sp);if(markNote)notes.push(markNote);}
  if(ed===edOf(c)){const recall=boonRecallRoll(c,how,slot);if(recall)notes.push(recall);}
  if(how==="featQuickRitual")notes.push("Quick Ritual: normal casting time, no spell slot.");
  if(ed==="2024"&&featTaken(c,"Poisoner")&&String(P.type||"").toLowerCase()==="poison"&&!P.heal)notes.push("Poisoner: this poison damage ignores resistance, not immunity; confirm damage modifiers manually.");
  if(eredarHeroicPresence(c,sp,ed))notes.push("Heroic Presence: gained Heroic Inspiration.");
  if(selected)notes.push(`Cast as ${K.cls} using ${K.ab.toUpperCase()} (save DC ${K.dc}, attack ${sgn(K.atk)}).`);
  if(how==="soulFragment"){
    const fragment=demonFragmentCast(c,sp,ed);
    c.used.soulFragments=(+c.used.soulFragments||0)+fragment.cost;
    notes.push(fragment.feature+". "+fragment.timing);
  }
  if(how==="consultSpirits")notes.push("No Material components. "+(sp.n==="Clairvoyance"?"Place an invisible guardian spirit at the chosen location in place of the sensor.":"Consult your guardian spirits."));
  const recovered=expertDivinationRecover(c,sp,how,slot,$("#expertDivinationSlot")?.value,ed);if(recovered)notes.push(recovered);
  if(spellBreakerRecord(c,sp,how,ed))notes.push("Spell Breaker: resolve success or failure in Abilities before casting another spell."+ (sp.n==="Dispel Magic"?" Bonus Action is permitted; ability check bonus "+sgn(c.mods.int+c.prof)+".":""));
  if(["majestyStart","majestyRepeat"].includes(how)){const msg=majestyCast(c,how);if(!msg){toast("Mantle of Majesty is unavailable");return;}notes.push(msg,"A creature Charmed by you automatically fails its save; resolve the target and action timing manually.");}
  const wardNote=arcaneWardOnCast(c,sp,how,slot,$("#createArcaneWard")?.checked!==false,ed);if(wardNote)notes.push(wardNote);
  if(how==="pactChainFamiliar"){
    notes.push("Pact of the Chain: Magic action; choose a permitted familiar form and manage the familiar manually.");
    if(hasChoice(c,"Eldritch Invocations","investment"))notes.push("Investment of the Chain Master: "+(choiceOf(c,"Chain Master Movement")[0]||"choose Fly or Swim 40 feet")+"; familiar save DC "+K.dc+"; apply attacks, damage choices and resistance manually.");
  }
  if(["invocation:armor","invocation:vigor","invocation:ascend","invocation:leap","invocation:shadows"].includes(how))notes.push("Self only"+(how==="invocation:shadows"?"; confirm Dim Light or Darkness.":"."));
  const temp = !K.restriction && selfSpellTempHP(sp, ed, slot, how);
  const tempNote = applySelfSpellTempHP(c, temp); if (tempNote) notes.push(tempNote);
  if (sp.n === "Heroism" && !sp.hb) notes.push("At the start of each chosen target’s turn, enter the spell's temporary HP on that target’s sheet. None is applied on cast.");
  /* Wizard (QA batch 2): Mage Armor turns on its AC; Benign Transposition comes back after a conjuration; Evoker reminders */
  if(sp.n==="Mage Armor"&&!sp.hb&&(/^slot\d$|^pact$/.test(how)||how==="free")){c.fx={...(c.fx||{}),mageArmor:true};pcACApply(c);notes.push("Mage Armor: AC 13 + DEX while you wear no armor (switched on under Spell effects; untick it if you cast this on someone else, or when it ends).");}
  if(String(sp.s).toLowerCase()==="conjuration"&&+sp.l>=1&&characterSubclassLevel(c,"Wizard",ed==="2024"?"Conjurer":"School of Conjuration")>=6&&ed==="2014"&&(+(c.used||{})[subAblKey("Benign Transposition")]||0)>0){c.used[subAblKey("Benign Transposition")]=0;notes.push("Benign Transposition recharged by casting a conjuration spell.");}
  if(String(sp.s).toLowerCase()==="evocation"){
    const ev=characterSubclassLevel(c,"Wizard",ed==="2024"?"Evoker":"School of Evocation");
    if(ev>=3&&ed==="2024"&&ev>=6||ev>=2&&ed==="2014"){
      if(+sp.l>=1)notes.push("Sculpt Spells: choose up to "+(1+(+sp.l))+" creatures you can see; they automatically succeed on the save and take no damage on a success.");
      if(ev>=10)notes.push("Empowered Evocation: add "+sgn(c.mods.int)+" to one damage roll of this spell.");
    }
  }
  wizardCastNotes(c,sp,how,slot,ed).forEach(x=>notes.push(x));
  if(how==="invocation:armor"){c.fx={...(c.fx||{}),mageArmor:true};pcACApply(c);notes.push("Mage Armor effect active if unarmored; end manually when the spell expires.");}
  if(how==="freeContactPatron"&&sp.n==="Contact Other Plane")notes.push("Contact your patron; the spell’s saving throw automatically succeeds.");
  const subclassCast=summonSubclassCast(c,sp,ed);
  if(subclassCast)notes.push(`${subclassCast.feature}: no material component required.`);
  const tracksConcentration=!!sp.co&&!K.noConcentration&&!(subclassCast&&$("#"+subclassCast.control)?.checked);
  if(K.noConcentration)notes.push("Track this non-concentration effect's expiry manually; existing concentration is preserved.");
  else if(subclassCast&&$("#"+subclassCast.control)?.checked)notes.push("Duration 1 minute without concentration; track expiry manually.");
  else if (sp.co) { const ended = concStart(c, sp.n); if (ended) notes.push(ended); notes.push(`Concentrating on ${sp.n}.`); }
  if(K.coldFireBlade&&startColdFireBlade(c,K,slot))notes.push("The blade is conjured; use Cold Fire Blade in Attacks on a Magic action. Casting does not make an attack.");
  notes.push(...feyTeleportOptions(c,sp,ed));
  rollLog(c, { label: `Cast ${sp.n}`, school: sp.s, total: sp.l ? `L${slot}` : "✦", note: how === "free" ? "no slot" : how === "ritual" ? "ritual" : "" });
  pcPersist();
  if(K.coldFireBlade){actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p><button class="btn" type="button" data-actclose>Close</button>`);return;}
  const aff=sorcAffinityDice(c,P,spellDice(c, sp, P, slot, K)),dice=aff.dice; if(aff.note)notes.push(aff.note);
  const count = P.count + (P.countPer ? Math.max(0, slot - sp.l) : 0), type = P.type ? ` ${P.type.toLowerCase()}` : "";
  const elemental=elementalAdeptTypes(c).includes(String(P.type||"").toLowerCase())&&!P.heal&&!spellManualResolution(sp);
  if(elemental)notes.push("Elemental Adept: treat 1s as 2 for this typed damage; ignore resistance to this type, not immunity. Confirm the target's damage modifiers manually.");
  const summoned = spellManualResolution(sp) ? "" : summonSpiritHTML(sp, ed, slot, K);
  if (summoned) {
    actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p>${summoned}${summonTrackHTML(c,sp,ed,slot,tracksConcentration?c.conc?.since:null,K)}<button class="btn" type="button" data-actclose>Close</button>`);
    return;
  }
  /* C6.3: spells that bring real creatures offer to add them to a fight */
  const creatures = summonCreatureHTML(c, sp, ed, slot, tracksConcentration ? c.conc?.since : null);
  if (creatures && !K.restriction) { actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p>${creatures}${spDetail(sp, { edition: ed, actions: false })}<button class="btn" type="button" data-actclose>Close</button>`); return; }
  if (spellManualResolution(sp) || K.restriction) {
    const manualDice = (sp.manualRoll || sp.manualEffects) ? [...new Set((sp.d + " " + sp.h).match(/\b[1-9]\d?d(?:4|6|8|10|12|20|100)\b/gi) || [])] : [];
    actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p>
      ${sp.rulesSummary ? '<p class="hint">Resolve the remaining effects using the sourcebook.</p>' : '<p class="hint">The cast resource is recorded. Resolve attacks, saves, damage, healing, summon statistics and additional effects manually; optional dice buttons do not apply effects.</p>'}
      ${spDetail(sp, { edition: ed, actions: false })}
      ${manualDice.length ? `<div class="row" style="flex-wrap:wrap">${manualDice.map(expr => `<button class="btn sm" type="button" data-spell-dice="${esc(expr)}">Roll ${esc(expr)}</button>`).join("")}</div><p role="status" data-spell-roll></p>` : ""}
      <button class="btn" type="button" data-actclose>Close</button>`);
    return;
  }
  if (!dice) { if(feyTeleportOptions(c,sp,ed).length||how.startsWith("majesty")||wardNote||recovered||c.spellBreakerPending){actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p><button class="btn" type="button" data-actclose>Close</button>`);return;} actClose(); toast(notes.join(" ")); return; }
  /* Spells that conjure or empower a weapon or aura: the cast makes no attack and deals no damage. The dice are for later attacks (or a burst when you dismiss it). */
  if (SPELL_WEAPON_BUFFS.has(sp.n)) {
    actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p><p class="hint">Casting this makes no attack and deals no damage. Its damage (${esc(dice)}${esc(type)}) comes later: when you attack with it${sp.n === "Holy Weapon" ? ", or when you end the spell for the radiant burst (each creature makes its own save)" : ""}.</p>${spDetail(sp, { edition: ed, actions: false })}<button class="btn" type="button" data-actclose>Close</button>`);
    return;
  }
  if (P.heal) { const life=revisedLifeHealing(c,P,slot,how),r=rollLifeHealing(dice,life,c,undefined,greaterMarkHealingFloor(c,sp,ed)); actResultDialog(c,{title:sp.n,msg:`${notes.join(" ")} Healing ${r.text}. Total ${r.total} HP.${life.blessed?" If you restore HP to another creature, regain "+life.blessed+" HP yourself (apply manually).":""}`,amount:r.total,kind:"heal"});return; }
  if (P.attack) {
    const lines = [], shots = []; let tot = 0;
    for (let i = 0; i < count; i++) {
      const a = rollD20(c, `${sp.n}${count > 1 ? ` ${i + 1}` : ""} attack`, K.atk, "attack", K.ab, K.innateSorcery?{tags:["advantage (Innate Sorcery)"]}:{});
      if (a.fail) { lines.push(`attack ${i + 1}: fails`); shots.push({amount:0,text:"attack fails"}); continue; }
      const expr=a.crit?dice.replace(/^(\d+)d/,(m,n)=>`${2*n}d`):dice,hit=elemental?elementalSpellRoll(c,expr,P.type):rollDice(expr);
      lines.push(`${count > 1 ? `${sp.n === "Eldritch Blast" ? "beam" : sp.n === "Steel Wind Strike" ? "target" : /dart/i.test(sp.d) ? "dart" : "ray"} ${i + 1}: ` : ""}attack ${a.total}${a.crit ? " (critical)" : a.fumble ? " (natural 1, misses)" : ""}, damage ${hit.total}`);
      if (!a.fumble) tot += hit.total;
      shots.push({amount:a.fumble?0:hit.total,text:`attack ${a.total}${a.crit?" (critical)":a.fumble?" (natural 1)":""}`});
    }
    if(count>1&&actShotsDialog(c,{title:sp.n,msg:`${notes.join(" ")} ${lines.join("; ")}.${sp.manualEffects?" "+sp.d:""}`,shots:shots,dtype:P.type||"",elemental,verb:/^Eldritch Blast$/i.test(sp.n)||lines.some(l=>/beam/.test(l))?"beam":/^Steel Wind Strike$/i.test(sp.n)?"target":"ray"}))return;
    actResultDialog(c, { title: sp.n, msg: `${notes.join(" ")} ${lines.join("; ")}. Apply the damage of the attacks that hit (total if all hit: ${tot}).${sp.manualEffects ? " " + sp.d : ""}`, amount: tot, kind: "damage" });
    return;
  }
  if (P.save) {
    const expr = count > 1 ? dice.replace(/^(\d+)d/, (m, n) => `${n * count}d`) : dice;
    actAoeDialog(c, { aoe: true, spell: true, title: sp.n, expr, elementalSpell:elemental, save: P.save, dc: K.dc, dtype: P.type || "", noneOnSave: !P.half, singleTarget: !P.area, note: sp.manualEffects ? sp.d : "", desc: `${notes.join(" ")} ${P.area ? "" : "Tick only the target. "}${P.half ? "Half damage on a successful save." : "No damage on a successful save."}${sp.manualEffects ? " " + sp.d : ""}` });
    return;
  }
  /* Buffs and riders (Hunter's Mark, Hex, Divine Favor, smites, Zephyr Strike...) name damage but deal none when cast: it is rolled on later attacks. Never offer to apply it (2026-12-17). */
  if (count === 1 && (spellRiderDamage(sp) || !/\btakes?\s+\d+d\d+[^.]*?\bdamage|\bdeals?\s+\d+d\d+/i.test(String(sp.d || "")))) {
    actDialog(`<h3 id="actTitle">${esc(sp.n)}</h3><p>${esc(notes.join(" "))}</p><p class="hint">Casting this deals no damage by itself. The extra damage (${esc(dice)}${esc(type)}) is added when you hit; roll it with your attack.</p>${spDetail(sp, { edition: ed, actions: false })}<button class="btn" type="button" data-actclose>Close</button>`);
    return;
  }
  // automatic hits such as Magic Missile: every dart rolls
  const each = []; let tot = 0; for (let i = 0; i < count; i++) { const r=elemental?elementalSpellRoll(c,dice,P.type):rollDice(dice); tot += r.total; each.push(r.total); }
  if(count>1&&actShotsDialog(c,{title:sp.n,msg:`${notes.join(" ")} ${count} × ${dice}${type}: ${each.join(" + ")} = ${tot}. The darts never miss.`,shots:each.map(n=>({amount:n,text:"auto-hit"})),dtype:P.type||"",elemental,verb:"dart"}))return;
  actResultDialog(c, { title: sp.n, msg: `${notes.join(" ")} ${count > 1 ? `${count} × ${dice}${type}: ${each.join(" + ")} = ${tot}` : `${dice}${type}: ${tot}`}. Split the darts between targets as you like.`, amount: tot, kind: "damage" });
}

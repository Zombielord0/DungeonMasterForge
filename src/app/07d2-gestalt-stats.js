/* 07d2-gestalt-stats.js: a Gestalt character's numbers (Gestalt Campaign Rules 2024, §§1.2, 2, 3, 4.3 and 16).
   Every value carries its sources. The rules themselves are in src/character-progression.mjs (GP);
   species, backgrounds, subclasses (subBonuses) and armor (eqArmorOf) come from the Forge's own catalog.
   Equipment is the chosen class's starting kit for now; the inventory engine joins in Phase 9. */
const GB_TRAIN_KEY = { light: "Light", medium: "Medium", heavy: "Heavy", shield: "Shields" };
function gbArmorValue(a, m) {
  const t = String((a.st.find(([k]) => k === "Armor Class") || [])[1] || ""), mm = t.match(/^\+?(\d+)(\s*\+\s*Dex modifier)?(\s*\(max 2\))?/);
  return mm ? +mm[1] + (mm[2] ? (mm[3] ? Math.min(m.dex, 2) : m.dex) : 0) : 0;
}
/* id last: a stray id inside the class entry can never replace "A" or "B" (it reaches markup) */
/* every class on the character, each with its track as id (Phase 13: a track can hold several, §16.1) */
const gbTracks = c => GP.gestaltClassList(c).map(e => ({ ...e, id: e.track }));
/* the two starting classes (saves, starting training and skills, starting equipment) */
const gbStarts = c => ["A", "B"].map(id => ({ ...c.classTracks.find(t => t.id === id).classes[0], id }));
/* classes taken later on a track (multiclass training, §16.1) */
const gbLater = c => gbTracks(c).filter(t => !gbStarts(c).some(s => s.classId === t.classId));
const gbTrackLevel = (c, cls) => (gbTracks(c).find(t => t.classId === cls) || {}).level || 0;
/* the level of the track with this class and subclass (0 below the subclass level): characterSubclassLevel for Gestalt */
function gbSubclassLevel(c, cls, name) {
  const t = gbTracks(c).find(x => x.classId === cls && gbSubclassName(x.subclassId) === name);
  return t && t.level >= subclassLevel("2024", cls) ? t.level : 0;
}
/* Phase 4: the Cleric's Divine Order and the Druid's Primal Order (level 1 choices) */
const gbOrder = (c, cls) => gbTrackLevel(c, cls) >= 1 ? (choiceOf(c, cls === "Cleric" ? "Divine Order" : "Primal Order")[0] || "") : "";
/* every feat the character has: the background's Origin feat, then the picks at feat levels (§6) */
function gbFeatNames(c) {
  const BG = bgInfo("2024", c.bg) || {};
  return [...(BG.feat ? [BG.feat] : []), ...(c.gestaltBuild.feats || []).map(p => p.feat)];
}
const gbHasFeat = (c, n) => gbFeatNames(c).includes(n);
/* ability scores: the starting set, then each feat pick's increase in level order (20 at most, 30 for Epic Boons),
   then level 20 capstones (Barbarian STR and CON, Monk DEX and WIS: +4, up to 25). before[level|slot] is what that pick's
   prerequisites see. */
function gbSheetScores(c) {
  const sc = GP.finalScores(c.gestaltBuild.abilities), before = {};
  const picks = [...(c.gestaltBuild.feats || [])].sort((x, y) => x.level - y.level || x.slot - y.slot);
  for (const p of picks) {
    before[p.level + "|" + p.slot] = { ...sc };
    const F = featInfo("2024", p.feat), cap = F && F[4] === "b" ? 30 : 20;
    for (const [a, v] of Object.entries(p.abilities || {})) if (AB.includes(a)) sc[a] = Math.max(sc[a], Math.min(cap, sc[a] + v));
  }
  for (const t of gbTracks(c)) coreCapstoneScores("2024", t.classId, t.level, sc);
  return { final: sc, before };
}
/* armor training for armorTraining(c): both classes, the orders, and armor feats */
function gbArmorTraining(c) {
  const t = gestaltTraining(c), keys = { Light: "light", Medium: "medium", Heavy: "heavy", Shields: "shield" };
  return new Set(t.armor.map(([k]) => keys[k]).filter(Boolean));
}
function gestaltTraining(c) {
  const [A, B] = gbStarts(c).map(t => t.classId), BG = bgInfo("2024", c.bg) || {}, training = GP.combinedTraining(A, B, gbLater(c).map(t => t.classId));
  const add = (kind, name, src) => { const row = training[kind].find(([k]) => k === name); if (row) row[1] = [...row[1], src]; else training[kind].push([name, [src]]); };
  if (gbOrder(c, "Cleric") === "Protector") { add("armor", "Heavy", "Divine Order (Protector)"); add("weapons", "Martial", "Divine Order (Protector)"); }
  if (gbOrder(c, "Druid") === "Warden") { add("armor", "Medium", "Primal Order (Warden)"); add("weapons", "Martial", "Primal Order (Warden)"); }
  if (gbHasFeat(c, "Lightly Armored")) add("armor", "Light", "Lightly Armored");
  if (gbHasFeat(c, "Moderately Armored")) ["Medium", "Shields"].forEach(k => add("armor", k, "Moderately Armored"));
  if (gbHasFeat(c, "Heavily Armored")) add("armor", "Heavy", "Heavily Armored");
  if (training.weapons.some(([k]) => k === "Martial")) training.weapons = training.weapons.filter(([k]) => !k.startsWith("Martial weapons with"));
  const order = ["Light", "Medium", "Heavy", "Shields"];
  training.armor.sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]));
  if (BG.tools) training.tools = [...training.tools, [BG.tools, [`Background (${c.bg})`]]];
  return training;
}

function gestaltStats(c) {
  gbRegisterDefs(c);
  const L = c.characterLevel, prof = GP.proficiencyBonus(L), b = c.gestaltBuild, tracks = gbTracks(c), [A, B] = gbStarts(c).map(t => t.classId);
  const sc = gbSheetScores(c).final, m = Object.fromEntries(AB.map(a => [a, mod(sc[a])]));
  const R = raceInfo("2024", c.race, c.sub) || { traits: [], speed: 30 }, has = n => gbHasFeat(c, n);
  const subs = tracks.filter(t => t.subclassId).map(t => { const name = gbSubclassName(t.subclassId); return { ...t, name, B: subBonuses("2024", name, t.level, m, prof) }; });

  /* hit points and Hit Dice (§2): the larger die, CON once per level, then features */
  /* §16.1: each level's own die, the larger of the two classes that advanced then (owner, 2026-12-02) */
  const dice = GP.levelHitDice(c), die = Math.max(...dice), rolled = b.hp?.method === "rolled", mixed = new Set(dice).size > 1;
  const diceText = mixed ? Object.entries(dice.reduce((o, d) => ({ ...o, [d]: (o[d] || 0) + 1 }), {})).sort((x, y) => y[0] - x[0]).map(([d, n]) => `${n}d${d}`).join(" + ") : `d${die}`;
  const hpParts = [[`${diceText} ${rolled ? "rolled" : "fixed"} + CON ${sgn(m.con)}, ${L} level${L > 1 ? "s" : ""}`, GP.baseHitPoints(dice, L, m.con, rolled ? b.hp.rolls : null)]];
  if (R.hpLv) hpParts.push([`${R.traits.includes("Dwarven Toughness") ? "Dwarven Toughness" : c.race} (+${R.hpLv} per level)`, R.hpLv * L]);
  if (has("Tough")) hpParts.push(["Tough (+2 per level)", 2 * L]);
  if (has("Boon of Fortitude")) hpParts.push(["Boon of Fortitude", 40]);
  subs.filter(s => s.B.hp).forEach(s => hpParts.push([s.name, s.B.hp]));
  const hpMax = hpParts.reduce((n, [, v]) => n + v, 0);

  /* saving throws (§3.2): the build's two (or Heroic's combined), then later features */
  const saveSrc = new Map(), addSave = (a, src) => saveSrc.set(a, [...(saveSrc.get(a) || []), src]);
  /* only the two classes' own saves may be chosen (2026-12-01): name the classes that give it ("chosen" guards an invalid record) */
  b.saves.forEach(a => { const from = [A, B].filter(k => GP.classSavesOf(k).includes(a)); addSave(a, `Starting save (${from.length ? from.join(" / ") : "chosen, §3.2"})`); });
  tracks.forEach(t => GP.featureSaves(t.classId, t.level).forEach(a => addSave(a, t.classId === "Monk" ? "Disciplined Survivor (Monk 14)" : "Slippery Mind (Rogue 15)")));
  subs.forEach(s => s.B.saves.forEach(a => addSave(a, s.name)));
  (b.feats || []).filter(p => p.feat === "Resilient").forEach(p => Object.keys(p.abilities || {}).forEach(a => addSave(a, "Resilient")));
  /* protective items add to every save, each item once (9.8) */
  const itemSave = c.gbKitMoved === true ? gbProtItems(c, false).filter(p => p.save) : [];
  const saves = AB.map(a => ({ a, p: saveSrc.has(a), v: m[a] + (saveSrc.has(a) ? prof : 0) + itemSave.reduce((n, p) => n + p.save, 0), src: [...new Set(saveSrc.get(a) || []), ...itemSave.map(p => `${p.i.n} +${p.save}`)] }));

  /* skills (§3.3, §3.4): sources, Expertise from both classes, never doubled twice; Jack of All Trades */
  const skSrc = new Map(), addSk = (s, src) => skSrc.set(s, [...(skSrc.get(s) || []), src]);
  bgSkills("2024", c.bg).forEach(s => addSk(s, `Background (${c.bg})`));
  (R.skills || []).forEach(s => addSk(s, `Species (${c.race})`));
  if (b.speciesSkill) addSk(b.speciesSkill, `Species (${c.race})`);
  b.skills.forEach(s => { const from = [A, B].filter(k => classData("2024", k).skills[0].includes(s)); addSk(s, from.length ? `Class skill (${from.join(" / ")})` : `Species (${c.race})`); });
  /* a Bard, Ranger or Rogue taken later gives one skill from its list (2024 multiclassing, §16.1) */
  (b.mcSkills || []).forEach(x => addSk(x.skill, `Multiclass skill (${x.classId})`));
  const exp = new Map((b.expertise || []).map(e => [e.skill, e.classId]));
  const jack = gbTrackLevel(c, "Bard") >= 2;
  const skills = ALL_SKILLS.map(s => {
    const p = skSrc.has(s), x = p && exp.has(s), src = [...new Set(skSrc.get(s) || [])];
    if (x) src.push(`Expertise (${exp.get(s)})`); else if (!p && jack) src.push("Jack of All Trades (Bard)");
    /* Thaumaturge (Arcana, Religion) and Magician (Arcana, Nature): + WIS modifier (at least +1); distinct features, both apply */
    const order = (gbOrder(c, "Cleric") === "Thaumaturge" && ["Arcana", "Religion"].includes(s) ? 1 : 0) + (gbOrder(c, "Druid") === "Magician" && ["Arcana", "Nature"].includes(s) ? 1 : 0);
    if (order) src.push(gbOrder(c, "Cleric") === "Thaumaturge" && ["Arcana", "Religion"].includes(s) ? "Divine Order (Thaumaturge)" : "Primal Order (Magician)");
    return { s, ab: SKILLS[s], p, x, v: m[SKILLS[s]] + (x ? 2 * prof : p ? prof : jack ? Math.floor(prof / 2) : 0) + order * Math.max(1, m.wis), src };
  });

  /* training (§3.1): both classes combined, plus the background's tools */
  const training = gestaltTraining(c);
  const armorOK = kind => training.armor.some(([k]) => k === GB_TRAIN_KEY[kind]);

  /* armor class (§4.3): one base calculation, the player's choice; other bonuses apply when they qualify */
  /* Phase 9: what is equipped (07db); before the starting kit became inventory, the chosen class's kit counts as worn */
  const kitCls = gbTrackClass2(c), fromInv = c.gbKitMoved === true;
  const worn = fromInv ? gbEquipped(c).map(i => ({ n: String(i.n), i, a: eqArmorOf(i, "2024"), bonus: eqArmorBonus(i, "2024") })).filter(x => x.a)
    : classData("2024", kitCls).kit.map(n => ({ n, a: eqArmorOf({ n }, "2024"), bonus: 0 })).filter(x => x.a);
  const val = x => gbArmorValue(x.a, m) + x.bonus;
  const body = worn.filter(x => x.a.cat !== "Shield").sort((x, y) => val(y) - val(x))[0];
  const shield = worn.filter(x => x.a.cat === "Shield").sort((x, y) => val(y) - val(x))[0];
  /* body armor worn: it is the base (Unarmored Defense and other no-armor calculations need no armor) */
  const opts = [];
  if (body) opts.push({ key: "armor", ac: val(body), label: fromInv ? body.n : `${body.n} (${kitCls} starting equipment)`, src: body.n, armor: body.a, trained: armorOK(armorKind(body.a)) });
  if (!body || !fromInv) {
    opts.push({ key: "unarmored", ac: 10 + m.dex, label: "No armor (10 + DEX)", src: "Base rules" });
    if (A === "Barbarian" || B === "Barbarian") opts.push({ key: "barbarian", ac: 10 + m.dex + m.con, label: "Unarmored Defense (10 + DEX + CON)", src: "Barbarian" });
    /* the Monk's Unarmored Defense: no armor and no shield, even an untrained one */
    if ((A === "Monk" || B === "Monk") && !(fromInv && shield)) opts.push({ key: "monk", ac: 10 + m.dex + m.wis, label: "Unarmored Defense (10 + DEX + WIS)", src: "Monk", noShield: true });
    const subAc = subs.filter(s => s.B.ac).sort((x, y) => y.B.ac[0] - x.B.ac[0])[0];
    if (subAc) opts.push({ key: "subclass", ac: subAc.B.ac[0], label: subAc.B.ac[1], src: subAc.name });
  }
  opts.forEach(o => {
    o.shield = !!shield && !o.noShield && armorOK("shield") ? val(shield) : 0;
    o.total = o.ac + o.shield;
    o.usable = o.key !== "armor" || o.trained || fromInv;
  });
  const pick = opts.find(o => o.key === b.acBase && o.usable) || opts.filter(o => o.usable).sort((x, y) => y.total - x.total)[0];
  const acParts = [[pick.label, pick.ac], ...(pick.shield ? [[`${shield.n}`, pick.shield]] : [])];
  /* protective items (Ring and Cloak of Protection…), each counted once (9.8) */
  const prot = fromInv ? gbProtItems(c, !!body || !!shield) : []; /* Bracers of Defense: off with any armor or shield worn */
  prot.filter(p => p.ac).forEach(p => acParts.push([String(p.i.n), p.ac]));
  const untrainedArmor = pick.key === "armor" && !pick.trained, untrainedShield = fromInv && !!shield && !armorOK("shield") && !pick.noShield;
  /* Defense Fighting Style: +1 while wearing armor (§4.5: either class's style) */
  if (pick.key === "armor" && gbStyles(c).includes("Defense")) acParts.push(["Defense (Fighting Style)", 1]);

  /* speed, initiative and defences */
  const heavy = pick.key === "armor" && armorKind(pick.armor) === "heavy", noArmor = pick.key !== "armor" && !pick.shield && !(fromInv && shield);
  const spParts = [[`${raceLabel({ ed: "2024", race: c.race, sub: c.sub })}`, R.speed || 30]];
  const monk = gbTrackLevel(c, "Monk"), barb = gbTrackLevel(c, "Barbarian"), ranger = gbTrackLevel(c, "Ranger");
  if (monk >= 2 && noArmor) spParts.push(["Unarmored Movement (Monk)", unarmoredMove(monk)]);
  if (barb >= 5 && !heavy) spParts.push(["Fast Movement (Barbarian)", 10]);
  if (ranger >= 6 && !heavy) spParts.push(["Roving (Ranger)", 10]);
  subs.filter(s => s.B.speed).forEach(s => spParts.push([s.name, s.B.speed]));
  if (has("Speedy")) spParts.push(["Speedy", 10]);
  if (has("Boon of Speed")) spParts.push(["Boon of Speed", 30]);
  const strReq = pick.key === "armor" ? +((pick.armor.st.find(([k]) => k === "Strength") || [])[1] || 0) : 0;
  /* the 2024 Dwarf has no heavy-armor speed exception (that was a 2014 trait); Gestalt uses the 2024 rules */
  if (strReq && sc.str < strReq) spParts.push([`${pick.armor.n} needs STR ${strReq}`, -10]);
  /* carrying more than the capacity (STR × 15, doubled for Powerful Build): speed 5 ft (2024) */
  if (fromInv) { const LD = pcLoad({ ed: "2024", scores: sc, traits: R.traits || [], inv: Array.isArray(c.inv) ? c.inv : [], coins: c.coins || {} }); if (LD.lb > LD.cap) { spParts.length = 0; spParts.push([`Carrying ${LD.lb} lb, over ${LD.cap} lb`, 5]); } }
  /* 2024: initiative is a DEX check, so Jack of All Trades adds to it */
  const initParts = [["DEX", m.dex], ...(has("Alert") ? [["Alert", prof]] : []), ...(jack ? [["Jack of All Trades (Bard)", Math.floor(prof / 2)]] : []), ...subs.filter(s => s.B.init).map(s => [s.name, s.B.init])];
  const res = traitRes(R.traits, c.race === "Dragonborn" ? c.sub : null, "2024");

  return {
    level: L, prof, scores: sc, mods: m, hitDie: die, hitDice: mixed ? diceText : `${L}d${die}`,
    hp: { max: hpMax, parts: hpParts }, saves, skills, training,
    ac: { value: acParts.reduce((n, [, x]) => n + x, 0), key: pick.key, parts: acParts, options: opts, untrained: untrainedArmor || untrainedShield, untrainedShield, stealthDis: !!body?.a?.st?.some(([key, value]) => key === "Stealth" && value === "Disadvantage"), wearsArmor: !!body, wearsShield: !!shield },
    speed: { value: spParts.reduce((n, [, v]) => n + v, 0), parts: spParts },
    init: { value: initParts.reduce((n, [, v]) => n + v, 0), parts: initParts },
    passive: 10 + skills.find(s => s.s === "Perception").v, res,
  };
}
const gbTrackClass2 = c => gbStarts(c)[c.gestaltOptions.startingEquipmentTrack === "B" ? 1 : 0].classId;
const gbSum = parts => parts.map(([l, v]) => `${esc(l)} ${v < 0 ? "−" + Math.abs(v) : v}`).join(" + ");

/* The header card's ability tiles (2026-12-17, owner: the Gestalt sheet gets the Standard sheet's header): each score
   with its modifier, and its saving throw as a roll button underneath, as on the Standard sheet. */
function gestaltAbilityGridHTML(sc, S) {
  const save = a => S.saves.find(s => s.a === a) || { a, v: mod(sc[a]), p: false, src: [] };
  return `<dl class="ru-gb-ability-grid">${AB.map(a => { const s = save(a); return `<div class="${s.p ? "on" : ""}" data-gbsave="${a}"><dt>${AB_NAME[a]}</dt><dd><strong>${sc[a]}</strong> <span>(${sgn(mod(sc[a]))})</span></dd><dd class="gb-save"><button type="button" class="roll-b gb-save-roll" data-gbsaveroll="${a}" aria-label="Roll ${esc(AB_FULL[a])} save"${s.src.length ? ` title="${esc(s.src.join("; "))}"` : ""}>save ${sgn(s.v)}${s.p ? " ●" : ""}</button></dd></div>`; }).join("")}</dl>`;
}
/* the header card's vitals: current and temporary HP (typed here), speed, proficiency, passive Perception, Hit Dice left */
function gestaltVitalsHTML(c, S) {
  const cur = gbHpCur(c), temp = Number.isInteger(c.hpTemp) ? c.hpTemp : "", hd = c.characterLevel, hdLeft = hd - gbSpent(c, "hd", hd);
  const vit = (val, label, attrs = "") => `<div class="vit"${attrs}>${val}<span>${label}</span></div>`;
  return `<section class="gb-setup-group gb-vitals-group" aria-labelledby="gbVitalsHeading"><h4 class="gb-group sr-only" id="gbVitalsHeading">Vitals</h4><div class="vitals gb-vitals" data-gbvitals>
    ${vit(`<input type="number" min="0" max="${S.hp.max}" value="${cur}" data-gbhpcur aria-label="Current hit points">`, "Current HP", ` title="Out of ${S.hp.max}"`)}
    ${vit(`<input type="number" min="0" value="${temp}" data-gbhptemp aria-label="Temporary hit points">`, "Temp HP")}
    ${vit(`<b>${S.speed.value}</b>`, "Speed (ft)")}${vit(`<b>${sgn(S.prof)}</b>`, "Proficiency")}${vit(`<b>${S.passive}</b>`, "Passive Perception")}
    ${vit(`<b>${hdLeft} <small>/ ${hd}</small></b>`, `Hit dice (${S.hitDice.includes("+") ? esc(S.hitDice) : "d" + S.hitDie})`, ` title="Spend Hit Dice under Resources"`)}
  </div>${cur === 0 ? `<div class="row gb-hp">${gbDeathHTML(c)}</div>` : ""}</section>`;
}
function gestaltStatsHTML(c, S) {
  const srcList = src => src.length ? `<small class="muted"> · ${esc(src.join("; "))}</small>` : "";
  const acChoices = S.ac.options.filter(o => o.usable).map(o => `<option value="${o.key}" ${o.key === S.ac.key ? "selected" : ""}>${esc(o.label)}: ${o.total}${o.shield ? ` with shield` : ""}</option>`).join("");
  const train = (label, rows) => `<p><b>${label}:</b> ${rows.length ? rows.map(([t, from]) => `${esc(t)} <small class="muted">(${esc(from.join(" / "))})</small>`).join(", ") : "none"}</p>`;
  return `<div class="sec" id="sec-gbcombat"><div class="sec-h"><h3>Combat</h3></div>
    <div class="chips">
      <span class="tag gold" data-gbstat="hp" data-value="${S.hp.max}">HP ${S.hp.max}</span><span class="tag" data-gbstat="hd">Hit Dice ${S.hitDice}</span>
      <span class="tag gold" data-gbstat="ac" data-value="${S.ac.value}" title="${esc(S.ac.parts.map(([l, x]) => `${l} ${x}`).join(" + "))}">AC ${S.ac.value}</span><span class="tag" data-gbstat="speed">Speed ${S.speed.value} ft</span>
      <span class="tag" data-gbstat="init" data-value="${sgn(S.init.value)}">Initiative ${sgn(S.init.value)}</span><span class="tag" data-gbstat="prof">Proficiency ${sgn(S.prof)}</span>
      <span class="tag">Passive Perception ${S.passive}</span></div>
    <p class="hint">HP: ${gbSum(S.hp.parts)}. One Hit Die per level, the larger class's (§2).</p>
    <label class="lbl" style="max-width:520px">Base AC calculation (§4.3: choose one)<select data-gbac>${acChoices}</select></label>
    <p class="hint" data-gbacsrc><b>AC ${S.ac.value}</b> = ${gbSum(S.ac.parts)}.</p><p class="hint">Speed: ${gbSum(S.speed.parts)}. Initiative: ${gbSum(S.init.parts)}.${S.res.length ? ` Resistances: ${esc(S.res.join(", "))}.` : ""}</p>
    <p class="hint">Armor and shields: what is equipped under Equipment.${S.ac.untrained ? ` <b class="enc">Not trained with your ${S.ac.untrainedShield ? "shield: it gives no AC" : "armor"}; no spellcasting while it's on.</b>` : ""}</p></div>
  <div class="sec" data-table-group="skills"><div class="sec-h"><h3>Skills</h3></div><div class="gb-rows">${S.skills.map(s => `<div class="${s.p ? "on" : ""} gb-skill-row" data-gbskill="${esc(s.s)}"><div><b>${esc(s.s)}${s.x ? " ★" : ""}</b> <small>${AB_NAME[s.ab]}</small>${srcList(s.src)}</div><button class="btn roll-b" type="button" data-gbskillroll="${esc(s.s)}" aria-label="Roll ${esc(s.s)}" title="Roll ${esc(s.s)}">🎲 ${sgn(s.v)}</button></div>`).join("")}</div>
    <p class="hint">★ Expertise: proficiency counted twice, never more (§3.4).</p></div>
  <div class="sec" data-table-group="skills" data-table-proficiency><div class="sec-h"><h3>Training</h3></div>${train("Armor", S.training.armor)}${train("Weapons", S.training.weapons)}${train("Tools", S.training.tools)}<p data-gblangs><b>Languages:</b> ${esc(RACE_LANGS[c.race] || "Common")} <small class="muted">(${esc(c.race)})</small></p>
    <p class="hint">Both classes' starting training combines; duplicates give nothing extra (§3.1).</p></div>`;
}
/* the base AC choice on the sheet */
$("#rosterMain").addEventListener("change", e => {
  const t = e.target; if (!t.matches("[data-gbac]")) return;
  const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
  c.gestaltBuild.acBase = t.value; pcPersist(); renderRosterMain();
});

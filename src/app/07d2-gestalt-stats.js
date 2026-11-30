/* 07d2-gestalt-stats.js: a Gestalt character's numbers (Gestalt Campaign Rules 2024, §§1.2, 2, 3, 4.3 and 16).
   Every value carries its sources. The rules themselves are in src/character-progression.mjs (GP);
   species, backgrounds, subclasses (subBonuses) and armor (eqArmorOf) come from the Forge's own catalog.
   Equipment is the chosen class's starting kit for now; the inventory engine joins in Phase 9. */
const GB_TRAIN_KEY = { light: "Light", medium: "Medium", heavy: "Heavy", shield: "Shields" };
function gbArmorValue(a, m) {
  const t = (a.st.find(([k]) => k === "Armor Class") || [])[1] || "", mm = t.match(/^\+?(\d+)(\s*\+\s*Dex modifier)?(\s*\(max 2\))?/);
  return mm ? +mm[1] + (mm[2] ? (mm[3] ? Math.min(m.dex, 2) : m.dex) : 0) : 0;
}
const gbTracks = c => ["A", "B"].map(id => ({ id, ...c.classTracks.find(t => t.id === id).classes[0] }));
const gbTrackLevel = (c, cls) => (gbTracks(c).find(t => t.classId === cls) || {}).level || 0;

function gestaltStats(c) {
  const L = c.characterLevel, prof = GP.proficiencyBonus(L), b = c.gestaltBuild, tracks = gbTracks(c), [A, B] = tracks.map(t => t.classId);
  const sc = GP.finalScores(b.abilities), m = Object.fromEntries(AB.map(a => [a, mod(sc[a])]));
  const R = raceInfo("2024", c.race, c.sub) || { traits: [], speed: 30 }, BG = bgInfo("2024", c.bg) || {}, origin = BG.feat || "";
  const subs = tracks.filter(t => t.subclassId).map(t => { const name = gbSubclassName(t.subclassId); return { ...t, name, B: subBonuses("2024", name, t.level, m, prof) }; });

  /* hit points and Hit Dice (§2): the larger die, CON once per level, then features */
  const die = GP.gestaltHitDie(A, B), rolled = b.hp?.method === "rolled";
  const hpParts = [[`d${die} ${rolled ? "rolled" : "fixed"} + CON ${sgn(m.con)}, ${L} level${L > 1 ? "s" : ""}`, GP.baseHitPoints(die, L, m.con, rolled ? b.hp.rolls : null)]];
  if (R.hpLv) hpParts.push([`${R.traits.includes("Dwarven Toughness") ? "Dwarven Toughness" : c.race} (+${R.hpLv} per level)`, R.hpLv * L]);
  if (origin === "Tough") hpParts.push(["Tough (+2 per level)", 2 * L]);
  subs.filter(s => s.B.hp).forEach(s => hpParts.push([s.name, s.B.hp]));
  const hpMax = hpParts.reduce((n, [, v]) => n + v, 0);

  /* saving throws (§3.2): the build's two (or Heroic's combined), then later features */
  const saveSrc = new Map(), addSave = (a, src) => saveSrc.set(a, [...(saveSrc.get(a) || []), src]);
  b.saves.forEach(a => addSave(a, `Starting save (${[A, B].filter(k => GP.GESTALT_CLASS_SAVES[k].includes(a)).join(" / ")})`));
  tracks.forEach(t => GP.featureSaves(t.classId, t.level).forEach(a => addSave(a, t.classId === "Monk" ? "Disciplined Survivor (Monk 14)" : "Slippery Mind (Rogue 15)")));
  subs.forEach(s => s.B.saves.forEach(a => addSave(a, s.name)));
  const saves = AB.map(a => ({ a, p: saveSrc.has(a), v: m[a] + (saveSrc.has(a) ? prof : 0), src: [...new Set(saveSrc.get(a) || [])] }));

  /* skills (§3.3, §3.4): sources, Expertise from both classes, never doubled twice; Jack of All Trades */
  const skSrc = new Map(), addSk = (s, src) => skSrc.set(s, [...(skSrc.get(s) || []), src]);
  bgSkills("2024", c.bg).forEach(s => addSk(s, `Background (${c.bg})`));
  (R.skills || []).forEach(s => addSk(s, `Species (${c.race})`));
  if (b.speciesSkill) addSk(b.speciesSkill, `Species (${c.race})`);
  b.skills.forEach(s => { const from = [A, B].filter(k => classData("2024", k).skills[0].includes(s)); addSk(s, from.length ? `Class skill (${from.join(" / ")})` : `Species (${c.race})`); });
  const exp = new Map((b.expertise || []).map(e => [e.skill, e.classId]));
  const jack = gbTrackLevel(c, "Bard") >= 2;
  const skills = ALL_SKILLS.map(s => {
    const p = skSrc.has(s), x = p && exp.has(s), src = [...new Set(skSrc.get(s) || [])];
    if (x) src.push(`Expertise (${exp.get(s)})`); else if (!p && jack) src.push("Jack of All Trades (Bard)");
    return { s, ab: SKILLS[s], p, x, v: m[SKILLS[s]] + (x ? 2 * prof : p ? prof : jack ? Math.floor(prof / 2) : 0), src };
  });

  /* training (§3.1): both classes combined, plus the background's tools */
  const training = GP.combinedTraining(A, B);
  if (BG.tools) training.tools = [...training.tools, [BG.tools, [`Background (${c.bg})`]]];
  const armorOK = kind => training.armor.some(([k]) => k === GB_TRAIN_KEY[kind]);

  /* armor class (§4.3): one base calculation, the player's choice; other bonuses apply when they qualify */
  const kitCls = gbTrackClass2(c), kit = classData("2024", kitCls).kit;
  const worn = kit.map(n => ({ n, a: eqArmorOf({ n }, "2024") })).filter(x => x.a);
  const body = worn.filter(x => x.a.cat !== "Shield").sort((x, y) => gbArmorValue(y.a, m) - gbArmorValue(x.a, m))[0];
  const shield = worn.find(x => x.a.cat === "Shield");
  const opts = [{ key: "unarmored", ac: 10 + m.dex, label: "No armor (10 + DEX)", src: "Base rules" }];
  if (body) opts.push({ key: "armor", ac: gbArmorValue(body.a, m), label: `${body.n} (${kitCls} starting equipment)`, src: body.n, armor: body.a, trained: armorOK(armorKind(body.a)) });
  if (A === "Barbarian" || B === "Barbarian") opts.push({ key: "barbarian", ac: 10 + m.dex + m.con, label: "Unarmored Defense (10 + DEX + CON)", src: "Barbarian" });
  if (A === "Monk" || B === "Monk") opts.push({ key: "monk", ac: 10 + m.dex + m.wis, label: "Unarmored Defense (10 + DEX + WIS)", src: "Monk", noShield: true });
  const subAc = subs.filter(s => s.B.ac).sort((x, y) => y.B.ac[0] - x.B.ac[0])[0];
  if (subAc) opts.push({ key: "subclass", ac: subAc.B.ac[0], label: subAc.B.ac[1], src: subAc.name });
  opts.forEach(o => {
    o.shield = !!shield && !o.noShield && armorOK("shield") ? gbArmorValue(shield.a, m) : 0;
    o.total = o.ac + o.shield;
    o.usable = o.key !== "armor" || o.trained;
  });
  const pick = opts.find(o => o.key === b.acBase && o.usable) || opts.filter(o => o.usable).sort((x, y) => y.total - x.total)[0];
  const acParts = [[pick.label, pick.ac], ...(pick.shield ? [[`${shield.n}`, pick.shield]] : [])];

  /* speed, initiative and defences */
  const heavy = pick.key === "armor" && armorKind(pick.armor) === "heavy", noArmor = pick.key !== "armor" && !pick.shield;
  const spParts = [[`${raceLabel({ ed: "2024", race: c.race, sub: c.sub })}`, R.speed || 30]];
  const monk = gbTrackLevel(c, "Monk"), barb = gbTrackLevel(c, "Barbarian"), ranger = gbTrackLevel(c, "Ranger");
  if (monk >= 2 && noArmor) spParts.push(["Unarmored Movement (Monk)", unarmoredMove(monk)]);
  if (barb >= 5 && !heavy) spParts.push(["Fast Movement (Barbarian)", 10]);
  if (ranger >= 6 && !heavy) spParts.push(["Roving (Ranger)", 10]);
  subs.filter(s => s.B.speed).forEach(s => spParts.push([s.name, s.B.speed]));
  const strReq = pick.key === "armor" ? +((pick.armor.st.find(([k]) => k === "Strength") || [])[1] || 0) : 0;
  if (strReq && sc.str < strReq && c.race !== "Dwarf") spParts.push([`${pick.armor.n} needs STR ${strReq}`, -10]);
  /* 2024: initiative is a DEX check, so Jack of All Trades adds to it */
  const initParts = [["DEX", m.dex], ...(origin === "Alert" ? [["Alert", prof]] : []), ...(jack ? [["Jack of All Trades (Bard)", Math.floor(prof / 2)]] : []), ...subs.filter(s => s.B.init).map(s => [s.name, s.B.init])];
  const res = traitRes(R.traits, c.race === "Dragonborn" ? c.sub : null, "2024");

  return {
    level: L, prof, scores: sc, mods: m, hitDie: die, hitDice: `${L}d${die}`,
    hp: { max: hpMax, parts: hpParts }, saves, skills, training,
    ac: { value: pick.total, key: pick.key, parts: acParts, options: opts, untrained: pick.key === "armor" && !pick.trained },
    speed: { value: spParts.reduce((n, [, v]) => n + v, 0), parts: spParts },
    init: { value: initParts.reduce((n, [, v]) => n + v, 0), parts: initParts },
    passive: 10 + skills.find(s => s.s === "Perception").v, res,
  };
}
const gbTrackClass2 = c => gbTracks(c)[c.gestaltOptions.startingEquipmentTrack === "B" ? 1 : 0].classId;
const gbSum = parts => parts.map(([l, v]) => `${esc(l)} ${v < 0 ? "−" + Math.abs(v) : v}`).join(" + ");

function gestaltStatsHTML(c, S) {
  const srcList = src => src.length ? `<small class="muted"> · ${esc(src.join("; "))}</small>` : "";
  const acChoices = S.ac.options.filter(o => o.usable).map(o => `<option value="${o.key}" ${o.key === S.ac.key ? "selected" : ""}>${esc(o.label)}: ${o.total}${o.shield ? ` with shield` : ""}</option>`).join("");
  const train = (label, rows) => `<p><b>${label}:</b> ${rows.length ? rows.map(([t, from]) => `${esc(t)} <small class="muted">(${esc(from.join(" / "))})</small>`).join(", ") : "none"}</p>`;
  return `<div class="sec"><div class="sec-h"><h3>Combat</h3></div>
    <div class="chips">
      <span class="tag gold" data-gbstat="hp">HP ${S.hp.max}</span><span class="tag" data-gbstat="hd">Hit Dice ${S.hitDice}</span>
      <span class="tag gold" data-gbstat="ac">AC ${S.ac.value}</span><span class="tag" data-gbstat="speed">Speed ${S.speed.value} ft</span>
      <span class="tag" data-gbstat="init">Initiative ${sgn(S.init.value)}</span><span class="tag" data-gbstat="prof">Proficiency ${sgn(S.prof)}</span>
      <span class="tag">Passive Perception ${S.passive}</span></div>
    <p class="hint">HP: ${gbSum(S.hp.parts)}. One Hit Die per level, the larger class's (§2).</p>
    <label class="lbl" style="max-width:520px">Base AC calculation (§4.3: choose one)<select data-gbac>${acChoices}</select></label>
    <p class="hint">AC: ${gbSum(S.ac.parts)}. Speed: ${gbSum(S.speed.parts)}. Initiative: ${gbSum(S.init.parts)}.${S.res.length ? ` Resistances: ${esc(S.res.join(", "))}.` : ""}</p>
    <p class="hint">Equipment counted: the starting equipment chosen when building, worn.</p></div>
  <div class="sec"><div class="sec-h"><h3>Saving throws</h3></div><div class="gb-rows">${S.saves.map(s => `<div class="${s.p ? "on" : ""}" data-gbsave="${s.a}"><b>${AB_NAME[s.a]} ${sgn(s.v)}</b>${srcList(s.src)}</div>`).join("")}</div></div>
  <div class="sec"><div class="sec-h"><h3>Skills</h3></div><div class="gb-rows">${S.skills.map(s => `<div class="${s.p ? "on" : ""}" data-gbskill="${esc(s.s)}"><b>${esc(s.s)} ${sgn(s.v)}${s.x ? " ★" : ""}</b> <small>${AB_NAME[s.ab]}</small>${srcList(s.src)}</div>`).join("")}</div>
    <p class="hint">★ Expertise: proficiency counted twice, never more (§3.4).</p></div>
  <div class="sec"><div class="sec-h"><h3>Training</h3></div>${train("Armor", S.training.armor)}${train("Weapons", S.training.weapons)}${train("Tools", S.training.tools)}
    <p class="hint">Both classes' starting training combines; duplicates give nothing extra (§3.1).</p></div>`;
}
/* the base AC choice on the sheet */
$("#rosterMain").addEventListener("change", e => {
  const t = e.target; if (!t.matches("[data-gbac]")) return;
  const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
  c.gestaltBuild.acBase = t.value; pcPersist(); renderRosterMain();
});

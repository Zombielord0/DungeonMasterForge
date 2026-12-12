/* 07d6-gestalt-level.js: a Gestalt character's level and experience (Gestalt Campaign Rules 2024, §§1.2, 2, 5–7).
   Level up advances both classes together after a summary of everything that changes; level down drops what the lower
   level no longer allows. The record change is GP.gestaltLevelTo (shared with the API's rules); this file adds the
   choices it needs (subclasses at 3, a rolled Hit Die, new Expertise), keeps current hit points' damage, and the sheet UI.
   Experience uses the Tracker's XP_LEVELS and xpNext, by the one character level. */
const GL = { id: null, subs: {}, roll: null, exp: {}, adv: {}, mcSkill: {} };  /* the open level-up summary; adv: the class each track advances (§16.1) */
/* the class that gained the last level on each track: the default for the next one */
const gbLastAdvance = c => { const h = GP.gestaltLevelHistory(c); return h[h.length - 1]; };
/* Phase 13: may this character take a new class on a track? Offline and for the DM, yes; a player only when the campaign
   allows it (approval doesn't: the server lets a character outside the rules wait only when it's first made, security review) */
const gbMulticlassAllowed = c => { const R = gbPartyRules(c); return !R || R.multiclass; };
/* classes a track could add: not already on the character */
const gbNewClassChoices = c => gbClassChoices(c).filter(k => !gbTracks(c).some(t => t.classId === k));
const gbNum = v => v < 0 ? "−" + Math.abs(v) : String(v);

/* the record one level up with the choices made so far; placeholders stand in for missing ones so the summary can show
   the new numbers (placeholders = true then, and Confirm stays off) */
function gbLevelPreview(c) {
  gbRegisterDefs(c);
  const L = c.characterLevel + 1, last = gbLastAdvance(c), adv = { A: GL.adv.A || last.A, B: GL.adv.B || last.B };
  const die = GP.gestaltHitDie(adv.A, adv.B), subs = {}, missing = [];
  /* each track's advancing class takes its subclass at its own 3rd level (§5, §16.1) */
  for (const id of ["A", "B"]) {
    const cls = adv[id], t = gbTracks(c).find(x => x.classId === cls), lv = (t ? t.level : 0) + 1;
    if (lv < 3 || t?.subclassId) continue;
    const sid = GL.subs[id] && gbSubclassIdFor(cls, GL.subs[id], c);
    if (sid) subs[id] = sid; else { missing.push(cls); const first = gbSubclassChoices(cls, c)[0]; subs[id] = first ? gbSubclassIdFor(cls, first[0], c) : `2024|phb-2024|${cls}|?`; }
  }
  const rolled = c.gestaltBuild.hp?.method === "rolled", needRoll = rolled && !GL.roll;
  const res = GP.gestaltLevelTo(c, L, { advance: adv, subclassIds: subs, hpRoll: rolled ? (GL.roll || GP.fixedHitPoints(die)) : undefined });
  /* a Bard, Ranger or Rogue added now gives one skill from its list (2024 multiclassing) */
  const addedAll = ["A", "B"].map(id => adv[id]).filter(k => !gbTracks(c).some(t => t.classId === k)), added = addedAll[0];
  /* one skill for each such class, when both tracks add one (code review) */
  const mcSkills = addedAll.filter(k => GP.GESTALT_MULTICLASS_SKILL.includes(k));
  return { ...res, missing, needRoll, die, L, adv, added, mcSkills };
}
/* a new class's skill choices: its list, minus skills the character has or the other new class took */
const gbMcSkillOptions = (c, P, k) => classData("2024", k).skills[0].filter(s => !gestaltStats(c).skills.some(x => x.s === s && x.p) && !P.mcSkills.some(o => o !== k && GL.mcSkill[o] === s));
const gbMcSkillsOK = (c, P) => P.mcSkills.every(k => { const o = gbMcSkillOptions(c, P, k); return !o.length || o.includes(GL.mcSkill[k]); });
const gbSubclassIdFor = (cls, name, c) => { const e = gbSubclassChoices(cls, c).find(([n]) => n === name); return e ? ["2024", e[3] || (e[2] ? "homebrew" : "phb-2024"), cls, name].join("|") : ""; };
/* new Expertise each class gets at the next level, and the skills it may go on */
function gbNewExpertise(c, n) {
  const S = gestaltStats(c), have = new Set((c.gestaltBuild.expertise || []).map(e => e.skill)), prof = S.skills.filter(s => s.p).map(s => s.s);
  if (!n) return [];
  /* each class by its own level, before and after (§3.4, §16.1) */
  return gbTracks(n).map(t => ({ cls: t.classId, n: GP.expertiseCount(t.classId, t.level) - GP.expertiseCount(t.classId, gbTrackLevel(c, t.classId)) }))
    .filter(x => x.n > 0).map(x => ({ ...x, options: prof.filter(s => !have.has(s) && GP.expertiseAllowed(x.cls, s)) }));
}

function gestaltLevelSummaryHTML(c) {
  const P = gbLevelPreview(c), L = P.L;
  if (P.error) return `<div class="card gb-levelup"><p class="enc">${esc(P.error)}</p><button class="btn sm" type="button" data-gblvcancel>Close</button></div>`;
  const n = P.character, S0 = gestaltStats(c), S1 = gestaltStats(n), C0 = gestaltCasting(c), C1 = gestaltCasting(n);
  const row = (label, a, b) => a === b ? "" : `<li><b>${esc(label)}:</b> ${esc(String(a))} → <b>${esc(String(b))}</b></li>`;
  const feats = gestaltFeatureRows(n).filter(f => f.l === L && !(P.missing.includes(f.mc) && (f.sub || /^Subclass: /.test(f.f))));
  const opp = GP.gestaltFeatOpportunities(n).find(o => o.level === L);
  const slotsText = C => [...C.slots.standard.map(p => p.slots.join("/")), C.slots.pact ? `Pact ${C.slots.pact.n} × ${gbOrdinal(C.slots.pact.level).replace(" level", "")}` : ""].filter(Boolean).join(", ") || "none";
  const limits = C => Object.fromEntries(C.classes.map(k => [k.cls, `${k.cantrips} cantrips, ${k.prepared} prepared, up to ${gbOrdinal(k.maxLevel)}`]));
  const L0 = limits(C0), L1 = limits(C1);
  const subSel = ["A", "B"].map(id => ({ id, classId: P.adv[id] })).filter(t => P.missing.includes(t.classId) || GL.subs[t.id]).map(t => `<label class="lbl" style="margin:0">${esc(t.classId)} subclass<select data-gblvsub="${t.id}"><option value="">Choose…</option>${gbSubclassChoices(t.classId, c).map(([name]) => `<option value="${esc(name)}" ${GL.subs[t.id] === name ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>`).join("");
  const exp = gbNewExpertise(c, n), expOK = exp.every(x => (GL.exp[x.cls] || []).length === Math.min(x.n, x.options.length));
  const expHTML = exp.map(x => `<div><b>${esc(x.cls)} Expertise:</b> choose ${Math.min(x.n, x.options.length)}<div class="cb-skills">${x.options.map(s => { const other = Object.entries(GL.exp).some(([k, v]) => k !== x.cls && v.includes(s)); return `<label class="check"><input type="checkbox" data-gblvexp="${esc(x.cls)}" data-skill="${esc(s)}" ${(GL.exp[x.cls] || []).includes(s) ? "checked" : ""} ${other ? "disabled" : ""}><span>${esc(s)}</span></label>`; }).join("")}</div></div>`).join("");
  const rolled = c.gestaltBuild.hp?.method === "rolled", wiz = C1.classes.find(k => k.cls === "Wizard");
  /* §16.1: which class gains this level on each track; a new class only when multiclassing is allowed */
  const canAdd = gbMulticlassAllowed(c), newOnes = canAdd ? gbNewClassChoices(c) : [];
  const advSel = ["A", "B"].map(id => { const mine = gbTracks(c).filter(t => t.id === id); return `<label class="lbl" style="margin:0">Class ${id} gains a level in<select data-gblvadv="${id}">${mine.map(t => `<option value="${esc(t.classId)}" ${P.adv[id] === t.classId ? "selected" : ""}>${esc(t.classId)} ${t.level} → ${t.level + 1}</option>`).join("")}${newOnes.length ? `<optgroup label="A new class (multiclass, §16.1)">${newOnes.filter(k => k !== P.adv[id === "A" ? "B" : "A"] || k === P.adv[id]).map(k => `<option value="${esc(k)}" ${P.adv[id] === k ? "selected" : ""}>${esc(k)} 1 (needs ${esc(mcPrereqText(k))})</option>`).join("")}</optgroup>` : ""}</select></label>`; }).join("");
  const mcOK = gbMcSkillsOK(c, P), mcHTML = P.mcSkills.map(k => { const opts = gbMcSkillOptions(c, P, k);
    return `<label class="lbl" style="margin:0">${esc(k)} multiclass skill<select data-gblvmcskill="${esc(k)}"><option value="">Choose…</option>${opts.map(s => `<option ${GL.mcSkill[k] === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>`; }).join("");
  const ready = !P.missing.length && !P.needRoll && expOK && mcOK;
  return `<div class="card gb-levelup" data-gblevelup>
    <h3 class="gb-group" style="margin-top:0">Level ${L}: ${["A", "B"].map(id => gbTracks(n).filter(t => t.id === id).map(t => `${esc(t.classId)} ${t.level}`).join(" + ")).join(" / ")}</h3>
    <div class="row" style="flex-wrap:wrap;gap:8px" data-gblvadvrow>${advSel}${mcHTML}</div>
    ${canAdd ? "" : `<p class="hint">Multiclassing inside a track needs your DM's permission (§16.1).</p>`}
    ${subSel ? `<div class="row" style="flex-wrap:wrap;gap:8px">${subSel}</div><p class="hint">Level 3: one subclass for each class (§5).</p>` : ""}
    ${rolled ? `<div class="row" style="margin:6px 0">${GL.roll ? `<span class="tag gold" data-gblvrolled>Rolled ${GL.roll} on the d${P.die}</span>` : `<button class="btn sm" type="button" data-gblvroll style="flex:0 0 auto">🎲 Roll d${P.die}</button><span class="hint" style="margin:0">Roll your larger Hit Die for level ${L}: one roll.</span>`}</div>` : ""}
    ${expHTML}
    <ul class="plain" data-gblvchanges>
      ${row("Hit points", S0.hp.max, S1.hp.max)}${row("Hit Dice", S0.hitDice, S1.hitDice)}${row("Proficiency bonus", sgn(S0.prof), sgn(S1.prof))}
      ${row("Spell slots", slotsText(C0), slotsText(C1))}
      ${Object.keys(L1).map(k => row(`${k} spells`, L0[k] || "none", L1[k])).join("")}
      ${wiz ? `<li><b>Spellbook:</b> add 2 Wizard spells of a level you can prepare.</li>` : ""}
      ${opp ? `<li><b>Feat:</b> a new feat at level ${L} (${esc(opp.classes.join(" and "))}${opp.slots > 1 ? `, ${opp.slots} picks` : ""}). Choose it under Feats after levelling.</li>` : ""}
    </ul>
    ${feats.length ? `<p style="margin:8px 0 4px"><b>New features</b></p><ul class="plain">${feats.map(f => `<li>${esc(f.f)} <small class="muted">(${esc(f.mcsub ? f.mcsub + ", " : "")}${esc(f.mc)} ${f.l})</small></li>`).join("")}</ul>` : `<p class="hint">No new class features at this level.</p>`}
    <p class="hint">Scores, other choices, equipment, notes, damage taken and spent resources are kept. Both classes advance; you stay one character level (§1.2).</p>
    <div class="row" style="gap:8px"><button class="btn primary" type="button" data-gblvok ${ready ? "" : "disabled"}>Level up to ${L}</button><button class="btn" type="button" data-gblvcancel>Cancel</button></div>
  </div>`;
}

function gestaltLevelHTML(c) {
  const L = c.characterLevel, xp = +c.xp || 0, nx = xpNext(c), hist = Array.isArray(c.gestaltHistory) ? c.gestaltHistory.slice(-5).reverse() : [];
  const histText = h => h && typeof h === "object" ? (h.kind === "retrain" ? `Retrained ${h.from} → ${h.to}` : `Level ${h.from} → ${h.to}`) + (typeof h.at === "string" ? ` · ${h.at.slice(0, 10)}` : "") : "";
  return `<section class="gb-setup-group" data-gblevel aria-labelledby="gbLevelHeading"><h4 class="gb-group" id="gbLevelHeading">Level and experience</h4>
    <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center">
      <span class="tag gold">Level ${L}</span>
      <label class="lbl" style="margin:0;flex:0 0 160px">Experience<input type="number" min="0" data-gbxp value="${esc(c.xp ?? "")}" placeholder="XP"></label>
      ${nx === null ? `<span class="hint" style="margin:0">Level 20: the maximum.</span>` : xp >= nx ? `<span class="tag gold lv-ready">✨ Enough XP for level ${L + 1}</span>` : `<span class="hint" style="margin:0">${(nx - xp).toLocaleString()} XP to level ${L + 1}</span>`}
      <span style="flex:1"></span>
      ${L < 20 ? `<button class="btn primary sm" type="button" data-gblvup>Level up to ${L + 1}</button>` : ""}${L > 1 ? `<button class="btn sm" type="button" data-gblvdown>Level down</button>` : ""}
    </div>
    <p class="hint">Level up with experience or by milestone, one level at a time: both tracks advance together (with your DM's permission, a track can take a new class, §16.1). For bigger changes use ✎ Change build.</p>
    ${GL.id === c.id ? gestaltLevelSummaryHTML(c) : ""}
    ${hist.length ? `<p class="hint">History: ${hist.map(h => esc(histText(h))).filter(Boolean).join(" · ")}</p>` : ""}</section>`;
}

/* apply a level change, keeping damage taken: current hit points move with the maximum */
function gbApplyLevel(c, next) {
  const before = gestaltStats(c).hp.max, after = gestaltStats(next).hp.max;
  if (c.hpCur !== undefined && c.hpCur !== "" && Number.isFinite(+c.hpCur)) next.hpCur = Math.max(0, Math.min(after, +c.hpCur + (after - before)));
  /* a field the level change removed (the level history once a track is back to one class, §16.1) goes too */
  for (const k of Object.keys(c)) if (!(k in next)) delete c[k];
  Object.assign(c, next);
  pcPersist(); renderRosterMain();
}
(function initGestaltLevel() {
  const main = $("#rosterMain");
  main.addEventListener("click", async e => {
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c)) return;
    const t = e.target;
    if (t.closest("[data-gblvup]")) { Object.assign(GL, { id: c.id, subs: {}, roll: null, exp: {}, adv: {}, mcSkill: {} }); renderRosterMain(); $("[data-gblevelup]", main)?.scrollIntoView({ block: "nearest" }); return; }
    if (t.closest("[data-gblvcancel]")) { GL.id = null; renderRosterMain(); return; }
    if (t.closest("[data-gblvroll]")) { if (GL.roll) return; const P = gbLevelPreview(c); GL.roll = 1 + Math.floor(Math.random() * P.die); renderRosterMain(); return; }
    if (t.closest("[data-gblvok]")) {
      const P = gbLevelPreview(c); if (P.error || P.missing.length || P.needRoll) return;
      const exp = gbNewExpertise(c, P.character);
      if (!exp.every(x => (GL.exp[x.cls] || []).length === Math.min(x.n, x.options.length))) return;
      const next = P.character;
      next.gestaltBuild.expertise = [...(next.gestaltBuild.expertise || []), ...exp.flatMap(x => (GL.exp[x.cls] || []).map(skill => ({ skill, classId: x.cls })))];
      if (!gbMcSkillsOK(c, P)) return;
      const picks = P.mcSkills.filter(k => GL.mcSkill[k]).map(k => ({ classId: k, skill: GL.mcSkill[k] }));
      if (picks.length) next.gestaltBuild.mcSkills = [...(next.gestaltBuild.mcSkills || []), ...picks];
      const err = GP.gestaltRecordError(next); if (err) { toast(err); return; }
      GL.id = null; gbApplyLevel(c, next); toast(`${c.name} is now level ${c.characterLevel}`);
      return;
    }
    if (t.closest("[data-gblvdown]")) {
      const res = GP.gestaltLevelTo(c, c.characterLevel - 1); if (res.error) { toast(res.error); return; }
      const n = res.character, lost = [];
      const feats = (c.gestaltBuild.feats || []).filter(p => !(n.gestaltBuild.feats || []).some(q => q.level === p.level && q.slot === p.slot));
      if (feats.length) lost.push(`feats: ${feats.map(p => p.feat).join(", ")}`);
      const subsLost = gbTracks(c).filter(t => t.subclassId && !gbTracks(n).some(x => x.classId === t.classId && x.subclassId)).map(t => gbSubclassName(t.subclassId));
      if (subsLost.length) lost.push(`${subsLost.length > 1 ? "both subclasses" : "the subclass"} (${subsLost.join(", ")})`);
      const gone = gbTracks(c).filter(t => !gbTracks(n).some(x => x.classId === t.classId)).map(t => t.classId);
      if (gone.length) lost.push(`the ${gone.join(" and ")} class`);
      const spells = (c.prepared || []).filter(p => p && !(n.prepared || []).includes(p) && !(n.prepared || []).some(q => q.cls === p.cls && q.n === p.n));
      if (spells.length) lost.push(`prepared spells: ${spells.map(p => p.n).join(", ")}`);
      const exp = (c.gestaltBuild.expertise || []).length - (n.gestaltBuild.expertise || []).length;
      if (exp > 0) lost.push(`${exp} Expertise`);
      const rolls = c.gestaltBuild.hp?.method === "rolled" ? c.gestaltBuild.hp.rolls : null;
      if (rolls?.length) lost.push(`the level ${c.characterLevel} hit point roll (${rolls.at(-1)})`);
      if (c.gestaltBuild.channelDivinity && !n.gestaltBuild.channelDivinity) lost.push("the Channel Divinity choice");
      const over = gestaltCasting(n).classes.map(k => [k.cls, (n.prepared || []).filter(p => p && p.cls === k.cls && p.l > 0).length - k.prepared]).filter(([, x]) => x > 0);
      const overText = over.map(([cls, x]) => ` You'll have ${x} prepared ${cls} spell${x === 1 ? "" : "s"} over the new limit: remove ${x === 1 ? "it" : "them"} on the sheet.`).join("");
      if (!(await confirmBox(`Level down to ${n.characterLevel}?`, `${GP.isGestaltMulticlass(c) ? "The class that gained the last level on each track goes down a level." : "Both classes go down a level."}${lost.length ? ` This removes ${lost.join("; ")}.` : ""}${overText} Scores, equipment and notes are kept.`, "Level down"))) return;
      GL.id = null; gbApplyLevel(c, n); toast(`${c.name} is now level ${c.characterLevel}`);
    }
  });
  main.addEventListener("change", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    if (t.matches("[data-gbxp]")) { c.xp = Math.max(0, parseInt(t.value) || 0); pcPersist(); renderRosterMain(); return; }
    if (t.dataset.gblvsub) { GL.subs[t.dataset.gblvsub] = t.value; renderRosterMain(); return; }
    if (t.dataset.gblvadv) { GL.adv[t.dataset.gblvadv] = t.value; GL.subs = {}; GL.roll = null; GL.exp = {}; GL.mcSkill = {}; renderRosterMain(); return; }
    if (t.matches("[data-gblvmcskill]")) { GL.mcSkill[t.dataset.gblvmcskill] = t.value; renderRosterMain(); return; }
    if (t.dataset.gblvexp) {
      const cls = t.dataset.gblvexp, x = gbNewExpertise(c, gbLevelPreview(c).character).find(y => y.cls === cls), mine = [...(GL.exp[cls] || [])];
      if (!x) return;
      if (t.checked) { if (mine.length >= Math.min(x.n, x.options.length) || !x.options.includes(t.dataset.skill)) { t.checked = false; return; } mine.push(t.dataset.skill); }
      else mine.splice(mine.indexOf(t.dataset.skill), 1);
      GL.exp[cls] = mine; renderRosterMain();
    }
  });
})();

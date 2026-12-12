/* 07d8-gestalt-play.js: playing a Gestalt character (Gestalt Campaign Rules 2024, §§2, 4.6, 7.4, 8, 11; handoff Phase 8).
   Part 1: spending and regaining resources in c.gestaltUsed (one id per pool: GP.gestaltPlayError), Short and Long Rests
   (GP.restRecovery), the slot and point recovery features, current hit points and Hit Dice, casting from the spell window
   with a slot from the right pool, and one Concentration effect for the whole character (c.conc = { spell, cls }). */
const gbUsed = c => c.gestaltUsed && typeof c.gestaltUsed === "object" && !Array.isArray(c.gestaltUsed) ? c.gestaltUsed : {};
const gbSpent = (c, id, max) => Math.min(max, Math.max(0, Math.trunc(+gbUsed(c)[id] || 0)));
function gbSetUsed(c, id, n) { const u = { ...gbUsed(c) }; if (n > 0) u[id] = n; else delete u[id]; c.gestaltUsed = u; }
const gbHpMax = c => gestaltStats(c).hp.max;
const gbHpCur = c => { const m = gbHpMax(c), v = c.hpCur; return v === undefined || v === "" || v === null || !Number.isFinite(+v) ? m : Math.max(0, Math.min(m, Math.trunc(+v))); };

/* every pool, flattened: [{ id, max, recharge, name }] (slot pools one per level) */
function gbPools(c, R = gestaltResources(c)) {
  const out = [], add = r => {
    if (r.kind === "slots") r.slots.forEach((n, i) => { if (n) out.push({ id: `slot:${r.pool}:${i + 1}`, max: n, recharge: "long", name: `${gbOrdinal(i + 1)} spell slot` }); });
    else if (r.kind === "pact") out.push({ id: "pact", max: r.max, recharge: "short", name: "Pact Magic slot" });
    else if (r.id && Number.isFinite(r.max) && r.max > 0) out.push({ id: r.id, max: r.max, recharge: r.recharge, name: r.name, cls: r.cls });
  };
  R.shared.forEach(add); R.classes.forEach(k => k.list.forEach(add)); R.other.forEach(add);
  return out;
}
/* the standard slot row a class casts from: the shared pool, or the class's own (Heroic, or the only caster) */
function gbSlotRow(c, cls, R = gestaltResources(c)) {
  return R.shared.find(r => r.kind === "slots") || R.classes.flatMap(k => k.list).find(r => r.kind === "slots" && r.cls === cls)
    || (cls === "Warlock" && c.gestaltVariant !== "heroic" ? R.classes.flatMap(k => k.list).find(r => r.kind === "slots") : null) || null;
}
const gbPactRow = (c, R = gestaltResources(c)) => R.classes.flatMap(k => k.list).find(r => r.kind === "pact") || null;

/* ---- recovery features (§7.4): they restore the class's pool, never above its maximum ---- */
const GB_SLOT_RECOVERY = { "Wizard:arcrec": "Wizard", "Druid:sub:natural-recovery": "Druid" };
function gbRecoveryHTML(c, r) {
  const spentSelf = gbSpent(c, r.id, r.max), done = spentSelf >= r.max, after = c.gestaltAfterShort === true;
  if (Object.hasOwn(GB_SLOT_RECOVERY, r.id)) {
    const cls = GB_SLOT_RECOVERY[r.id], row = gbSlotRow(c, cls), lv = gbTrackLevel(c, cls), cap = GP.slotRecoveryCap(lv);
    if (!row) return "";
    const spent = row.slots.map((n, i) => [i + 1, gbSpent(c, `slot:${row.pool}:${i + 1}`, n)]).filter(([l, n]) => n && l < 6);
    if (done) return `<p class="hint">Used: back after a Long Rest.</p>`;
    if (!after) return `<p class="hint">Use it when you finish a Short Rest.</p>`;
    if (!spent.length) return `<p class="hint">No expended slots below 6th level to recover.</p>`;
    return `<div class="gb-ctl" data-gbrecform="${esc(r.id)}"><span class="muted">Recover up to ${cap} slot levels:</span>${spent.map(([l, n]) => `<label class="gb-mini">${gbOrdinal(l).replace(" level", "")}<input type="number" min="0" max="${n}" value="0" data-gbrecpick="${l}" aria-label="${gbOrdinal(l)} slots to recover"></label>`).join("")}<button class="btn sm" type="button" data-gbrecover="${esc(r.id)}">Recover</button></div>`;
  }
  if (r.id === "Warlock:magicalCunning") return done ? `<p class="hint">Used: back after a Long Rest.</p>` : `<div class="gb-ctl"><button class="btn sm" type="button" data-gbrecover="${esc(r.id)}">Perform the rite</button> <small class="muted">recover up to half your Pact slots, rounded up</small></div>`;
  if (r.id === "Sorcerer:sorcerousRestore") return done ? `<p class="hint">Used: back after a Long Rest.</p>` : !after ? `<p class="hint">Use it when you finish a Short Rest.</p>` : `<div class="gb-ctl"><button class="btn sm" type="button" data-gbrecover="${esc(r.id)}">Regain Sorcery Points</button> <small class="muted">up to ${GP.sorcerousRestorationPoints(gbTrackLevel(c, "Sorcerer"))}</small></div>`;
  return "";
}
const GB_RECOVERY_IDS = new Set([...Object.keys(GB_SLOT_RECOVERY), "Warlock:magicalCunning", "Sorcerer:sorcerousRestore"]);

/* the controls under a resource row on the Resources section */
function gbResControls(c, r) {
  const pm = (id, max, label) => { const left = max - gbSpent(c, id, max); return `<span class="gb-pool" data-gbpool="${esc(id)}"><b>${left}</b>/${max}<button type="button" class="icon-btn" data-gbspend="${esc(id)}" ${left ? "" : "disabled"} aria-label="Use one ${esc(label)}">−</button><button type="button" class="icon-btn" data-gbregain="${esc(id)}" ${left < max ? "" : "disabled"} aria-label="Regain one ${esc(label)}">+</button></span>`; };
  if (r.kind === "conc") return `<div class="gb-ctl" data-gbconc>${c.conc ? `Concentrating on <b>${esc(c.conc.spell)}</b>${c.conc.cls ? ` <small class="muted">(as ${esc(c.conc.cls)})</small>` : ""} <button type="button" class="btn sm" data-gbconcend>End</button>` : `<span class="muted">Not concentrating.</span>`}</div>`;
  if (r.kind === "slots") return `<div class="gb-ctl">${r.slots.map((n, i) => n ? `<span class="gb-mini">${gbOrdinal(i + 1).replace(" level", "")} ${pm(`slot:${r.pool}:${i + 1}`, n, gbOrdinal(i + 1) + " spell slot")}</span>` : "").join("")}</div>`;
  if (r.kind === "pact") return `<div class="gb-ctl">${pm("pact", r.max, "Pact Magic slot")}</div>`;
  if (!r.id || !Number.isFinite(r.max) || r.max <= 0) return "";
  if (r.id === "hd") return `<div class="gb-ctl">${pm("hd", r.max, "Hit Die")}<button type="button" class="btn sm" data-gbhd ${gbSpent(c, "hd", r.max) < r.max ? "" : "disabled"}>Spend a Hit Die to heal</button></div>`;
  const left = r.max - gbSpent(c, r.id, r.max);
  const ctl = r.max > 10 ? `<label class="gb-mini">Left <input type="number" min="0" max="${r.max}" value="${left}" data-gbleft="${esc(r.id)}" aria-label="${esc(r.name)} left"></label> <span class="muted">of ${r.max}</span>` : pm(r.id, r.max, r.name);
  return `<div class="gb-ctl">${ctl}</div>${GB_RECOVERY_IDS.has(r.id) ? gbRecoveryHTML(c, r) : ""}${r.id === "Sorcerer:sorc" ? gbFontHTML(c) : ""}`;
}

/* current and temporary hit points (Combat section) */
function gbHpNowHTML(c, S) {
  const cur = gbHpCur(c), temp = Number.isInteger(c.hpTemp) ? c.hpTemp : "";
  return `<div class="row gb-hp" style="flex-wrap:wrap;gap:10px;margin:8px 0"><label class="lbl" style="margin:0">Current HP<input type="number" min="0" max="${S.hp.max}" value="${cur}" data-gbhpcur aria-label="Current hit points"></label><span class="muted" style="align-self:end">of ${S.hp.max}</span>
    <label class="lbl" style="margin:0">Temporary HP<input type="number" min="0" value="${temp}" data-gbhptemp aria-label="Temporary hit points"></label>${cur === 0 ? gbDeathHTML(c) : ""}</div>`;
}

/* death saves at 0 hit points: three successes stabilise, three failures kill */
const gbDeath = c => { const d = c.death && typeof c.death === "object" ? c.death : {}; return { s: Number.isInteger(d.s) ? d.s : 0, f: Number.isInteger(d.f) ? d.f : 0, dead: d.dead === true, stable: d.stable === true }; };
function gbDeathHTML(c) {
  const d = gbDeath(c);
  if (d.dead) return `<span class="tag over" style="align-self:end" data-gbdeathstate>Dead</span>`;
  if (d.stable) return `<span class="tag" style="align-self:end" data-gbdeathstate>Down, stable</span>`;
  return `<span class="gb-ctl" style="align-self:end" data-gbdeathstate><span class="tag over">Down</span> Death saves: ✓ ${d.s}/3 ✗ ${d.f}/3 <button type="button" class="btn sm" data-gbdeath="s">Success</button><button type="button" class="btn sm" data-gbdeath="f">Failure</button></span>`;
}
/* hit points hitting 0: Concentration and Rage end (Incapacitated); healing from 0 clears death saves */
function gbHpChanged(c, before, after) {
  const notes = [];
  if (after === 0 && before > 0) { if (c.conc) { notes.push(`Concentration on ${c.conc.spell} ends`); delete c.conc; delete c.concCheck; } if (c.gestaltRage) { delete c.gestaltRage; notes.push("Rage ends"); } c.death = { s: 0, f: 0 }; notes.push("Down: make death saves"); }
  if (after > 0 && before === 0) { delete c.death; notes.push("Back up"); }
  return notes;
}

/* ---- casting from the spell window: a slot from the casting class's pool, or Pact Magic (§8); one Concentration ---- */
function gbCastOptions(c, cls, sp) {
  if (sp.l === 0) return [["cantrip", "Cantrip (no slot)"]];
  const R = gestaltResources(c), row = gbSlotRow(c, cls, R), pact = gbPactRow(c, R), out = [];
  /* Divine Smite: the Paladin's free casting once per Long Rest, no slot (Paladin's Smite) */
  const free = sp.n === "Divine Smite" && cls === "Paladin" ? gbPools(c, R).find(p => p.id === "Paladin:freeDivineSmite") : null;
  if (free && gbSpent(c, free.id, free.max) < free.max) out.push(["free:smite", "Paladin's Smite (free, no slot)"]);
  if (row) row.slots.forEach((n, i) => { const l = i + 1, id = `slot:${row.pool}:${l}`; if (n && l >= sp.l && gbSpent(c, id, n) < n) out.push([id, `${gbOrdinal(l)} slot${row.pool === "std" ? "" : ` (${row.pool})`} · ${n - gbSpent(c, id, n)} left`]); });
  if (pact && pact.level >= sp.l && gbSpent(c, "pact", pact.max) < pact.max) out.push(["pact", `Pact Magic slot (${gbOrdinal(pact.level)}) · ${pact.max - gbSpent(c, "pact", pact.max)} left`]);
  Object.entries(gbCreated(c)).forEach(([l, n]) => { if (n && +l >= sp.l) out.push([`created:${l}`, `Created ${gbOrdinal(+l)} slot (Font of Magic) · ${n} left`]); });
  /* 2024 rules (SRD 5.2.1 glossary, Ritual): any class casts a prepared spell with the Ritual tag as a ritual */
  if (sp.ri) out.push(["ritual", "As a ritual (no slot, 10 minutes longer)"]);
  return out;
}
const gbCreated = c => c.gestaltCreated && typeof c.gestaltCreated === "object" && !Array.isArray(c.gestaltCreated) ? Object.fromEntries(Object.entries(c.gestaltCreated).filter(([l, n]) => /^[1-5]$/.test(l) && Number.isInteger(n) && n > 0)) : {};
/* Metamagic (§10): the Sorcerer's chosen options, on either class's spells; [id, label, cost] */
function gbMetamagic(c) {
  if (gbTrackLevel(c, "Sorcerer") < 2) return [];
  const mine = Array.isArray(choiceOf(c, "Metamagic")) ? choiceOf(c, "Metamagic") : [];
  return METAMAGIC.filter(([id, , ed]) => mine.includes(id) && (!ed || ed === "2024")).map(([id, label]) => [id, label, GP.metamagicCost(id)]);
}
const gbSorcPool = c => gbPools(c).find(p => p.id === "Sorcerer:sorc");
function gbLightBearer(c, sp, grants = gbGrantedSpells(c)) {
  // Light Bearer is its own source, even if a class also prepares Light.
  return sp?.n === "Light" && sp.l === 0 && !sp.hb && grants.some(p => p.n === sp.n &&
    p.sources.some(s => s.kind === "species" && s.name === "Aasimar" && s.feature === "Light Bearer"));
}
function gbCastHTML(c, sp, casters, lightBearer = false) {
  if (!casters.length && !lightBearer) return "";
  const meta = gbMetamagic(c), pts = gbSorcPool(c), ptsLeft = pts ? pts.max - gbSpent(c, pts.id, pts.max) : 0;
  return `<div class="gb-cast" data-gbcastspell="${esc(sp.n)}">${c.gestaltRage ? `<p class="hint enc">You can't cast spells while raging (§10).</p>` : ""}${casters.map(k => { const o = gbCastOptions(c, k.cls, sp);
    return `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><b>Cast as ${esc(k.cls)}</b>${o.length ? `<select data-gbcastslot="${esc(k.cls)}" aria-label="Slot for ${esc(sp.n)} as ${esc(k.cls)}">${o.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>
      ${meta.length ? `<select data-gbcastmeta="${esc(k.cls)}" aria-label="Metamagic for ${esc(sp.n)}"><option value="">No Metamagic</option>${meta.map(([id, l, cost]) => `<option value="${esc(id)}" ${cost > ptsLeft ? "disabled" : ""}>${esc(l)} (${cost} point${cost > 1 ? "s" : ""})</option>`).join("")}</select>` : ""}
      <button type="button" class="btn sm primary" data-gbcast="${esc(k.cls)}">Cast</button>` : `<span class="muted">No slot of ${esc(gbOrdinal(sp.l))} or higher left.</span>`}</div>`; }).join("")}
    ${lightBearer ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><b>Light Bearer · Charisma</b>
      <button type="button" class="btn sm primary" data-gbcast="light-bearer" ${c.gestaltRage ? "disabled" : ""}>Cast Light (no slot)</button></div>` : ""}
    <p class="hint">${esc(({ action: "Takes your Action (the Magic action)", bonus: "Takes your Bonus Action", reaction: "Takes your Reaction", long: "Not cast in a single action" })[GP.castingTime(sp.t)])}. Only one spell slot a turn, from any pool (§9).</p>
    ${sp.co ? `<p class="hint">Concentration${c.conc ? `: casting this ends ${esc(c.conc.spell)}` : ""}. One effect at a time, whichever class cast it (§7.4).</p>` : ""}
    ${casters.map(k => { const m = /M/.test(String(sp.cp || "")) ? GP.spellComponentCheck(sp, k.cls, c.inv || []) : { error: "", note: "" };
      return /M/.test(String(sp.cp || "")) ? `<p class="hint ${m.error ? "enc" : ""}" data-gbcomp="${esc(k.cls)}">${esc(m.error || m.note || `${k.cls}: its focus or the material component.`)}</p>` : ""; }).join("")}</div>`;
}
const gbRoll = (n, die) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * die));
function gbCast(c, name, cls, how, meta = "") {
  const sp = spellOf("2024", name), k = gestaltCasting(c).classes.find(x => x.cls === cls);
  const lightBearer = cls === "light-bearer" && gbLightBearer(c, sp);
  if (!sp || (!k && !lightBearer)) return "That class can't cast this spell.";
  if (lightBearer) {
    // Use the same armor, Rage and action-economy gates as class casting.
    // The trait grants the spell, not a class focus or free components.
    const ac = gestaltStats(c).ac;
    if (ac.untrained) return `You can't cast spells while wearing ${ac.untrainedShield ? "a shield" : "armor"} you aren't trained with.`;
    if (how !== "cantrip" || meta) return "Light Bearer casts Light as a cantrip without a spell slot.";
    const T = typeof gbTurn === "function" ? gbTurn(c) : null;
    const result = GP.castTurnError(T || undefined, {time:GP.castingTime(sp.t),slot:false,raging:c.gestaltRage === true});
    if (result.error) return result.error;
    if (T) c.gestaltTurn = result.turn;
    return `Cast Light with Light Bearer (Charisma, no slot). Use the listed material component or a component pouch; choose the object at the table.`;
  }
  const known = (c.prepared || []).some(p => p && p.n === name && p.cls === cls) || gbGrantedSpells(c).some(p => p.n === name && p.sources.some(s => s.cls === cls));
  if (!known) return `Prepare ${name} as ${cls} first.`;
  /* 5.19: a material component (or the class's focus, which replaces it when it has no cost) */
  const comp = GP.spellComponentCheck(sp, cls, c.inv || []);
  if (comp.error) return comp.error;
  if (!gbCastOptions(c, cls, sp).some(([v]) => v === how)) return "That slot isn't available.";
  const M = meta ? gbMetamagic(c).find(([id]) => id === meta) : null, pts = gbSorcPool(c);
  if (meta && !M) return "Choose one of your Metamagic options.";
  if (M && (!pts || pts.max - gbSpent(c, pts.id, pts.max) < M[2])) return `${M[1]} costs ${M[2]} Sorcery Point${M[2] > 1 ? "s" : ""}.`;
  /* the turn (§9) and Rage (§10): Quickened Spell makes an Action spell a Bonus Action */
  /* armor or a shield you aren't trained with: no spellcasting (§11; the 2024 rules) */
  const ACS = gestaltStats(c).ac; if (ACS.untrained) return `You can't cast spells while wearing ${ACS.untrainedShield ? "a shield" : "armor"} you aren't trained with.`;
  const usesSlot = how.startsWith("slot:") || how === "pact" || how.startsWith("created:");
  let time = GP.castingTime(sp.t); if (meta === "quickened" && time === "action") time = "bonus";
  if (how === "ritual") time = "long";
  const T = typeof gbTurn === "function" ? gbTurn(c) : null;
  /* Quickened Spell (2024): not after a level 1+ spell this turn, and no level 1+ spell after it */
  if (T && meta === "quickened" && T.leveled) return "You can't Quicken a spell after casting a level 1+ spell this turn.";
  if (T && sp.l >= 1 && T.quickened) return "No level 1+ spell after a Quickened Spell this turn.";
  const tr = GP.castTurnError(T || undefined, { time, slot: usesSlot, raging: c.gestaltRage === true });
  if (tr.error) return tr.error;
  let level = sp.l;
  if (how.startsWith("slot:") || how === "pact") { const p = gbPools(c).find(x => x.id === how); if (!p) return "That slot isn't available."; gbSetUsed(c, how, gbSpent(c, how, p.max) + 1); level = how === "pact" ? gbPactRow(c).level : +how.split(":").pop(); }
  else if (how.startsWith("created:")) { const l = how.split(":")[1], made = gbCreated(c); made[l] -= 1; if (!made[l]) delete made[l]; if (Object.keys(made).length) c.gestaltCreated = made; else delete c.gestaltCreated; level = +l; }
  else if (how === "free:smite") gbSetUsed(c, "Paladin:freeDivineSmite", 1);
  if (M) gbSetUsed(c, pts.id, gbSpent(c, pts.id, pts.max) + M[2]);
  if (T) c.gestaltTurn = { ...tr.turn, leveled: tr.turn.leveled || sp.l >= 1, quickened: tr.turn.quickened || meta === "quickened" };
  const ended = sp.co && c.conc && c.conc.spell !== name ? c.conc.spell : "";
  if (sp.co) { c.conc = { spell: name, cls }; delete c.concCheck; }
  const tempNote = applySelfSpellTempHP(c, selfSpellTempHP(sp, "2024", level, how));
  let extra = tempNote ? " " + tempNote : "";
  if (name === "Heroism" && !sp.hb) extra += " Enter the temporary HP on each chosen target’s sheet at the start of its turn, not on cast.";
  if (name === "Divine Smite") { const d = gbRoll(1 + level, 8); extra = ` Radiant damage ${d.join(" + ")} = ${d.reduce((a, b) => a + b, 0)} (${1 + level}d8; one more d8 against a Fiend or Undead).`; }
  return `Cast ${name} as ${cls}${how === "ritual" ? " as a ritual" : how === "cantrip" ? "" : how === "free:smite" ? " with Paladin's Smite (no slot)" : how === "pact" ? " with a Pact Magic slot" : ` with a ${gbOrdinal(level)} slot`}${M ? `, ${M[1]}` : ""}.${comp.note ? ` ${comp.note}` : ""}${extra}${ended ? ` Concentration on ${ended} ends.` : ""}`;
}

/* ---- rests (§11): normal rest rules for every pool ---- */
function gbRest(c, kind) {
  const pools = gbPools(c), { used, back } = GP.restRecovery(pools, gbUsed(c), kind), names = back.map(id => (pools.find(p => p.id === id) || {}).name).filter(Boolean);
  c.gestaltUsed = used;
  if (kind === "long") {
    c.hpCur = gbHpMax(c); c.hpTemp = ""; if (c.conc) { names.push(`Concentration on ${c.conc.spell} ended`); delete c.conc; delete c.concCheck; } delete c.gestaltAfterShort;
    if (Object.keys(gbCreated(c)).length) names.push("created spell slots vanished"); delete c.gestaltCreated; delete c.gestaltRage; delete c.gestaltTurn;
    gbItemsAfterLongRest(c);
  }
  else { c.gestaltAfterShort = true; if (c.gestaltRage) { delete c.gestaltRage; names.push("Rage ended"); } }
  return `${kind === "long" ? "Long Rest" : "Short Rest"} finished${kind === "long" ? ": hit points full" : ""}.${names.length ? ` Back: ${[...new Set(names)].join(", ")}.` : ""}${kind === "short" ? " Spend Hit Dice to heal; recovery features that follow a Short Rest are ready." : ""}`;
}
function gbRecover(c, id, form) {
  const pools = gbPools(c), self = pools.find(p => p.id === id);
  if (!self || gbSpent(c, id, self.max) >= self.max) return "Already used: back after a Long Rest.";
  if (Object.hasOwn(GB_SLOT_RECOVERY, id)) {
    if (c.gestaltAfterShort !== true) return "Use it when you finish a Short Rest.";
    const cls = GB_SLOT_RECOVERY[id], row = gbSlotRow(c, cls); if (!row) return "No spell slots to recover.";
    const spent = Object.fromEntries(row.slots.map((n, i) => [i + 1, gbSpent(c, `slot:${row.pool}:${i + 1}`, n)]));
    const picks = Object.fromEntries([...(form ? form.querySelectorAll("[data-gbrecpick]") : [])].map(x => [x.dataset.gbrecpick, Math.trunc(+x.value || 0)]));
    const err = GP.slotRecoveryError(spent, picks, GP.slotRecoveryCap(gbTrackLevel(c, cls))); if (err) return err;
    Object.entries(picks).forEach(([l, n]) => { if (n) gbSetUsed(c, `slot:${row.pool}:${l}`, spent[l] - n); });
  } else if (id === "Warlock:magicalCunning") {
    const p = gbPactRow(c); if (!p) return "No Pact Magic slots.";
    if (!gbSpent(c, "pact", p.max)) return "No Pact Magic slots to recover.";
    gbSetUsed(c, "pact", Math.max(0, gbSpent(c, "pact", p.max) - GP.magicalCunningSlots(p.max)));
  } else if (id === "Sorcerer:sorcerousRestore") {
    if (c.gestaltAfterShort !== true) return "Use it when you finish a Short Rest.";
    const pts = pools.find(p => p.id === "Sorcerer:sorc"); if (!pts) return "No Sorcery Points.";
    if (!gbSpent(c, pts.id, pts.max)) return "No Sorcery Points to regain.";
    gbSetUsed(c, pts.id, Math.max(0, gbSpent(c, pts.id, pts.max) - GP.sorcerousRestorationPoints(gbTrackLevel(c, "Sorcerer"))));
  } else return "";
  gbSetUsed(c, id, gbSpent(c, id, self.max) + 1);
  return `${self.name} used.`;
}

(function initGestaltPlay() {
  const main = $("#rosterMain");
  const cur = () => { const c = rosterCur(); return CharacterProgression.isGestalt(c) && c.gestaltBuild && !GP.gestaltRecordError(c) ? c : null; };
  const done = (c, msg) => { pcPersist(); renderRosterMain(); if (msg) toast(msg); };
  const setHp = (c, raw) => {
    const max = gbHpMax(c), before = gbHpCur(c), v = clamp(Math.trunc(+raw || 0), 0, max); c.hpCur = v;
    const dmg = before - v, save = dmg > 0 && v > 0 && c.conc ? `Concentration save for ${c.conc.spell}: Constitution DC ${Math.min(30, Math.max(10, Math.floor(dmg / 2)))}.` : "", notes = gbHpChanged(c, before, v);
    done(c, [save, notes.length ? notes.join(". ") + "." : ""].filter(Boolean).join(" "));
  };
  main.addEventListener("click", e => {
    const c = cur(); if (!c) return; let b;
    if (b = e.target.closest("[data-table-gb-hp]")) { setHp(c, gbHpCur(c) + Number(b.dataset.tableGbHp)); return; }
    if (b = e.target.closest("[data-gbspend]")) { const p = gbPools(c).find(x => x.id === b.dataset.gbspend); if (p && gbSpent(c, p.id, p.max) < p.max) { gbSetUsed(c, p.id, gbSpent(c, p.id, p.max) + 1); done(c); } return; }
    if (b = e.target.closest("[data-gbregain]")) { const p = gbPools(c).find(x => x.id === b.dataset.gbregain); if (p && gbSpent(c, p.id, p.max) > 0) { gbSetUsed(c, p.id, gbSpent(c, p.id, p.max) - 1); done(c); } return; }
    if (b = e.target.closest("[data-gbdeath]")) {
      const d = gbDeath(c); if (d.dead || d.stable || gbHpCur(c) > 0) return;
      if (b.dataset.gbdeath === "s") d.s = Math.min(3, d.s + 1); else d.f = Math.min(3, d.f + 1);
      if (d.s >= 3) d.stable = true; if (d.f >= 3) d.dead = true;
      c.death = d; done(c, d.dead ? `${c.name} has died.` : d.stable ? `${c.name} is stable.` : ""); return;
    }
    if (e.target.closest("[data-gbconcend]")) { if (c.conc) { const s = c.conc.spell; delete c.conc; delete c.concCheck; done(c, `Concentration on ${s} ended.`); } return; }
    if (e.target.closest("[data-gbhd]")) {
      const S = gestaltStats(c), p = gbPools(c).find(x => x.id === "hd"); if (!p || gbSpent(c, "hd", p.max) >= p.max) return;
      const roll = 1 + Math.floor(Math.random() * S.hitDie), heal = Math.max(0, roll + S.mods.con), before = gbHpCur(c);
      gbSetUsed(c, "hd", gbSpent(c, "hd", p.max) + 1); c.hpCur = Math.min(S.hp.max, before + heal);
      done(c, `Hit Die: d${S.hitDie} rolled ${roll} ${S.mods.con < 0 ? "−" : "+"} ${Math.abs(S.mods.con)} = ${heal} hit points (${before} → ${c.hpCur}).`); return;
    }
    if (b = e.target.closest("[data-gbrest]")) { done(c, gbRest(c, b.dataset.gbrest === "long" ? "long" : "short")); return; }
    if (b = e.target.closest("[data-gbrecover]")) { const msg = gbRecover(c, b.dataset.gbrecover, b.closest("[data-gbrecform]")); if (/used\.$/.test(msg)) done(c, msg); else toast(msg); }
  });
  main.addEventListener("change", e => {
    const t = e.target, c = cur(); if (!c) return;
    if (t.dataset.gbleft !== undefined) { const p = gbPools(c).find(x => x.id === t.dataset.gbleft); if (p) { gbSetUsed(c, p.id, p.max - clamp(Math.trunc(+t.value || 0), 0, p.max)); done(c); } return; }
    if (t.matches("[data-gbhpcur]")) {
      if (t.hasAttribute("data-quick-hp") && !Number.isFinite(t.valueAsNumber)) { t.value = gbHpCur(c); return; }
      setHp(c, t.value); return;
    }
    if (t.matches("[data-gbhptemp]")) { const v = Math.trunc(+t.value); c.hpTemp = t.value === "" || !(v > 0) ? "" : Math.min(9999, v); done(c); }
  });
  /* the spell window's Cast buttons */
  document.addEventListener("click", e => {
    const b = e.target.closest("#characterReference [data-gbcast]"); if (!b) return;
    const c = cur(), box = b.closest("[data-gbcastspell]"); if (!c || !box) return;
    const q = a => box.querySelector(`[${a}="${CSS.escape(b.dataset.gbcast)}"]`), sel = q("data-gbcastslot"), mm = q("data-gbcastmeta");
    const msg = gbCast(c, box.dataset.gbcastspell, b.dataset.gbcast, sel ? sel.value : b.dataset.gbcast === "light-bearer" ? "cantrip" : "", mm ? mm.value : "");
    if (/^Cast /.test(msg)) { $("#characterReference").close(); done(c, msg); } else toast(msg);
  });
})();

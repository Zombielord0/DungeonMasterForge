/* 05e-area-effects.js: combat C8 (2026-12-08). Notes: docs/features/dm-tools.md, "Area effects and heroes' turns".
   - C8.1 Area effects in the fight window (💥 Area effect): one roll for everyone (or one each), a save per target through
     the shared save engine (fightSaveTargetSpec), Evasion, then each target's resistance, immunity and vulnerability.
     Order: the save halves the damage first, then defenses (resistance halves, rounding down; vulnerability doubles).
     A defense the Forge can't read leaves that target's final amount to the DM.
   - C8.2 On the results: Legendary Resistance for a foe that failed (spent when the damage is applied, so Undo gives it back),
     the 2024 Lucky feat (before the roll: advantage), the 2014 Lucky feat (after the roll: another d20, keep either),
     Indomitable after a failed save.
   - C8.3 Heroes' action, bonus action and reaction (e.pcEcon, on the encounter, in the undo history); all three come back
     at the start of the hero's own turn. Heroes concentrating from their sheet show in the Concentration box.
   - C8.4 Only someone who may change a sheet can damage it: the DM for the party, a player for their own character
     (fightCanChangePC, Portal.canChangeSheet). The server checks it again on every save.
   The panel's state lives on FIGHT.area (this window only); nothing on it is shared with players or the TV. */

/* ---- C8.4: who may change a hero's sheet from a fight ---- */
function fightCanChangePC(pc) {
  if (!pc) return false;
  const P = window.Portal;
  if (!P?.cloud || typeof P.canChangeSheet !== "function") return true;
  return P.canChangeSheet(pc.id) !== false;
}

/* ---- C8.1: Evasion ---- */
function areaEvasionPC(pc) {
  if (!pc || pc.death?.dead || COND_INCAP.some(k => condOn(pc, k))) return false;
  return (pc.feats || []).some(f => f?.f === "Evasion") || (pc.traits || []).includes("Evasion") || hasChoice(pc, "Superior Hunter's Defense", "evasion");
}
function areaEvasionFoe(c, e, m) {
  if (!m || !(m.hp > 0)) return false;
  if ((Array.isArray(m.conds) ? m.conds : []).some(x => COND_INCAP.includes(x?.k))) return false;
  if (m.summoned?.companion) return companionAreaEvasion({ foe: m, encounter: e, campaign: c }, "dex", false);
  const mon = fightCreatureDamageProfile(m, c);
  if (!mon || monsterReferenceOnly(mon)) return false;
  return (mon.traits || []).some(t => { const n = Array.isArray(t) ? t[0] : t?.n || t?.name; return typeof n === "string" && /^evasion\b/i.test(n.replace(/[*_]/g, "").trim()); });
}
function areaEvasion(c, e, w) { return w?.t === "pc" ? areaEvasionPC(w.pc) : w?.t === "foe" ? areaEvasionFoe(c, e, w.m) : false; }

/* the damage after the save (and Evasion), before defenses; null while the save is unresolved */
function areaBaseDamage(total, fx, saveOk, evasion) {
  if (!Number.isSafeInteger(total) || total < 0) return null;
  if (!fx.ab) return total;
  if (typeof saveOk !== "boolean") return null;
  if (evasion && fx.ab === "dex" && fx.onSave === "half") return saveOk ? 0 : Math.floor(total / 2);
  return saveOk ? (fx.onSave === "none" ? 0 : Math.floor(total / 2)) : total;
}
/* a hero's final damage, as actApply will work it out (before temporary HP and Arcane Ward); null: the DM decides */
function areaPCDefended(pc, amount, type) {
  if (!Number.isSafeInteger(amount) || amount < 0) return null;
  if (!type) return amount;
  const d = pcTypedDamageDefenses(pc, type); if (!d) return null;
  if (d.immune) return 0;
  const n = d.resistant ? Math.floor(amount / 2) : amount;
  return d.vulnerable ? n * 2 : n;
}
function areaFinal(c, e, row, fx) {
  const w = fightWho(c, e, row.key); if (!w) return { gone: true };
  const base = areaBaseDamage(row.total, fx, row.lr ? true : row.saveOk, row.evasion);
  if (base === null) return { base: null, final: null };
  const manual = row.manual === "" || row.manual == null ? null : Number(row.manual);
  if (manual !== null) return Number.isSafeInteger(manual) && manual >= 0 ? { base, final: manual, manual: true } : { base, final: null };
  const final = w.t === "pc" ? (w.pc ? areaPCDefended(w.pc, base, fx.type) : null) : fightTypedFoeDamage(fx.type ? fightCreatureDamageProfile(w.m, c) : null, base, fx.type, { context: fx.ctx });
  return { base, final, ask: final === null };
}

/* ---- the panel ---- */
const AREA_DICE = /^(?:\d{1,4}|\d{0,2}d(?:4|6|8|10|12|20|100)(?:[+-]\d{1,3})?)$/i;
function areaTargets(c, e) {
  return fightAll(c, e).filter(w => w.t === "foe" ? w.m.hp > 0 : !!w.pc && !w.pc.death?.dead);
}
function areaFresh(c, e) {
  return { eid: e.id, step: "setup", form: { name: "", dice: "", type: "", ctx: "spell", ab: "dex", dc: "", onSave: "half", shared: true,
    targets: areaTargets(c, e).filter(w => w.t === "foe" && !encounterAlly(w.m)).map(w => w.key) }, rows: [] };
}
function areaSetupHTML(c, e, A) {
  const f = A.form, sel = (v, x) => v === x ? " selected" : "";
  const list = areaTargets(c, e);
  const box = w => {
    const blocked = w.t === "pc" && !fightCanChangePC(w.pc);
    return `<label class="aoe-t"><input type="checkbox" data-fat="${esc(w.key)}" ${f.targets.includes(w.key) && !blocked ? "checked" : ""} ${blocked ? "disabled" : ""}> ${esc(w.name)}${blocked ? ' <span class="muted">(only the DM or its player)</span>' : ""}</label>`;
  };
  return `<h3 tabindex="-1">💥 Area effect</h3>
    <p class="hint">A breath weapon, a Fireball, a trap: one save for each creature in the area, then each one's resistance, immunity and vulnerability.</p>
    <div class="fight-form">
      <label>Name<input type="text" id="faName" maxlength="80" placeholder="e.g. Fire Breath" value="${esc(f.name)}" autocomplete="off"></label>
      <label>Damage<input type="text" id="faDice" maxlength="20" placeholder="e.g. 8d6 or 28" value="${esc(f.dice)}" autocomplete="off"></label>
      <label>Damage type<select id="faType"><option value="">Final (manual)</option>${FIGHT_DAMAGE_TYPES.map(t => `<option value="${t}"${sel(f.type, t)}>${cap1(t)}</option>`).join("")}</select></label>
      <label>Damage source<select id="faCtx"><option value="spell"${sel(f.ctx, "spell")}>A spell</option><option value="other"${sel(f.ctx, "other")}>Something else (a breath, a trap)</option></select></label>
      <label>Save<select id="faAb"><option value="">No save</option>${FIGHT_ABS.map(([k, l]) => `<option value="${k}"${sel(f.ab, k)}>${l}</option>`).join("")}</select></label>
      <label>DC<input type="number" id="faDC" min="1" max="40" placeholder="—" value="${esc(f.dc)}"></label>
      <label>On a successful save<select id="faOnSave"><option value="half"${sel(f.onSave, "half")}>Half damage</option><option value="none"${sel(f.onSave, "none")}>No damage</option></select></label>
      <label class="chk-inline"><input type="checkbox" id="faShared" ${f.shared ? "checked" : ""}> One damage roll for everyone (rules as written)</label>
    </div>
    <fieldset class="aoe-list"><legend>In the area</legend>${list.map(box).join("") || '<p class="muted">No one to target.</p>'}</fieldset>
    <div class="row" style="justify-content:flex-end;margin-top:10px;flex-wrap:wrap"><button class="btn" type="button" data-farea="cancel" style="flex:0 0 auto">Cancel</button><button class="btn primary" type="button" data-farea="roll" style="flex:0 0 auto">🎲 Roll</button></div>`;
}
function areaRowsHTML(c, e, A) {
  const f = A.form;
  const row = (r, i) => {
    const w = fightWho(c, e, r.key), out = areaFinal(c, e, r, f);
    if (!w || out.gone) return `<tr><td><b>${esc(r.name)}</b></td><td colspan="3" class="muted">Left the fight; skipped.</td></tr>`;
    let save = "No save";
    if (f.ab) {
      const spec = fightSaveTargetSpec(c, e, w, f.ab, +f.dc, false, { spellSave: f.ctx === "spell" });
      const btn = (act, label, on = true) => on ? `<button class="btn sm" type="button" data-farow="${i}" data-faact="${act}">${esc(label)}</button>` : "";
      if (r.wait) save = `${btn("roll", "Roll save")}${btn("lucky", `Roll with Lucky (${resLeft(w.pc, fightSaveResource(spec, {}, "lucky"))} left)`)}`;
      else {
        const p = { saveRoll: r.save };
        const l14 = spec && r.save && fightSaveResource(spec, p, "lucky14"), ind = spec && r.save && fightSaveResource(spec, p, "indom");
        const lr = w.t === "foe" && r.saveOk === false ? fightLegendaryResistance(c, e, w) : null;
        save = `${r.save ? esc(r.save.text) : '<span class="muted">Save bonus unknown: pick the result.</span>'}<br>
          <select data-faok="${i}" aria-label="${esc(r.name)} save result">${typeof r.saveOk !== "boolean" ? '<option value="" selected>Pick the result</option>' : ""}<option value="0"${r.saveOk === false && !r.lr ? " selected" : ""}>Failed</option><option value="1"${r.saveOk === true || r.lr ? " selected" : ""}>Saved</option></select>
          ${l14 ? btn("lucky14", `Lucky: another d20 (${resLeft(w.pc, l14)} left)`) : ""}${ind ? btn("indom", `Indomitable reroll (${resLeft(w.pc, ind)} left)`) : ""}
          ${lr ? `<button class="btn sm" type="button" data-farow="${i}" data-faact="lr" aria-pressed="${r.lr ? "true" : "false"}" ${lr.left || r.lr ? "" : "disabled"}>${r.lr ? "Using Legendary Resistance ✓" : `Legendary Resistance (${lr.left}/${lr.max})`}</button>` : ""}`;
      }
    }
    const shown = out.final === null ? "" : out.final;
    const amount = out.base === null ? '<span class="muted">Pending</span>'
      : `<input type="number" min="0" data-faman="${i}" value="${esc(r.manual ?? "")}" placeholder="${esc(shown)}" aria-label="Final damage for ${esc(r.name)}" style="width:72px">`
        + (out.ask && !out.manual ? `<br><small class="muted">Its defenses need you: enter the final damage (${out.base} before defenses).</small>` : !out.manual && out.final !== out.base ? `<br><small class="muted">${out.base} before defenses</small>` : "");
    return `<tr><td><b>${esc(r.name)}</b>${r.evasion ? '<br><small class="muted">Evasion</small>' : ""}</td><td>${A.one && i ? '<span class="muted">same roll</span>' : esc(r.text)}</td><td>${save}</td><td>${amount}</td></tr>`;
  };
  return `<h3 tabindex="-1">💥 ${esc(f.name || "Area effect")}</h3>
    <p class="hint">${esc([f.dice + (f.type ? " " + f.type : ""), f.ab ? `${f.ab.toUpperCase()} save DC ${f.dc}, ${f.onSave === "none" ? "no damage" : "half damage"} on a success` : "no save"].join(" · "))}. Change any result before applying; the boxes take a final amount of your own.</p>
    ${A.one ? `<p style="margin:6px 0 0"><b>Damage roll:</b> ${esc(A.one)}</p>` : ""}
    <div style="overflow-x:auto;margin-top:8px"><table class="foes aoe-res"><thead><tr><th>Target</th><th>Damage roll</th><th>Saving throw</th><th>Damage</th></tr></thead><tbody>${A.rows.map(row).join("")}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:10px;flex-wrap:wrap"><button class="btn" type="button" data-farea="cancel" style="flex:0 0 auto" title="Lucky or Indomitable already spent stays spent; the fight's Undo gives it back">Don't apply</button><button class="btn primary" type="button" data-farea="apply" style="flex:0 0 auto">Apply to all</button></div>`;
}
function areaHTML(c, e) {
  const A = FIGHT.area;
  return A.step === "rolled" ? areaRowsHTML(c, e, A) : areaSetupHTML(c, e, A);
}
function areaReadForm() {
  const A = FIGHT.area; if (!A || A.step !== "setup" || !$("#faName")) return;
  const f = A.form, v = id => $("#" + id)?.value ?? "";
  Object.assign(f, { name: v("faName").trim(), dice: v("faDice").replace(/\s+/g, ""), type: v("faType"), ctx: v("faCtx"), ab: v("faAb"), dc: v("faDC"), onSave: v("faOnSave"), shared: !!$("#faShared")?.checked });
  f.targets = $$("[data-fat]").filter(i => i.checked && !i.disabled).map(i => i.dataset.fat);
}
function areaRoll(c, e) {
  const A = FIGHT.area, f = A.form;
  if (!AREA_DICE.test(f.dice)) return "Enter the damage as dice, like 8d6 or 2d10+4, or a number.";
  if (f.type && !FIGHT_DAMAGE_TYPES.includes(f.type)) return "Pick a damage type.";
  const dc = Number(f.dc);
  if (f.ab && (!FIGHT_ABS.some(([k]) => k === f.ab) || !Number.isSafeInteger(dc) || dc < 1 || dc > 40)) return "Enter the save's DC (1 to 40).";
  const targets = f.targets.map(k => fightWho(c, e, k)).filter(w => w && (w.t === "foe" ? w.m.hp > 0 : w.pc && fightCanChangePC(w.pc)));
  if (!targets.length) return "Tick at least one creature in the area.";
  const one = f.shared ? rollDice(f.dice) : null;
  A.one = one ? one.text : "";
  A.rows = targets.map(w => {
    const dmg = one || rollDice(f.dice);
    const r = { key: w.key, name: w.name, total: dmg.total, text: dmg.text, evasion: !!f.ab && f.ab === "dex" && f.onSave === "half" && areaEvasion(c, e, w), manual: "", lr: false, save: null, saveOk: null };
    if (f.ab) {
      const spec = fightSaveTargetSpec(c, e, w, f.ab, dc, false, { spellSave: f.ctx === "spell" });
      if (spec && w.pc && fightSaveResource(spec, {}, "lucky")) r.wait = true; /* 2024 Lucky is chosen before the roll */
      else if (spec) { r.save = { ...fightSavePreview(spec), chosen: "normal" }; r.saveOk = r.save.ok; }
    }
    return r;
  });
  A.step = "rolled";
  return "";
}
/* a save resource on one row (2024 Lucky, 2014 Lucky, Indomitable): spends the point now, in the undo history */
function areaRowResource(c, e, i, act) {
  const A = FIGHT.area, r = A?.rows[i], f = A?.form; if (!r) return;
  const w = fightWho(c, e, r.key); if (!w) return;
  const spec = fightSaveTargetSpec(c, e, w, f.ab, +f.dc, false, { spellSave: f.ctx === "spell" }); if (!spec) { toast("Save information is incomplete; pick the result."); return; }
  if (act === "roll") { if (!r.wait) return; delete r.wait; r.save = { ...fightSavePreview(spec), chosen: "normal" }; r.saveOk = r.save.ok; return; }
  if (!w.pc || !fightCanChangePC(w.pc)) return;
  const p = act === "lucky" ? {} : { saveRoll: r.save };
  if (act === "lucky" && !r.wait) return;
  const before = combatSnapshot(e), concentrationBefore = combatConcentrationSnapshot(c, e, w.pc.id);
  const result = fightResourceSave(spec, p, act);
  if (!result) { toast("That saving throw resource is unavailable."); return; }
  delete r.wait; r.save = result; r.saveOk = result.ok; r.lr = false;
  pcPersist(); combatRecord(e, before, `${w.name}: ${result.text}`, concentrationBefore, c); Store.save(c);
}
function areaApply(c, e) {
  const A = FIGHT.area, f = A.form, msgs = [];
  if (A.rows.some(r => r.wait)) return "Roll the waiting saves first.";
  const plan = [];
  for (const r of A.rows) {
    const w = fightWho(c, e, r.key); if (!w) continue;
    const out = areaFinal(c, e, r, f);
    if (out.base === null) return `Pick ${r.name}'s save result first.`;
    if (out.final === null) return `${r.name}'s defenses need you: enter the final damage.`;
    if (w.t === "pc" && !fightCanChangePC(w.pc)) return `Only the DM or ${w.name}'s player can change that sheet.`;
    plan.push({ r, w, out });
  }
  /* Legendary Resistance is checked before anything changes, then spent with the damage (so Undo gives it back) */
  for (const { r, w } of plan) if (r.lr) { const lr = fightLegendaryResistance(c, e, w); if (!lr || lr.left < 1) return `${w.name} has no Legendary Resistance left.`; }
  const label = f.name || "Area effect";
  const foes = plan.filter(x => x.w.t === "foe" && !x.w.m.summoned?.companion);
  if (foes.length) {
    const before = combatSnapshot(e), concentrationBefore = combatConcentrationSnapshot(c, e);
    for (const { r, w, out } of foes) {
      if (r.lr) fightSpendLegendaryResistance(c, e, w);
      if (out.final > 0) fightApplyFoeDamage(c, e, w.m, out.final);
      msgs.push(`${w.name} ${out.final ? `takes ${out.final}` : "takes no damage"}${r.lr ? " (Legendary Resistance)" : ""}`);
    }
    combatRecord(e, before, `${label}: ${foes.map(({ w, out }) => `${w.name} ${out.final}`).join(", ")}`, concentrationBefore, c);
  }
  for (const { w, out } of plan.filter(x => x.w.t === "foe" && x.w.m.summoned?.companion)) {
    const before = combatSnapshot(e), concentrationBefore = combatConcentrationSnapshot(c, e, w.m.summoned.pcId);
    if (out.final > 0 && fightApplyFoeDamage(c, e, w.m, out.final)) combatRecord(e, before, `${label}: ${w.name} took ${out.final}`, concentrationBefore, c);
    msgs.push(`${w.name} ${out.final ? `takes ${out.final}` : "takes no damage"}`);
  }
  for (const { w, out } of plan.filter(x => x.w.t === "pc")) {
    if (!out.final) { msgs.push(`${w.name} takes no damage`); continue; }
    /* typed damage goes through actApply's own defenses (and Arcane Ward); a typed-in amount is final */
    msgs.push(out.manual || !f.type ? combatApplyPCDamage(c, e, w.pc, out.final, {}) : combatApplyPCDamage(c, e, w.pc, out.base, { damageType: f.type }));
  }
  Store.save(c);
  FIGHT.area = null;
  toast(`${label}: ${msgs.join(". ")}.`);
  return "";
}

/* ---- C8.3: heroes' action, bonus action and reaction ---- */
function pcEcon(e, w) {
  if (!e.pcEcon || typeof e.pcEcon !== "object" || Array.isArray(e.pcEcon)) e.pcEcon = {};
  const s = e.pcEcon[w.id];
  return e.pcEcon[w.id] = s && typeof s === "object" && !Array.isArray(s) ? s : {};
}
function pcEconToggle(e, w, slot) {
  if (w?.t !== "pc" || !FOE_ECON_SLOTS.some(([k]) => k === slot)) return false;
  const s = pcEcon(e, w); if (s[slot]) delete s[slot]; else s[slot] = true;
  if (!Object.keys(s).length) delete e.pcEcon[w.id];
  return true;
}
function pcEconTurnStart(e, w) { if (w?.t === "pc" && e.pcEcon && typeof e.pcEcon === "object") delete e.pcEcon[w.id]; }
function pcTurnHTML(c, e, w) {
  const s = e.pcEcon && typeof e.pcEcon === "object" ? e.pcEcon[w.id] || {} : {}, mine = e.turn === w.id;
  const chip = ([k, label]) => `<button type="button" class="btn sm${s[k] ? "" : " primary"}" data-fpecon="${esc(k)}" aria-pressed="${s[k] ? "true" : "false"}">${esc(label)}: ${s[k] ? "used" : "ready"}</button>`;
  return `<div class="fight-add pc-turn"><h3>${mine ? "Their turn" : "Turn tracker"}</h3><p>${FOE_ECON_SLOTS.map(chip).join(" ")}</p>
    <p class="hint">All three come back at the start of ${esc(w.name)}'s turn. A reaction (Shield, Uncanny Dodge, an opportunity attack) can be used on other creatures' turns.</p></div>`;
}
/* heroes concentrating on a spell cast from their sheet (not added through the fight's condition form) */
function fightSheetConcentration(c, e) {
  const linked = Object.values(e.casts || {});
  return fightAll(c, e).filter(w => w.t === "pc" && w.pc?.conc?.spell && !linked.some(x => x.by === w.key && x.spell === w.pc.conc.spell));
}

/* ---- events ---- */
document.addEventListener("click", ev => {
  const t = ev.target.closest && ev.target.closest("[data-farea],[data-faact],[data-fpecon]"); if (!t || !t.closest("#fightWin")) return;
  const c = curCamp(), e = c && findEnc(c, FIGHT.eid); if (!e) return;
  if (t.dataset.fpecon) {
    const w = fightWho(c, e, FIGHT.sel); if (!w || w.t !== "pc") return;
    const before = combatSnapshot(e);
    if (!pcEconToggle(e, w, t.dataset.fpecon)) return;
    combatRecord(e, before, `${w.name}: ${t.dataset.fpecon} ${e.pcEcon?.[w.id]?.[t.dataset.fpecon] ? "used" : "ready again"}`);
    Store.save(c); rerenderEnc(c, e); fightRender(); return;
  }
  const act = t.dataset.farea;
  if (act === "open") { FIGHT.area = areaFresh(c, e); fightRender(); $("#fightDetails h3")?.focus({ preventScroll: true }); return; }
  if (!FIGHT.area || FIGHT.area.eid !== e.id) return;
  if (act === "cancel") { FIGHT.area = null; fightRender(); return; }
  if (act === "roll") { areaReadForm(); const err = areaRoll(c, e); if (err) { toast(err); return; } fightRender(); return; }
  if (act === "apply") { const err = areaApply(c, e); if (err) { toast(err); return; } rerenderEnc(c, e); fightRender(); renderTracker(); return; }
  if (t.dataset.faact) {
    const i = +t.dataset.farow, r = FIGHT.area.rows[i]; if (!r) return;
    if (t.dataset.faact === "lr") { r.lr = !r.lr; fightRender(); return; }
    areaRowResource(c, e, i, t.dataset.faact); rerenderEnc(c, e); fightRender(); return;
  }
});
document.addEventListener("input", ev => { if (ev.target.closest && ev.target.closest("#fightWin") && /^fa|^\[?data-fat/.test(ev.target.id || "")) areaReadForm(); });
document.addEventListener("change", ev => {
  const el = ev.target; if (!el.closest || !el.closest("#fightWin") || !FIGHT.area) return;
  if (el.dataset.fat !== undefined || /^fa/.test(el.id || "")) { areaReadForm(); return; }
  const c = curCamp(), e = c && findEnc(c, FIGHT.eid); if (!e) return;
  if (el.dataset.faok !== undefined) { const r = FIGHT.area.rows[+el.dataset.faok]; if (!r || el.value === "") return; r.saveOk = el.value === "1"; r.lr = false; fightRender(); return; }
  if (el.dataset.faman !== undefined) { const r = FIGHT.area.rows[+el.dataset.faman]; if (!r) return; r.manual = el.value.trim(); fightRender(); }
});

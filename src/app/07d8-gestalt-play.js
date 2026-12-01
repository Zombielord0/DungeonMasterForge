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
  return `<div class="gb-ctl">${ctl}</div>${GB_RECOVERY_IDS.has(r.id) ? gbRecoveryHTML(c, r) : ""}`;
}

/* current and temporary hit points (Combat section) */
function gbHpNowHTML(c, S) {
  const cur = gbHpCur(c), temp = Number.isInteger(c.hpTemp) ? c.hpTemp : "";
  return `<div class="row gb-hp" style="flex-wrap:wrap;gap:10px;margin:8px 0"><label class="lbl" style="margin:0">Current HP<input type="number" min="0" max="${S.hp.max}" value="${cur}" data-gbhpcur aria-label="Current hit points"></label><span class="muted" style="align-self:end">of ${S.hp.max}</span>
    <label class="lbl" style="margin:0">Temporary HP<input type="number" min="0" value="${temp}" data-gbhptemp aria-label="Temporary hit points"></label>${cur === 0 ? `<span class="tag over" style="align-self:end">Down</span>` : ""}</div>`;
}

/* ---- casting from the spell window: a slot from the casting class's pool, or Pact Magic (§8); one Concentration ---- */
const GB_RITUAL_CLASSES = new Set(["Bard", "Cleric", "Druid", "Wizard"]);
function gbCastOptions(c, cls, sp) {
  if (sp.l === 0) return [["cantrip", "Cantrip (no slot)"]];
  const R = gestaltResources(c), row = gbSlotRow(c, cls, R), pact = gbPactRow(c, R), out = [];
  if (row) row.slots.forEach((n, i) => { const l = i + 1, id = `slot:${row.pool}:${l}`; if (n && l >= sp.l && gbSpent(c, id, n) < n) out.push([id, `${gbOrdinal(l)} slot${row.pool === "std" ? "" : ` (${row.pool})`} · ${n - gbSpent(c, id, n)} left`]); });
  if (pact && pact.level >= sp.l && gbSpent(c, "pact", pact.max) < pact.max) out.push(["pact", `Pact Magic slot (${gbOrdinal(pact.level)}) · ${pact.max - gbSpent(c, "pact", pact.max)} left`]);
  /* 2024 ritual casting: Bard, Cleric, Druid and Wizard (a Warlock needs Pact of the Tome: the DM's call) */
  if (sp.ri && GB_RITUAL_CLASSES.has(cls)) out.push(["ritual", "As a ritual (no slot, 10 minutes longer)"]);
  return out;
}
function gbCastHTML(c, sp, casters) {
  if (!casters.length) return "";
  return `<div class="gb-cast" data-gbcastspell="${esc(sp.n)}">${casters.map(k => { const o = gbCastOptions(c, k.cls, sp);
    return `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><b>Cast as ${esc(k.cls)}</b>${o.length ? `<select data-gbcastslot="${esc(k.cls)}" aria-label="Slot for ${esc(sp.n)} as ${esc(k.cls)}">${o.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select><button type="button" class="btn sm primary" data-gbcast="${esc(k.cls)}">Cast</button>` : `<span class="muted">No slot of ${esc(gbOrdinal(sp.l))} or higher left.</span>`}</div>`; }).join("")}
    ${sp.co ? `<p class="hint">Concentration${c.conc ? `: casting this ends ${esc(c.conc.spell)}` : ""}. One effect at a time, whichever class cast it (§7.4).</p>` : ""}</div>`;
}
function gbCast(c, name, cls, how) {
  const sp = spellOf("2024", name), k = gestaltCasting(c).classes.find(x => x.cls === cls);
  if (!sp || !k) return "That class can't cast this spell.";
  const known = (c.prepared || []).some(p => p && p.n === name && p.cls === cls) || gbGrantedSpells(c).some(p => p.n === name && p.sources.some(s => s.cls === cls));
  if (!known) return `Prepare ${name} as ${cls} first.`;
  if (!gbCastOptions(c, cls, sp).some(([v]) => v === how)) return "That slot isn't available.";
  if (how.startsWith("slot:") || how === "pact") { const p = gbPools(c).find(x => x.id === how); if (!p) return "That slot isn't available."; gbSetUsed(c, how, gbSpent(c, how, p.max) + 1); }
  const ended = sp.co && c.conc && c.conc.spell !== name ? c.conc.spell : "";
  if (sp.co) c.conc = { spell: name, cls };
  return `Cast ${name} as ${cls}${how === "ritual" ? " as a ritual" : how === "cantrip" ? "" : how === "pact" ? " with a Pact Magic slot" : ` with a ${gbOrdinal(+how.split(":").pop())} slot`}.${ended ? ` Concentration on ${ended} ends.` : ""}`;
}

/* ---- rests (§11): normal rest rules for every pool ---- */
function gbRest(c, kind) {
  const pools = gbPools(c), { used, back } = GP.restRecovery(pools, gbUsed(c), kind), names = back.map(id => (pools.find(p => p.id === id) || {}).name).filter(Boolean);
  c.gestaltUsed = used;
  if (kind === "long") { c.hpCur = gbHpMax(c); c.hpTemp = ""; if (c.conc) { names.push(`Concentration on ${c.conc.spell} ended`); delete c.conc; } delete c.gestaltAfterShort; }
  else c.gestaltAfterShort = true;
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
  main.addEventListener("click", e => {
    const c = cur(); if (!c) return; let b;
    if (b = e.target.closest("[data-gbspend]")) { const p = gbPools(c).find(x => x.id === b.dataset.gbspend); if (p && gbSpent(c, p.id, p.max) < p.max) { gbSetUsed(c, p.id, gbSpent(c, p.id, p.max) + 1); done(c); } return; }
    if (b = e.target.closest("[data-gbregain]")) { const p = gbPools(c).find(x => x.id === b.dataset.gbregain); if (p && gbSpent(c, p.id, p.max) > 0) { gbSetUsed(c, p.id, gbSpent(c, p.id, p.max) - 1); done(c); } return; }
    if (e.target.closest("[data-gbconcend]")) { if (c.conc) { const s = c.conc.spell; delete c.conc; done(c, `Concentration on ${s} ended.`); } return; }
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
      const max = gbHpMax(c), before = gbHpCur(c), v = clamp(Math.trunc(+t.value || 0), 0, max); c.hpCur = v;
      const dmg = before - v; done(c, dmg > 0 && c.conc ? `Concentration save for ${c.conc.spell}: Constitution DC ${Math.min(30, Math.max(10, Math.floor(dmg / 2)))}.` : ""); return;
    }
    if (t.matches("[data-gbhptemp]")) { const v = Math.trunc(+t.value); c.hpTemp = t.value === "" || !(v > 0) ? "" : Math.min(9999, v); done(c); }
  });
  /* the spell window's Cast buttons */
  document.addEventListener("click", e => {
    const b = e.target.closest("#characterReference [data-gbcast]"); if (!b) return;
    const c = cur(), box = b.closest("[data-gbcastspell]"); if (!c || !box) return;
    const sel = box.querySelector(`[data-gbcastslot="${CSS.escape(b.dataset.gbcast)}"]`), msg = gbCast(c, box.dataset.gbcastspell, b.dataset.gbcast, sel ? sel.value : "");
    if (/^Cast /.test(msg)) { $("#characterReference").close(); done(c, msg); } else toast(msg);
  });
})();

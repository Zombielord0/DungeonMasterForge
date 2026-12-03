/* 07d9-gestalt-turn.js: a Gestalt character's turn (Gestalt Campaign Rules 2024, §§8–10; handoff Phase 8, part 2).
   Turn tracking is optional (Start, Next turn, End): while it's on, c.gestaltTurn holds one Action, one Bonus Action, one
   Reaction, one movement allowance, Action Surge's extra action (not for the Magic action) and the one-spell-slot-per-turn
   rule (GP.turnUse, GP.castTurnError). Rage (c.gestaltRage) forbids casting and ends Concentration; the Monk's Martial Arts
   needs no armor and no shield; Sneak Attack checks its conditions once a turn; Font of Magic turns standard slots, never
   Pact Magic slots, into Sorcery Points and back (c.gestaltCreated: created slots, gone at a Long Rest). */
const gbTurn = c => c.gestaltTurn && typeof c.gestaltTurn === "object" && !Array.isArray(c.gestaltTurn) ? { ...GP.newTurn(), round: 1, ...c.gestaltTurn } : null;
/* Rage (2024): not while wearing Heavy armor */
const gbHeavy = S => { const o = S.ac.options.find(x => x.key === S.ac.key); return S.ac.key === "armor" && !!o?.armor && armorKind(o.armor) === "heavy"; };
/* conditions and exhaustion (the fight window writes them too) */
const gbConds = c => c.conds && typeof c.conds === "object" && !Array.isArray(c.conds) ? Object.keys(c.conds).filter(k => c.conds[k] === true && CONDS.some(([x]) => x === k)) : [];
const gbExh = c => Number.isInteger(c.exh) ? Math.max(0, Math.min(6, c.exh)) : 0;
/* the Monk's Martial Arts (§10): no armor, no shield */
function gbMonkError(c, S = gestaltStats(c)) {
  if (gbTrackLevel(c, "Monk") < 1) return "";
  return S.ac.key === "armor" || S.ac.wearsArmor || S.ac.wearsShield || S.ac.parts.some(([l]) => /shield/i.test(l)) ? "Martial Arts needs no armor and no shield: you're wearing armor or holding a shield (§10)." : "";
}
function gestaltTurnHTML(c, S) {
  const T = gbTurn(c), speed = S.speed.value, pools = gbPools(c), left = id => { const p = pools.find(x => x.id === id); return p ? p.max - gbSpent(c, p.id, p.max) : 0; };
  const fighter = gbTrackLevel(c, "Fighter") >= 2, rogue = gbTrackLevel(c, "Rogue"), barb = gbTrackLevel(c, "Barbarian"), monk = gbTrackLevel(c, "Monk");
  const chip = (on, label, key) => `<span class="tag ${on ? "" : "gold"}" data-gbslot-state="${key}">${label}: ${on ? "used" : "ready"}</span>`;
  const btn = (attr, label, title = "") => `<button type="button" class="btn sm" ${attr}${title ? ` title="${esc(title)}"` : ""}>${esc(label)}</button>`;
  const rows = [];
  if (T) {
    const moveLeft = speed * (1 + T.dash) - T.moved, extraLeft = T.extra - T.extraUsed;
    rows.push(`<div class="chips" data-gbturnstate>${chip(T.action, "Action", "action")}${extraLeft ? `<span class="tag gold">Action Surge: ${extraLeft} extra action (not Magic)</span>` : ""}${chip(T.bonus, "Bonus Action", "bonus")}${chip(T.reaction, "Reaction", "reaction")}
      <span class="tag ${moveLeft > 0 ? "gold" : ""}" data-gbmoveleft>Movement: ${Math.max(0, moveLeft)} of ${speed * (1 + T.dash)} ft left</span>${chip(T.slot, "Spell slot this turn", "slot")}</div>`);
    /* 4.8: an Attack action can take one attack-replacing feature (Breath Weapon, War Magic, a Bladesinger or Valor cantrip) */
    const replacers = gbReplacers(gestaltView(c)).length, repLeft = (T.attacks || 0) - (T.replaced || 0);
    rows.push(`<div class="row gb-acts2">${btn(`data-gbturn="action"`, "Use Action", "Attack, Dash, Disengage, Dodge, Help, Hide, Ready, Search, Utilize")}${btn(`data-gbturn="attack"`, "Attack action", "The Attack action: counts for an attack-replacing feature (§4.2)")}${replacers ? btn(`data-gbturn="replace"`, `Replace an attack (${Math.max(0, repLeft)} left)`, "One per Attack action (§4.2)") : ""}${btn(`data-gbturn="dash"`, "Dash (Action)")}${btn(`data-gbturn="bonus"`, "Use Bonus Action")}${btn(`data-gbturn="reaction"`, "Use Reaction")}
      <label class="gb-mini">Move<input type="number" min="5" step="5" data-gbmove aria-label="Feet moved" placeholder="ft"></label>${btn("data-gbmovego", "Move")}</div>`);
  }
  const extras = [];
  if (fighter) extras.push(btn(`data-gbturn="surge"`, `Action Surge (${left("Fighter:surge")} left)`, "One extra action this turn; not for the Magic action"));
  if (rogue >= 2) extras.push(btn(`data-gbturn="cunning"`, "Cunning Action: Dash (Bonus Action)"));
  if (barb) extras.push(c.gestaltRage ? btn("data-gbrageend", "End Rage") : `<button type="button" class="btn sm" data-gbrage ${gbHeavy(S) ? `disabled title="Not while wearing Heavy armor"` : `title="Bonus Action; ends Concentration, and no spells while raging"`}>Rage (${left("Barbarian:rage")} left)</button>`);
  if (monk) { const e = gbMonkError(c, S); extras.push(`<button type="button" class="btn sm" data-gbturn="martial" ${e ? `disabled title="${esc(e)}"` : `title="After you take the Attack action with an Unarmed Strike or a Monk weapon"`}>Martial Arts: Unarmed Strike (Bonus Action)</button>`); }
  const notes = [];
  if (c.gestaltRage) notes.push(`<p class="hint enc" data-gbraging>Raging: no spells and no Concentration (§10).</p>`);
  const me = gbMonkError(c, S); if (me) notes.push(`<p class="hint enc" data-gbmonk>${esc(me)}</p>`);
  if (barb && !c.gestaltRage && gbHeavy(S)) notes.push(`<p class="hint enc" data-gbrageheavy>No Rage while wearing Heavy armor.</p>`);
  const conds = gbConds(c), exh = gbExh(c);
  notes.push(`<div class="gb-ctl" data-gbconds><b>Conditions:</b>${conds.length ? conds.map(k => `<span class="tag">${esc((CONDS.find(([x]) => x === k) || [k, k])[1])}<button type="button" class="icon-btn" data-gbcondrm="${esc(k)}" aria-label="Remove ${esc(k)}">✕</button></span>`).join("") : `<span class="muted">none</span>`}
    <select data-gbcondadd aria-label="Add a condition"><option value="">+ Condition</option>${CONDS.filter(([k]) => !conds.includes(k)).map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join("")}</select>
    <span class="gb-pool">Exhaustion <b>${exh}</b><button type="button" class="icon-btn" data-gbexh="-1" ${exh ? "" : "disabled"} aria-label="One less exhaustion level">−</button><button type="button" class="icon-btn" data-gbexh="1" ${exh < 6 ? "" : "disabled"} aria-label="One more exhaustion level">+</button></span></div>`);
  const sneak = rogue ? `<details class="gb-prep" data-gbsneak><summary class="btn sm">Sneak Attack (${GP.sneakAttackDice(rogue)}d6)</summary><div class="gb-ctl">
      <label class="check"><input type="checkbox" data-gbsa="finesseOrRanged"><span>Finesse or Ranged weapon</span></label><label class="check"><input type="checkbox" data-gbsa="advantage"><span>Advantage</span></label>
      <label class="check"><input type="checkbox" data-gbsa="allyAdjacent"><span>Another enemy of the target within 5 ft of it (not Incapacitated)</span></label><label class="check"><input type="checkbox" data-gbsa="disadvantage"><span>Disadvantage</span></label>
      <button type="button" class="btn sm primary" data-gbsneakroll>Roll Sneak Attack</button></div></details>` : "";
  return `<div class="sec" id="sec-gbturn"><div class="sec-h"><h3>Turn${T ? ` · round ${T.round}` : ""}</h3><span class="sp"></span>${T ? `${btn("data-gbturnnext", "Next turn")}${btn("data-gbturnend", "End")}` : btn("data-gbturnstart", "Start turn tracking")}</div>
    ${rows.join("")}${extras.length ? `<div class="row gb-acts2">${extras.join("")}</div>` : ""}${sneak}${notes.join("")}
    <p class="hint">${T ? "Your Reaction comes back at the start of your turn: press Next turn." : "Track turns in a fight to check actions and the one-spell-slot rule."} One Action, Bonus Action and Reaction for the character, whatever its classes; one movement allowance; Action Surge's extra action can't be the Magic action; one spell slot a turn, from any pool (§9).</p></div>`;
}

/* Font of Magic under Sorcery Points (§8): standard slots to points, points to slots; Pact Magic slots never convert */
function gbFontHTML(c) {
  const lv = gbTrackLevel(c, "Sorcerer"); if (lv < 2) return "";
  const pts = gbSorcPool(c); if (!pts) return "";
  const have = pts.max - gbSpent(c, pts.id, pts.max), R = gestaltResources(c), row = gbSlotRow(c, "Sorcerer", R);
  const slots = row ? row.slots.map((n, i) => [i + 1, n - gbSpent(c, `slot:${row.pool}:${i + 1}`, n)]).filter(([, left]) => left > 0) : [];
  const make = [1, 2, 3, 4, 5].filter(l => !GP.fontCreateError(l, lv, have));
  const made = Object.entries(gbCreated(c));
  return `<div class="gb-ctl" data-gbfont><b>Font of Magic</b>
    ${slots.length ? `<select data-gbfontslot aria-label="Slot to turn into Sorcery Points">${slots.map(([l, n]) => `<option value="${l}">${gbOrdinal(l)} slot → ${l} point${l > 1 ? "s" : ""} (${n} left)</option>`).join("")}</select><button type="button" class="btn sm" data-gbfontin>Turn into points</button>` : ""}
    ${make.length ? `<select data-gbfontmake aria-label="Slot to create">${make.map(l => `<option value="${l}">${gbOrdinal(l)} slot for ${GP.FONT_SLOT_COST[l][0]} points</option>`).join("")}</select><button type="button" class="btn sm" data-gbfontout>Create slot (Bonus Action)</button>` : ""}
    <small class="muted">Pact Magic slots can't become Sorcery Points (§8).${made.length ? ` Created: ${made.map(([l, n]) => `${gbOrdinal(+l)} ×${n}`).join(", ")}; they vanish at a Long Rest.` : ""}</small></div>`;
}

(function initGestaltTurn() {
  const main = $("#rosterMain");
  main.addEventListener("change", e => {
    const t = e.target; if (!t.matches("[data-gbcondadd]") || !t.value) return;
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c) || !CONDS.some(([k]) => k === t.value)) return;
    c.conds = { ...(c.conds || {}), [t.value]: true }; pcPersist(); renderRosterMain();
  });
  const cur = () => { const c = rosterCur(); return CharacterProgression.isGestalt(c) && c.gestaltBuild && !GP.gestaltRecordError(c) ? c : null; };
  const done = (c, msg) => { pcPersist(); renderRosterMain(); if (msg) toast(msg); };
  /* use part of the turn if turns are tracked; returns an error or "" */
  const take = (c, what) => { const T = gbTurn(c); if (!T) return ""; const r = GP.turnUse(T, what); if (r.error) return r.error; c.gestaltTurn = r.turn; return ""; };
  const spend = (c, id) => { const p = gbPools(c).find(x => x.id === id); if (!p || gbSpent(c, id, p.max) >= p.max) return false; gbSetUsed(c, id, gbSpent(c, id, p.max) + 1); return true; };
  main.addEventListener("click", e => {
    const c = cur(); if (!c) return; let b;
    if (e.target.closest("[data-gbturnstart]")) { c.gestaltTurn = GP.newTurn(); done(c, "Turn tracking on: round 1."); return; }
    if (e.target.closest("[data-gbturnnext]")) { c.gestaltTurn = GP.newTurn(gbTurn(c) || {}); done(c, `Round ${c.gestaltTurn.round}: Action, Bonus Action, Reaction and movement are back.`); return; }
    if (e.target.closest("[data-gbturnend]")) { delete c.gestaltTurn; done(c, "Turn tracking off."); return; }
    if (b = e.target.closest("[data-gbturn]")) {
      const k = b.dataset.gbturn;
      if (k === "surge") { if (gbTurn(c)?.surged) { toast("Action Surge only once on the same turn."); return; } if (!spend(c, "Fighter:surge")) { toast("No Action Surge left: it comes back on a Short or Long Rest."); return; } const err = take(c, "surge"); done(c, err || "Action Surge: one extra action this turn (not the Magic action)."); return; }
      if (k === "cunning") { const err = take(c, "bonus"); if (err) { toast(err); return; } take(c, "dash"); done(c, "Cunning Action: Dash as a Bonus Action."); return; }
      if (k === "martial") { const me = gbMonkError(c); if (me) { toast(me); return; } const err = take(c, "bonus"); if (err) { toast(err); return; } done(c, "Martial Arts: Unarmed Strike as a Bonus Action."); return; }
      if (k === "dash") { const err = take(c, "action"); if (err) { toast(err); return; } take(c, "dash"); done(c, "Dash: your speed again this turn."); return; }
      if (!gbTurn(c)) { toast("Start turn tracking first."); return; }
      const err = take(c, k); if (err) { toast(err); return; } done(c); return;
    }
    if (e.target.closest("[data-gbmovego]")) {
      const T = gbTurn(c), inp = $("[data-gbmove]", main), feet = Math.trunc(+(inp && inp.value) || 0); if (!T) return;
      const err = GP.moveError(T, feet, gestaltStats(c).speed.value); if (err) { toast(err); return; }
      c.gestaltTurn = { ...T, moved: T.moved + feet }; done(c); return;
    }
    if (b = e.target.closest("[data-gbcondrm]")) { const cs = { ...(c.conds || {}) }; delete cs[b.dataset.gbcondrm]; c.conds = cs; done(c); return; }
    if (b = e.target.closest("[data-gbexh]")) { c.exh = Math.max(0, Math.min(6, gbExh(c) + (+b.dataset.gbexh > 0 ? 1 : -1))); done(c, c.exh === 6 ? "Exhaustion 6: the character dies." : ""); return; }
    if (e.target.closest("[data-gbrage]")) {
      if (gbHeavy(gestaltStats(c))) { toast("No Rage while wearing Heavy armor."); return; }
      if (gbTurn(c)?.bonus) { toast("You've used your Bonus Action this turn."); return; }
      if (!spend(c, "Barbarian:rage")) { toast("No Rages left: one comes back on a Short Rest, all on a Long Rest."); return; }
      take(c, "bonus");
      const ended = c.conc ? c.conc.spell : ""; delete c.conc; delete c.concCheck; c.gestaltRage = true;
      done(c, `Raging.${ended ? ` Concentration on ${ended} ends (§10).` : ""} No spells while raging.`); return;
    }
    if (e.target.closest("[data-gbrageend]")) { delete c.gestaltRage; done(c, "Rage ended."); return; }
    if (e.target.closest("[data-gbsneakroll]")) {
      const box = e.target.closest("[data-gbsneak]"), o = Object.fromEntries([...box.querySelectorAll("[data-gbsa]")].map(x => [x.dataset.gbsa, x.checked]));
      const err = GP.sneakAttackError(o) || take(c, "sneak"); if (err) { toast(err); return; }
      const n = GP.sneakAttackDice(gbTrackLevel(c, "Rogue")), d = gbRoll(n, 6);
      done(c, `Sneak Attack: ${d.join(" + ")} = ${d.reduce((a, x) => a + x, 0)} (${n}d6), once this turn.`); return;
    }
    if (e.target.closest("[data-gbfontin]")) {
      const l = +($("[data-gbfontslot]", main) || {}).value, row = gbSlotRow(c, "Sorcerer"), pts = gbSorcPool(c);
      if (!row || !pts || !(l >= 1 && l <= 9) || !row.slots[l - 1]) return;
      if (!gbSpent(c, pts.id, pts.max)) { toast("Your Sorcery Points are full."); return; }
      const id = `slot:${row.pool}:${l}`; if (gbSpent(c, id, row.slots[l - 1]) >= row.slots[l - 1]) { toast("No slot of that level left."); return; }
      gbSetUsed(c, id, gbSpent(c, id, row.slots[l - 1]) + 1); gbSetUsed(c, pts.id, Math.max(0, gbSpent(c, pts.id, pts.max) - l));
      done(c, `Font of Magic: a ${gbOrdinal(l)} slot became ${l} Sorcery Point${l > 1 ? "s" : ""} (never above your maximum).`); return;
    }
    if (e.target.closest("[data-gbfontout]")) {
      const l = +($("[data-gbfontmake]", main) || {}).value, pts = gbSorcPool(c); if (!pts) return;
      const err = GP.fontCreateError(l, gbTrackLevel(c, "Sorcerer"), pts.max - gbSpent(c, pts.id, pts.max)) || take(c, "bonus"); if (err) { toast(err); return; }
      gbSetUsed(c, pts.id, gbSpent(c, pts.id, pts.max) + GP.FONT_SLOT_COST[l][0]); c.gestaltCreated = { ...gbCreated(c), [l]: (gbCreated(c)[l] || 0) + 1 };
      done(c, `Font of Magic: created a ${gbOrdinal(l)} slot; it vanishes at a Long Rest.`);
    }
  });
})();

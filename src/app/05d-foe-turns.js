/* 05d-foe-turns.js: each foe's turn in the fight window (C6.2, 2026-12-08).
   - Action, Bonus action and Reaction: marked when used; all three come back at the start of the foe's own turn.
   - Limited powers read from its stat block (bossResourceSeed: "(Recharge 5–6)", "(1/Day)", spellcasting "1/day each"),
     plus "(Recharge after a Short or Long Rest)". A used-up power is blocked until it recharges or the DM restores it.
     A spent Recharge power rolls a d6 at the start of the foe's turn, as the rules say.
   State lives on the foe record as m.econ = { used: {action, bonus, reaction}, spent: {power name: uses}, roll: {power name: last d6} },
   copied by the undo history (COMBAT_FIELDS). A boss's own powers stay in the Boss & Lair box. */
const FOE_ECON_SLOTS = [["action", "Action"], ["bonus", "Bonus action"], ["reaction", "Reaction"]];
function foeEconOK(m) { return !!m && !m.summoned?.companion && !allyStatic(m) && !m.fungal; }
function foeEcon(m) {
  const s = m.econ && typeof m.econ === "object" ? m.econ : (m.econ = {});
  s.used = s.used && typeof s.used === "object" ? s.used : {};
  s.spent = s.spent && typeof s.spent === "object" ? s.spent : {};
  s.roll = s.roll && typeof s.roll === "object" ? s.roll : {};
  return s;
}
function foeIsBoss(e, m) { return !!e?.bossKit?.config?.owner && e.bossKit.config.owner === m.id; }
function foePowers(c, e, m) {
  if (!foeEconOK(m) || foeIsBoss(e, m)) return [];
  const f = fightMonster(m, c); if (!f?.mon) return [];
  const ed = f.ed === "custom" ? normalizeSourceRules(c?.sourceRules)?.edition || "2024" : f.ed;
  const out = bossResourceSeed(f.mon, ed).powers.map(p => ({ name: p.name, max: p.max, recharge: p.recharge || 0, text: p.text }));
  for (const section of ["traits", "actions", "bonus", "reacts", "legend"]) for (const row of f.mon[section] || []) {
    if (!Array.isArray(row) || typeof row[0] !== "string") continue;
    const name = row[0].replace(/[*_]/g, "").trim();
    if (/\(Recharges? after a (?:Short or )?Long Rest\)$/i.test(name) && !out.some(p => p.name === name)) out.push({ name, max: 1, recharge: 0, rest: true, text: String(row[1] || "") });
  }
  return out;
}
function foePowerLeft(m, p) { return Math.max(0, p.max - (+foeEcon(m).spent[p.name] || 0)); }
/* spend one use; false when it's used up (blocked) */
function foePowerUse(c, e, m, name) {
  const p = foePowers(c, e, m).find(x => x.name === name); if (!p || foePowerLeft(m, p) <= 0) return false;
  const s = foeEcon(m); s.spent[name] = (+s.spent[name] || 0) + 1; delete s.roll[name]; return true;
}
function foePowerRestore(c, e, m, name) {
  const p = foePowers(c, e, m).find(x => x.name === name), s = foeEcon(m); if (!p || !(+s.spent[name] > 0)) return false;
  s.spent[name] = +s.spent[name] - 1; if (!s.spent[name]) delete s.spent[name]; return true;
}
function foeEconToggle(m, slot) {
  if (!FOE_ECON_SLOTS.some(([k]) => k === slot)) return false;
  const s = foeEcon(m); s.used[slot] = !s.used[slot]; if (!s.used[slot]) delete s.used[slot]; return true;
}
/* the start of a foe's own turn: its action, bonus action and reaction come back, and spent Recharge powers roll a d6 */
function foeTurnStart(c, e, m, roller = () => 1 + Math.floor(Math.random() * 6)) {
  if (!foeEconOK(m)) return [];
  const s = foeEcon(m), notes = []; s.used = {};
  for (const p of foePowers(c, e, m)) {
    if (!p.recharge || foePowerLeft(m, p) > 0) continue;
    const d = roller(); s.roll[p.name] = d;
    if (d >= p.recharge) { delete s.spent[p.name]; notes.push(`${m.name}'s ${p.name.replace(/\s*\(Recharge[^)]*\)$/i, "")} recharged (rolled ${d})`); }
    else notes.push(`${m.name}'s ${p.name.replace(/\s*\(Recharge[^)]*\)$/i, "")} didn't recharge (rolled ${d})`);
  }
  return notes;
}
function foeTurnHTML(c, e, w) {
  const m = w.m; if (!foeEconOK(m)) return "";
  const s = foeEcon(m), mine = e.turn === m.id;
  const chip = ([k, label]) => `<button type="button" class="btn sm${s.used[k] ? "" : " primary"}" data-fecon="${esc(k)}" aria-pressed="${s.used[k] ? "true" : "false"}">${esc(label)}: ${s.used[k] ? "used" : "ready"}</button>`;
  const powers = foePowers(c, e, m);
  const row = p => {
    const left = foePowerLeft(m, p), roll = s.roll[p.name];
    const how = p.recharge ? `recharges on ${p.recharge === 6 ? "a 6" : p.recharge + "–6"} at the start of its turn` : p.rest ? "back after a rest" : "per day";
    return `<li><b>${esc(p.name)}</b> · ${left}/${p.max} left (${esc(how)})${roll ? ` · last roll ${roll}` : ""}${left ? "" : ` <span class="tag">used up</span>`}
      <button type="button" class="btn sm" data-fpower="${esc(p.name)}" ${left ? "" : "disabled"}>Use</button><button type="button" class="btn sm" data-fpower-back="${esc(p.name)}" ${left < p.max ? "" : "disabled"}>Restore</button></li>`;
  };
  return `<div class="fight-add foe-turn"><h3>${mine ? "Its turn" : "Turn tracker"}</h3>
    <p>${FOE_ECON_SLOTS.map(chip).join(" ")}</p>
    <p class="hint">All three come back at the start of its turn. A reaction can be used on other creatures' turns.</p>
    ${powers.length ? `<h4>Limited powers</h4><ul class="foe-powers">${powers.map(row).join("")}</ul>` : ""}
    ${foeIsBoss(e, m) ? `<p class="hint">This is the boss: its powers are in the Boss & Lair box.</p>` : ""}</div>`;
}

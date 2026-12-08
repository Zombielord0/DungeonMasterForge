/* 13k-cast-undo.js: undo the last cast from the spell window (C8.3, 2026-12-08).
   castGo (13c) records which top-level fields of the character the cast changed (slot or use counters, concentration,
   temporary HP, active effects...). "↶ Undo cast" puts those fields back, but only while each still holds what the cast
   left there, so a later change is never thrown away. The roll log keeps its line. Damage already applied to other
   creatures stays: the fight window's own Undo handles that. One cast is remembered, for this page only. */
let CAST_UNDO = null;
const CAST_UNDO_SKIP = new Set(["rollLog"]);
function castUndoTake(c, beforeJSON, spell) {
  let before; try { before = JSON.parse(beforeJSON); } catch { return; }
  const changes = [];
  for (const k of new Set([...Object.keys(before), ...Object.keys(c)])) {
    if (CAST_UNDO_SKIP.has(k)) continue;
    const a = JSON.stringify(before[k]), b = JSON.stringify(c[k]);
    if (a !== b) changes.push({ k, before: a === undefined ? null : a, after: b === undefined ? null : b });
  }
  CAST_UNDO = changes.length ? { id: c.id, spell: String(spell || "the spell"), changes } : null;
}
function castUndoReady(c) {
  return !!(CAST_UNDO && c && CAST_UNDO.id === c.id && CAST_UNDO.changes.every(x => (JSON.stringify(c[x.k]) ?? null) === x.after));
}
function castUndo(c) {
  if (!castUndoReady(c)) { CAST_UNDO = null; return `${c?.name || "The character"} changed since that cast, so it can't be undone here.`; }
  const spell = CAST_UNDO.spell;
  for (const x of CAST_UNDO.changes) { if (x.before === null) delete c[x.k]; else c[x.k] = JSON.parse(x.before); }
  CAST_UNDO = null;
  rollLog(c, { label: `Undid ${spell}`, total: "↶", note: "cast undone" });
  pcPersist();
  return `${spell} undone: its slot or use and any concentration it started are back as they were. Damage already applied stays.`;
}
function castUndoHTML(c) {
  return castUndoReady(c) ? `<button class="btn sm" type="button" data-castundo title="Give back the slot or use and end any concentration this cast started">↶ Undo ${esc(CAST_UNDO.spell)}</button>` : "";
}
/* after a cast, the spell's result window gets the button too */
function castUndoOffer(c) {
  const box = $("#actModal.open #actBox");
  if (box && castUndoReady(c) && !box.querySelector("[data-castundo]")) box.insertAdjacentHTML("beforeend", `<p class="hint" style="margin:10px 0 0">${castUndoHTML(c)} Cast by mistake? This gives the slot or use back.</p>`);
}
document.addEventListener("click", e => {
  if (!e.target.closest || !e.target.closest("[data-castundo]")) return;
  const c = ACTX.c && CAST_UNDO && ACTX.c.id === CAST_UNDO.id ? ACTX.c : (CAST_UNDO && PCS.roster.find(x => x.id === CAST_UNDO.id));
  if (!c) return;
  const msg = castUndo(c);
  if ($("#actModal.open")) actClose(); else if (location.hash === "#roster") renderRosterMain();
  toast(msg);
});

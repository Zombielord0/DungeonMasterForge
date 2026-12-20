/* 07de-gestalt-notes.js: Personality & Backstory on a Gestalt sheet (2026-12-20, owner: "the Gestalt sheet should have all the
   same features as the regular one"). The same fields and names as the Standard sheet (c.trait, c.ideal, c.bond, c.flaw,
   c.hook, c.look, c.notes, c.hookDetail), so Convert to Gestalt keeps what was written. Text is shown with esc() and kept
   to a sensible length. Check: npm run test:sheet-qa. */
const GB_NOTE_LIMITS = { trait: 300, ideal: 300, bond: 300, flaw: 300, hook: 300, look: 1500, notes: 8000, story: 8000, questions: 2000, use: 4000 };
function gestaltNotesHTML(c) {
  const D = c.hookDetail && typeof c.hookDetail === "object" ? c.hookDetail : {};
  const f = (k, v) => `data-gbnote="${k}" value="${esc(v || "")}"`;
  return `<div class="sec" id="sec-notes" data-table-more="notes"><div class="sec-h"><h3>Personality &amp; Backstory</h3></div>
    <div class="rc-grid2">${[["trait", "Personality trait"], ["ideal", "Ideal"], ["bond", "Bond"], ["flaw", "Flaw"]].map(([k, l]) => `<label>${l}<input type="text" maxlength="${GB_NOTE_LIMITS[k]}" ${f(k, c[k])}></label>`).join("")}</div>
    <label class="lbl" style="margin-top:12px">Hook<input type="text" maxlength="${GB_NOTE_LIMITS.hook}" ${f("hook", c.hook)}></label>
    <label class="lbl" style="margin-top:12px">Backstory<textarea data-gbnote="story" maxlength="${GB_NOTE_LIMITS.story}" style="min-height:100px">${esc(D.story || "")}</textarea></label>
    <label class="lbl" style="margin-top:12px">Unanswered questions (one per line)<textarea data-gbnote="questions" maxlength="${GB_NOTE_LIMITS.questions}">${esc((Array.isArray(D.questions) ? D.questions : []).join("\n"))}</textarea></label>
    <label class="lbl" style="margin-top:12px">For the DM<textarea data-gbnote="use" maxlength="${GB_NOTE_LIMITS.use}">${esc(D.use || "")}</textarea></label>
    <label class="lbl" style="margin-top:12px">Appearance<textarea data-gbnote="look" maxlength="${GB_NOTE_LIMITS.look}" placeholder="Age, height, eyes, hair, distinguishing marks…">${esc(c.look || "")}</textarea></label>
    <label class="lbl" style="margin-top:12px">Notes<textarea data-gbnote="notes" maxlength="${GB_NOTE_LIMITS.notes}" placeholder="Allies, rivals, session notes…">${esc(c.notes || "")}</textarea></label>
  </div>`;
}
(function initGestaltNotes() {
  const main = $("#rosterMain");
  main.addEventListener("change", e => {
    const t = e.target, k = t.dataset && t.dataset.gbnote; if (!k) return;
    const c = rosterCur(); if (!c || !CharacterProgression.isGestalt(c)) return;
    const v = String(t.value).slice(0, GB_NOTE_LIMITS[k] || 0);
    if (k === "story" || k === "use" || k === "questions") {
      c.hookDetail = { story: "", questions: [], use: "", ...(c.hookDetail && typeof c.hookDetail === "object" ? c.hookDetail : {}) };
      c.hookDetail[k] = k === "questions" ? v.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 40) : v;
    } else c[k] = v;
    pcPersist();
  });
})();

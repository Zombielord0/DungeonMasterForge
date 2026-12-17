/* 10c1-caster-card.js: the monster builder's Spellcasting card (2026-12-17, owner's request for spellcaster NPCs).
   f.cast = { cls, lv, picks: { "0": [names], "1": [...] } } on a builder form. Pick a caster class and level: the card
   works out the slots, fills each spell level from the SRD class list (defaults), and lets the DM add or remove spells.
   Every change writes the stat block's Spellcasting trait (the entry marked cx), in the SRD's own wording, so the spells
   show in the fight window like any monster's. A copy of Mage or Priest starts from its own trait (scParse). */
const SC_CLASSES = { Bard: ["cha", "full"], Cleric: ["wis", "full"], Druid: ["wis", "full"], Sorcerer: ["cha", "full"], Wizard: ["int", "full"], Paladin: ["cha", "half"], Ranger: ["wis", "half"], Warlock: ["cha", "pact"] };
const SC_FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
const SC_HALF = [[], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];
/* slots by spell level for a class and level: { 1: n, 2: n, ... }; a Warlock's are all one level (pact) */
function scSlots(cls, lv) {
  const kind = SC_CLASSES[cls][1], out = {};
  if (kind === "pact") { const n = lv < 2 ? 1 : lv < 11 ? 2 : lv < 17 ? 3 : 4, top = Math.min(5, Math.ceil(lv / 2)); out[top] = n; return out; }
  const row = (kind === "full" ? SC_FULL : SC_HALF)[clamp(lv, 1, 20) - 1] || [];
  row.forEach((n, i) => { out[i + 1] = n; });
  return out;
}
const scTop = (cls, lv) => { const s = scSlots(cls, lv); return Math.max(0, ...Object.keys(s).map(Number)); };
/* the SRD spells of a class: [{ n, l }] sorted by level then name (2024 wording first, then 2014 names it lacks) */
const SC_CACHE = {};
function scList(cls) {
  if (SC_CACHE[cls]) return SC_CACHE[cls];
  const raw = dmData("spellData"), seen = new Map();
  for (const ed of ["2024", "2014"]) for (const s of raw[ed] || []) if (!s.src && !s.ref && (s.c || []).includes(cls) && !seen.has(s.n.toLowerCase())) seen.set(s.n.toLowerCase(), { n: s.n, l: s.l });
  return (SC_CACHE[cls] = [...seen.values()].sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)));
}
const scCount = (l, lv) => l === 0 ? 3 + (lv >= 4 ? 1 : 0) + (lv >= 10 ? 1 : 0) : l === 1 ? 4 : l <= 3 ? 3 : 2;
/* sensible starting spells: the Forge's suggestions for the class (GN_CAST), then the first of the class list */
function scDefaults(cls, lv) {
  const list = scList(cls), top = scTop(cls, lv), picks = {}, kind = SC_CLASSES[cls][1];
  const lo = kind === "pact" ? 1 : 0;
  for (let l = lo; l <= top; l++) {
    if (l === 0 && kind === "half") continue;
    const here = list.filter(s => s.l === l), want = Math.min(scCount(l, lv), here.length);
    const first = (typeof GN_CAST !== "undefined" && GN_CAST[cls] ? GN_CAST[cls][2] : []).filter(([sl]) => sl === l).map(([, n]) => here.find(s => s.n.toLowerCase() === n.toLowerCase())).filter(Boolean);
    const chosen = [...new Set([...first, ...here].map(s => s.n))].slice(0, want);
    if (chosen.length) picks[l] = chosen;
  }
  return picks;
}
const scOrd = n => n === 0 ? "Cantrips" : n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th") + " level";
function scWrite(f) {
  const C = f.cast; f.traits = (f.traits || []).filter(x => !x.cx && !(C && /^spellcasting$/i.test(String(x.n).trim()) && /spellcaster/i.test(x.t))); /* the card replaces a stat block's own Spellcasting trait, never doubles it */
  if (!C || !C.cls || !SC_CLASSES[C.cls]) return;
  const [ab, kind] = SC_CLASSES[C.cls], abi = ["str", "dex", "con", "int", "wis", "cha"].indexOf(ab), pb = bsPB(Math.max(0, +f.cr || 0));
  const m = mod(clamp(+f.scores[abi] || 10, 1, 30)), slots = scSlots(C.cls, C.lv), lines = [];
  const lvText = C.lv + (C.lv % 10 === 1 && C.lv !== 11 ? "st" : C.lv % 10 === 2 && C.lv !== 12 ? "nd" : C.lv % 10 === 3 && C.lv !== 13 ? "rd" : "th");
  Object.keys(C.picks).map(Number).sort((a, b) => a - b).forEach(l => {
    const names = (C.picks[l] || []).map(x => x.toLowerCase()); if (!names.length) return;
    lines.push(`* ${l === 0 ? "Cantrips (at will)" : kind === "pact" ? scOrd(l) : `${scOrd(l)} (${slots[l] || 0} slot${(slots[l] || 0) === 1 ? "" : "s"})`}: ${names.join(", ")}`);
  });
  const pact = kind === "pact" ? ` It has ${Object.values(slots)[0]} Pact Magic slot${Object.values(slots)[0] === 1 ? "" : "s"}, all of ${scOrd(+Object.keys(slots)[0]).replace(" level", "")} level, and regains them after a short or long rest.` : "";
  f.traits.unshift({ n: "Spellcasting", t: `It is a ${lvText}-level spellcaster. Its spellcasting ability is ${GN_AB[ab] || ab} (spell save DC ${8 + pb + m}, ${sgn(pb + m)} to hit with spell attacks). It has the following ${C.cls.toLowerCase()} spells prepared:${pact}\n\n${lines.join("\n")}`, cx: true });
}
/* read a Spellcasting trait written in the SRD's wording back into f.cast (null when it doesn't parse) */
function scParse(f) {
  const t = (f.traits || []).find(x => /^spellcasting$/i.test(String(x.n).trim()) && /spellcaster/i.test(x.t)); if (!t) return null;
  const lv = /(\d+)(?:st|nd|rd|th)-level spellcaster/i.exec(t.t), cls = /following (\w+) spells/i.exec(t.t); if (!lv || !cls) return null;
  const k = Object.keys(SC_CLASSES).find(c => c.toLowerCase() === cls[1].toLowerCase()); if (!k) return null;
  const list = scList(k), picks = {};
  for (const line of t.t.split("\n")) {
    const r = /^\*\s*(Cantrips|(\d+)(?:st|nd|rd|th) level)[^:]*:\s*(.+)$/i.exec(line.trim()); if (!r) continue;
    const l = /^cantrips/i.test(r[1]) ? 0 : +r[2];
    picks[l] = r[3].split(",").map(x => x.trim().toLowerCase()).filter(Boolean).map(x => (list.find(s => s.n.toLowerCase() === x) || { n: x.replace(/\b\w/g, c => c.toUpperCase()) }).n);
  }
  return { cls: k, lv: clamp(+lv[1], 1, 20), picks };
}
function scCardHTML(f) {
  const C = f.cast;
  const head = `<div class="sec-h"><h3>Spellcasting</h3></div>
    <label class="check"><input type="checkbox" data-sc="on" ${C ? "checked" : ""}><span>This creature casts spells from a class list</span></label>`;
  if (!C) return head + `<p class="hint" style="margin:4px 0 0">Pick a class and level: slots and spells for each spell level are filled in, then you can change any of them.</p>`;
  const opt = (v, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? "selected" : ""}>${esc(v)}</option>`;
  const slots = scSlots(C.cls, C.lv), list = scList(C.cls), top = scTop(C.cls, C.lv), kind = SC_CLASSES[C.cls][1];
  const levels = []; for (let l = kind === "half" ? 1 : kind === "pact" ? 1 : 0; l <= top; l++) levels.push(l);
  const groups = levels.map(l => {
    const have = C.picks[l] || [], more = list.filter(s => s.l === l && !have.includes(s.n));
    const title = l === 0 ? "Cantrips (at will)" : kind === "pact" ? scOrd(l) : `${scOrd(l)}: ${slots[l] || 0} slot${(slots[l] || 0) === 1 ? "" : "s"}`;
    return `<h4 class="gb-group">${esc(title)}</h4>
      <div class="cb-skills">${have.map(n => `<span class="chip on">${esc(n)}<button type="button" class="fight-x" data-scrm="${l}|${esc(n)}" aria-label="Remove ${esc(n)}">✕</button></span>`).join("") || '<span class="muted">None chosen</span>'}</div>
      <select data-scadd="${l}" aria-label="Add a ${esc(scOrd(l))} spell"><option value="">+ Add a ${l === 0 ? "cantrip" : scOrd(l) + " spell"}…</option>${more.map(s => `<option value="${esc(s.n)}">${esc(s.n)}</option>`).join("")}</select>`;
  }).join("");
  return head + `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:6px">
      <label class="lbl" style="margin:0;flex:1 1 140px">Class<select data-sc="cls">${Object.keys(SC_CLASSES).map(k => opt(k, C.cls)).join("")}</select></label>
      <label class="lbl" style="margin:0;flex:1 1 100px">Caster level<select data-sc="lv">${Array.from({ length: 20 }, (_, i) => opt(i + 1, C.lv)).join("")}</select></label></div>
    <div data-scpicks>${groups}</div>
    <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px"><button class="btn sm" type="button" data-scdefault>Reset to suggested spells</button></div>
    <p class="hint" style="margin:6px 0 0">The save DC and attack bonus come from this creature's ${esc(GN_AB[SC_CLASSES[C.cls][0]])} score and its CR. Your changes are written into its Spellcasting trait; press Reset to start the list again.</p>`;
}
function scRender() { const box = $("#mbCaster"); if (box && MB.f) box.innerHTML = scCardHTML(MB.f); }
function scAfter() { scWrite(MB.f); mbRenderList("traits"); scRender(); mbPreview(); }
(function scWire() {
  const box = document.getElementById("mbCaster"); if (!box) return;
  box.addEventListener("change", e => {
    const t = e.target, f = MB.f; if (!f) return;
    if (t.dataset.sc === "on") {
      if (!t.checked) { delete f.cast; scAfter(); return; }
      f.cast = scParse(f) || (() => { const cls = "Wizard", lv = Math.max(1, Math.min(20, Math.round(f.cr) || 5)); return { cls, lv, picks: scDefaults(cls, lv) }; })();
      scAfter(); return;
    }
    const C = f.cast; if (!C) return;
    if (t.dataset.sc === "cls") { C.cls = t.value; C.picks = scDefaults(C.cls, C.lv); scAfter(); return; }
    if (t.dataset.sc === "lv") { C.lv = clamp(+t.value || 1, 1, 20); C.picks = scDefaults(C.cls, C.lv); scAfter(); return; }
    if (t.dataset.scadd !== undefined && t.value) { const l = +t.dataset.scadd; C.picks[l] = [...(C.picks[l] || []), t.value]; scAfter(); }
  });
  box.addEventListener("click", e => {
    const f = MB.f; if (!f?.cast) return;
    const rm = e.target.closest("[data-scrm]");
    if (rm) { const v = rm.dataset.scrm, i = v.indexOf("|"), l = v.slice(0, i), n = v.slice(i + 1); f.cast.picks[+l] = (f.cast.picks[+l] || []).filter(x => x !== n); scAfter(); return; }
    if (e.target.closest("[data-scdefault]")) { f.cast.picks = scDefaults(f.cast.cls, f.cast.lv); scAfter(); }
  });
})();

/* 07d5-gestalt-spells.js: a Gestalt character's spellcasting (Gestalt Campaign Rules 2024, §§7–8, 16).
   Slot pools come from GP.gestaltSpellSlots (one better pool, or one per class under Heroic; Pact Magic separate).
   Each class keeps its own spell list, cantrips, prepared spells, casting ability, save DC and attack, and its own
   highest spell level. Prepared spells are c.prepared entries tagged with the class that prepared them:
   { n, ed: "2024", l, cls }. A spell prepared by both classes is cast as one class or the other (§7.3). */
const gbOrdinal = l => l === 0 ? "Cantrip" : ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"][l] + " level";

/* the spellcasting classes, each with its own numbers */
function gestaltCasting(c) {
  const S = gestaltStats(c), prof = S.prof, m = S.mods;
  const classes = gbTracks(c).map(t => {
    const sub = gbSubclassName(t.subclassId), kind = GP.casterKind(t.classId, sub);
    if (!kind || (kind === "third" && t.level < 3)) return null;
    const cast = castOf(t.classId, sub, "2024"), ab = cast[1], third = kind === "third" ? subCaster(t.classId, sub, "2024") : null;
    const allow = third ? { n: THIRD_KNOWN[t.level - 1] || 0, cantrips: third.cantrips + (t.level >= 10 ? 1 : 0) - (third.fixedCantrip ? 1 : 0) }
      : revisedSpellAllowance(t.classId, t.level) || { n: 0, cantrips: 0 };
    return { cls: t.classId, sub, level: t.level, kind, ab, list: third ? third.list : clsSpellList(t.classId), fixed: third?.fixedCantrip || "",
      cantrips: allow.cantrips, prepared: allow.n, maxLevel: GP.classSpellLevel(kind, t.level), dc: 8 + prof + m[ab], atk: prof + m[ab] };
  }).filter(Boolean);
  const slots = GP.gestaltSpellSlots(c.gestaltVariant, gbTracks(c).map(t => ({ classId: t.classId, subclass: gbSubclassName(t.subclassId), level: t.level })));
  return { classes, slots };
}
const gbPrepared = (c, cls) => (c.prepared || []).filter(p => p && p.cls === cls && p.ed === "2024");
/* spells a class may prepare: its own list, cantrips if it has them, up to its own highest spell level (§7.2) */
function gbSpellPool(k) {
  spLoad();
  return (SP.data["2024"] || []).filter(s => !s.pend && !s.referenceOnly && !s.shadow && (s.c || []).includes(k.list) && (s.l === 0 ? k.cantrips > 0 : s.l <= k.maxLevel));
}
function gbSpellResults(c, k, q, lv) {
  const have = new Set(gbPrepared(c, k.cls).map(p => p.n)), words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = gbSpellPool(k).filter(s => !have.has(s.n) && (lv === "" || s.l === +lv) && words.every(w => s.n.toLowerCase().includes(w))).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).slice(0, 40);
  return list.length ? list.map(s => `<button type="button" class="btn sm" data-gbspelladd="${esc(k.cls + "|" + s.n)}">${esc(s.n)} <small class="muted">${esc(gbOrdinal(s.l))}${s.co ? " · C" : ""}${s.ri ? " · R" : ""}</small></button>`).join("")
    : `<p class="muted" style="margin:4px 0">No matching ${esc(k.cls)} spells.</p>`;
}

function gestaltSpellsHTML(c) {
  const { classes, slots } = gestaltCasting(c);
  if (!classes.length && !slots.pact) return "";
  const lvText = s => s.map((n, i) => `${gbOrdinal(i + 1).replace(" level", "")} ${n}`).join(" · ");
  const pools = slots.standard.map(p => `<p data-gbslots="${esc(p.classes.join("|"))}"><b>Spell slots${slots.standard.length > 1 ? ` (${esc(p.classes.join(" / "))})` : ""}:</b> ${lvText(p.slots)}
    <small class="muted">· ${slots.standard.length > 1 ? "a separate pool for this class (Heroic, §16)" : p.classes.length > 1 ? "the same progression from both classes" : `${esc(p.classes[0])}'s progression, the better one (§7.1)`}</small></p>`).join("");
  const pact = slots.pact ? `<p data-gbpact><b>Pact Magic:</b> ${slots.pact.n} slot${slots.pact.n > 1 ? "s" : ""} of ${esc(gbOrdinal(slots.pact.level))} <small class="muted">· a separate pool, regained on a Short or Long Rest${slots.pact.halved ? "; halved, rounding up, alongside Spellcasting (Restrained, §16)" : ""}</small></p>` : "";
  const blocks = classes.map(k => {
    const P = gbPrepared(c, k.cls), can = P.filter(p => p.l === 0), lev = P.filter(p => p.l > 0);
    const other = new Set((c.prepared || []).filter(p => p && p.cls && p.cls !== k.cls).map(p => p.n));
    const chip = p => { const s = spellOf("2024", p.n) || {}; return `<span class="prep-chip"><span class="prep-b">${esc(p.n)}${s.co ? `<span class="prep-mk" title="Concentration">C</span>` : ""}${s.ri ? `<span class="prep-mk" title="Ritual">R</span>` : ""}${other.has(p.n) ? ` <small class="muted" title="Also prepared by your other class: choose which class casts it (§7.3)">· as ${esc(k.cls)}</small>` : ""}</span><button type="button" class="icon-btn" data-gbspellrm="${esc(k.cls + "|" + p.n)}" aria-label="Remove ${esc(p.n)}">✕</button></span>`; };
    return `<div class="gb-caster" data-gbcaster="${esc(k.cls)}"><h4 class="gb-group">${esc(k.cls)}${k.kind === "third" ? ` · ${esc(k.sub)}` : ""}: ${esc(AB_FULL[k.ab])}</h4>
      <div class="chips"><span class="tag gold">Save DC ${k.dc}</span><span class="tag gold">Spell attack ${sgn(k.atk)}</span><span class="tag">Up to ${esc(gbOrdinal(k.maxLevel))}</span>
        ${k.cantrips ? `<span class="tag ${can.length > k.cantrips ? "over" : ""}" data-gbcount="cantrips">Cantrips ${can.length} / ${k.cantrips}</span>` : ""}<span class="tag ${lev.length > k.prepared ? "over" : ""}" data-gbcount="prepared">Prepared ${lev.length} / ${k.prepared}</span></div>
      ${k.fixed ? `<p class="hint">${esc(k.fixed)} is always known, besides the cantrips above.</p>` : ""}
      ${P.length ? `<div class="prep-row" style="margin-top:6px">${[...can, ...lev.sort((a, b) => a.l - b.l || a.n.localeCompare(b.n))].map(chip).join("")}</div>` : `<p class="muted" style="margin:6px 0">No ${esc(k.cls)} spells prepared yet.</p>`}
      <details class="gb-prep"><summary class="btn sm">Prepare ${esc(k.cls)} spells</summary>
        <div class="row" style="flex-wrap:wrap;margin-top:6px"><input type="search" data-gbspellq="${esc(k.cls)}" placeholder="Search ${esc(k.list)} spells" aria-label="Search ${esc(k.cls)} spells" style="flex:2 1 180px">
          <select data-gbspelllv="${esc(k.cls)}" aria-label="Spell level" style="flex:1 1 110px"><option value="">All levels</option>${k.cantrips ? `<option value="0">Cantrips</option>` : ""}${Array.from({ length: k.maxLevel }, (_, i) => `<option value="${i + 1}">${gbOrdinal(i + 1)}</option>`).join("")}</select></div>
        <div class="prep-res" data-gbspellres="${esc(k.cls)}">${gbSpellResults(c, k, "", "")}</div></details></div>`;
  }).join("");
  return `<div class="sec"><div class="sec-h"><h3>Spellcasting</h3></div>${pools}${pact}${blocks}
    <ul class="plain">
      <li class="gb-note">Each class prepares from its own list, up to its own highest spell level, with its own ability, save DC and attack. A spell prepared by both classes is cast as one or the other: choose before resolving it (§§7.2–7.3).</li>
      <li class="gb-note">One Concentration effect at a time. Use the focus and components of the class casting the spell: a Holy Symbol isn't an Arcane Focus (§7.4).</li>
      ${slots.pact ? `<li class="gb-note">Either pool may cast eligible prepared spells from either class. Pact slots can't become Sorcery Points or standard slots; Mystic Arcanum stays separate (§8).</li>` : ""}
      ${slots.standard.length ? `<li class="gb-note">Recovery features restore slots in the shared pool, never above its maximum unless a feature says it creates extra slots (§7.4).</li>` : ""}
    </ul></div>`;
}

(function initGestaltSpells() {
  const main = $("#rosterMain");
  const caster = (c, cls) => gestaltCasting(c).classes.find(k => k.cls === cls);
  const refreshResults = (c, cls) => {
    const k = caster(c, cls), box = $(`[data-gbspellres="${CSS.escape(cls)}"]`, main); if (!k || !box) return;
    box.innerHTML = gbSpellResults(c, k, $(`[data-gbspellq="${CSS.escape(cls)}"]`, main)?.value || "", $(`[data-gbspelllv="${CSS.escape(cls)}"]`, main)?.value || "");
  };
  main.addEventListener("input", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    if (t.dataset.gbspellq !== undefined) refreshResults(c, t.dataset.gbspellq);
  });
  main.addEventListener("change", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    if (t.dataset.gbspelllv !== undefined) refreshResults(c, t.dataset.gbspelllv);
  });
  main.addEventListener("click", e => {
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    const add = e.target.closest("[data-gbspelladd]"), rm = e.target.closest("[data-gbspellrm]");
    if (add) {
      const [cls, ...rest] = add.dataset.gbspelladd.split("|"), name = rest.join("|"), k = caster(c, cls);
      const s = k && gbSpellPool(k).find(x => x.n === name); if (!s) return;
      const P = gbPrepared(c, cls), full = s.l === 0 ? P.filter(p => p.l === 0).length >= k.cantrips : P.filter(p => p.l > 0).length >= k.prepared;
      if (full) { toast(`That's all your ${cls} ${s.l === 0 ? "cantrips" : "prepared spells"}; remove one first`); return; }
      if (P.some(p => p.n === name)) return;
      c.prepared = [...(c.prepared || []), { n: name, ed: "2024", l: s.l, cls }];
      pcPersist(); renderRosterMain();
      const det = $(`[data-gbcaster="${CSS.escape(cls)}"] details.gb-prep`, main); if (det) det.open = true;
      return;
    }
    if (rm) {
      const [cls, ...rest] = rm.dataset.gbspellrm.split("|"), name = rest.join("|");
      c.prepared = (c.prepared || []).filter(p => !(p && p.cls === cls && p.n === name));
      pcPersist(); renderRosterMain();
    }
  });
})();

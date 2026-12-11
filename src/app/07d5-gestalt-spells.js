/* 07d5-gestalt-spells.js: a Gestalt character's spellcasting (Gestalt Campaign Rules 2024, §§7–8, 16).
   Slot pools come from GP.gestaltSpellSlots (one better pool, or one per class under Heroic; Pact Magic separate).
   Each class keeps its own spell list, cantrips, prepared spells, casting ability, save DC and attack, and its own
   highest spell level. Prepared spells are c.prepared entries tagged with the class that prepared them:
   { n, ed: "2024", l, cls }. A spell prepared by both classes is cast as one class or the other (§7.3). */
/* the 2024 Artificer's prepared spells and cantrips (the Standard sheet's table, spellLimits) */
const GB_ARTIFICER_SPELLS = lv => ({ n: [0, 2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15][lv] || 0, cantrips: 2 + (lv >= 10 ? 1 : 0) + (lv >= 14 ? 1 : 0) });
const gbOrdinal = l => l === 0 ? "Cantrip" : ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"][l] + " level";

/* the spellcasting classes, each with its own numbers */
function gestaltCasting(c) {
  gbRegisterDefs(c);
  const S = gestaltStats(c), prof = S.prof, m = S.mods;
  const classes = gbTracks(c).map(t => {
    const sub = gbSubclassName(t.subclassId), kind = GP.casterKind(t.classId, sub);
    if (!kind || (kind === "third" && t.level < 3)) return null;
    const cast = castOf(t.classId, sub, "2024"), ab = cast[1], third = kind === "third" ? subCaster(t.classId, sub, "2024") : null;
    const allow = third ? { n: THIRD_KNOWN[t.level - 1] || 0, cantrips: third.cantrips + (t.level >= 10 ? 1 : 0) - (third.fixedCantrip ? 1 : 0) }
      : t.classId === "Artificer" ? GB_ARTIFICER_SPELLS(t.level) : revisedSpellAllowance(t.classId, t.level) || { n: 0, cantrips: 0 };
    return { cls: t.classId, sub, level: t.level, kind, ab, list: third ? third.list : clsSpellList(t.classId), fixed: third?.fixedCantrip || "",
      cantrips: allow.cantrips, prepared: allow.n, maxLevel: GP.classSpellLevel(kind, t.level), dc: 8 + prof + m[ab], atk: prof + m[ab] };
  }).filter(Boolean);
  const slots = GP.gestaltSpellSlots(c.gestaltVariant, gbTracks(c).map(t => ({ track: t.id, classId: t.classId, subclass: gbSubclassName(t.subclassId), level: t.level })));
  return { classes, slots };
}
const gbPrepared = (c, cls) => (c.prepared || []).filter(p => p && p.cls === cls && p.ed === "2024");
/* spells a class may prepare: its own list, cantrips if it has them, up to its own highest spell level (§7.2).
   With the character given, a Wizard prepares levelled spells from its spellbook, and an always-known cantrip
   (Arcane Trickster's Mage Hand) isn't one of the counted picks. */
function gbSpellPool(k, c) {
  spLoad();
  const book = c && k.cls === "Wizard" ? new Set(gbBook(c).map(s => s.n)) : null;
  return (SP.data["2024"] || []).filter(s => !s.pend && !s.referenceOnly && !s.shadow && (s.c || []).includes(k.list) && (s.l === 0 ? k.cantrips > 0 && s.n !== k.fixed : s.l <= k.maxLevel && (!book || book.has(s.n))));
}
function gbSpellResults(c, k, q, lv) {
  const have = new Set(gbPrepared(c, k.cls).map(p => p.n)), words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = gbSpellPool(k, c).filter(s => !have.has(s.n) && (lv === "" || s.l === +lv) && words.every(w => s.n.toLowerCase().includes(w))).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).slice(0, 40);
  /* a Wizard with an empty spellbook can only take cantrips: say so instead of "no matching spells" */
  if (!list.length && k.cls === "Wizard" && !gbBook(c).length && lv !== "0") return `<p class="muted" style="margin:4px 0">Add spells to your spellbook first (below): your Wizard prepares levelled spells from it.</p>`;
  return list.length ? list.map(s => `<div class="prep-row prep-spell-result"><div class="prep-spell-label">${prepSpellInfoButton(s)}
    <span class="muted prep-spell-meta">${esc(gbOrdinal(s.l))}${s.src?` · ${esc(dmBook(s.src).short||s.src)}`:""}${s.co ? " · Concentration" : ""}${s.ri ? " · Ritual" : ""}</span></div>
    <button type="button" class="btn sm primary" data-gbspelladd="${esc(k.cls + "|" + s.n)}" aria-label="Prepare ${esc(s.n)} as ${esc(k.cls)}">+ Prepare</button></div>`).join("")
    : `<p class="muted" style="margin:4px 0">No matching ${esc(k.cls)} spells.</p>`;
}

function gestaltSpellsHTML(c) {
  const { classes, slots } = gestaltCasting(c), granted = gbGrantedSpells(c);
  if (!classes.length && !slots.pact && !granted.length) return "";
  const lvText = s => s.map((n, i) => `${gbOrdinal(i + 1).replace(" level", "")} ${n}`).join(" · ");
  const pools = slots.standard.map(p => `<p data-gbslots="${esc(p.classes.join("|"))}"><b>Spell slots${slots.standard.length > 1 ? ` (${esc(p.classes.join(" / "))})` : ""}:</b> ${lvText(p.slots)}
    <small class="muted">· ${slots.standard.length > 1 ? "a separate pool for this class (Heroic, §16)" : p.classes.length > 1 ? "the same progression from both classes" : `${esc(p.classes[0])}'s progression, the better one (§7.1)`}</small></p>`).join("");
  const pact = slots.pact ? `<p data-gbpact><b>Pact Magic:</b> ${slots.pact.n} slot${slots.pact.n > 1 ? "s" : ""} of ${esc(gbOrdinal(slots.pact.level))} <small class="muted">· a separate pool, regained on a Short or Long Rest${slots.pact.halved ? "; halved, rounding up, alongside Spellcasting (Restrained, §16)" : ""}</small></p>` : "";
  const blocks = classes.map(k => {
    const P = gbPrepared(c, k.cls), can = P.filter(p => p.l === 0), lev = P.filter(p => p.l > 0);
    const other = new Set((c.prepared || []).filter(p => p && p.cls && p.cls !== k.cls).map(p => p.n));
    const chip = p => { const s = spellOf("2024", p.n) || {}; return `<span class="prep-chip"><button type="button" class="prep-b" data-gbspellref="${esc(p.n)}" title="Open ${esc(p.n)}">${esc(p.n)}${s.co ? `<span class="prep-mk" title="Concentration">C</span>` : ""}${s.ri ? `<span class="prep-mk" title="Ritual">R</span>` : ""}${other.has(p.n) ? ` <small class="muted" title="Also prepared by your other class: choose which class casts it (§7.3)">· as ${esc(k.cls)}</small>` : ""}</button><button type="button" class="icon-btn" data-gbspellrm="${esc(k.cls + "|" + p.n)}" aria-label="Remove ${esc(p.n)}">✕</button></span>`; };
    return `<div class="gb-caster" data-gbcaster="${esc(k.cls)}"><h4 class="gb-group">${esc(k.cls)}${k.kind === "third" ? ` · ${esc(k.sub)}` : ""}: ${esc(AB_FULL[k.ab])}</h4>
      <div class="chips"><span class="tag gold">Save DC ${k.dc}</span><span class="tag gold">Spell attack ${sgn(k.atk)}</span><span class="tag">Up to ${esc(gbOrdinal(k.maxLevel))}</span>
        ${k.cantrips ? `<span class="tag ${can.length > k.cantrips ? "over" : ""}" data-gbcount="cantrips">Cantrips ${can.length} / ${k.cantrips}</span>` : ""}<span class="tag ${lev.length > k.prepared ? "over" : ""}" data-gbcount="prepared">Prepared ${lev.length} / ${k.prepared}</span></div>
      ${k.fixed ? `<p class="hint">${esc(k.fixed)} is always known, besides the cantrips above.</p>` : ""}
      ${P.length ? `<div class="prep-row" style="margin-top:6px">${[...can, ...lev.sort((a, b) => a.l - b.l || a.n.localeCompare(b.n))].map(chip).join("")}</div>` : `<p class="muted" style="margin:6px 0">No ${esc(k.cls)} spells prepared yet.</p>`}
      <details class="gb-prep"><summary class="btn sm">Prepare ${esc(k.cls)} spells</summary>
        <div class="row" style="flex-wrap:wrap;margin-top:6px"><input type="search" data-gbspellq="${esc(k.cls)}" placeholder="Search ${esc(k.list)} spells" aria-label="Search ${esc(k.cls)} spells" style="flex:2 1 180px">
          <select data-gbspelllv="${esc(k.cls)}" aria-label="Spell level" style="flex:1 1 110px"><option value="">All levels</option>${k.cantrips ? `<option value="0">Cantrips</option>` : ""}${Array.from({ length: k.maxLevel }, (_, i) => `<option value="${i + 1}">${gbOrdinal(i + 1)}</option>`).join("")}</select></div>
        <p class="hint prep-info-hint">Select a spell name to read its details, or use Prepare to add it.</p>
        <div class="prep-res" data-gbspellres="${esc(k.cls)}">${gbSpellResults(c, k, "", "")}</div></details>
      ${gestaltSpellExtrasHTML(c, k, granted)}</div>`;
  }).join("");
  return `<div class="sec" id="sec-spells"><div class="sec-h"><h3>Spellcasting</h3></div>${pools}${pact}${blocks}${gestaltOtherGrantsHTML(granted)}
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
      const s = k && gbSpellPool(k, c).find(x => x.n === name); if (!s) return;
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

/* ---- part 2: granted spells, the Wizard's spellbook, rituals, focuses, recovery, Metamagic, Mystic Arcanum ---- */
/* Granted spells through the Standard grant tables (syncGrantedSpells), run on two stand-ins so each grant sees the
   right level: both classes at their track levels for class and subclass grants, and the one character level for
   species and feat grants. Neither stand-in is saved. Returns granted entries with their sources. */
function gbGrantedSpells(c) {
  const v = gestaltView(c), [A, ...rest] = gbTracks(c), sub = t => gbSubclassName(t.subclassId) || null;
  const base = { ed: "2024", race: c.race, sub: c.sub, bg: c.bg, choices: c.choices || {}, mods: v.mods, scores: v.scores, prof: v.prof,
    feats: v.feats, traits: v.traits, bonusFeats: v.bonusFeats, asiPicks: {}, spell: {} };
  const classes = { ...base, cls: A.classId, level: A.level, subclass: sub(A), multi: rest.map(B => ({ cls: B.classId, lv: B.level, subclass: sub(B) })), prepared: [] };
  const character = { ...base, cls: A.classId, level: c.characterLevel, subclass: null, multi: [], prepared: [] };
  try { syncGrantedSpells(classes); syncGrantedSpells(character); } catch (e) { console.warn("Gestalt granted spells:", e); return []; }
  const keep = (list, ok) => list.filter(p => p.bookGrant).map(p => ({ ...p, sources: p.sources.filter(ok) })).filter(p => p.sources.length);
  const isClass = s => s.kind === "class" || s.kind === "subclass";
  return [...keep(classes.prepared, isClass), ...keep(character.prepared, s => !isClass(s))];
}
/* Spellcasting focus by class (2024); a feature's spells use the focus of the class supplying them (§7.4) */
const GB_FOCUS = { Artificer: "Thieves' Tools or Artisan's Tools", Bard: "a Musical Instrument", Cleric: "a Holy Symbol", Druid: "a Druidic Focus", Paladin: "a Holy Symbol", Ranger: "a Druidic Focus",
  Sorcerer: "an Arcane Focus", Warlock: "an Arcane Focus", Wizard: "an Arcane Focus or your spellbook", Fighter: "an Arcane Focus", Rogue: "an Arcane Focus" };
/* Slot and point recovery features, by the feature row's name; they restore the shared pool up to its maximum (§7.4) */
const GB_RECOVERY = {
  "Arcane Recovery": "Once per Long Rest, after a Short Rest: recover expended spell slots of combined level up to half your Wizard level (rounded up), none of 6th level or higher. Restores the shared pool, never above its maximum.",
  "Magical Cunning": "Once per Long Rest, a 1-minute rite: recover expended Pact Magic slots, up to half your maximum (rounded up). Pact slots only.",
  "Natural Recovery": "Once per Long Rest, after a Short Rest: recover expended spell slots of combined level up to half your Druid level (rounded up), none of 6th level or higher. Restores the shared pool, never above its maximum.",
  "Font of Magic": "Spend Sorcery Points to create spell slots, which vanish at a Long Rest: a feature that explicitly creates slots, so these may go above the pool's maximum. Pact slots can't be turned into Sorcery Points (§8).",
  "Sorcerous Restoration": "Once per Long Rest, after a Short Rest: regain Sorcery Points up to half your Sorcerer level. Points, not slots.",
};
/* the Wizard's spellbook: 6 spells at level 1, 2 more each Wizard level (copying more is up to the DM) */
const gbBookMinimum = level => 6 + 2 * (level - 1);
const gbBook = c => Array.isArray(c.spellbook) ? c.spellbook.filter(s => s && typeof s.n === "string") : [];
function gestaltSpellExtrasHTML(c, k, granted) {
  const mine = granted.filter(p => p.sources.some(s => s.cls === k.cls));
  const grantLi = p => `<li><button type="button" class="btn sm gb-grant-ref" data-gbspellref="${esc(p.n)}"><b>${esc(p.n)}</b></button> <small class="muted">${esc(gbOrdinal(p.l))}</small> ${preparedGrantBadge({ ...p, sources: p.sources.filter(s => s.cls === k.cls) })}</li>`;
  const rows = [];
  if (mine.length) rows.push(`<div data-gbgranted="${esc(k.cls)}"><b>Always prepared and granted</b> <small class="muted">· don't count against your ${esc(k.cls)} limits</small><ul class="plain">${mine.sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).map(grantLi).join("")}</ul></div>`);
  if (k.cls === "Wizard") {
    const book = gbBook(c), need = gbBookMinimum(k.level), rituals = book.filter(s => spellOf("2024", s.n)?.ri);
    const notInBook = gbPrepared(c, "Wizard").filter(p => p.l > 0 && !book.some(s => s.n === p.n));
    rows.push(`<div data-gbbook><b>Spellbook:</b> <span class="tag ${book.length < need ? "" : "gold"}">${book.length} spell${book.length === 1 ? "" : "s"}</span> <small class="muted">· at least ${need} by Wizard ${k.level}: 6, and 2 more each level. Your Wizard prepares from it.</small>
      ${book.length ? `<div class="prep-row" style="margin-top:6px">${book.slice().sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).map(s => `<span class="prep-chip"><span class="prep-b">${esc(s.n)} <small class="muted">${esc(gbOrdinal(s.l).replace(" level", ""))}</small></span><button type="button" class="icon-btn" data-gbbookrm="${esc(s.n)}" aria-label="Remove ${esc(s.n)} from your spellbook">✕</button></span>`).join("")}</div>` : ""}
      ${rituals.length ? `<p class="hint">Ritual Adept: cast ${esc(rituals.map(s => s.n).join(", "))} as rituals from your spellbook without preparing them.</p>` : ""}
      ${notInBook.length ? `<p class="hint enc">Not in your spellbook: ${esc(notInBook.map(p => p.n).join(", "))}. Add them, or prepare others.</p>` : ""}
      ${gbSpellMasteryHTML(c, book)}
      <details class="gb-prep"><summary class="btn sm">Add to spellbook</summary><div class="row" style="margin-top:6px"><input type="search" data-gbbookq placeholder="Search Wizard spells" aria-label="Search Wizard spells for your spellbook"></div><div class="prep-res" data-gbbookres>${gbBookResults(c, k, "")}</div></details></div>`);
  }
  const rec = gestaltFeatureRows(c).filter(f => f.mc === k.cls && Object.hasOwn(GB_RECOVERY, f.f));
  rec.forEach(f => rows.push(`<p class="hint" data-gbrecovery="${esc(f.f)}"><b>${esc(f.f)}:</b> ${esc(GB_RECOVERY[f.f])}</p>`));
  if (k.cls === "Sorcerer" && gestaltFeatureRows(c).some(f => f.f === "Metamagic")) {
    const others = gestaltCasting(c).classes.filter(x => x.cls !== "Sorcerer").map(x => x.cls);
    if (others.length) rows.push(`<p class="hint" data-gbmetamagic><b>Metamagic:</b> eligible Metamagic options can change your ${esc(others.join(" and "))} spells too (§10).</p>`);
  }
  rows.push(`<p class="hint">Focus: ${esc(GB_FOCUS[k.cls] || "the class's focus")}. Rituals: a prepared spell with the Ritual tag can be cast as a ritual.</p>`);
  return rows.join("");
}
/* Spell Mastery (Wizard 18): a 1st- and a 2nd-level spell from the spellbook, as the Standard sheet's spellbook offers.
   The choices are the Standard sheet's (CHOICES); the list shows this Gestalt spellbook's spells (c.spellbook). */
function gbSpellMasteryHTML(c, book) {
  const keys = WIZARD_SPELL_CHOICES.filter(x => x.feature === "Spell Mastery").map(x => x.choice), v = gestaltView(c);
  if (!keys.some(k => CHOICES[k].n(v))) return "";
  const bv = { ...v, wizardBook: { edition: "2024", spells: book.map(s => spellOf("2024", s.n)).filter(Boolean).map(wizardBookEntry) } };
  return `<div data-gbmastery><p class="hint">Spell Mastery: choose from your spellbook.</p>${keys.map(k => choiceHTML(bv, k)).join("")}</div>`;
}
function gbBookResults(c, k, q) {
  const have = new Set(gbBook(c).map(s => s.n)), words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  spLoad();
  const list = (SP.data["2024"] || []).filter(s => !s.pend && !s.referenceOnly && !s.shadow && (s.c || []).includes("Wizard") && s.l >= 1 && s.l <= k.maxLevel && !have.has(s.n) && words.every(w => s.n.toLowerCase().includes(w)))
    .sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).slice(0, 40);
  return list.length ? list.map(s => `<button type="button" class="btn sm" data-gbbookadd="${esc(s.n)}">${esc(s.n)} <small class="muted">${esc(gbOrdinal(s.l))}${s.ri ? " · R" : ""}</small></button>`).join("") : `<p class="muted" style="margin:4px 0">No matching Wizard spells.</p>`;
}
/* Species and feat spells: their own list, with the ability their feature names */
function gestaltOtherGrantsHTML(granted) {
  const other = granted.filter(p => p.sources.every(s => s.kind !== "class" && s.kind !== "subclass"));
  if (!other.length) return "";
  return `<div data-gbgranted="other"><h4 class="gb-group">Species and feat spells</h4><ul class="plain">${other.sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)).map(p => `<li><button type="button" class="btn sm gb-grant-ref" data-gbspellref="${esc(p.n)}"><b>${esc(p.n)}</b></button> <small class="muted">${esc(gbOrdinal(p.l))}</small> ${preparedGrantBadge(p)}</li>`).join("")}</ul>
    <p class="hint">Spells from magic items join with the inventory (Phase 9).</p></div>`;
}
(function initGestaltSpellbook() {
  const main = $("#rosterMain");
  main.addEventListener("input", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || !t.matches("[data-gbbookq]")) return;
    const k = gestaltCasting(c).classes.find(x => x.cls === "Wizard"), box = $("[data-gbbookres]", main); if (k && box) box.innerHTML = gbBookResults(c, k, t.value);
  });
  main.addEventListener("click", e => {
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    const add = e.target.closest("[data-gbbookadd]"), rm = e.target.closest("[data-gbbookrm]");
    if (add) {
      const k = gestaltCasting(c).classes.find(x => x.cls === "Wizard"); spLoad();
      const s = k && (SP.data["2024"] || []).find(x => x.n === add.dataset.gbbookadd && (x.c || []).includes("Wizard") && x.l >= 1 && x.l <= k.maxLevel);
      if (!s || gbBook(c).some(x => x.n === s.n)) return;
      c.spellbook = [...gbBook(c), { n: s.n, l: s.l }]; pcPersist(); renderRosterMain();
      const det = $("[data-gbbook] details.gb-prep", main); if (det) det.open = true;
      return;
    }
    if (rm) { c.spellbook = gbBook(c).filter(x => x.n !== rm.dataset.gbbookrm); pcPersist(); renderRosterMain(); }
  });
})();

/* 07d3-gestalt-features.js: a Gestalt character's features, feature choices and feats (Gestalt Campaign Rules 2024, §§4–6).
   Both classes' and subclasses' features, with the descriptions and choice controls the Standard sheet uses (featLi,
   featureChoiceHTML, CHOICES), read through a "view" of the record with its worked-out scores. Choices are stored in
   c.choices like any character's; feat picks in c.gestaltBuild.feats ([{ level, slot, feat, abilities }]). */
const GB_ASI = "Ability Score Improvement";

function gestaltFeatureRows(c) {
  const rows = [];
  for (const t of gbTracks(c)) {
    const C = classData("2024", t.classId), name = gbSubclassName(t.subclassId), sl = subclassLevel("2024", t.classId);
    /* gbCls: the class a row belongs to (a track can hold several, §16.1); a later class doesn't get level 1 Proficiencies */
    Object.entries(C.f).forEach(([l, list]) => { if (+l <= t.level) list.forEach(f => rows.push({ l: +l, f, mc: t.classId, track: t.id, gbCls: t.classId })); });
    if (t.level >= sl) rows.push({ l: sl, f: name ? `Subclass: ${name}` : `Subclass: not chosen yet (${t.classId})`, mc: t.classId, track: t.id, gbCls: t.classId });
    if (name) subclassCharacterFeatures("2024", t.classId, name, t.level, true).forEach(r => rows.push({ ...r, track: t.id, gbCls: t.classId }));
  }
  return rows.sort((x, y) => x.l - y.l);
}
const gbAbText = ups => Object.entries(ups || {}).map(([a, v]) => `+${v} ${AB_NAME[a]}`).join(", ");
/* The record as the shared feature code reads it: worked-out scores, and every feature and feat as a row. */
function gestaltView(c) {
  gbRegisterDefs(c);
  const S = gestaltStats(c), L = c.characterLevel, R = raceInfo("2024", c.race, c.sub) || { traits: [] }, BG = bgInfo("2024", c.bg) || {};
  const RL = raceLevelFeats("2024", c.race, R.traits, L);
  const other = [
    ...(BG && !HB_BG[c.bg] ? [{ l: 1, f: `Background: ${c.bg}`, bgInfo: true, track: "bg" }] : []),
    ...(BG.feat ? [{ l: 1, f: `Feat: ${BG.feat}`, bgFeat: true, note: BG.fnote || "", track: "bg" }] : []),
    ...RL.feats.map(f => ({ ...f, track: "species" })),
    ...(c.gestaltBuild.feats || []).map(p => ({ l: p.level, f: p.feat === GB_ASI ? `${GB_ASI}: ${gbAbText(p.abilities)}` : `Feat: ${p.feat}${p.abilities && Object.keys(p.abilities).length ? ` (${gbAbText(p.abilities)})` : ""}`, track: "feat" })),
  ];
  /* bonusFeats: picked feats, so featBlock (pcFeatNames) counts them for later prerequisites */
  return { ...c, choices: c.choices || {}, bonusFeats: (c.gestaltBuild.feats || []).filter(p => p.feat !== GB_ASI).map(p => ({ n: p.feat, ...(Object.keys(p.abilities || {})[0] ? { a: Object.keys(p.abilities)[0] } : {}) })), mods: S.mods, scores: S.scores, prof: S.prof, saves: S.saves.filter(x => x.p).map(x => x.a) /* feature choices read them (Elegant Courtier) */, level: L, feats: [...gestaltFeatureRows(c), ...other],
    traits: R.traits.filter(t => !RL.hidden.has(t)), spell: gbCasts(c) ? {} : null, S };
}
/* any Spellcasting or Pact Magic yet (for feats that require it) */
const gbCasts = c => gbTracks(c).some(t => { const k = castOf(t.classId, gbSubclassName(t.subclassId), "2024"); return k && (k[0] !== "third" || t.level >= 3); });

/* ---- feats (§6) ---- */
function gbScoresBefore(c, level, slot) {
  const earlier = (c.gestaltBuild.feats || []).filter(p => p.level < level || (p.level === level && p.slot < slot));
  return gbSheetScores({ ...c, gestaltBuild: { ...c.gestaltBuild, feats: earlier } }).final;
}
function gbFeatOptions(c, v, level, slot) {
  const sc = gbScoresBefore(c, level, slot), mine = (c.gestaltBuild.feats || []).find(p => p.level === level && p.slot === slot);
  const taken = new Set((c.gestaltBuild.feats || []).filter(p => p !== mine && p.feat !== GB_ASI).map(p => p.feat));
  const BG = bgInfo("2024", c.bg) || {}; if (BG.feat) taken.add(BG.feat);
  return featList("2024").filter(F => F[4] !== "f" && (F[4] !== "b" || level >= 19) && !taken.has(F[0]))
    .map(F => ({ F, block: featBlock(F, v, sc, level) }));
}
function gestaltFeatsHTML(c, v) {
  const [A, B] = gbStarts(c).map(t => t.classId), BG = bgInfo("2024", c.bg) || {};
  const opps = GP.gestaltFeatOpportunities(c), picks = c.gestaltBuild.feats || [];
  const rows = opps.flatMap(o => Array.from({ length: o.slots }, (_, slot) => {
    const p = picks.find(x => x.level === o.level && x.slot === slot), key = `${o.level}|${slot}`, opts = gbFeatOptions(c, v, o.level, slot);
    const ok = opts.filter(x => !x.block), F = p && p.feat !== GB_ASI ? featInfo("2024", p.feat) : null, stale = p && p.feat !== GB_ASI && !ok.some(x => x.F[0] === p.feat);
    const label = `Level ${o.level}${o.level === 19 ? " (Epic Boon or another feat)" : ""} · ${o.classes.join(" and ")}${o.slots > 1 ? ` · pick ${slot + 1} of ${o.slots}` : ""}`;
    const select = `<select data-gbfeat="${key}" aria-label="Feat at level ${o.level}"><option value="">Choose…</option><option value="${GB_ASI}" ${p?.feat === GB_ASI ? "selected" : ""}>${GB_ASI}</option>
      ${stale ? `<option value="${esc(p.feat)}" selected>${esc(p.feat)} (not eligible)</option>` : ""}${ok.map(x => `<option value="${esc(x.F[0])}" ${p?.feat === x.F[0] ? "selected" : ""}>${esc(x.F[0])}${x.F[4] === "b" ? " (Epic Boon)" : x.F[4] === "o" ? " (Origin)" : ""}</option>`).join("")}</select>`;
    const abs = p ? (p.feat === GB_ASI ? [...AB] : featAbs(F)) : [], ups = Object.entries(p?.abilities || {});
    const abSel = (i, cur) => `<select data-gbfeatab="${key}|${i}" aria-label="Ability increase ${i + 1}">${abs.map(a => `<option value="${esc(a)}" ${a === cur ? "selected" : ""}>${esc(AB_NAME[a] || a)}</option>`).join("")}</select>`;
    const abHTML = !p || !abs.length ? "" : p.feat === GB_ASI
      ? `<span class="muted">+1</span>${abSel(0, ups.length === 1 ? ups[0][0] : ups[0]?.[0])}<span class="muted">+1</span>${abSel(1, ups.length === 1 ? ups[0][0] : ups[1]?.[0])}`
      : `<span class="muted">+1</span>${abSel(0, ups[0]?.[0])}`;
    const desc = F ? F[3] : p?.feat === GB_ASI ? "+2 to one ability score, or +1 to two (20 at most)." : "";
    return `<div class="gb-feat" data-gbfeatrow="${key}"><b>${esc(label)}</b><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">${select}${abHTML}</div>${desc ? `<p class="hint">${esc(desc)}</p>` : ""}${stale ? `<p class="hint enc">${esc(!F ? "This feat is no longer available: removed homebrew, or not in the campaign's books." : featBlock(F, v, gbScoresBefore(c, o.level, slot), o.level) || "You already have this feat.")}</p>` : ""}</div>`;
  }));
  const rule = GP.GESTALT_VARIANTS[c.gestaltVariant].overlappingFeats === "both" ? "Heroic: when both classes give a feat at the same level, take both." : "When both classes give a feat at the same level, take one; feats at different levels are all kept.";
  return `<div class="sec" id="sec-gbfeats"><div class="sec-h"><h3>Feats</h3></div>
    ${BG.feat ? `<p><b>Origin feat:</b> ${esc(BG.feat)} <small class="muted">(Background: ${esc(c.bg)})</small></p>` : ""}
    ${rows.length ? rows.join("") : `<p class="muted">No feat levels yet: the first is level 4.</p>`}
    <p class="hint">${esc(rule)} Normal prerequisites apply, and either class can meet them (§6). Level 20 brings both capstones.</p></div>`;
}

/* ---- features (§§4–5) ---- */
/* a subclass's own row: its features, and the "Subclass: name" row (on the sheet and on paper) */
const gbIsSubRow = f => !!f.sub || /^Subclass: /.test(f.f);
/* Phase 12 (12.6, 12.7, 12.16): each feature's use (Action, Bonus Action…), how it combines when both classes give it,
   and a note when its uses come back on a rest but the sheet has no counter for them */
const GB_ACT_LABEL = { action: "Action", bonus: "Bonus Action", reaction: "Reaction", magic: "Magic action" };
/* features whose counter on the sheet has another name: the pool keys that count them */
const GB_FEATURE_POOLS = { "Monk's Focus": ["ki"], "Focus": ["ki"], "Ki": ["ki"], "Divine Sense": ["dsense", "channel", "channelPaladin"], "Channel Divinity": ["channel", "channelCleric", "channelPaladin"],
  "Font of Magic": ["sorc"], "Sorcery Points": ["sorc"], "Pact Magic": ["pact"], "Lay on Hands": ["loh"], "Arcane Recovery": ["arcrec"], "Favored Enemy": ["hmark"] };
function gbFeatureTagger(c, v, R) {
  const keys = new Set(), names = new Set();
  try { R = R || gestaltResources(c); [...R.shared, ...R.classes.flatMap(k => k.list), ...R.other].forEach(r => { keys.add(r.key); if (r.kind) keys.add(r.kind); names.add(String(r.name || "").toLowerCase().replace(/ \(.*\)$/, "")); }); } catch (e) { console.warn("Gestalt feature tags:", e); }
  /* counted on the sheet: a pool keyed by the feature (subclass abilities), named for it, or one of its known pools; spellcasting by the slots */
  const counted = (name, low) => keys.has(subAblKey(name)) || names.has(low) || names.has(low + "s") || [...names].some(n => n.startsWith(low + " ")) ||
    (Object.hasOwn(GB_FEATURE_POOLS, name) && GB_FEATURE_POOLS[name].some(k => keys.has(k))) ||
    (/^(Spellcasting|Spell Slots|Pact Magic)\b/.test(name) && (keys.has("slots") || keys.has("pact")));
  return f => {
    const name = String(f.f), text = `${featDesc(name, v, f)} ${FEAT_FULL[name] || ""}`, out = [], low = name.toLowerCase();
    const a = GP.featureActivation(text); if (a !== "passive") out.push(`<span class="gb-ftag" data-gbact="${a}">${GB_ACT_LABEL[a]}</span>`);
    const s = GP.featureStacking(name); if (s !== "separate") out.push(`<span class="gb-ftag" data-gbstack="${s}">${esc(GP.STACKING_TEXT[s])}</span>`);
    if (GP.featureHasUses(text) && !counted(name, low)) out.push(`<span class="gb-ftag hand" data-gbhand>count its uses by hand</span>`);
    return out.length ? ` <span class="gb-ftags">${out.join(" ")}</span>` : "";
  };
}
function gestaltFeaturesHTML(c, v) {
  const tags = gbFeatureTagger(c, v);
  /* the tags go just after the source label "(Fighter lv 2)", which is featLi's first span */
  const li = f => { const h = featLi(f.f, featTagOf(v, f), v, true, f), t = tags(f); return t ? h.replace("</span>", `</span>${t}`) : h; };
  const list = rows => `<ul class="plain">${rows.map(li).join("")}</ul>`;
  const tracks = gbTracks(c).map(t => {
    const rows = v.feats.filter(f => f.track === t.id && f.gbCls === t.classId), name = gbSubclassName(t.subclassId), subRows = rows.filter(gbIsSubRow);
    const later = !gbStarts(c).some(s => s.classId === t.classId);
    return `<div data-gbfeatures="${esc(t.id)}"${later ? ` data-gbmc="${esc(t.classId)}"` : ""}><h4 class="gb-group">Class ${esc(t.id)}: ${esc(t.classId)} ${t.level}${name ? ` · ${esc(name)}` : ""}${later ? ` <small class="muted">(multiclass)</small>` : ""}</h4>${list(rows.filter(f => !subRows.includes(f)))}
      ${subRows.length ? `<h5 class="gb-subgroup" data-gbsubfeatures="${esc(t.id)}">${name ? `${esc(name)} (${esc(t.classId)} subclass, from level ${subclassLevel("2024", t.classId)})` : `${esc(t.classId)} subclass`}</h5>${list(subRows)}` : ""}</div>`;
  }).join("");
  const species = v.feats.filter(f => f.track === "species"), bg = v.feats.filter(f => f.track === "bg");
  return `<div class="sec" id="sec-features"><div class="sec-h"><h3>Features</h3></div>${tracks}
    <h4 class="gb-group">${esc(raceLabel(v))}</h4><ul class="plain">${species.map(f => featLi(f.f, featTagOf(v, f), v, true, f)).join("")}${v.traits.map(t => featLi(t, esc(raceLabel(v)), v, true)).join("")}</ul>
    ${bg.length ? `<h4 class="gb-group">Background: ${esc(c.bg)}</h4>${list(bg)}` : ""}
    <p class="hint">Both classes' features at their levels, then each subclass's, each tagged with its source (§§4–5). Tap ▸ for a feature's full text. What the two classes share or don't stack is under Shared and non-stacking. A feature marked “count its uses by hand” has limited uses the sheet doesn't count yet.</p></div>`;
}

/* ---- events: feature choices and feats on the Gestalt sheet ---- */
(function initGestaltFeatures() {
  const main = $("#rosterMain");
  const save = c => { pcPersist(); renderRosterMain(); };
  main.addEventListener("change", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    if (t.dataset.choice !== undefined && t.value) {
      /* the same checks as the Standard sheet's choices, against the Gestalt view */
      const k = t.dataset.choice, S = CHOICES[k], v = gestaltView(c), opts = S ? S.opts(v) : [];
      if (!S || !opts.some(([id]) => id === t.value) || choiceOf(c, k).includes(t.value) || choiceOf(c, k).filter(id => opts.some(([x]) => x === id)).length >= S.n(v)) return;
      c.choices = { ...(c.choices || {}), [k]: [...choiceOf(c, k), t.value] }; save(c); return;
    }
    if (t.dataset.gbfeat) {
      const [level, slot] = t.dataset.gbfeat.split("|").map(Number), picks = (c.gestaltBuild.feats || []).filter(p => !(p.level === level && p.slot === slot));
      if (t.value) {
        const F = t.value === GB_ASI ? null : featInfo("2024", t.value), v = gestaltView(c);
        if (t.value !== GB_ASI && !gbFeatOptions(c, v, level, slot).some(x => !x.block && x.F[0] === t.value)) { renderRosterMain(); return; }
        const first = t.value === GB_ASI ? classData("2024", gbStarts(c)[0].classId).pri[0] : featAbs(F)[0];
        picks.push({ level, slot, feat: t.value, ...(first ? { abilities: { [first]: t.value === GB_ASI ? 2 : 1 } } : {}) });
      }
      c.gestaltBuild.feats = picks.sort((x, y) => x.level - y.level || x.slot - y.slot); save(c); return;
    }
    if (t.dataset.gbfeatab) {
      const [level, slot, i] = t.dataset.gbfeatab.split("|").map(Number), p = (c.gestaltBuild.feats || []).find(x => x.level === level && x.slot === slot);
      if (!p || !AB.includes(t.value)) return;
      if (p.feat === GB_ASI) {
        const ups = Object.entries(p.abilities || {}), cur = ups.length === 1 ? [ups[0][0], ups[0][0]] : ups.map(([a]) => a);
        cur[i] = t.value; p.abilities = cur[0] === cur[1] ? { [cur[0]]: 2 } : { [cur[0]]: 1, [cur[1]]: 1 };
      } else if (featAbs(featInfo("2024", p.feat)).includes(t.value)) p.abilities = { [t.value]: 1 };
      save(c);
    }
  });
  main.addEventListener("click", e => {
    const b = e.target.closest("[data-choicerm]"), c = rosterCur(); if (!b || !CharacterProgression.isGestalt(c)) return;
    const [k, ...rest] = b.dataset.choicerm.split("|"), id = rest.join("|");
    c.choices = { ...(c.choices || {}), [k]: choiceOf(c, k).filter(x => x !== id) }; save(c);
  });
})();

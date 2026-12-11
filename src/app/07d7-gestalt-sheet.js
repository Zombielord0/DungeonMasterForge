/* 07d7-gestalt-sheet.js: the Gestalt character sheet's frame (Gestalt Campaign Rules 2024; handoff Phase 7).
   The header (both classes, subclasses, variant and rules version), the jump bar on phones, the Resources section
   (shared and independent), the printable sheet, spell cards, and the spell rules window for prepared and granted spells.
   Resource counts come from the Standard sheet's pcResources, run on unsaved stand-ins: one per class at its track level,
   and one for species and feats at the character level. Using them up and resting come with Phase 8. */
const GB_RECHARGE = { long: "Long Rest", short: "Short or Long Rest", short1: "one back on a Short Rest, all on a Long Rest", hd: "half back on a Long Rest", never: "" };

/* the ordered header line the builder's checks read ([data-gbhead]) */
/* a track with several classes (§16.1) reads "Fighter 5 + Rogue 1" */
const gbHeadLine = c => {
  const T = ["A", "B"].map(id => gbTracks(c).filter(x => x.id === id)), one = T.every(x => x.length === 1);
  const cls = T.map(x => one ? x[0].classId : x.map(e => `${e.classId} ${e.level}`).join(" + ")).join(" / ");
  const subs = T.map(x => x.map(e => gbSubclassName(e.subclassId)).filter(Boolean).join(" + ") || "no subclass").join(" / ");
  return `Level ${c.characterLevel} ${cls}${c.characterLevel >= 3 ? ` • ${subs}` : ""} • Gestalt (${gbVariantName(c.gestaltVariant)}) • 2024`;
};

function gestaltHeaderHTML(c) {
  const tracks = gbTracks(c);
  const trackTag = t => { const name = gbSubclassName(t.subclassId); return `<span class="tag gold" data-gbtrack="${esc(t.id)}" title="Class ${esc(t.id)}">${esc(t.classId)} ${t.level}${name ? ` · ${esc(name)}` : t.level >= subclassLevel("2024", t.classId) ? " · subclass not chosen" : ""}</span>`; };
  const variantText = (GB_VARIANT_TEXT[c.gestaltVariant] || "").replace(/<[^>]*>/g, "");
  return `<div class="row" style="align-items:flex-start;flex-wrap:wrap;gap:8px"><div data-gbidentity style="flex:1 1 240px;min-width:0"><div class="sheet-h">${esc(c.name)}</div>
      <p class="muted" data-gbhead style="margin:4px 0 0">${esc(gbHeadLine(c))}</p></div>
    <div class="gb-acts"><button class="btn sm" type="button" data-gbact="sheet">⎙ Export character sheet</button><button class="btn sm" type="button" data-gbact="cards" title="Printable cards for this character's prepared and granted spells">🃏 Spell cards</button><button class="btn sm" type="button" data-gbedit>✎ Change build</button><button class="btn sm" type="button" data-pcfile title="A Forge character file you can import again, here or on another device">⬇ Save as file</button>${characterDeleteButton(c)}</div></div>
    <div class="gen-sub" data-gbtags>${tracks.map(trackTag).join("")}<span class="tag">Level ${c.characterLevel}</span>
      <span class="tag" data-gbvariant title="${esc(variantText)}">Gestalt · ${esc(gbVariantName(c.gestaltVariant))}</span><span class="tag" data-gbrules title="Rules interpretation version ${+c.rulesVersion || 1}">Gestalt rules v${+c.rulesVersion || 1}</span>
      <span class="tag">2024 rules</span><span class="tag">${esc(subLabel("2024", c.race, c.sub))}</span><span class="tag">${esc(c.bg)}</span></div>
    <div class="actions" role="group" aria-label="Class progressions" data-gbprogressions>
      ${tracks.map(t => progressionButton("2024", "class", t.classId, gbSubclassName(t.subclassId), t.classId + " progression")).join("")}
    </div>
    <p class="hint" data-gbvarianttext>${esc(gbVariantName(c.gestaltVariant))}: ${esc(variantText)}</p>`;
}
function gestaltQuickSheetHTML(c, S) {
  const conditions = gbConds(c).map(k => CONDS.find(([key]) => key === k)?.[1] || k);
  if (gbExh(c)) conditions.push("Exhaustion " + gbExh(c));
  return quickSheetVitalsHTML(c.name, {
    hp: S.hp.max, current: gbHpCur(c), temp: c.hpTemp, ac: S.ac.value, speed: S.speed.value,
    status: conditions.join(" · "), concentration: c.conc?.spell || "", concentrationCheck: c.concCheck,
    conditionTarget: "gbturn", concentrationTarget: "gbres", gestalt: true,
  });
}
const GB_JUMP = [["gbcombat", "❤ Combat"], ["gbatk", "🗡 Attacks"], ["gbturn", "⚔ Turn"], ["gbres", "⚡ Resources"], ["gbgear", "🎒 Gear"], ["features", "📜 Features"], ["spells", "✦ Spells"], ["gbfeats", "★ Feats"]];
/* v: the Gestalt view; a Warlock gets the Invocations link, as on a Standard sheet (owner, 2026-12-02) */
const gestaltJumpHTML = (c, v) => `<div class="sheet-jump" data-ru-native-gestalt-nav role="navigation" aria-label="Jump to part of the sheet">${[...GB_JUMP.slice(0, 6), ...(v && hasInvocations(v) ? [["invocations", "✧ Invocations"]] : []), ...GB_JUMP.slice(6)].filter(([k]) => k !== "spells" || gbHasSpells(c)).map(([k, l]) => `<a role="button" tabindex="0" data-jump="${k}">${l}</a>`).join("")}</div>`;
const gbHasSpells = c => { const { classes, slots } = gestaltCasting(c); return !!(classes.length || slots.pact || gbGrantedSpells(c).length); };

/* ---- resources (7.7): shared pools, each class's own, species and feats ---- */
function gestaltResources(c) {
  const v = gestaltView(c), tracks = gbTracks(c), granted = gbGrantedSpells(c), isClass = s => s.kind === "class" || s.kind === "subclass";
  const run = s => { try { return pcResources(s).filter(r => !/^(hd|channel)/.test(r.key)); } catch (e) { console.warn("Gestalt resources:", e); return []; } };
  const standIn = o => ({ ed: "2024", multi: [], subclass: null, choices: c.choices || {}, mods: v.mods, scores: v.scores, prof: v.prof, inv: [], race: c.race, sub: c.sub, bg: c.bg, spell: null, hd: v.S.hitDie, asiPicks: {}, used: {}, ...o });
  const cd = GP.sharedChannelDivinity(tracks), cdFrom = tracks.filter(t => GP.channelDivinityUses(t.classId, t.level)).map(t => t.classId);
  const { classes: casters, slots } = gestaltCasting(c), slotText = s => s.map((n, i) => n ? `${gbOrdinal(i + 1).replace(" level", "")} ${n}` : "").filter(Boolean).join(" · ");
  const shared = [{ key: "hd", id: "hd", name: v.S.hitDice.includes("+") ? `Hit Dice (${v.S.hitDice})` : `Hit Dice (d${v.S.hitDie})`, max: c.characterLevel, recharge: "hd", note: v.S.hitDice.includes("+") ? "One Hit Die per character level, each the larger die of the two classes that gained that level (§2, §16.1); spending one rolls the largest." : "One pool: one Hit Die per character level, of the larger die (§2)." }];
  if (cdFrom.length > 1) shared.push({ key: "channel", id: "channel", name: "Channel Divinity", max: cd.uses, recharge: "short1", note: "One pool for both classes' options, the greater number of uses (§4.6)." });
  /* Restrained and Balanced: one standard pool for every class with Spellcasting (Pact Magic stays apart) */
  const slotCasters = casters.filter(k => k.kind !== "pact").map(k => k.cls), sharedPool = slots.standard.length === 1 && slotCasters.length > 1;
  if (sharedPool) shared.push({ key: "slots", kind: "slots", pool: "std", slots: slots.standard[0].slots, name: "Spell slots", text: slotText(slots.standard[0].slots), recharge: "long", note: `One pool for ${slotCasters.join(" and ")} spells, from ${slots.standard[0].classes.join(" and ")}'s progression, the better one (§7.1).` });
  if (casters.length > 1) shared.push({ key: "conc", kind: "conc", name: "Concentration", text: "one effect", note: "One Concentration effect at a time, whichever class cast it (§7.4)." });
  const classes = tracks.map(t => {
    /* no species on a class stand-in: species resources (Breath Weapon, Draconic Flight…) belong to the species list only */
    const sub = gbSubclassName(t.subclassId) || null, list = run(standIn({ cls: t.classId, level: t.level, subclass: sub, race: "", sub: "", feats: v.feats.filter(f => f.track === t.id), traits: [], bonusFeats: [],
      prepared: granted.filter(p => p.sources.some(s => s.cls === t.classId)).map(p => ({ ...p, sources: p.sources.filter(s => s.cls === t.classId) })) }));
    if (cdFrom.length === 1 && cdFrom[0] === t.classId) list.unshift({ key: "channel", id: "channel", name: "Channel Divinity", max: cd.uses, recharge: "short1" });
    const own = !sharedPool && slots.standard.find(p => p.classes.includes(t.classId));
    if (own) list.unshift({ key: "slots", kind: "slots", pool: slots.standard.length > 1 ? t.classId : "std", slots: own.slots, name: "Spell slots", text: slotText(own.slots), recharge: "long", note: slots.standard.length > 1 ? "A separate pool for this class (Heroic, §16)." : "" });
    if (slots.pact && t.classId === "Warlock") list.unshift({ key: "pact", id: "pact", kind: "pact", max: slots.pact.n, level: slots.pact.level, name: "Pact Magic slots", text: `${slots.pact.n} of ${gbOrdinal(slots.pact.level)}`, recharge: "short", note: `A separate pool${slots.pact.halved ? ", halved (Restrained, §16)" : ""}: it can't become Sorcery Points or standard slots (§8).` });
    list.forEach(r => { if (!r.id && !r.kind) r.id = `${t.classId}:${r.key}`; r.cls = t.classId; });
    return { id: t.id, cls: t.classId, level: t.level, sub, list };
  });
  const other = run(standIn({ cls: "", level: c.characterLevel, feats: v.feats.filter(f => ["species", "bg", "feat"].includes(f.track)), traits: v.traits, bonusFeats: v.bonusFeats, prepared: granted.filter(p => p.sources.every(s => !isClass(s))) }));
  other.forEach(r => { r.id = `other:${r.key}`; });
  return { shared, classes, other };
}
function gestaltResourcesHTML(c) {
  const R = gestaltResources(c);
  const li = r => `<li data-gbres="${esc(r.key)}"><b>${esc(r.name)}: ${r.text ? esc(r.text) : r.max === Infinity ? "unlimited" : +r.max}</b>${GB_RECHARGE[r.recharge] ? ` <small class="muted">· ${esc(GB_RECHARGE[r.recharge])}</small>` : ""}${r.note ? `<div class="ft-desc">${esc(r.note)}</div>` : ""}${gbResControls(c, r)}</li>`;
  const group = (title, list, attr) => list.length ? `<div ${attr}><h4 class="gb-group">${esc(title)}</h4><ul class="plain">${list.map(li).join("")}</ul></div>` : "";
  return `<div class="sec" id="sec-gbres"><div class="sec-h"><h3>Resources</h3><span class="sp"></span><button class="btn sm" type="button" data-gbrest="short">☕ Short Rest${gbRulesFor(c)?.gritty ? " (4 hours)" : ""}</button><button class="btn sm" type="button" data-gbrest="long">⛺ Long Rest${gbRulesFor(c)?.gritty ? " (24 hours)" : ""}</button></div>
    ${group("Shared by both classes", R.shared, `data-gbresgroup="shared"`)}
    ${R.classes.map(k => group(`${k.cls} ${k.level}${k.sub ? ` · ${k.sub}` : ""}: its own`, k.list, `data-gbresgroup="${esc(k.cls)}"`) || `<div data-gbresgroup="${esc(k.cls)}"><h4 class="gb-group">${esc(k.cls)} ${k.level}: its own</h4><p class="muted">No limited-use resources yet.</p></div>`).join("")}
    ${group("Species and feats", R.other, `data-gbresgroup="other"`)}
    <p class="hint">Each class keeps its own resources and recovers them by its own rules; a pool both classes share is counted once (§§4.6, 7, 8). Rests follow the normal rules (§11).</p></div>`;
}

/* ---- the spell rules window (7.14): prepared and granted spells ---- */
function gbSpellRef(c, name, trigger) {
  const sp = spellOf("2024", name);
  if (!sp) { toast("That spell isn't in the spell list"); return; }
  const grants = gbGrantedSpells(c), by = [...new Set((c.prepared || []).filter(p => p && p.n === name && p.cls).map(p => p.cls))];
  const lightBearer = gbLightBearer(c, sp, grants);
  const grant = (lightBearer && grants.find(p => p.n === name && p.sources.some(s => s.feature === "Light Bearer"))) || grants.find(p => p.n === name);
  const stats = [["Casting time", sp.t], ["Range", sp.r], ["Components", [sp.cp, sp.m ? `(${sp.m})` : ""].filter(Boolean).join(" ")], ["Duration", `${sp.co ? "Concentration, " : ""}${sp.du || ""}`]].filter(([, x]) => x);
  const casters = gestaltCasting(c).classes.filter(k => by.includes(k.cls) || grant?.sources.some(s => s.cls === k.cls));
  characterReference(name, `<div class="spell-rules"><p class="muted" style="margin:2px 0 8px">${sp.l ? ordinal(sp.l) : "Cantrip"} · ${esc(String(sp.s || "").toLowerCase())}${sp.ri ? " · ritual" : ""}</p>
    ${casters.length ? `<p data-gbspellas>${casters.map(k => `<b>As ${esc(k.cls)}:</b> save DC ${k.dc}, spell attack ${sgn(k.atk)} (${esc(AB_FULL[k.ab])})`).join("<br>")}</p>` : ""}
    ${grant ? `<p class="hint">${preparedGrantBadge(grant)}</p>` : ""}${!casters.length && grant ? `<p class="hint">Cast with the spellcasting ability its species trait or feat names.</p>` : ""}
    <div class="sp-stats">${stats.map(([k, x]) => `<div><span>${esc(k)}</span>${esc(x)}</div>`).join("")}</div>
    <div class="spell-desc">${spFormat(sp.d || "")}</div>${casters.length > 1 ? `<p class="hint">Prepared by both classes: choose which one casts it before resolving it (§7.3).</p>` : ""}${gbCastHTML(c, sp, casters, lightBearer)}</div>`, trigger);
}
/* every spell on the sheet, prepared and granted, for the spell cards */
function gbSheetSpells(c) {
  spLoad(); const seen = new Set();
  return [...(c.prepared || []).filter(p => p && p.cls), ...gbGrantedSpells(c)].map(p => spellOf("2024", p.n)).filter(s => s && !seen.has(s.n) && seen.add(s.n)).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
}
function gbOpenSpellCards(c) {
  const list = gbSheetSpells(c);
  if (!list.length) { toast("No spells on this sheet yet. Prepare some under Spellcasting first."); return; }
  const cards = list.map(spellCardHTML).join(""), file = (c.name || "gestalt").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + "-spell-cards.html";
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(c.name)} · Spell Cards</title><style>${ITEMCARD_CSS}
body{margin:0;padding:24px;background:#5a5a5a}@media print{body{background:#fff;padding:0}.icard{break-inside:avoid}}</style></head><body><div class="icards">${cards}</div></body></html>`;
  openOverlay(`<div class="icards">${cards}</div>`, file, html, "Spell cards");
}

/* ---- the printable sheet (7.13) ---- */
function gestaltSheetDoc(c) {
  const v = gestaltView(c), S = v.S, tracks = gbTracks(c), R = gestaltResources(c), { classes: casters, slots } = gestaltCasting(c), granted = gbGrantedSpells(c);
  const field = (x, l) => `<div><div class="v">${esc(x)}</div><div class="lab">${esc(l)}</div></div>`;
  const foot = n => `<div class="foot">Realms Unbound · Gestalt character sheet (rules v${+c.rulesVersion || 1}) · page ${n}</div>`;
  const hdr = cells => `<div class="hdr"><div class="namebox"><div class="v">${esc(c.name)}</div><div class="lab">Character name</div></div><div class="hgrid">${cells.map(([x, l]) => field(x, l)).join("")}</div></div>`;
  const parts = list => list.map(([l, x]) => `${l} ${x < 0 ? "−" + Math.abs(x) : x}`).join(" + ");
  const train = (l, rows) => `<div><b>${l}:</b> ${rows.length ? rows.map(([t, from]) => `${esc(t)} <span class="lab">(${esc(from.join(" / "))})</span>`).join(", ") : "none"}</div>`;
  const resLi = r => `<li>${esc(r.name)}: ${r.text ? esc(r.text) : r.max === Infinity ? "unlimited" : +r.max}${GB_RECHARGE[r.recharge] ? ` <span class="lab">(${esc(GB_RECHARGE[r.recharge])})</span>` : ""}</li>`;
  const p1 = `<div class="page">${hdr([[tracks.map(t => `${t.classId} ${t.level}`).join(" / "), "Classes & levels"], [tracks.map(t => gbSubclassName(t.subclassId) || "—").join(" / "), "Subclasses"], [`Gestalt · ${gbVariantName(c.gestaltVariant)} · level ${c.characterLevel}`, "Rules"], [c.bg, "Background"], [subLabel("2024", c.race, c.sub), "Species"], [c.align || "", "Alignment"]])}
  <div class="cols"><div><div class="abil">
      <div class="abs">${AB.map(a => `<div class="ab"><div class="lab">${AB_FULL[a]}</div><div class="m">${sgn(S.mods[a])}</div><div class="s">${S.scores[a]}</div></div>`).join("")}</div>
      <div><div class="pill"><span class="num">${sgn(S.prof)}</span><span class="lab">Proficiency bonus (character level)</span></div>
        <div class="box">${S.saves.map(s => `<div class="line"><span class="dot ${s.p ? "f" : ""}"></span><span class="num">${sgn(s.v)}</span>${AB_FULL[s.a]}</div>`).join("")}<div class="boxt">Saving throws</div></div>
        <div class="box">${S.skills.map(s => `<div class="line"><span class="dot ${s.x ? "x" : s.p ? "f" : ""}"></span><span class="num">${sgn(s.v)}</span>${esc(s.s)} <span class="lab">(${AB_NAME[s.ab]})</span></div>`).join("")}<div class="boxt">Skills</div></div></div></div>
    <div class="pill"><span class="num">${S.passive}</span><span class="lab">Passive wisdom (perception)</span></div>
    <div class="box">${train("Armor", S.training.armor)}${train("Weapons", S.training.weapons)}${train("Tools", S.training.tools)}<div><b>Languages:</b> ${esc(RACE_LANGS[c.race] || "Common")}</div><div class="boxt">Proficiencies (both classes)</div></div></div>
  <div><div class="trio"><div class="stat"><div class="v">${S.ac.value}</div><div class="lab">Armor class</div></div><div class="stat"><div class="v">${sgn(S.init.value)}</div><div class="lab">Initiative</div></div><div class="stat"><div class="v">${S.speed.value}</div><div class="lab">Speed</div></div></div>
    <div class="box"><div><b>AC:</b> ${esc(parts(S.ac.parts))}</div><div><b>Speed:</b> ${esc(parts(S.speed.parts))}</div><div><b>Initiative:</b> ${esc(parts(S.init.parts))}</div>${S.res.length ? `<div><b>Resistances:</b> ${esc(S.res.join(", "))}</div>` : ""}<div class="boxt">Where the numbers come from</div></div>
    <div class="box"><div class="lab">Hit point maximum <b style="font-size:11px;color:#111">${S.hp.max}</b></div><div class="hpv"></div><div class="boxt">Current hit points</div></div>
    <div class="box"><div style="font-size:9.5px">${esc(parts(S.hp.parts))}</div><div class="boxt">Hit points</div></div>
    <div class="box"><table><tr><th>Attack</th><th>Hit</th><th>Damage</th></tr>${gestaltAttacks(c).map(a => `<tr><td>${esc(a.name)}</td><td>${a.save ? "save" : esc(sgn(a.hit))}</td><td>${esc(a.dmg || "")} ${esc(a.type || "")}</td></tr>`).join("")}<tr><td>&nbsp;</td><td></td><td></td></tr></table><div class="boxt">Attacks (equipped weapons)</div></div>
    <div class="box"><ul>${R.shared.map(resLi).join("")}</ul><div class="boxt">Shared resources</div></div></div>
  <div>${R.classes.map(k => `<div class="box">${k.list.length ? `<ul>${k.list.map(resLi).join("")}</ul>` : `<div class="lab">None yet</div>`}<div class="boxt">${esc(k.cls)} resources</div></div>`).join("")}
    ${R.other.length ? `<div class="box"><ul>${R.other.map(resLi).join("")}</ul><div class="boxt">Species and feat resources</div></div>` : ""}
    <div class="box"><ul>${gbStackingLines(c, v).map(x => `<li>${esc(x)}</li>`).join("")}</ul><div class="boxt">Shared and non-stacking</div></div></div></div>${foot(1)}</div>`;
  const featGroup = (title, rows) => rows.length ? `<div class="box"><ul>${rows.map(f => { const d = featDesc(f.f, v, f); return `<li><b>${esc(f.f)}</b> <span class="lab">(${featTagOf(v, f)})</span>${d ? ` ${esc(d)}` : ""}</li>`; }).join("")}</ul><div class="boxt">${esc(title)}</div></div>` : "";
  const p2 = `<div class="page">${hdr([[tracks.map(t => `${t.classId} ${t.level}`).join(" / "), "Classes & levels"], [c.bg, "Background"], [subLabel("2024", c.race, c.sub), "Species"]])}
    ${tracks.map(t => featGroup(`Class ${t.id}: ${t.classId} ${t.level}`, v.feats.filter(f => f.track === t.id && !gbIsSubRow(f))) + featGroup(`${gbSubclassName(t.subclassId) || "Subclass"} (${t.classId})`, v.feats.filter(f => f.track === t.id && gbIsSubRow(f)))).join("")}
    ${featGroup(`Species: ${raceLabel(v)}`, [...v.feats.filter(f => f.track === "species"), ...v.traits.map(t => ({ l: 1, f: t, race: true }))])}
    ${featGroup("Background and feats", v.feats.filter(f => f.track === "bg" || f.track === "feat"))}${foot(2)}</div>`;
  if (!casters.length && !slots.pact && !granted.length) return p1 + p2;
  const pool = slots.standard.map(p => `<div><b>Spell slots${slots.standard.length > 1 ? ` (${esc(p.classes.join(" / "))})` : ""}:</b> ${p.slots.map((n, i) => n ? `${i + 1}: ${n}` : "").filter(Boolean).join(" · ")} <span class="lab">Expended ____</span></div>`).join("") + (slots.pact ? `<div><b>Pact Magic:</b> ${slots.pact.n} × ${esc(gbOrdinal(slots.pact.level))} <span class="lab">Expended ____</span></div>` : "");
  const block = k => { const P = gbPrepared(c, k.cls).slice().sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)), G = granted.filter(p => p.sources.some(s => s.cls === k.cls));
    return `<div class="box"><div class="hgrid" style="border:0;padding:0;margin-bottom:6px">${field(AB_FULL[k.ab], "Spellcasting ability")}${field(k.dc, "Spell save DC")}${field(sgn(k.atk), "Spell attack bonus")}</div>
      <table><tr><th>Spell</th><th>Level</th><th>Notes</th></tr>${P.map(p => { const s = spellOf("2024", p.n) || {}; return `<tr><td>${esc(p.n)}</td><td>${+p.l || "Cantrip"}</td><td>${s.co ? "Concentration " : ""}${s.ri ? "Ritual" : ""}</td></tr>`; }).join("")}
      ${G.map(p => `<tr><td>${esc(p.n)}</td><td>${+p.l || "Cantrip"}</td><td>Always prepared</td></tr>`).join("")}<tr><td>&nbsp;</td><td></td><td></td></tr></table>
      <div class="boxt">${esc(k.cls)}${k.kind === "third" ? ` (${esc(k.sub)})` : ""} spellcasting · up to ${esc(gbOrdinal(k.maxLevel))} · cantrips ${k.cantrips} · prepared ${k.prepared}</div></div>`; };
  const other = granted.filter(p => p.sources.every(s => s.kind !== "class" && s.kind !== "subclass"));
  const p3 = `<div class="page"><div class="shdr"><div class="namebox" style="border:2px solid #111;border-radius:10px 0 0 10px;padding:8px 10px"><div class="v" style="font-size:16px;font-weight:bold;border-bottom:1px solid #999">${esc(casters.map(k => k.cls).join(" / ") || "Granted spells")}</div><div class="lab">Spellcasting, by class</div></div>
    <div class="box" style="margin:0">${pool || "No spell slots"}<div class="boxt">Spell slots</div></div></div>
    ${casters.map(block).join("")}
    ${other.length ? `<div class="box"><ul>${other.map(p => `<li>${esc(p.n)} <span class="lab">(${esc(p.sources.map(spellGrantLabel).join(" / "))})</span></li>`).join("")}</ul><div class="boxt">Species and feat spells</div></div>` : ""}
    <div class="box"><ul><li>Each class casts with its own ability, save DC and attack (§7.2).</li><li>One Concentration effect at a time (§7.4).</li><li>Only one spell slot per turn, from any pool (§9).</li></ul><div class="boxt">Rules</div></div>${foot(3)}</div>`;
  return p1 + p2 + p3;
}
function gbOpenSheet(c) {
  const name = (c.name || "gestalt").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + "-character-sheet.html", doc = gestaltSheetDoc(c);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(c.name)} · Character Sheet</title><style>${SHEET_CSS}
body{margin:0;padding:20px 0;background:#5a5a5a}@page{size:letter;margin:0}@media print{body{background:#fff;padding:0}}</style></head><body><div class="dsheet">${doc}</div></body></html>`;
  openOverlay(`<div class="dsheet">${doc}</div>`, name, html, "Character sheet");
}

(function initGestaltSheet() {
  const main = $("#rosterMain");
  main.addEventListener("click", e => {
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c)) return;
    const a = e.target.closest("[data-gbact]");
    if (a) { if (a.dataset.gbact === "sheet") gbOpenSheet(c); else if (a.dataset.gbact === "cards") gbOpenSpellCards(c); else if (a.dataset.gbact === "joinParty" || a.dataset.gbact === "leaveParty") { a.disabled = true; Promise.resolve(Portal.changeParty(c, a.dataset.gbact === "joinParty")).finally(() => { a.disabled = false; }); } else if (a.dataset.gbact === "camp") { const s = $("[data-gbcamp]", main); if (s && s.value) { addPCToCampaign(s.value, c); renderRosterMain(); } } return; }
    const s = e.target.closest("[data-gbspellref]");
    if (s) gbSpellRef(c, s.dataset.gbspellref, s);
  });
})();

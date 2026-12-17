/* 07d4-gestalt-stacking.js: what a Gestalt character's two classes share or don't stack (Gestalt Campaign Rules 2024, §§4, 9, 10).
   Fighting Styles (different ones from each class), the strongest Extra Attack, one set of weapon masteries (the greater
   count), one Channel Divinity pool, identical benefits counted once, and notes on how the two classes interact.
   Weapon proficiency (gbWeaponProficient) is what eqProficient uses for a Gestalt character. */

/* weapons: Simple for all, Martial from training, the Monk's (Light) and Rogue's (Finesse or Light) narrower grants, and subclasses */
function gbWeaponProficient(c, w) {
  if (/^Simple/.test(w.cat) || w.cat === "Arcane Foci") return true;
  if (!/Martial/.test(w.cat)) return false;
  const have = new Set(gestaltTraining(c).weapons.map(([k]) => k)), props = (w.st.find(([k]) => k === "Properties") || [])[1] || "";
  if (have.has("Martial")) return true;
  if (have.has("Martial weapons with the Light property") && /Light/.test(props)) return true;
  if (have.has("Martial weapons with the Finesse or Light property") && /Finesse|Light/.test(props)) return true;
  return gbTracks(c).some(t => SUB_MARTIAL.some(([s, lv]) => s === gbSubclassName(t.subclassId) && t.level >= lv && subMartialOk(c, s)));
}
const gbMasteryCount = c => Math.max(0, ...gbTracks(c).map(t => GP.masteryCount(t.classId, t.level)));

/* Fighting Style slots: one for each class's Fighting Style feature, plus Additional Fighting Style (Champion) */
function gbStyleSlots(c) {
  return gestaltFeatureRows(c).filter(f => f.f === "Fighting Style" || f.f === "Additional Fighting Style").map(f => ({ cls: f.mc, label: f.f === "Fighting Style" ? `${f.mc} Fighting Style` : `Additional Fighting Style (${f.mcsub || f.mc})` }));
}
/* 2024: instead of a Fighting Style feat, the Paladin's slot may take Blessed Warrior and the Ranger's Druidic Warrior */
const GB_STYLE_ALTS = {
  Paladin: ["Blessed Warrior", "Instead of a Fighting Style feat: two Cleric cantrips of your choice, counted as Paladin spells with Charisma as your spellcasting ability. Each time you gain a Paladin level you may swap one for another Cleric cantrip. (Choose the cantrips with your spells.)"],
  Ranger: ["Druidic Warrior", "Instead of a Fighting Style feat: two Druid cantrips of your choice, counted as Ranger spells with Wisdom as your spellcasting ability. Each time you gain a Ranger level you may swap one for another Druid cantrip. (Choose the cantrips with your spells.)"],
};
const gbStyleOptions = slot => [...Object.keys(FIGHT_STYLES), ...(slot && GB_STYLE_ALTS[slot.cls] && slot.label === slot.cls + " Fighting Style" ? [GB_STYLE_ALTS[slot.cls][0]] : [])];
const gbStyleText = k => Object.hasOwn(FIGHT_STYLES, k) ? FIGHT_STYLES[k] : (Object.values(GB_STYLE_ALTS).find(([n]) => n === k) || [])[1] || "";
/* the chosen styles, one per slot, never the same twice (§4.5) */
function gbStyles(c) {
  const slots = gbStyleSlots(c), seen = new Set();
  return (c.fightStyles || []).slice(0, slots.length).map((s, i) => gbStyleOptions(slots[i]).includes(s) && !seen.has(s) ? (seen.add(s), s) : "");
}

/* Interactions the PDF names (§4 table, §§9–10), shown when the pair has them */
const GB_CASTER = c => gbTracks(c).filter(t => { const k = castOf(t.classId, gbSubclassName(t.subclassId), "2024"); return k && (k[0] !== "third" || t.level >= 3); }).map(t => t.classId);
function gbInteractions(c) {
  const [A, B] = gbStarts(c).map(t => t.classId), has = k => gbTracks(c).some(t => t.classId === k), casters = GB_CASTER(c), notes = [];
  if (has("Barbarian") && has("Rogue")) notes.push("Rage damage and Sneak Attack both apply when each qualifies. Rage and Uncanny Dodge work together against qualifying damage (§4).");
  if (has("Rogue") && has("Paladin")) notes.push("Sneak Attack and Divine Smite both apply (§4). Divine Smite keeps its casting time and spell slot (§10).");
  if (has("Barbarian") && has("Monk")) notes.push("Rage and Flurry of Blows both need your Bonus Action, so not on the same turn (§9).");
  if (has("Barbarian") && casters.length) notes.push("While raging you can't cast spells or keep Concentration (§10).");
  if (has("Monk")) notes.push("The Monk's equipment limits still apply: Martial Arts and Unarmored Defense without armor or a shield (§10).");
  if (has("Rogue")) notes.push("Strength-based Sneak Attack still needs a Finesse or Ranged weapon (§10).");
  if (has("Sorcerer") && casters.some(k => k !== "Sorcerer")) notes.push(`Eligible Metamagic can change ${casters.filter(k => k !== "Sorcerer").join(" and ")} spells too (§10).`);
  if (has("Fighter")) notes.push("Action Surge's extra action can't be used for the Magic action (§9).");
  if (has("Warlock") && casters.some(k => k !== "Warlock")) notes.push("Pact Magic slots stay a separate pool: they can't become Sorcery Points or standard slots (§8).");
  return notes;
}
/* class features that let you replace an attack in the Attack action: only one may do so in a given Attack action (§4.2) */
const GB_ATTACK_REPLACERS = ["War Magic", "Improved War Magic"], GB_CANTRIP_EXTRA_ATTACK = ["Bladesinger", "College of Valor"];
const gbReplacers = v => [
  ...v.feats.filter(f => GB_ATTACK_REPLACERS.includes(f.f) || (f.f === "Extra Attack" && GB_CANTRIP_EXTRA_ATTACK.includes(f.mcsub))).map(f => `${f.f} (${f.mcsub || f.mc})`),
  ...(v.traits.includes("Breath Weapon") ? [`Breath Weapon (${v.race})`] : []),
];

function gestaltStackingHTML(c, v) {
  const rows = v.feats, L = c.characterLevel, tracks = gbTracks(c), out = [];
  /* Extra Attack (§4.2): the strongest one */
  const ea = rows.filter(f => /^Extra Attack/.test(f.f)).map(f => ({ n: GP.attacksFromFeature(f.f), src: `${f.f} (${f.mcsub ? f.mcsub + ", " : ""}${f.mc || ""} ${f.l})` }));
  const attacks = Math.max(1, ...ea.map(x => x.n)), best = ea.filter(x => x.n === attacks);
  out.push(`<li data-gbstack="attacks"><b>Attacks per Attack action: ${attacks}</b>${best.length ? ` <small class="muted">· ${esc(best.map(x => x.src).join("; "))}</small>` : ""}${ea.length > 1 ? `<div class="ft-desc">The strongest Extra Attack applies; the others add nothing (§4.2).</div>` : ""}</li>`);
  const replacers = gbReplacers(v);
  if (replacers.length) out.push(`<li data-gbstack="replace"><b>Replacing attacks</b><div class="ft-desc">${esc(replacers.join(", "))} can replace attacks; only one class feature may do so in a given Attack action (§4.2).</div></li>`);
  /* Weapon Mastery (§4.4): the greater count */
  const wm = tracks.map(t => [t.classId, GP.masteryCount(t.classId, t.level)]).filter(([, n]) => n);
  if (wm.length) out.push(`<li data-gbstack="mastery"><b>Weapon masteries: ${gbMasteryCount(c)}</b> <small class="muted">· ${esc(wm.map(([k, n]) => `${k} ${n}`).join(", "))}</small>${wm.length > 1 ? `<div class="ft-desc">The greater number, not the sum (§4.4). Choose them under Weapon Mastery above; class enhancements such as Tactical Master still apply.</div>` : ""}</li>`);
  /* Fighting Styles (§4.5) */
  const slots = gbStyleSlots(c), chosen = gbStyles(c);
  if (slots.length) out.push(`<li data-gbstack="styles"><b>Fighting Styles</b><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:6px">${slots.map((s, i) => `<label class="lbl" style="margin:0">${esc(s.label)}<select data-gbstyle="${i}"><option value="">Choose…</option>${gbStyleOptions(s).filter(k => k === chosen[i] || !chosen.includes(k)).map(k => `<option value="${esc(k)}" ${k === chosen[i] ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label>`).join("")}</div>
    ${chosen.filter(Boolean).map(k => `<div class="ft-desc"><b>${esc(k)}:</b> ${esc(gbStyleText(k))}</div>`).join("")}<div class="ft-desc">A different Fighting Style from each class; the same one can't be taken twice (§4.5).</div></li>`);
  /* Channel Divinity (§4.6): one pool */
  const cd = GP.sharedChannelDivinity(tracks);
  if (cd.uses) {
    const both = tracks.filter(t => GP.channelDivinityUses(t.classId, t.level)).length > 1;
    const supplier = cd.suppliers.length > 1 ? (cd.suppliers.includes(c.gestaltBuild.channelDivinity) ? c.gestaltBuild.channelDivinity : "") : cd.suppliers[0];
    out.push(`<li data-gbstack="cd"><b>Channel Divinity: ${cd.uses} use${cd.uses > 1 ? "s" : ""}${both ? ", shared" : ""}</b>${supplier ? ` <small class="muted">· recovered as a ${esc(supplier)}: one use on a Short Rest, all on a Long Rest</small>` : ""}
      ${cd.suppliers.length > 1 ? `<div class="row" style="margin-top:6px"><label class="lbl" style="margin:0">Both classes give ${cd.uses}: whose recovery?<select data-gbcd><option value="">Choose…</option>${cd.suppliers.map(k => `<option value="${esc(k)}" ${k === supplier ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label></div>` : ""}
      ${both ? `<div class="ft-desc">All both classes' Channel Divinity options, from one pool of the greater number of uses (§4.6).</div>` : ""}</li>`);
  }
  /* identical benefits on both tracks count once (§4) */
  const handled = new Set(["Extra Attack", "Extra Attack (2)", "Extra Attack (3)", "Weapon Mastery", "Fighting Style", "Channel Divinity", "Spellcasting", "Expertise", "Unarmored Defense", "Ability Score Improvement"]);
  const names = {}; rows.filter(f => f.track === "A" || f.track === "B").forEach(f => { (names[f.f] = names[f.f] || new Set()).add(f.track); });
  const dupes = Object.entries(names).filter(([n, s]) => s.size > 1 && !handled.has(n)).map(([n]) => n);
  if (dupes.length) out.push(`<li data-gbstack="dupes"><b>From both classes, counted once</b><div class="ft-desc">${esc(dupes.join(", "))}: identical benefits don't stack (§4).</div></li>`);
  if (names["Unarmored Defense"]?.size > 1) out.push(`<li data-gbstack="ud"><b>Unarmored Defense</b><div class="ft-desc">One base AC calculation, chosen under Combat: never DEX + CON + WIS (§4.3).</div></li>`);
  const res = v.S.res;
  if (res.length) out.push(`<li data-gbstack="res"><b>Resistances</b><div class="ft-desc">${esc(res.join(", "))}. The same resistance from two sources counts once (§4).</div></li>`);
  const notes = gbInteractions(c);
  return `<div class="sec"><div class="sec-h"><h3>Shared and non-stacking</h3></div><ul class="plain">${out.join("")}
    ${notes.map(n => `<li class="gb-note">${esc(n)}</li>`).join("")}</ul>
    <p class="hint">The DM adjudicates unintended interactions and infinite resource loops (§4); the Forge doesn't automate those.</p>${gbRulingsHTML(c)}</div>`;
}

/* 4.22: the campaign DM's rulings on those interactions */
function gbRulingsHTML(c) {
  const R = gbRulesFor(c); if (!R || !R.rulings.length) return "";
  return `<div data-gbrulings><b>Your DM's rulings</b><ul class="plain">${R.rulings.map(r => `<li class="gb-note">${esc(r.text)}${r.at ? ` <small class="muted">${esc(new Date(r.at).toLocaleDateString())}</small>` : ""}</li>`).join("")}</ul></div>`;
}
/* the same rules as plain sentences, for the printable sheet */
function gbStackingLines(c, v) {
  const ea = v.feats.filter(f => /^Extra Attack/.test(f.f)).map(f => GP.attacksFromFeature(f.f)), out = [`Attacks per Attack action: ${Math.max(1, ...ea)}${ea.length > 1 ? " (the strongest Extra Attack only)" : ""}.`];
  if (gbMasteryCount(c)) out.push(`Weapon masteries: ${gbMasteryCount(c)} (the greater count, not the sum).`);
  const styles = gbStyles(c).filter(Boolean); if (styles.length) out.push(`Fighting Styles: ${styles.join(", ")} (never the same one twice).`);
  const cd = GP.sharedChannelDivinity(gbTracks(c)); if (cd.uses) out.push(`Channel Divinity: ${cd.uses} uses${gbTracks(c).filter(t => GP.channelDivinityUses(t.classId, t.level)).length > 1 ? ", one shared pool" : ""}.`);
  if (gbReplacers(v).length) out.push("Only one class feature may replace attacks in a given Attack action.");
  out.push("One base AC calculation; identical benefits and resistances count once.");
  return [...out, ...gbInteractions(c)];
}

(function initGestaltStacking() {
  $("#rosterMain").addEventListener("change", e => {
    const t = e.target, c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild) return;
    if (t.dataset.gbstyle !== undefined) {
      const i = +t.dataset.gbstyle, styles = gbStyles(c);
      if (t.value && (!gbStyleOptions(gbStyleSlots(c)[i]).includes(t.value) || styles.some((s, j) => j !== i && s === t.value))) { renderRosterMain(); return; }
      styles[i] = t.value; c.fightStyles = styles; pcPersist(); renderRosterMain(); return;
    }
    if (t.matches("[data-gbcd]")) {
      const cd = GP.sharedChannelDivinity(gbTracks(c));
      if (t.value && cd.suppliers.includes(t.value)) c.gestaltBuild.channelDivinity = t.value; else delete c.gestaltBuild.channelDivinity;
      pcPersist(); renderRosterMain();
    }
  });
})();

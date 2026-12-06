/* 07dd-gestalt-homebrew.js: homebrew classes in Gestalt tracks (Phase 12, 12.9–12.14).
   A homebrew class (Homebrew tab, hbClassData) can be Class A or B. Its rules for Gestalt (hit die, saves, prerequisite,
   spellcasting, training, feat levels) are copied into the character (c.gestaltClasses), so the campaign server and other
   devices check it without the homebrew list (GP.withClassDefs). Its features, subclasses and spells come from the
   homebrew itself, as on a Standard sheet. A player in a shared campaign may pick one only when the DM approved it on the
   Sources tab (gestaltRules.classes); the DM can also allow or refuse 2014 subclasses (gestaltRules.legacy). */
/* a homebrew class's Gestalt rules, or null for core, book and pending classes. The shared rules derive them
   (GP.classDefFromHomebrew), so the campaign server can compare a player's copy with the DM's class. */
function gbClassDef(name) {
  if (GP.isCoreClass(name)) return null;
  const d = CLASS_DATA[name];
  if (!d?.hb || d.pend || d.hbx?.book) return null;
  return GP.classDefFromHomebrew(d.hbx);
}
/* why a class can't be a Gestalt class ("" when it can) */
function gbClassDefIssue(name) {
  if (GP.isCoreClass(name)) return "";
  const def = gbClassDef(name);
  return def ? GP.classDefError(name, def) : "Only finished homebrew classes can be Gestalt classes.";
}
/* the shared rules learn this device's homebrew classes, and a record's own copies (which win) */
function gbRegisterDefs(c) {
  const own = {};
  for (const k of Object.keys(CLASS_DATA)) { const def = gbClassDef(k); if (def && !GP.classDefError(k, def)) own[k] = def; }
  const rec = c?.gestaltClasses && typeof c.gestaltClasses === "object" && !Array.isArray(c.gestaltClasses) ? c.gestaltClasses : {};
  GP.registerClassDefs({ ...own, ...rec });
}
/* a track class this device has no data for (a homebrew class not shared here), or "" */
const gbMissingClass = c => (Array.isArray(c?.classTracks) ? c.classTracks : []).flatMap(t => Array.isArray(t?.classes) ? t.classes : []).map(e => e?.classId).find(k => k && !CLASS_DATA[k]) || "";
/* homebrew classes the builder offers: allowed by the campaign's sources and, for a party character, approved by the DM */
function gbHomebrewChoices(c) {
  const R = gbPartyRules(c);
  return campaignClassChoices("2024").filter(k => !GP.isCoreClass(k) && !gbClassDefIssue(k) && (!R || R.approval || R.classes.includes(k)));
}
/* the copies a record needs: one per track class that isn't a core class */
function gbRecordDefs(classes) {
  const out = {};
  for (const k of classes) if (k && !GP.isCoreClass(k)) { const def = gbClassDef(k); if (def) out[k] = def; }
  return Object.keys(out).length ? out : undefined;
}
/* a class's subclasses: for a party character, without 2014 subclasses when the DM turned them off */
function gbSubclassChoices(cls, c) {
  const R = gbPartyRules(c), refuse = !!R && !R.approval && !R.legacy;
  return campaignSubclassChoices("2024", cls).filter(e => !(refuse && GP.isLegacySubclassId(["2024", e[3] || (e[2] ? "homebrew" : "phb-2024"), cls, e[0]].join("|"))));
}
/* the DM's part of the Gestalt rules form: homebrew classes and 2014 subclasses */
function gbHomebrewRulesHTML(R, strictEdition = false) {
  const list = classList("2024").filter(k => !GP.isCoreClass(k) && CLASS_DATA[k]?.hb && !CLASS_DATA[k].hbx?.book);
  return `<fieldset><legend>Homebrew classes players may use as a Gestalt class</legend>${list.length ? list.map(k => { const why = gbClassDefIssue(k);
    return `<label class="check"><input type="checkbox" name="gclass" value="${esc(k)}" ${R.classes.includes(k) ? "checked" : ""} ${why ? "disabled" : ""}> ${esc(k)}${why ? ` <small class="muted">(${esc(why)})</small>` : ""}</label>`; }).join("")
    : `<p class="hint">No homebrew classes yet (Homebrew tab). The 12 core classes and the Artificer are always allowed.</p>`}
    <p class="hint">Gestalt adapts them to the 2024 rules: a subclass at level 3, and the class's hit die, saves and spellcasting as written.</p></fieldset>
    ${strictEdition ? "<p class=\"hint\">Legacy subclasses are unavailable with an edition lock.</p>" : `<label class="check"><input type="checkbox" name="glegacy" ${R.legacy ? "checked" : ""}> Allow 2014 subclasses (compatibility) for Gestalt characters</label>`}
    <label class="check"><input type="checkbox" name="gmulticlass" ${R.multiclass ? "checked" : ""}> Allow multiclassing inside a track (§16.1: a track can take a new class when levelling; a class is never on both tracks)</label>`;
}

/* 12.15: the Gestalt rules in the Compendium (Other rules, 2024), in the Forge's own words, built from the shared tables */
function gbCompendiumEntries() {
  const V = Object.keys(GP.GESTALT_VARIANTS), li = xs => `<ul>${xs.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const W = GP.GESTALT_ENCOUNTER_WEIGHTS;
  return [
    { name: "Gestalt characters", html: `<p>A Gestalt character advances in two classes at once, Class A and Class B, with one character level. Turn it on in the step-by-step builder (2024 rules only).</p>${li([
      "Proficiency bonus, XP and level-based features use the character level, never the two levels added together.",
      "Both classes need their usual multiclass prerequisite (a score of 13), checked on the starting scores after background increases.",
      "Hit points use the larger Hit Die of the two classes, once per level: its maximum at level 1, then its fixed value or a roll.",
      "Both classes give their armor, weapon and tool training. Each class takes its subclass at level 3.",
      "Both classes give all their features at each level. Features that don't stack are listed under Gestalt features and feats.",
      "The DM chooses which variants a campaign allows, and whether new Gestalt characters need approval (Tracker → Sources)."])}` },
    { name: "Gestalt variants", html: `<p>Each campaign uses one or more of three variants. Balanced is the default.</p>${li(V.map(v => `<b>${esc(gbVariantName(v))}</b>: ${esc(GB_VARIANT_TEXT[v])}`))}` },
    { name: "Gestalt features and feats", html: li([
      "Extra Attack doesn't stack: use the best one either class gives.",
      "Weapon Mastery uses the greater number of weapons, never the sum.",
      "Choose one base AC calculation (armor, Unarmored Defense of one class, or a subclass's own).",
      "Channel Divinity from both classes is one pool, the larger number of uses.",
      "Feats: when both classes give one at the same level, take one (Restrained, Balanced) or both (Heroic). Feats at different levels are all kept.",
      "Expertise from each class goes on different skills.",
      "Anything else the Forge marks as “count its uses by hand”, or an interaction the rules don't cover, is for the DM to decide."]) },
    { name: "Gestalt spellcasting", html: li([
      "Each class prepares and casts its own spells with its own ability, spell save DC and attack.",
      "Restrained and Balanced share one pool of spell slots: the better of the two classes' progressions. Heroic keeps a pool for each class.",
      "Pact Magic is always its own pool (Restrained halves it when the other class also has Spellcasting).",
      "One Concentration effect at a time, and one spell with a spell slot per turn, as for any character.",
      "A material component without a cost can be replaced by the casting class's focus; one with a cost can't."]) },
    { name: "Gestalt encounters and homebrew", html: li([
      `For encounter difficulty a Gestalt character counts as more than one normal character of its level: ${esc(gbEncWeightsText(W))}. The DM can change these per campaign.`,
      "XP awards don't change: the monsters' own XP, shared as usual.",
      "A homebrew class can be a Gestalt class once the DM approves it for the campaign; it's adapted to the 2024 rules (a subclass at level 3).",
      "2014 subclasses (compatibility) are allowed unless the DM turns them off."]) },
  ];
}

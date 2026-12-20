/* 07d1-gestalt-builder.js: Gestalt mode of the step-by-step builder (Gestalt Campaign Rules 2024, §§1–3, 16 and 17).
   CB.cls is Class A and CB.clsB is Class B, so the species, background and background-bonus steps of the
   Standard builder (07d-builder.js) are reused unchanged. Only 2024 rules; the 12 core classes. */
const GP = CharacterProgression;
const GB_STEPS = ["Species", "Classes", "Background", "Abilities", "Training", "Equipment", "Review"];
const GB_VARIANT_TEXT = {
  restrained: "Two starting saves, the higher class skill count, one feat when both classes grant one at the same level, the better spell slot progression, halved Pact slots alongside Spellcasting, 3 attunement slots.",
  balanced: "Two starting saves, the higher class skill count + 1, one feat when both classes grant one at the same level, the better spell slot progression, a separate Pact Magic pool, 3 attunement slots. Recommended.",
  heroic: "Both classes' saves and class skills, both feats when they overlap, separate spell slot pools, a separate Pact Magic pool, 4 attunement slots. For mythic or planar campaigns.",
};
const gbVariantName = v => v[0].toUpperCase() + v.slice(1);
/* Gestalt is 2024 only (§ title page) and off when the campaign uses 2014 rules. */
/* Phase 10: the campaign's Gestalt rules while signed in to a shared campaign (null on this device alone: no limits) */
/* the DM isn't limited by their own rules: they may make and save any character */
const gbCampaignRules = () => { if (!window.Portal?.cloud || typeof Portal.gestaltRules !== "function" || Portal.isDM()) return null; const v = Portal.gestaltRules(); return v === null ? null : GP.normalizeGestaltRules(v); };
/* the rules that apply to a saved character: the shared campaign's, or the Tracker campaign on this device whose party has it */
function gbRulesFor(c) {
  if (window.Portal?.cloud) return typeof Portal.gestaltRules === "function" ? GP.normalizeGestaltRules(Portal.gestaltRules()) : null;
  const k = Store.list().find(x => (x.party || []).some(p => p.pcId === c.id));
  return k ? GP.normalizeGestaltRules(k.gestaltRules) : null;
}
/* A character is the player's own until it's added to the campaign's party (owner, 2026-12-02): anyone may build any
   Gestalt character, and the campaign's Gestalt rules apply only to a character in its party (the server checks them
   when one joins and while it's there). gbPartyRules(c): those rules for c, or null when c isn't in the party. */
const gbPartyRules = c => c && typeof window.Portal?.inParty === "function" && window.Portal.inParty(c.id) ? gbCampaignRules() : null;
const gbVariantAllowed = () => true;
const gbAvailable = () => true;
/* why this campaign's party wouldn't take c ("" when it would, or when there's no campaign) */
const gbPartyProblem = c => { const R = gbCampaignRules(); return R ? GP.gestaltCampaignError(R, c, {}) : ""; };
/* the core classes and the Artificer, then homebrew classes (Phase 12; a party character's must be approved) */
const gbClassChoices = c => { gbRegisterDefs(); return [...campaignClassChoices("2024").filter(k => GP.isCoreClass(k)), ...gbHomebrewChoices(c)]; };
const gbTrackClass = id => id === "A" ? CB.cls : CB.clsB;
const gbSubKey = id => id === "A" ? "subA" : "subB";
/* Source-qualified subclass ids: edition | source | class | subclass. Built-ins use phb-2024. */
function gbSubclassId(cls, name) {
  const entry = gbSubclassChoices(cls).find(([n]) => n === name);
  if (!entry) return "";
  const [, , homebrew, book] = entry;
  return ["2024", book || (homebrew ? "homebrew" : "phb-2024"), cls, name].join("|");
}
const gbSubclassName = id => typeof id === "string" ? id.split("|").slice(3).join("|") : "";

function gbStart(on) {
  CB.gestalt = !!on && gbAvailable();
  if (CB.gestalt && !gbVariantAllowed(CB.variant)) CB.variant = Object.keys(GP.GESTALT_VARIANTS).find(gbVariantAllowed) || "balanced";
  if (CB.gestalt) { CB.ed = "2024"; CB.bonus = "flex"; if (!GP.GESTALT_VARIANTS[CB.variant]) CB.variant = GP.DEFAULT_GESTALT_VARIANT; }
  if (!CB.gestalt) CB.editId = null;
}
function gbReset() {
  if (!gbClassChoices().includes(CB.cls)) { CB.cls = ""; CB.subA = ""; }
  if (!gbClassChoices().includes(CB.clsB) || CB.clsB === CB.cls) { CB.clsB = ""; CB.subB = ""; }
  if (!GP.ABILITY_METHODS[CB.gMethod]) CB.gMethod = "point-buy-32";
  if (!CB.pb) CB.pb = Object.fromEntries(AB.map(a => [a, 8]));
}

/* ---- abilities ---- */
function gbBase() {
  const m = GP.ABILITY_METHODS[CB.gMethod];
  if (m.budget) return Object.fromEntries(AB.map(a => [a, clamp(parseInt(CB.pb[a]) || 8, 8, 15)]));
  if (CB.gMethod === "manual") return Object.fromEntries(AB.map(a => [a, clamp(parseInt((CB.gManual || {})[a]) || 10, 3, 20)]));
  return Object.fromEntries(AB.map(a => [a, CB.assignIdx[a] != null && CB.pool ? CB.pool[CB.assignIdx[a]] : null]));
}
function gbBonus() {
  const B = bgInfo(CB.ed, CB.bg), out = Object.fromEntries(AB.map(a => [a, 0]));
  cbFix24();
  if (CB.bgSpread === "111" && B && B.ab) B.ab.forEach(a => out[a] += 1);
  else { if (CB.plus2) out[CB.plus2] += 2; if (CB.plus1) out[CB.plus1] += 1; }
  return out;
}
const gbScores = () => GP.finalScores({ base: gbBase(), bonus: gbBonus() });
function gbAbilityIssues() {
  const base = gbBase(), m = GP.ABILITY_METHODS[CB.gMethod], issues = [];
  if (!AB.every(a => base[a] != null)) return ["Assign every ability score."];
  if (m.budget && GP.pointBuyCost(base) > m.budget) issues.push(`You've spent ${GP.pointBuyCost(base)} of ${m.budget} points.`);
  const scores = gbScores();
  for (const cls of [CB.cls, CB.clsB]) if (!GP.meetsPrerequisites(cls, scores)) issues.push(`${cls} needs ${mcPrereqText(cls)}.`);
  return issues;
}
/* Abilities the two classes need first (their prerequisites), then their main abilities. */
function gbAutoOrder() {
  const A = classData("2024", CB.cls), B = classData("2024", CB.clsB);
  const need = [CB.cls, CB.clsB].flatMap(k => (GP.GESTALT_PREREQUISITES[k] || gbClassDef(k)?.prereq || []).map(group => group[0]));
  return [...need, ...A.pri, ...B.pri, ...AB].filter((a, i, all) => all.indexOf(a) === i);
}
function gbSetMethod(method) {
  CB.gMethod = method; CB.assignIdx = {}; CB.rolls = null;
  if (method === "manual" && !CB.gManual) CB.gManual = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
  const m = GP.ABILITY_METHODS[method];
  CB.pool = m.array ? [...m.array] : null;
}

/* ---- training (§3.2, §3.3) ---- */
const gbSaveOptions = () => GP.saveOptions(CB.variant, CB.cls, CB.clsB);
function gbSaves() {
  const o = gbSaveOptions();
  if (o.combined) return o.combined;
  return o.groups.map((group, i) => group.includes(CB.gSaves?.[i]) ? CB.gSaves[i] : group.length === 1 ? group[0] : null);
}
function gbAllowedSkills() {
  const R = cbR();
  if (R && R.extraSkills) return new Set(ALL_SKILLS);
  return new Set([CB.cls, CB.clsB].flatMap(k => classData("2024", k).skills[0]));
}
function gbSkillChoices() { const lk = cbLocked(); return [...gbAllowedSkills()].filter(s => !lk.has(s)).sort(); }
function gbNeed() {
  const R = cbR(), count = GP.classSkillCount(CB.variant, classData("2024", CB.cls).skills[1], classData("2024", CB.clsB).skills[1]);
  return Math.min(count + ((R && R.extraSkills) || 0), gbSkillChoices().length);
}

/* Expertise (§3.4): each class's own picks, in different skills you're proficient in. */
const gbProficient = () => new Set([...cbLocked(), ...CB.skills]);
/* the proficient skills a class's Expertise may go on (Wizard Scholar: its six skills) */
const gbExpPool = cls => [...gbProficient()].filter(s => GP.expertiseAllowed(cls, s)).sort();
function gbExpNeed() {
  const free = (cls, other) => gbExpPool(cls).filter(s => !gbExp(other).includes(s)).length;
  return { [CB.cls]: Math.min(GP.expertiseCount(CB.cls, CB.level), free(CB.cls, CB.clsB)),
    [CB.clsB]: Math.min(GP.expertiseCount(CB.clsB, CB.level), free(CB.clsB, CB.cls)) };
}
const gbExp = cls => (CB.gExp && CB.gExp[cls]) || [];
/* Hit points (§2): fixed, or a roll of the larger die for each level after the first. */
const gbDie = () => GP.gestaltHitDie(CB.cls, CB.clsB);
function gbHpValid() { return CB.hpMethod !== "rolled" || (Array.isArray(CB.hpRolls) && CB.hpRolls.length === CB.level - 1 && CB.hpRolls.every(d => d >= 1 && d <= gbDie())); }

/* ---- validation ---- */
function gbClassIssues() {
  const issues = [];
  if (!CB.cls || !CB.clsB) issues.push("Choose Class A and Class B.");
  else if (CB.cls === CB.clsB) issues.push("Choose two different classes.");
  if (CB.level >= 3) for (const id of ["A", "B"]) {
    const cls = gbTrackClass(id);
    if (cls && !gbSubclassId(cls, CB[gbSubKey(id)])) issues.push(`Choose a ${cls} subclass (level 3 and up).`);
  }
  return issues;
}
function gbTrainingIssues() {
  const issues = [];
  if (gbSaves().some(a => !a)) issues.push("Choose both saving throws.");
  if (CB.skills.size !== gbNeed()) issues.push(`Choose ${gbNeed()} class skills.`);
  const need = gbExpNeed();
  for (const cls of [CB.cls, CB.clsB]) if (gbExp(cls).length !== need[cls]) issues.push(`Choose ${need[cls]} ${cls} Expertise skill${need[cls] === 1 ? "" : "s"}.`);
  if (!gbHpValid()) issues.push(`Roll hit points for levels 2 to ${CB.level}.`);
  return issues;
}
function gbRecord() {
  const level = clamp(CB.level, 1, 20);
  const track = id => ({ id, classes: [{ classId: gbTrackClass(id), level, ...(level >= 3 ? { subclassId: gbSubclassId(gbTrackClass(id), CB[gbSubKey(id)]) } : {}) }] });
  return {
    id: CB.editId || uid("pc"), name: CB.name.trim().slice(0, 60) || fullName(makeRng("nm", newSeed()), CB.gender), gender: CB.gender,
    ed: "2024", ruleset: "gestalt", rulesVersion: GP.GESTALT_RULES_VERSION, gestaltVariant: CB.variant, characterLevel: level,
    race: CB.race, sub: CB.sub || undefined, bg: CB.bg, align: CB.align,
    classTracks: [track("A"), track("B")], gestaltClasses: gbRecordDefs([CB.cls, CB.clsB]), gestaltConvertedFrom: gbConvertedFrom(),
    gestaltOptions: { allowMulticlassing: false, abilityScoreMethod: CB.gMethod, startingEquipmentTrack: CB.equip },
    gestaltBuild: {
      abilities: { method: CB.gMethod, base: gbBase(), bonus: gbBonus(), ...(CB.gMethod === "rolled" && CB.rolls ? { rolls: CB.rolls.map(x => x.d) } : {}) },
      saves: gbSaves(), skills: [...CB.skills],
      expertise: [CB.cls, CB.clsB].flatMap(cls => gbExp(cls).map(skill => ({ skill, classId: cls }))),
      hp: CB.hpMethod === "rolled" ? { method: "rolled", rolls: [...CB.hpRolls] } : { method: "fixed" },
      ...(CB.acBase ? { acBase: CB.acBase } : {}), speciesSkill: cbSpeciesSkill() || undefined, bgGold50: !!CB.bgGold50 || undefined,
    },
  };
}
/* Every problem with the build, catalog checks first, then the shared record checks. */
function gbIssues() {
  const issues = [...gbClassIssues()];
  if (!issues.length) issues.push(...gbAbilityIssues(), ...gbTrainingIssues());
  if (!CB.race || !CB.bg) issues.push("Choose a species and a background.");
  if (!["A", "B"].includes(CB.equip)) issues.push("Choose one class's starting equipment.");
  if (!issues.length) { const e = GP.gestaltRecordError(gbRecord()); if (e) issues.push(e); }
  return issues;
}

/* Expertise must stay on proficient skills, within each class's count, and never on the other class's picks. */
function gbExpPrune() {
  const P = gbProficient(), need = gbExpNeed(), out = {};
  for (const cls of [CB.cls, CB.clsB]) {
    const taken = new Set(Object.entries(out).flatMap(([, v]) => v));
    out[cls] = gbExp(cls).filter(s => P.has(s) && GP.expertiseAllowed(cls, s) && !taken.has(s)).slice(0, need[cls]);
  }
  CB.gExp = out;
}
function gbCanNext() {
  if (CB.step === 1) return !gbClassIssues().length;
  if (CB.step === 3) return !gbAbilityIssues().length;
  if (CB.step === 4) return !gbTrainingIssues().length;
  if (CB.step === 5) return ["A", "B"].includes(CB.equip);
  return null; /* the Standard check */
}
function gbEnter() {
  if (CB.step === 3) { if (!CB.pool && GP.ABILITY_METHODS[CB.gMethod].array) CB.pool = [...GP.ABILITY_METHODS[CB.gMethod].array]; cbFix24(); }
  if (CB.step === 4) {
    const ok = new Set(gbSkillChoices()); [...CB.skills].forEach(s => { if (!ok.has(s)) CB.skills.delete(s); });
    gbExpPrune();
    if (CB.hpMethod === "rolled" && !gbHpValid()) CB.hpRolls = null;
  }
  if (CB.step === 5 && !["A", "B"].includes(CB.equip)) CB.equip = "A";
}

/* what the shared campaign's rules allow, said in the builder */
function gbCampaignRulesHint() {
  const R = gbCampaignRules(); if (!R) return "";
  const parts = ["Your characters stay yours until you add one to the party; this campaign's Gestalt rules only apply there.",
    R.mode === "gestalt" ? "Its party is for Gestalt characters only." : R.mode === "mixed" ? "Its party takes Standard and Gestalt characters." : R.approval ? "Its party is Standard only: a Gestalt character waits for your DM's approval." : "Its party is Standard only.",
    R.mode !== "standard" ? `Variants: ${R.variants.map(gbVariantName).join(", ")}.` : "", R.mode !== "standard" && R.approval ? "Gestalt characters joining it wait for your DM's approval." : ""];
  return `<p class="hint" data-gbrulesnote>${esc(parts.filter(Boolean).join(" "))}</p>`;
}
/* ---- the step bodies ---- */
function gbToggleHTML() {
  if (CB.ed !== "2024" || !gbAvailable()) return "";
  return `<div class="field gb-box"><label class="check"><input type="checkbox" data-gbon ${CB.gestalt ? "checked" : ""}><span><b>Enable Gestalt Rules</b> <span class="tag">House rules</span></span></label>
    ${CB.gestalt ? `<div class="seg" role="radiogroup" aria-label="Gestalt variant" style="margin-top:8px">${Object.keys(GP.GESTALT_VARIANTS).map(v => `<label class="opt" title="${esc(GB_VARIANT_TEXT[v])}"><input type="radio" name="gbVariant" value="${v}" ${CB.variant === v ? "checked" : ""} ${gbVariantAllowed(v) ? "" : "disabled"}><span>${gbVariantName(v)}</span></label>`).join("")}</div>
    <p class="hint">Two classes advance together at every level, and you stay one character level: a level 5 Fighter/Wizard is a level 5 character with both classes' level 5 features. <b>${gbVariantName(CB.variant)}:</b> ${esc(GB_VARIANT_TEXT[CB.variant])}</p>
    ${gbCampaignRulesHint()}${gbConvertNote()}`
    : `<p class="hint" style="margin-bottom:0">Gestalt: two classes at once, one character level (homebrew rules, 2024 only).</p>${gbCampaignRules()?.mode === "gestalt" ? `<p class="hint" data-gbonlynote style="color:var(--gold, #d4a24c)"><b>Your campaign's party takes Gestalt characters only.</b> Tick Enable Gestalt Rules before you build, or the DM's server will refuse a Standard character.</p>` : ""}`}</div>`;
}
function gbClassCard(k) {
  const d = classData("2024", k), slot = k === CB.cls ? "A" : k === CB.clsB ? "B" : "", other = CB.gPick === "A" ? CB.clsB : CB.cls;
  return `<button type="button" class="pick ${slot ? "on" : ""}" data-gbcls="${esc(k)}" ${k === other ? "disabled" : ""}><b>${esc(k)}${slot ? ` <span class="tag gold">Class ${slot}</span>` : ""}</b><small>d${d.hd} hit die · needs ${esc(mcPrereqText(k))}</small><small>${esc(CLASS_DESC[k] || "")}</small>${k === other ? `<small class="why">Already Class ${CB.gPick === "A" ? "B" : "A"}</small>` : ""}</button>`;
}
function gbSubSelect(id) {
  const cls = gbTrackClass(id); if (!cls) return "";
  const list = gbSubclassChoices(cls), cur = CB[gbSubKey(id)];
  return `<label class="lbl">${esc(cls)} subclass<select data-gbsub="${id}"><option value="">Choose…</option>${list.map(([n, , hb, book]) => `<option value="${esc(n)}" ${n === cur ? "selected" : ""}>${esc(n)}${book ? ` · ${esc(dmBook(book).name)}` : hb ? " · Homebrew" : ""}</option>`).join("")}</select></label>`;
}
function gbBodyClasses() {
  if (!CB.gPick) CB.gPick = "A";
  const slot = id => { const k = gbTrackClass(id); return `<label class="opt"><input type="radio" name="gbPick" value="${id}" ${CB.gPick === id ? "checked" : ""}><span>Class ${id}: ${k ? esc(k) : "not chosen"}</span></label>`; };
  return `<p class="hint" style="margin-top:0">Pick two different classes. Both advance at every level; neither is subordinate. Each needs its normal multiclass ability scores (§1.1).</p>
    <div class="field row"><div style="flex:0 0 140px"><label>Character level</label><input type="number" min="1" max="20" data-gblevel value="${CB.level}"></div>
      <div><label>Choosing</label><div class="seg" role="radiogroup" aria-label="Class being chosen">${slot("A")}${slot("B")}</div></div></div>
    ${searchableChoices("Search classes", gbClassChoices().map(gbClassCard).join(""))}
    ${CB.cls || CB.clsB ? `<div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px">${["A", "B"].filter(gbTrackClass).map(id => `<button class="btn sm" type="button" data-gbprog="${id}" style="flex:0 0 auto">${esc(gbTrackClass(id))} progression</button>`).join("")}</div>` : ""}
    ${CB.level >= 3 ? `<div class="cb-abil" style="margin-top:12px">${gbSubSelect("A")}${gbSubSelect("B")}</div><p class="hint">Level 3 and up: one subclass for each class (§5).</p>` : `<p class="hint">Subclasses are chosen at level 3.</p>`}`;
}
function gbBodyAbilities() {
  const m = GP.ABILITY_METHODS[CB.gMethod], base = gbBase(), ok = AB.every(a => base[a] != null);
  const seg = `<div class="seg" style="margin-bottom:12px;flex-wrap:wrap">${Object.entries(GP.ABILITY_METHODS).map(([v, x]) => `<label class="opt"><input type="radio" name="gbMethod" value="${v}" ${CB.gMethod === v ? "checked" : ""}><span>${esc(x.label)}</span></label>`).join("")}</div>`;
  let body = "";
  if (CB.gMethod === "manual") {
    body = `<div class="cb-abil">${AB.map(a => `<label class="lbl">${AB_FULL[a]}<input type="number" min="3" max="20" data-gbman="${a}" value="${base[a]}"></label>`).join("")}</div>
      <p class="hint">Type each score from 3 to 20, before background increases: for scores your DM rolled or set.</p>`;
  } else if (m.budget) {
    const spent = GP.pointBuyCost(base);
    body = `<div class="cb-abil">${AB.map(a => `<label class="lbl">${AB_FULL[a]}<input type="number" min="8" max="15" data-gbpb="${a}" value="${base[a]}"></label>`).join("")}</div>
      <p class="hint">Points spent: <span class="cb-count ${spent > m.budget ? "over" : ""}" data-gbspent>${spent} / ${m.budget}</span>. Scores 8 to 15 before background increases; 14 costs 7 and 15 costs 9.</p>`;
  } else {
    if (CB.gMethod === "rolled") body += `<div class="row" style="margin-bottom:10px"><button class="btn" type="button" data-cbroll style="flex:0 0 auto">🎲 Roll 4d6, drop lowest</button>${CB.rolls ? `<span class="hint" style="margin:0">${esc(CB.rolls.map(x => `[${x.d.join(",")}]→${x.t}`).join("  "))}</span>` : `<span class="hint" style="margin:0">Roll a pool of six scores, then assign them.</span>`}</div>`;
    if (CB.pool) body += `<div class="cb-abil">${AB.map(a => `<label class="lbl">${AB_FULL[a]}<select data-cbassign="${a}"><option value="">—</option>${CB.pool.map((v, i) => `<option value="${i}" ${CB.assignIdx[a] === i ? "selected" : ""} ${CB.assignIdx[a] !== i && Object.entries(CB.assignIdx).some(([k, j]) => k !== a && j === i) ? "disabled" : ""}>${v}</option>`).join("")}</select></label>`).join("")}</div>
      <div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-gbauto style="flex:0 0 auto">Auto-assign for ${esc(CB.cls)} / ${esc(CB.clsB)}</button><button class="btn sm" type="button" data-cbclear style="flex:0 0 auto">Clear</button></div>`;
  }
  const fin = ok ? gbScores() : null, need = new Set(gbAutoOrder().slice(0, 3));
  const prereq = fin ? `<ul class="gb-prereq">${[CB.cls, CB.clsB].map(k => { const met = GP.meetsPrerequisites(k, fin); return `<li class="${met ? "ok" : "bad"}">${met ? "✓" : "✗"} ${esc(k)} needs ${esc(mcPrereqText(k))}</li>`; }).join("")}</ul>` : "";
  const prev = fin ? `<div class="chips" style="margin-top:14px">${AB.map(a => `<span class="tag ${need.has(a) ? "gold" : ""}">${AB_NAME[a]} ${fin[a]} (${sgn(mod(fin[a]))})</span>`).join("")}</div><p class="hint">One set of scores shared by both classes, after background increases. Prerequisites count the background increases.</p>${prereq}` : "";
  return seg + body + cbBonus24() + prev;
}
function gbBodyTraining() {
  const R = cbR(), o = gbSaveOptions(), saves = gbSaves(), lk = cbLocked(), choices = gbSkillChoices(), need = gbNeed();
  const nA = classData("2024", CB.cls).skills[1], nB = classData("2024", CB.clsB).skills[1];
  const rule = { "higher": `the higher of ${nA} and ${nB}`, "higher-plus-one": `the higher of ${nA} and ${nB}, plus one`, "combined": `${nA} + ${nB}` }[GP.GESTALT_VARIANTS[CB.variant].classSkills];
  const saveHTML = o.combined
    ? `<p>${saves.map(a => `<span class="tag gold">${AB_NAME[a]}</span>`).join(" ")}</p><p class="hint">Heroic keeps both classes' starting saves.</p>`
    : o.groups.map((group, i) => `<div class="field"><label>${i ? "From STR, INT or CHA" : "From DEX, CON or WIS"}</label><div class="seg" role="radiogroup" aria-label="${i ? "Strength, Intelligence or Charisma save" : "Dexterity, Constitution or Wisdom save"}">${group.map(a => { const from = [CB.cls, CB.clsB].filter(k => GP.classSavesOf(k).includes(a)); return `<label class="opt"><input type="radio" name="gbSave${i}" value="${a}" ${saves[i] === a ? "checked" : ""}><span>${AB_FULL[a]}${from.length ? ` <small>(${esc(from.join(" / "))})</small>` : ""}</span></label>`; }).join("")}</div></div>`).join("")
      + `<p class="hint">Two saves: one from each group (§3.2). The classes that normally give each save are shown in brackets.</p>`;
  const speciesOptions = (R.skillChoices || []).filter(s => !bgSkills(CB.ed, CB.bg).includes(s));
  return `<div class="sec"><div class="sec-h"><h3>Saving throws</h3></div>${saveHTML}</div>
    <div class="sec"><div class="sec-h"><h3>Class skills</h3></div>
    ${speciesOptions.length ? `<label class="field">Keen Senses proficiency<select data-cbspecies-skill>${speciesOptions.map(s => `<option value="${esc(s)}" ${cbSpeciesSkill() === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>` : ""}
    <p class="hint" style="margin-top:0">Already proficient from your background${R && R.skills ? " and species" : ""}: ${[...lk].join(", ") || "none"}.</p>
    <p style="margin:0 0 8px">Pick <span class="cb-count ${CB.skills.size > need ? "over" : ""}">${CB.skills.size} / ${need}</span>: ${esc(rule)}${R && R.extraSkills ? `, plus ${R.extraSkills} from your species (any skill)` : `, from the ${esc(CB.cls)} and ${esc(CB.clsB)} lists`} (§3.3).</p>
    <div class="cb-skills">${choices.map(s => `<label class="check" style="margin-bottom:4px"><input type="checkbox" data-gbsk="${esc(s)}" ${CB.skills.has(s) ? "checked" : ""}><span><b>${esc(s)}</b> <small>${AB_NAME[SKILLS[s]]}</small></span></label>`).join("")}</div>
    <p class="hint">Armor, weapon and tool training from both classes combine. Fighting Styles and Weapon Mastery are chosen on the Gestalt sheet in a later update.</p></div>
    ${gbExpertiseHTML()}${gbHpHTML()}`;
}
function gbExpertiseHTML() {
  const need = gbExpNeed();
  const blocks = [CB.cls, CB.clsB].filter(cls => GP.expertiseCount(cls, CB.level)).map(cls => {
    const other = new Set(gbExp(cls === CB.cls ? CB.clsB : CB.cls)), mine = gbExp(cls);
    return `<p style="margin:10px 0 6px">${esc(cls)} Expertise: pick <span class="cb-count">${mine.length} / ${need[cls]}</span></p>
      <div class="cb-skills">${gbExpPool(cls).map(s => `<label class="check" style="margin-bottom:4px"><input type="checkbox" data-gbexp="${esc(cls)}" data-skill="${esc(s)}" ${mine.includes(s) ? "checked" : ""} ${other.has(s) ? "disabled" : ""}><span><b>${esc(s)}</b>${other.has(s) ? ` <small>(${esc(cls === CB.cls ? CB.clsB : CB.cls)} Expertise)</small>` : ""}</span></label>`).join("")}</div>`;
  });
  if (!blocks.length) return "";
  return `<div class="sec"><div class="sec-h"><h3>Expertise</h3></div>${blocks.join("")}
    <p class="hint">Expertise from both classes, in different skills you're proficient in. Proficiency is never multiplied more than once for a check (§3.4).</p></div>`;
}
function gbHpHTML() {
  const die = gbDie(), fixed = GP.fixedHitPoints(die), con = mod(gbScores().con), rolled = CB.hpMethod === "rolled";
  const base = GP.baseHitPoints(die, CB.level, con, rolled && gbHpValid() ? CB.hpRolls : null);
  return `<div class="sec"><div class="sec-h"><h3>Hit points</h3></div>
    <p class="hint" style="margin-top:0">The larger Hit Die, d${die}: ${die} + CON at level 1, then ${fixed} (fixed) or a d${die} roll + CON each level, CON added once (§2).</p>
    ${CB.level > 1 ? `<div class="seg" role="radiogroup" aria-label="Hit points"><label class="opt"><input type="radio" name="gbHp" value="fixed" ${rolled ? "" : "checked"}><span>Fixed (${fixed} a level)</span></label><label class="opt"><input type="radio" name="gbHp" value="rolled" ${rolled ? "checked" : ""}><span>Rolled</span></label></div>` : ""}
    ${rolled && CB.level > 1 ? `<div class="row" style="margin-top:8px"><button class="btn" type="button" data-gbhproll style="flex:0 0 auto">🎲 Roll ${CB.level - 1}d${die}</button><span class="hint" style="margin:0" data-gbhprolls>${gbHpValid() ? esc(CB.hpRolls.join(", ")) : "Roll for levels 2 to " + CB.level + "."}</span></div>` : ""}
    <p>Hit points before features: <b data-gbhpbase>${gbHpValid() ? base : "—"}</b> (${CB.level}d${die} Hit Dice)</p></div>`;
}
function gbBodyEquipment() {
  const B = bgInfo(CB.ed, CB.bg) || {};
  const card = id => { const k = gbTrackClass(id); return `<button type="button" class="pick ${CB.equip === id ? "on" : ""}" data-gbequip="${id}" aria-pressed="${CB.equip === id}"><b>${esc(k)} equipment</b><small>${esc(classData("2024", k).kit.join(", "))}</small></button>`; };
  const bgLine = CB.bgGold50 ? "50 gp instead of the background's equipment" : (B.gear || []).join(", ") || "none";
  return `<p class="hint" style="margin-top:0">Choose the starting equipment of one class, not both (§1.5). Your background's equipment is added as usual.</p>
    <div class="pick-grid">${card("A")}${card("B")}</div>
    <p class="hint">Background (${esc(CB.bg)}): ${esc(bgLine)}${B.gp && !CB.bgGold50 ? `, ${B.gp} gp` : ""}.</p>`;
}
function gbHeadline() {
  const subs = CB.level >= 3 ? ` • ${[CB.subA, CB.subB].map(esc).join(" / ")}` : "";
  return `Level ${CB.level} ${esc(CB.cls)} / ${esc(CB.clsB)}${subs} • Gestalt (${gbVariantName(CB.variant)}) • 2024`;
}
function gbBodyReview() {
  if (!CB.gender) CB.gender = "male";
  const issues = gbIssues(), ok = AB.every(a => gbBase()[a] != null), fin = ok ? gbScores() : null, B = bgInfo(CB.ed, CB.bg) || {};
  return `${gbConvertNote()}<div class="field"><label>Gender</label><div class="seg" role="radiogroup" aria-label="Gender">${GENDERS.map(([v, l]) => `<label class="opt"><input type="radio" name="cbGender" value="${v}" ${CB.gender === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>
  <div class="field"><label>Name</label><div class="row"><input type="text" data-cbname value="${esc(CB.name)}" placeholder="Random"><button class="btn" type="button" data-cbnamerand style="flex:0 0 auto" title="Random name">🎲</button></div></div>
  <div class="field"><label>Alignment</label><select data-cbalign>${ALIGN.map(a => `<option ${CB.align === a ? "selected" : ""}>${a}</option>`).join("")}</select></div>
  <div class="sec"><div class="sec-h"><h3>Summary</h3></div>
    <p><b data-gbheadline>${gbHeadline()}</b><br>
    ${esc(subLabel(CB.ed, CB.race, CB.sub))} · ${esc(CB.bg)} · ${esc(GP.ABILITY_METHODS[CB.gMethod].label)}<br>
    ${fin ? AB.map(a => `${AB_NAME[a]} ${fin[a]}`).join(" · ") : ""}<br>
    Saves: ${gbSaves().filter(Boolean).map(a => AB_NAME[a]).join(", ")}<br>
    Skills: ${[...cbLocked(), ...CB.skills].join(", ")}<br>
    Equipment: ${esc(gbTrackClass(CB.equip) || "")} starting equipment${CB.bgGold50 ? ", 50 gp from the background" : B.gear ? `, ${esc(CB.bg)} equipment` : ""}</p>
    ${issues.length ? `<ul class="gb-issues" role="alert">${issues.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="hint">Ready. One character level ${CB.level}: proficiency bonus ${sgn(GP.proficiencyBonus(CB.level))}.</p>`}
  </div>`;
}
function gbBody() {
  return [null, gbBodyClasses, null, gbBodyAbilities, gbBodyTraining, gbBodyEquipment, gbBodyReview][CB.step]?.() ?? null;
}

async function gbCreate() {
  if (!gbAvailable()) { gbStart(false); cbStart(); toast("Gestalt needs the 2024 rules."); return; }
  const issues = gbIssues(); if (issues.length) { toast(issues[0]); renderCB(); return; }
  const rec = gbRecord(), saved = PCS.roster.find(x => x.id === rec.id), old = saved || (currentPC?.id === rec.id ? currentPC : null);
  const rules = currentSourceRules();
  if (rules?.strict && (!saved || saved.race !== rec.race || saved.sub !== rec.sub) &&
      (rules.edition !== "2024" || !campaignRaceChoices("2024").includes(rec.race) ||
        !!rec.sub && !campaignLineageChoices("2024", rec.race).includes(rec.sub))) {
    toast("Review your species against the current campaign rules."); return;
  }

  /* §1.1: class choices are permanent unless the DM permits retraining. Changing a saved character's classes asks for that
     approval and records it in the character's history. */
  const names = r => r.classTracks.map(t => t.classes[0].classId).join(" / "), set = r => r.classTracks.map(t => t.classes[0].classId).sort().join();
  const retrain = saved && GP.isGestalt(saved) && saved.classTracks && set(saved) !== set(rec);
  if (retrain && !(await confirmBox("Retrain classes?", `Gestalt class choices are permanent unless your DM allows retraining (§1.1). Has your DM approved changing ${names(saved)} to ${names(rec)}?`, "DM approved"))) return;
  if (retrain && Array.isArray(old.prepared)) { const keep = new Set(rec.classTracks.map(t => t.classes[0].classId)); rec.prepared = old.prepared.filter(p => !p || !p.cls || keep.has(p.cls)); }
  if (old) rec.gestaltHistory = [...(Array.isArray(old.gestaltHistory) ? old.gestaltHistory : []), ...(retrain ? [{ kind: "retrain", from: names(saved), to: names(rec), at: new Date().toISOString() }] : [])].slice(-50);
  if (old?.gestaltBuild?.feats) {
    const [A, B] = ["A", "B"].map(id => rec.classTracks.find(t => t.id === id).classes[0].classId);
    const opps = GP.featOpportunities(rec.gestaltVariant, A, B, rec.characterLevel);
    rec.gestaltBuild.feats = old.gestaltBuild.feats.filter(p => { const o = opps.find(x => x.level === p.level); return o && p.slot < o.slots; });
  }
  const tie = old?.gestaltBuild?.channelDivinity;
  if (tie && GP.sharedChannelDivinity(rec.classTracks.map(t => t.classes[0])).suppliers.length > 1 &&
      GP.sharedChannelDivinity(rec.classTracks.map(t => t.classes[0])).suppliers.includes(tie)) rec.gestaltBuild.channelDivinity = tie;
  if (old && old.gestaltConvertedFrom && !rec.gestaltConvertedFrom) rec.gestaltConvertedFrom = old.gestaltConvertedFrom;
  const c = old ? Object.assign(old, rec) : rec;
  CB.on = false; CB.editId = null; CB.convertFrom = null;
  if (saved) { RC.id = c.id; pcPersist(); pcShow("sheet"); renderRosterTab(); toast(`${c.name}'s build updated`); return; }
  currentPC = c; renderPC(); pcPersist();
  toast(`${c.name}'s Gestalt build is ready to save`);
}
/* Change build: reopen the builder on a Gestalt character's own choices. */
function gbEdit(c) {
  if (GP.gestaltRecordError(c) || !c.gestaltBuild) { toast("This Gestalt character has no build to change."); return; }
  /* §16.1 (13.13): the builder makes the two starting classes; retraining a later class is levelling down past it and up again */
  if (GP.isGestaltMulticlass(c)) { toast("Change build works on the two starting classes. Level down until each track has one class, then change the build (or level back up choosing differently: that's retraining, with your DM's permission)."); return; }
  const [A, B] = ["A", "B"].map(id => c.classTracks.find(t => t.id === id).classes[0]), b = c.gestaltBuild, ab = b.abilities;
  Object.assign(CB, { gestalt: true, editId: c.id, convertFrom: null, ed: "2024", variant: c.gestaltVariant, level: c.characterLevel, race: c.race, sub: c.sub || "", bg: c.bg,
    cls: A.classId, clsB: B.classId, subA: gbSubclassName(A.subclassId), subB: gbSubclassName(B.subclassId), gPick: "A",
    gMethod: ab.method, gSaves: b.saves.length === 2 ? [...b.saves] : [], skills: new Set(b.skills), speciesSkill: b.speciesSkill,
    equip: c.gestaltOptions.startingEquipmentTrack, acBase: b.acBase,
    gExp: (b.expertise || []).reduce((o, e) => ({ ...o, [e.classId]: [...(o[e.classId] || []), e.skill] }), {}),
    hpMethod: b.hp?.method === "rolled" ? "rolled" : "fixed", hpRolls: b.hp?.method === "rolled" ? [...b.hp.rolls] : null, bgGold50: !!b.bgGold50, name: c.name || "", gender: c.gender || "male", align: c.align || "True neutral",
    bonus: "flex", assignIdx: {}, rolls: null, pool: null, poolMode: "gestalt", pb: { ...ab.base }, gManual: { ...ab.base } });
  const m = GP.ABILITY_METHODS[ab.method];
  if (m.array || ab.method === "rolled") {
    CB.pool = AB.map(a => ab.base[a]);
    AB.forEach((a, i) => CB.assignIdx[a] = i);
    /* the record check has verified the dice; Number() keeps anything else out of the page regardless */
    if (ab.method === "rolled" && Array.isArray(ab.rolls)) CB.rolls = ab.rolls.map(r => { const d = r.map(Number); return { d, t: [...d].sort((x, y) => y - x).slice(0, 3).reduce((s, v) => s + v, 0) }; });
  }
  const ups = AB.filter(a => ab.bonus[a]);
  if (ups.length === 3) CB.bgSpread = "111"; else { CB.bgSpread = "21"; CB.plus2 = ups.find(a => ab.bonus[a] === 2); CB.plus1 = ups.find(a => ab.bonus[a] === 1); }
  CB.on = true; CB.step = 6; renderCB(); showResult("#pcOut");
}

/* The Gestalt sheet for now: the build, both tracks, and what is still to come. */
function gestaltSheetHTML(c, phone = false) {
  const error = GP.gestaltRecordError(c);
  const head = `<h2>${esc(c.name || "Gestalt character")}</h2><p>${esc(classLine(c))}</p>${characterDeleteButton(c)}`;
  if (error || !c.gestaltBuild) return `<div class="card">${head}<p>${esc(error || "This Gestalt character has no build saved, so its sheet can't be shown. Make it again with the Gestalt builder.")}</p></div>`;
  const missing = gbMissingClass(c);
  if (missing) return `<div class="card" data-gbmissing>${head}<p>This character uses the homebrew class ${esc(missing)}, which isn't on this device. Ask your DM to share it (Homebrew tab), then open the sheet again.</p></div>`;
  const tracks = gbTracks(c), b = c.gestaltBuild, v = gestaltView(c), sc = v.scores;
  const eq =tracks[c.gestaltOptions.startingEquipmentTrack === "B" ? 1 : 0].classId;
  const navigation = phone ? gestaltQuickSheetHTML(c, v.S) : gestaltJumpHTML(c, v);
  return `${navigation}${rollDockHTML(c)}<div class="card gb-sheet">
    <div class="sec ru-gb-abilities sheet-head gb-head${sheetHeadEditing(c) ? " head-editing" : ""}" id="sec-gbscores" data-ru-gestalt-setup aria-labelledby="gbSetupHeading">
      <div class="sheet-head-top" data-ru-head-top></div>
      <div class="sec-h gb-head-h"><h3 id="gbSetupHeading" tabindex="-1">Character setup</h3></div>
      <div class="gb-setup-body">
        <section class="gb-setup-group" aria-labelledby="gbScoresHeading">
          <h4 id="gbScoresHeading" class="gb-group">Ability Scores</h4>
          <p class="ru-gb-ability-meta">${c.align ? `<span>${esc(c.align)}</span>` : ""}<span title="Proficiency bonus is based on total character level">Proficiency bonus <b>${sgn(GP.proficiencyBonus(c.characterLevel))}</b></span></p>
          ${gestaltAbilityGridHTML(sc, v.S)}
        </section>
        ${gestaltVitalsHTML(c, v.S)}
        ${gestaltLevelHTML(c)}
        <section class="gb-setup-group" aria-labelledby="gbBuildHeading">
          <h4 id="gbBuildHeading" class="gb-group">Build &amp; character files</h4>
          ${gestaltHeaderHTML(c)}
        </section>
      </div>
      <div class="sheet-head-foot" data-ru-head-foot></div>
    </div>
    ${(() => { const R = window.Portal?.cloud ? gbPartyRules(c) : null, st = R && !pcIsDraft(c) ? GP.gestaltPending(R, c) : ""; return st ? `<p class="hint enc" data-gbpending>${st === "outside" ? "Outside this campaign's current Gestalt rules: waiting for your DM's approval." : "Waiting for your DM's approval."}</p>` : ""; })()}
    ${c.gestaltConvertedFrom && typeof c.gestaltConvertedFrom === "object" ? `<p class="hint" data-gbconverted>Converted from ${esc(String(c.gestaltConvertedFrom.name || "a character"))}${c.gestaltConvertedFrom.was ? ` (${esc(String(c.gestaltConvertedFrom.was))})` : ""}${c.gestaltConvertedFrom.file ? ", from a file" : ""}.</p>` : ""}
    ${gestaltStatsHTML(c, v.S)}
    ${gestaltAttacksHTML(c)}
    ${gestaltTurnHTML(c, v.S)}
    ${gestaltResourcesHTML(c)}
    ${gestaltGearHTML(c)}
    ${gestaltItemEffectsHTML(c)}
    ${gestaltFeaturesHTML(c, v)}
    ${invocationsSecHTML(v)}
    ${gestaltStackingHTML(c, v)}
    ${gestaltSpellsHTML(c)}
    ${gestaltFeatsHTML(c, v)}
    ${gestaltNotesHTML(c)}
    ${pcIsDraft(c) ? "" : gestaltPartyHTML(c)}
    <p class="hint">Starting equipment: ${esc(eq)}${b.bgGold50 ? "; 50 gp instead of the background's equipment" : ""}.</p>
    <p class="hint">It can join a party in your Campaign Tracker on this device; shared campaigns come later.</p>
  </div>`;
}

/* ---- events (called from the builder's own listeners in 07d-builder.js); true when handled ---- */
function gbClick(t) {
  const out = $("#pcOut"); let b;
  if (b = t.closest("[data-gbcls]")) {
    const k = b.dataset.gbcls, id = CB.gPick || "A";
    if (k === (id === "A" ? CB.clsB : CB.cls)) return true;
    if (gbTrackClass(id) !== k) { if (id === "A") { CB.cls = k; CB.subA = ""; } else { CB.clsB = k; CB.subB = ""; } }
    if (id === "A" && !CB.clsB) CB.gPick = "B";
    renderCB();
    const card = Array.from(out.querySelectorAll("[data-gbcls]")).find(x => x.dataset.gbcls === k);
    openProgression("2024", "class", k, "", card, { campaign: true, onNext: CB.cls && CB.clsB ? cbAdvance : undefined });
    return true;
  }
  if (b = t.closest("[data-gbprog]")) { openProgression("2024", "class", gbTrackClass(b.dataset.gbprog), CB[gbSubKey(b.dataset.gbprog)], b, { campaign: true }); return true; }
  if (t.closest("[data-gbauto]")) { CB.assignIdx = {}; gbAutoOrder().forEach((a, i) => CB.assignIdx[a] = i); renderCB(); return true; }
  if (b = t.closest("[data-gbequip]")) { CB.equip = b.dataset.gbequip; renderCB(); return true; }
  if (t.closest("[data-gbhproll]")) { const die = gbDie(); CB.hpRolls = Array.from({ length: CB.level - 1 }, () => 1 + Math.floor(Math.random() * die)); renderCB(); return true; }
  return false;
}
function gbChange(t) {
  if (t.name === "gbVariant") { if (gbVariantAllowed(t.value)) CB.variant = t.value; renderCB(); return true; }
  if (t.name === "gbPick") { CB.gPick = t.value; renderCB(); return true; }
  if (t.name === "gbMethod") { gbSetMethod(t.value); renderCB(); return true; }
  if (t.name === "gbSave0" || t.name === "gbSave1") { CB.gSaves = [...(CB.gSaves || [])]; CB.gSaves[+t.name.slice(-1)] = t.value; renderCB(); return true; }
  if (t.dataset.gbsub) { CB[gbSubKey(t.dataset.gbsub)] = t.value; renderCB(); return true; }
  if (t.dataset.gblevel !== undefined) { CB.level = clamp(parseInt(t.value) || 1, 1, 20); renderCB(); return true; }
  if (t.dataset.gbman) { CB.gManual = { ...(CB.gManual || {}), [t.dataset.gbman]: clamp(parseInt(t.value) || 10, 3, 20) }; renderCB(); return true; }
  if (t.dataset.gbpb) { CB.pb[t.dataset.gbpb] = clamp(parseInt(t.value) || 8, 8, 15); renderCB(); return true; }
  if (t.name === "gbHp") { CB.hpMethod = t.value; if (t.value === "fixed") CB.hpRolls = null; renderCB(); return true; }
  if (t.dataset.gbexp) {
    const cls = t.dataset.gbexp, mine = [...gbExp(cls)], need = gbExpNeed()[cls];
    if (t.checked) { if (mine.length >= need) { t.checked = false; toast(`That's all ${need} — untick one first`); return true; } mine.push(t.dataset.skill); }
    else mine.splice(mine.indexOf(t.dataset.skill), 1);
    CB.gExp = { ...(CB.gExp || {}), [cls]: mine }; renderCB(); return true;
  }
  if (t.dataset.gbsk) {
    const s = t.dataset.gbsk;
    if (t.checked) { if (CB.skills.size >= gbNeed()) { t.checked = false; toast(`That's all ${gbNeed()} — untick one first`); return true; } CB.skills.add(s); }
    else { CB.skills.delete(s); gbExpPrune(); }
    renderCB(); return true;
  }
  return false;
}

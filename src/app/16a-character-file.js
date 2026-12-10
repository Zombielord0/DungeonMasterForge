/* 16a-character-file.js: Forge character files and converting to Gestalt (Gestalt Phase 15).
   ⬇ Save as file (on every sheet) writes { app: "dmforge-character", v: 1, character, homebrew, gestalt }: the whole
   record (both class tracks, subclasses, ruleset, variant, choices, prepared spells, resource states) and the homebrew it
   uses. The gestalt part is a readable summary (tracks, spell sources, resources); import checks it agrees with the
   record (15.10). Import character reads the file back as a new character (pcFileRead). A 2024 file from another app
   with two classes at the same level can be imported as Gestalt, and a Standard 2024 character can be converted: both
   open the Gestalt builder filled in (gbConvertStart), and the original stays as it is (15.11–15.13). */
const PC_FILE_APP = "dmforge-character", PC_FILE_V = 1, PC_FILE_SRC = "Forge character file";
const PC_FILE_KINDS = ["class", "subclass", "background", "feat", "species", "spell"];
const pcFileName = c => (String(c.name || "character").replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-") || "character") + ".forgechar.json";
/* the homebrew a character uses, so the file carries it */
function pcFileHomebrew(c) {
  const G = CharacterProgression.isGestalt(c) && !GP.gestaltTracksError(c);
  const classes = G ? gbTracks(c).map(t => ({ cls: t.classId, sub: gbSubclassName(t.subclassId) })) : [{ cls: c.cls, sub: c.subclass }, ...(c.multi || []).map(m => ({ cls: m.cls, sub: m.subclass }))];
  const feats = new Set([...(G ? (c.gestaltBuild?.feats || []).map(p => p.feat) : []), ...(c.bonusFeats || []).map(f => f && f.n)]);
  const spells = new Set((c.prepared || []).map(p => p && (p.n || p.name)).filter(Boolean));
  return HB.list.filter(x => (x.kind === "class" && classes.some(k => k.cls === x.name)) || (x.kind === "subclass" && classes.some(k => k.cls === x.cls && k.sub === x.name)) ||
    (x.kind === "feat" && feats.has(x.name)) || (x.kind === "species" && x.name === c.race) || (x.kind === "background" && x.name === c.bg) || (x.kind === "spell" && spells.has(x.name)))
    .map(x => JSON.parse(JSON.stringify(x)));
}
/* 15.1–15.5: the file */
function pcFileMake(c) {
  const character = JSON.parse(JSON.stringify(c)); delete character.importReview;
  // A single-sheet file cannot carry a loan tied to a different saved roster.
  if (character.artificerStored?.handoff || character.campaignStoredSpellLoan) { delete character.artificerStored; delete character.campaignStoredSpellLoan; if (character.used) delete character.used.artificerStored; }
  const G = CharacterProgression.isGestalt(c);
  const out = { app: PC_FILE_APP, v: PC_FILE_V, made: new Date().toISOString(), ruleset: G ? "gestalt" : "standard", character, homebrew: pcFileHomebrew(c) };
  if (G && !GP.gestaltRecordError(c)) {
    let spellSources = [];
    try { spellSources = gestaltCasting(c).classes.map(k => ({ classId: k.cls, ability: k.ab, dc: k.dc, attack: k.atk })); } catch { }
    out.gestalt = {
      variant: c.gestaltVariant, rulesVersion: c.rulesVersion, characterLevel: c.characterLevel,
      tracks: gbTracks(c).map(t => ({ track: t.id, classId: t.classId, level: t.level, subclass: gbSubclassName(t.subclassId) || null, subclassId: t.subclassId || null })),
      spellSources,
      resources: { used: c.gestaltUsed || {}, hpCur: c.hpCur ?? null, hpTemp: c.hpTemp ?? null, concentration: c.conc || null, itemCharges: c.gbItemSpent || {}, createdSlots: c.gestaltCreated || {} },
    };
  } else if (!G) out.standard = { characterLevel: totalLv(c), classes: [{ cls: c.cls, level: c.level, subclass: c.subclass || null }, ...(c.multi || []).map(m => ({ cls: m.cls, level: +m.lv, subclass: m.subclass || null }))] };
  return out;
}
function pcFileSave(c) { saveFile(pcFileName(c), new Blob([JSON.stringify(pcFileMake(c), null, 2)], { type: "application/json" })); }

// Only ownership inside this one saved character follows the new sheet ID.
function pcFileRebindArtificerItems(c, previousId) {
  if (typeof previousId !== "string" || !previousId || !Array.isArray(c.inv)) return 0;
  const level = clsLv(c, "Artificer"), legacy = edOf(c) === "2014";
  if (!level) return 0;
  let rebound = 0;
  for (const item of c.inv) {
    if (!item?.id || +item.qty !== 1) continue;
    const { artificerInfusion: infusion, artificerOrigin: origin, artificerTinkering: tinkering } = item;
    let matched = false;
    if (legacy && infusion?.owner === previousId && artificerInfusionKnown(c, infusion.name)) {
      infusion.owner = c.id;
      matched = true;
    }
    if (origin?.owner === previousId && item.ref && item.ref === origin.plan &&
        (legacy ? origin.kind === "rightTool" && level >= 3 :
          origin.kind === "tinker" || (origin.kind === "replica" && level >= 2))) {
      origin.owner = c.id;
      matched = true;
    }
    if (legacy && tinkering?.owner === previousId && Object.hasOwn(ARTIFICER_TINKER_PROPERTIES, tinkering.kind)) {
      tinkering.owner = c.id;
      matched = true;
    }
    if (matched) rebound++;
  }
  return rebound;
}

/* 15.6, 15.8, 15.10: read a Forge character file as a new character (the import window's draft) */
function pcFileRead(j) {
  if (j.v !== PC_FILE_V || !j.character || typeof j.character !== "object" || Array.isArray(j.character)) return { error: "This Forge character file is from a newer Forge, or it's damaged." };
  const c = JSON.parse(JSON.stringify(j.character)), report = { matched: [], made: [], differ: [], dropped: [] };
  // A single-sheet file cannot carry a loan tied to a different saved roster.
  if (c.artificerStored?.handoff || c.campaignStoredSpellLoan) { delete c.artificerStored; delete c.campaignStoredSpellLoan; if (c.used) delete c.used.artificerStored; }
  const hb = (Array.isArray(j.homebrew) ? j.homebrew : []).filter(x => x && typeof x === "object" && !Array.isArray(x) && PC_FILE_KINDS.includes(x.kind) && typeof x.name === "string" && x.name.trim()).slice(0, 100);
  /* never the file's own ids or status flags: a new id each, so an entry can't replace one the campaign already has
     (security review); hbPut and the DM's approval check the rest as for any homebrew */
  const fresh = hb.filter(x => !hbAny(x.kind).some(y => pendKey(y) === pendKey(x)))
    .map(({ id, pend, from, rejected, book, ...x }) => ({ ...JSON.parse(JSON.stringify(x)), id: uid("hb") }));
  const G = CharacterProgression.isGestalt(c);
  if ((j.ruleset === "gestalt") !== G) return { error: "This file's ruleset doesn't match its character." };
  if (G) {
    if (!gbAvailable()) return { error: "This is a Gestalt character, and Gestalt isn't available here (it needs the 2024 rules, and a campaign that allows Gestalt characters)." };
    /* 15.8: core class names in any letter case */
    for (const t of Array.isArray(c.classTracks) ? c.classTracks : []) for (const e of Array.isArray(t?.classes) ? t.classes : []) {
      const k = e && GP.GESTALT_CORE_CLASSES.find(n => n.toLowerCase() === String(e.classId).toLowerCase()); if (k) e.classId = k;
    }
    const err = GP.gestaltRecordError(c); if (err) return { error: `This Gestalt character doesn't check out: ${err}` };
    /* 15.10: never a silent level change: the summary and the record agree */
    const S = j.gestalt;
    /* each class in the summary is one on the record, at the same level and track, and each track adds up (§16.1) */
    const T = gbTracks(c);
    if (S && (S.characterLevel !== c.characterLevel || !Array.isArray(S.tracks) || S.tracks.length !== T.length ||
        S.tracks.some(t => !t || !T.some(x => x.classId === t.classId && x.level === t.level && x.id === t.track)) ||
        ["A", "B"].some(id => S.tracks.filter(t => t && t.track === id).reduce((n, t) => n + (+t.level || 0), 0) !== c.characterLevel))) {
      return { error: `The levels in this file disagree (character level ${c.characterLevel}). It wasn't imported, so no level is changed by mistake.` };
    }
    report.matched.push(`Gestalt (${gbVariantName(c.gestaltVariant)}), character level ${c.characterLevel}: ${gbTracks(c).map(t => `${t.classId} ${t.level}${t.subclassId ? ` (${gbSubclassName(t.subclassId)})` : ""}`).join(" and ")}`);
    for (const t of gbTracks(c)) {
      const has = !!CLASS_DATA[t.classId] || fresh.some(x => x.kind === "class" && x.name === t.classId);
      if (!has) report.differ.push(`${t.classId} is a homebrew class this device doesn't have, and the file doesn't carry it: the sheet will ask for it`);
      const sub = gbSubclassName(t.subclassId);
      if (sub && !campaignSubclassChoices("2024", t.classId, { includeLegacyReferences: true }).some(e => e[0] === sub) && !fresh.some(x => x.kind === "subclass" && x.cls === t.classId && x.name === sub)) report.differ.push(`${t.classId} subclass ${sub} isn't available here: its features won't show until it's added`);
    }
    if (c.gestaltUsed || c.hpCur !== undefined || c.conc) report.matched.push("Hit points, resource uses and Concentration as saved");
  } else {
    if (typeof c.cls !== "string" || !c.scores || typeof c.scores !== "object") return { error: "That file has no character in it." };
    pcIncoming(c); /* numbers, and the edition (2014 or 2024), as for any character from elsewhere */
    report.matched.push(`${classLine(c)}, character level ${totalLv(c)}`);
  }
  const previousId = c.id;
  for (const k of ["id", "version", "hbPending", "importReview", "mwId"]) delete c[k];
  c.id = uid("pc"); c.importedFrom = { app: PC_FILE_SRC, at: Date.now() };
  if (G && GP.gestaltRecordError(c)) return { error: "This Gestalt character doesn't check out." };
  if (!G && pcFileRebindArtificerItems(c, previousId)) report.matched.push("This character’s own Artificer items and their saved effects");
  fresh.forEach(x => report.made.push(`${x.kind === "class" ? "Class" : x.kind === "subclass" ? "Subclass" : x.kind[0].toUpperCase() + x.kind.slice(1)}: ${x.name}`));
  return { native: true, src: PC_FILE_SRC, homebrew: fresh, c, report };
}

/* 15.7, 15.9: a 2024 multiclass file with two classes at the same level might be a Gestalt character */
function pcGestaltPair(c) {
  if (!c || CharacterProgression.isGestalt(c) || edOf(c) !== "2024" || (c.multi || []).length !== 1 || +c.multi[0].lv !== +c.level || !gbAvailable()) return null;
  const choices = gbClassChoices();
  return choices.includes(c.cls) && choices.includes(c.multi[0].cls) && c.cls !== c.multi[0].cls ? { A: c.cls, B: c.multi[0].cls, level: +c.level } : null;
}
function pcGestaltPairHTML(c) {
  const P = pcGestaltPair(c); if (!P) return "";
  return `<div class="gb-box" data-impgestalt><p style="margin:0">This file has two classes at the same level: ${esc(P.A)} ${P.level} and ${esc(P.B)} ${P.level}. As a multiclass character that's <b>character level ${P.level * 2}</b>. If it's a Gestalt character (both classes advance together), it's <b>character level ${P.level}</b>.</p>
    <label class="check"><input type="checkbox" id="impAsGestalt"> Import as Gestalt (you'll finish its Gestalt choices in the builder)</label></div>`;
}

/* 15.11–15.13: convert to Gestalt. Opens the Gestalt builder filled in from the character; finishing it makes a new
   Gestalt character (a draft to save), and the original stays as it is. In a shared campaign the DM's Gestalt rules and
   approval apply, as for any new Gestalt character. */
function gbConvertStart(c, { pair = false, file = false } = {}) {
  if (edOf(c) !== "2024") { toast("Gestalt uses the 2024 rules: only 2024 characters can be converted."); return false; }
  const list = [{ cls: c.cls, lv: +c.level, sub: c.subclass }, ...(c.multi || []).map(m => ({ cls: m.cls, lv: +m.lv, sub: m.subclass }))];
  const choices = gbClassChoices(), A = list.find(x => choices.includes(x.cls)), B = list.find(x => x !== A && A && x.cls !== A.cls && choices.includes(x.cls));
  if (!A) { toast(`${c.cls} can't be a Gestalt class here.`); return false; }
  const level = pair && B ? clamp(A.lv, 1, 20) : clamp(totalLv(c), 1, 20);
  const base = c.base && AB.every(a => +c.base[a]) ? c.base : c.scores || {};
  const sub = x => x && level >= 3 && gbSubclassChoices(x.cls).some(e => e[0] === x.sub) ? x.sub : "";
  CB.ed = "2024"; gbStart(true); gbReset();
  Object.assign(CB, { editId: null, convertFrom: { id: file ? "" : c.id, name: String(c.name || ""), was: classLine(c), file, level: totalLv(c) },
    level, race: c.race, sub: c.sub || "", bg: c.bg, name: String(c.name || ""), gender: c.gender || "male", align: c.align || "True neutral",
    cls: A.cls, clsB: B ? B.cls : "", subA: sub(A), subB: sub(B), gPick: B ? "A" : "B",
    gMethod: "manual", gManual: Object.fromEntries(AB.map(a => [a, clamp(Math.round(+base[a]) || 10, 3, 20)])), pb: Object.fromEntries(AB.map(a => [a, 8])),
    skills: new Set(), gSaves: [], gExp: {}, bonus: "flex", assignIdx: {}, rolls: null, pool: null, hpMethod: "fixed", hpRolls: null, equip: "A" });
  CB.on = true; CB.step = 1; renderCB(); showResult("#pcOut");
  return true;
}
/* the note on the builder while converting (15.12: what happens, and a backup) */
function gbConvertNote() {
  const F = CB.gestalt && CB.convertFrom; if (!F) return "";
  const orig = F.id && PCS.roster.find(x => x.id === F.id);
  return `<p class="hint enc" data-gbconvert>Converting ${esc(F.name || "a character")} (${esc(F.was)}, character level ${+F.level || 1}) to Gestalt. ${F.file ? "The file you imported stays as it is." : `${esc(F.name || "The original")} stays as it is, as a backup: this makes a new Gestalt character.`} Check the Review step before saving; in a shared campaign your DM's Gestalt rules and approval apply if you add it to the party.${orig ? ` <button class="btn sm" type="button" data-gbbackup>⬇ Save ${esc(F.name || "the original")} as a file</button>` : ""}</p>`;
}
/* the record's note of where it came from (shown on the sheet and to the DM) */
function gbConvertedFrom() {
  const F = CB.convertFrom; if (!F) return undefined;
  return { name: String(F.name || "").slice(0, 60), was: String(F.was || "").slice(0, 120), ...(F.file ? { file: true } : {}) };
}

(function initCharacterFile() {
  $("#rosterMain").addEventListener("click", e => {
    const f = e.target.closest("[data-pcfile]"); if (f) { const c = rosterCur(); if (c) pcFileSave(c); return; }
    const v = e.target.closest("[data-pcconvert]"); if (v) { const c = rosterCur(); if (c && !CharacterProgression.isGestalt(c)) gbConvertStart(c); }
  });
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-gbbackup]")) return;
    const c = CB.convertFrom?.id && PCS.roster.find(x => x.id === CB.convertFrom.id); if (c) pcFileSave(c);
  });
})();

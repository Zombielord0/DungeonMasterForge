/* 13e-sheet.js: My Characters: the roster and the editable sheet (renderRosterMain) with its event handlers, and older-save upgrades on load. */

function renderRoster() {
  hbPendSync();
  const list = $("#rosterList"), cur = rosterCur();
  const draft = pcIsDraft(currentPC) ? currentPC : null;
  const label = (c, isDraft = false) => {
    if (CharacterProgression.isGestalt(c)) return esc(classLine(c));
    if (!isDraft && (c.multi || []).length) return `${esc(speciesName(edOf(c), c.race))} ${esc(classLine(c))}`;
    return `Lv ${c.level} ${esc(speciesName(edOf(c), c.race))} ${esc(c.cls)}`;
  };
  const item = c => `<button class="camp-item ${cur && c.id === cur.id ? "on" : ""}" data-rc="${esc(c.id)}"><b>${esc(c.name)}${window.Portal ? Portal.ownerTag(c) : ""}</b><small>${label(c)}</small></button>`;
  if (list) list.innerHTML = (draft ? `<button class="camp-item pc-draft ${cur === draft ? "on" : ""}" data-rc="${esc(draft.id)}"><b>${esc(draft.name)} <span class="tag">New · not saved</span></b><small>${label(draft, true)}</small></button>` : "")
    + (PCS.roster.length ? PCS.roster.map(item).join("") : draft ? "" : `<p class="muted" style="font-size:15px">No characters yet. Press “⚒ Forge a new character” below, or import one.</p>`);
}
function renderRosterTab() { renderRoster(); renderRosterMain(); }
function renderRosterMain() {
  const c = rosterCur(), main = $("#rosterMain"), jumps = $("#sheetJumpLinks");
  const privateNote = window.Portal?.privateMode?.() ? '<p class="hint"><strong>Private characters</strong> · Only you can see these sheets. Add a separate copy to a campaign when you’re ready.</p>' : "";
  main.removeAttribute("data-sheet-resize-editing");
  delete main.dataset.wideSheetLayout;
  restoreSheetFightReturn();
  const tableState = sheetTableState(main, c);
  const previousTable = $("#sheetTablePanels", main);
  if (previousTable && previousTable.dataset.character !== c?.id) setSheetSwitcher(false, false);
  if (!c) { jumps.replaceChildren(); main.innerHTML = privateNote + `<div class="card empty"><h2>A hero steps from the dark</h2><p>Forge a character: leave anything on Random, or lock in a race, class and level, and get a full 5e sheet. Or build one step by step, or import one from another app.</p><button class="btn primary" type="button" data-draft="forge">⚒ Forge a new character</button></div>`; syncSheetTableNav(); return; }
  RC.id = c.id; if (!pcIsDraft(c)) rcRemember(c.id);
  /* Gestalt characters have their own sheet (07d1, 07d7) */
  if (CharacterProgression.isGestalt(c)) {
    if (!pcIsDraft(c) && typeof gbInvEnsure === "function" && gbInvEnsure(c)) pcPersist(); /* the starting kit becomes inventory once (07db) */
    jumps.replaceChildren();
    main.innerHTML = privateNote + (pcIsDraft(c) ? draftBarHTML(c) : "") + gestaltSheetHTML(c, hdrPhone.matches);
    sheetWidthsApply(main, "gestalt");
    if (hdrPhone.matches) applyGestaltSheetTable(c, main, tableState);
    else applyDesktopSheetLayout(main, "gestalt");
    syncSheetTableNav();
    return;
  }
  pcEnsure(c);
  c.inv = c.inv || []; c.coins = c.coins || { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }; if (c.hpCur === undefined) c.hpCur = c.hp;
  if (c.bgV === 1 && CLASS_DATA[c.cls]) { const cur = c.hpCur; pcLevelTo(c, c.level); c.bgV = 2; if (cur !== undefined && cur !== "") c.hpCur = Math.min(+cur, c.hp); pcPersist(); }
  /* saved before 2026-11-19, when Eldritch Knights and Arcane Tricksters had no spellcasting: rebuild to add it, keeping current HP */
  if (!c.spell && CLASS_DATA[c.cls] && [{ cls: c.cls, lv: c.level, subclass: c.subclass }, ...(c.multi || [])].some(x => x && subCaster(x.cls,x.subclass,edOf(c),characterSubclassPrinting(c,x.cls),c.race) && +x.lv >= 3)) { const cur = c.hpCur; pcLevelTo(c, c.level); if (cur !== undefined && cur !== "") c.hpCur = Math.min(+cur, c.hp); pcPersist(); }
  const moved = pcInvUpgrade(c), synced = pcSubSync(c), nums = pcSubNumbers(c);
  let repairedAttunement = false;
  const unattuned = [];
  for (const item of c.inv) {
    const issue = item?.attuned ? inventoryAttunementIssue(c, inventoryCatalogItem(item, edOf(c))) : "";
    if (clearUnsupportedAttunement(c, item)) { repairedAttunement = true; if (issue) unattuned.push(`${item.n || "An item"} (${issue.replace(/\.$/, "")})`); }
  }
  /* Tell the player why an item stopped being attuned, for example after a species or alignment change. */
  if (unattuned.length) toast(`No longer attuned: ${unattuned.join("; ")}.`);
  pcRecompute(c);
  c.attacks = pcAttacks(c);
  if (moved || synced || nums || repairedAttunement) pcPersist();
  jumps.innerHTML = sheetJumpLinksHTML(c);
  main.innerHTML = privateNote + (pcIsDraft(c) ? draftBarHTML(c) : "") + rosterHTML(c); sheetBoxesApply(main); invArtFill(main, c);
  sheetWidthsApply(main, "standard");
  if (hdrPhone.matches) applySheetTable(c, main, tableState);
  else applyDesktopSheetLayout(main, "standard");
  syncSheetTableNav(); renderCampList(); growSheetTextareas(main);
}
/* A newly forged character is a draft until saved: everything on the sheet works, and this bar keeps, rerolls or discards it.
   Save the draft to Characters first, then add it to a campaign party from the sheet. */
const draftBarHTML = c => `<div class="card draft-bar"><div><b>New character, not saved yet.</b> <span class="muted">Change anything below, then save ${esc(c.name)} to keep them.</span></div>
  <div class="draft-acts"><button class="btn primary sm" type="button" data-draft="keep">☆ Save character</button>${c.custom || CharacterProgression.isGestalt(c) ? "" : `<button class="btn sm" type="button" data-draft="reroll" title="Forge again with the same choices">↻ Reroll</button>`}<button class="btn sm danger" type="button" data-draft="discard">✕ Discard</button></div></div>`;
function clearUnsupportedAttunement(c, item) {
  const ref = inventoryCatalogItem(item, edOf(c));
  if (!item?.attuned || inventoryNeedsAttunement(item, ref) && !inventoryAttunementIssue(c, ref)) return false;
  item.attuned = false;
  return true;
}

function characterDeleteButton(c) {
  if (pcIsDraft(c)) return '<button class="btn sm danger" type="button" data-ra="del" data-delete-character>Delete draft</button>';
  if (!PCS.roster.includes(c)) return "";
  return '<button class="btn sm danger" type="button" data-ra="del" data-delete-character>Delete character</button>';
}
async function deleteSavedCharacter(c) {
  if (!c || pcIsDraft(c) || !PCS.roster.includes(c)) return;
  const hosted = !!window.Portal?.cloud;
  const privateSheet = !!window.Portal?.privateMode?.();
  const scope = rcSessionKey();
  const note = hosted ? "This removes that copy from this campaign. Private originals and other campaign copies stay."
    : "This removes the saved sheet from this list. Copies already in campaigns stay there.";
  if (!await confirmBox("Delete character?", `Delete ${c.name}? ${note}`, "Delete")) return;
  if (!PCS.roster.includes(c) || hosted !== !!window.Portal?.cloud || privateSheet !== !!window.Portal?.privateMode?.() ||
      scope !== rcSessionKey()) return;
  PCS.roster = PCS.roster.filter(x => x !== c);
  if (currentPC?.id === c.id) currentPC = null;
  if (RC.id === c.id) RC.id = null;
  try {
    for (const key of [scope, RC_LAST]) if (key && sessionStorage.getItem(key) === c.id) sessionStorage.removeItem(key);
  } catch { }
  pcPersist(); renderRosterTab();
  if ((hosted || privateSheet) && !await Portal.flushForReload()) {
    toast("Removed from this list, but the account hasn't confirmed the change yet.");
    return;
  }
  toast(`${c.name} deleted`);
}

function characterPartyActions(c) {
  if (window.Portal?.privateMode?.()) return Portal.privateActions(c);
  const localAdd = exclude => `<div class="pc-actions"><select class="campSelect" id="rcCamp" aria-label="Campaign" data-exclude-camp="${esc(exclude || "")}"></select><button class="btn primary sm" type="button" data-ra="camp">+ Add to ${exclude ? "another Tracker" : "campaign"} party</button></div>`;
  if (!window.Portal?.cloud) return localAdd() + (window.Portal?.privateActions?.(c) || "");
  if (pcIsDraft(c) || typeof Portal.changeParty !== "function") return "";
  const joined = Portal.inParty(c.id), tracker = Portal.linkedTrackerId?.(), name = Portal.campName();
  return `<div class="pc-actions">
    <span class="muted">${joined ? `In the ${esc(name)} party` : `Private sheet · ${esc(name)}`}</span>
    <button class="btn ${joined ? "" : "primary "}sm" type="button" data-ra="${joined ? "leaveParty" : "joinParty"}">${joined ? "Remove from campaign party" : "+ Add to campaign party"}</button>
  </div>${tracker && Store.list().some(t => t.id !== tracker) ? localAdd(tracker) : ""}${Portal.privateActions?.(c) || ""}`;
}
function inventoryAttunementCount(c) {
  const count=artificerAttunedCount(c),limit=artificerAttunementLimit(c);
  return `<b id="rcAttunementCount" class="${count > limit ? "over" : ""}">${count} / ${limit}</b>`;
}
/* The attuned count beside the Inventory heading, and a warning when a character (often an import) is over the limit. */
function inventoryAttunementHead(c) {
  const count=artificerAttunedCount(c),limit=artificerAttunementLimit(c);
  return `<span id="rcAttuneHead" class="muted${count > limit ? " over" : ""}" title="Items attuned out of the most allowed">Attuned ${count} / ${limit}</span>`;
}
function inventoryAttunementWarning(c) {
  const count=artificerAttunedCount(c),limit=artificerAttunementLimit(c);
  return count > limit ? `<p class="warn" id="rcAttuneOver">Attuned to ${count} items, but the limit is ${limit}. Untick Attuned on ${count - limit === 1 ? "one item" : (count - limit) + " items"}.</p>` : `<p id="rcAttuneOver" hidden></p>`;
}
const hasSheetSpells = c => !!c.spell || (c.prepared || []).some(p => p.src) ||
  (edOf(c) === "2014" && c.race === "Elf" && c.sub === "High Elf");
function quickSheetHTML(c) {
  const conditions = CONDS.filter(([key]) => condOn(c, key)).map(([, label]) => label);
  if (exhOf(c)) conditions.push("Exhaustion " + exhOf(c));
  return quickSheetVitalsHTML(c.name, {
    hp: c.hp, current: c.hpCur, temp: c.hpTemp, ac: c.ac, speed: c.speed,
    status: conditions.join(" · "), concentration: c.conc?.spell || "", concentrationCheck: c.concCheck,
  });
}
function quickSheetVitalsHTML(name, { hp, current, temp, ac, speed, status, concentration, concentrationCheck,
  conditionTarget = "conditions", concentrationTarget = "concentration", gestalt = false }) {
  const hpStep = gestalt ? "data-table-gb-hp" : "data-table-hp";
  return `<section class="mobile-sheet-quick" aria-label="Character vitals">
    <div class="table-strip-heading">
      <h3>${esc(name)}</h3>
      <div class="table-strip-actions"><button class="btn sm" type="button" data-ru-open-pins aria-haspopup="dialog" aria-label="Customize quick actions">Pins</button><button class="btn sm" type="button" data-sheet-switch aria-expanded="false" aria-controls="pcSide" aria-label="Switch character">Switch</button></div>
    </div>
    <div class="table-vital-row">
      <div class="table-hp">
        <button class="btn sm" type="button" ${hpStep}="-1" aria-label="Decrease current HP" ${+current > 0 ? "" : "disabled"}>−</button>
        <label>HP / <b data-quick-vital="hp">${esc(hp)}</b><input type="number" inputmode="numeric" aria-label="Current HP" min="0" max="${esc(hp)}" data-quick-hp${gestalt ? " data-gbhpcur" : ""} value="${esc(current)}"></label>
        <button class="btn sm" type="button" ${hpStep}="1" aria-label="Increase current HP" ${+current < +hp ? "" : "disabled"}>+</button>
      </div>
      <dl class="table-stats">
        <div><dt>Temp HP</dt><dd data-quick-vital="hpTemp">${esc(temp || 0)}</dd></div>
        <div><dt>AC</dt><dd data-quick-vital="ac">${esc(ac)}</dd></div>
        <div><dt>Speed</dt><dd><span data-quick-vital="speed">${esc(speed)}</span> ft</dd></div>
      </dl>
    </div>
    <div class="table-strip-status">
      <button class="btn sm" type="button" data-jump="${conditionTarget}" title="${esc(status || "No conditions")}">${esc(status || "Conditions")}</button>
      <button class="btn sm" type="button" data-jump="${concentrationTarget}" title="${esc(concentration || "Not concentrating")}">${esc(concentration || "Concentration")}${concentrationCheck ? " · Save" : ""}</button>
    </div>
    ${ruPhoneActionsHTML()}
  </section>`;
}

const sheetCombatBefore = new WeakMap();
function commitSheetHP(c, previous, current, combatBefore=[]) {
  const notes = previous === null || current === previous ? []
    : current < previous ? pcDamaged(c, previous - current, previous === 0)
    : pcHealed(c, previous === 0);
  if (notes.length) toast(notes.map(cap1).join(". ") + ".");
  pcRecompute(c); pcPersist(); renderRosterMain();
  if(previous!==null&&current!==previous)combatManualPCRecord(c,combatBefore,`${c.name}: manual HP adjustment ${previous} → ${current}`);
}

const armorCastingWarningHTML = c => `<div id="rcArmorCastingWarning" class="enc" style="margin-top:10px" ${c.armorUntrained ? "" : "hidden"}>${esc(ARMOR_CASTING_WARNING)}</div>`;
// Rules govern new printing choices, not the identity of a previously saved character.
const sheetPrintingAllowed = (rules, entry) =>
  sourceAllowed(rules, entry?.book ? entry.src : null, !!entry && !entry.book);
function subclassPrintingHTML(c){
  const ed=edOf(c),owners=[{cls:c.cls,subclass:c.subclass},...(c.multi||[])],rules=currentSourceRules();
  return owners.map(({cls,subclass})=>{
    const prints=namedSubclassPrints(ed,cls,subclass);
    if(prints.length<2||!characterSubclassLevel(c,cls,subclass))return "";
    const explicit=characterSubclassPrinting(c,cls),selectedPrint=prints.find(row=>row.id===explicit);
    const defaultPrint=subclassEntry(ed,cls,subclass,false),defaultAllowed=sheetPrintingAllowed(rules,defaultPrint);
    const defaultName=dmBook(defaultPrint?.src)?.name||"Forge default";
    const options=prints.flatMap(row=>{
      const allowed=sheetPrintingAllowed(rules,row);
      if(!allowed&&row!==selectedPrint)return [];
      const book=dmBook(row.src)?.name||row.src;
      const page=row.page?` · p. ${row.page}`:"";
      return [`<option value="${esc(row.id)}"${row===selectedPrint?" selected":""}${allowed?"":" disabled"}>${esc(book+page+(allowed?"":" · Saved, outside campaign sources"))}</option>`];
    }).join("");
    const defaultLabel="Default · "+defaultName+(!defaultAllowed&&!selectedPrint?" · Saved, outside campaign sources":"");
    return `<label>${esc(subclass)} source<select data-subclass-print="${esc(cls)}"><option value=""${selectedPrint?"":" selected"}${defaultAllowed?"":" disabled"}>${esc(defaultLabel)}</option>${options}</select></label>`;
  }).join("");
}
function setSubclassPrinting(c,cls,printing){
  const row=[{cls:c.cls,subclass:c.subclass},...(c.multi||[])].find(x=>x.cls===cls);
  if(!row?.subclass||!characterSubclassLevel(c,cls,row.subclass))return false;
  const ed=edOf(c),next=printing?namedSubclassPrints(ed,cls,row.subclass).find(x=>x.id===printing):subclassEntry(ed,cls,row.subclass,false);
  if((printing&&!next)||!sheetPrintingAllowed(currentSourceRules(),next))return false;
  const previous=c.subclassPrints&&typeof c.subclassPrints==="object"?Object.entries(c.subclassPrints):[];
  c.subclassPrints=Object.fromEntries(previous.filter(([key])=>key!==cls).concat(printing?[[cls,printing]]:[]));
  if(cls==="Druid")endSymbioticEntity(c);
  pcSubSync(c);syncGrantedSpells(c);pcSubNumbers(c);pcRecompute(c);
  return true;
}
/* The header card's quick edit: name, current and max HP and AC open from the pencil or the HP and AC plates. */
let SHEET_HEAD_EDIT = "";
function sheetHeadEditing(c) { return !!c && SHEET_HEAD_EDIT === c.id; }
function sheetHeadEdit(c, on) { SHEET_HEAD_EDIT = on && c ? c.id : ""; $("#rosterMain .sheet-head")?.classList.toggle("head-editing", !!SHEET_HEAD_EDIT); }
function sheetSizeVitHTML(c) {
  const sizes = speciesSizeOptions(edOf(c), c.race), extra = `${speciesFormActive(c,"Large Form")?'<small class="vit-note">Large Form: Large</small>':""}${revisedEberronSpecies(c,"changeling")&&["Small","Medium"].includes(c.efotaShape)?`<small class="vit-note">Transformed: ${esc(c.efotaShape)}</small>`:""}`;
  if (!sizes.length && !extra) return "";
  const val = sizes.length > 1 ? `<select data-species-size aria-label="Species size">${sizes.map(n => `<option ${baseSpeciesSize(edOf(c), c.race, c.speciesSize) === n ? "selected" : ""}>${n}</option>`).join("")}</select>` : `<b>${esc(sizes[0] || "")}</b>`;
  return `<div class="vit vit-size">${extra}${val}<span>Size</span></div>`;
}
function sheetSubclassFieldHTML(c) {
  const id = esc(c.id);
  if (needsSubclass(c)) return `<label class="rc-sub">Subclass<button class="rc-sub-btn need" type="button" data-subpick="${id}" title="${esc(c.cls)} subclass not chosen"><span>Choose…</span><span class="rc-sub-act" aria-hidden="true">⚠</span></button></label>`;
  if (c.subclass && clsLv(c, c.cls) >= (+subclassLevel(edOf(c), c.cls) || 0)) return `<label class="rc-sub">Subclass<button class="rc-sub-btn" type="button" data-subchange="${id}" title="Pick a different ${esc(c.cls)} subclass, for example the book version instead of a homebrew copy"><span>${esc(c.subclass)}</span><span class="rc-sub-act">Change</span></button></label>`;
  return `<label class="rc-sub">Subclass<span class="rc-sub-btn muted">At level ${esc(subclassLevel(edOf(c), c.cls))}</span></label>`;
}
function rosterHTML(c) {
  const isb = itemSaveBonus(c), sv = a => c.mods[a] + (c.saves.includes(a) ? c.prof : 0) + isb;
  const D = c.hookDetail || { story: "", questions: [], use: "" };
  const wt = c.inv.reduce((s, i) => s + invRowWeight(c, i) * (+i.qty || 0), 0);
  const L = c.spell ? spellLimits(c) : null;
  return `${quickSheetHTML(c)}
  <div class="card sheet-head${sheetHeadEditing(c) ? " head-editing" : ""}" data-table-group="play" data-table-vitals>
    <div class="sheet-head-top" data-ru-head-top></div>
    <div class="abil">${AB.map(a => `<div class="ab"><div class="n">${AB_NAME[a]}</div><div class="ab-line"><input type="number" min="1" max="30" class="ab-in" data-rs="${a}" value="${c.scores[a]}" aria-label="${AB_FULL[a]} score"><button type="button" class="m roll-b" data-roll="check:${a}" title="Roll a ${AB_FULL[a]} check">${rollMark(c, "check", a)}${sgn(c.mods[a])}</button></div>${c.itemScores?.[a] ? `<span class="ab-item" title="Your own score is ${esc(c.scores[a])}; the item's score counts while it works">${esc(c.itemScores[a])} with ${esc(c.itemScoreFrom?.[a] || "an item")}</span>` : ""}<button type="button" class="sv roll-b ${c.saves.includes(a) ? "p" : ""}" data-roll="save:${a}" title="Roll a ${AB_FULL[a]} saving throw">save ${sgn(sv(a))}${c.saves.includes(a) ? " ●" : ""}${rollMark(c, "save", a)}</button></div>`).join("")}</div>
    <div class="vitals" id="sec-hp">
      ${[["hpCur", "Current HP"], ["hp", "Max HP"], ["ac", "Armor class"]].map(([k, l]) => `<div class="vit vit-edit"><input type="number" data-rf="${k}" value="${esc(c[k] ?? "")}" aria-label="${l}"><span>${l}</span></div>`).join("")}
      ${[["hpTemp", "Temp HP"], ["speed", "Speed (ft)"]].map(([k, l]) => `<div class="vit"><input type="number" data-rf="${k}" value="${esc(c[k] ?? "")}" aria-label="${l}"><span>${l}</span></div>`).join("")}
      <div class="vit vit-init"><button type="button" class="roll-b vit-roll" data-roll="init" title="Roll initiative">${rollMark(c, "init", "dex")}${sgn(c.init)}</button><span>Initiative</span></div><div class="vit"><b>${sgn(c.prof)}</b><span>Proficiency</span></div><div class="vit" data-table-passive><b>${c.passive}</b><span>Passive Perception</span></div><div class="vit">${resCtr(c, pcResources(c).find(r => r.key === "hd"))}<span>Hit dice (${[...new Set(c.hdList || [c.hd])].map(d => "d" + d).join(" + ")})</span></div>${sheetSizeVitHTML(c)}
    </div><div id="rcSpeedLine">${rcSpeedLine(c)}</div>${defHTML(c)}${choiceHTML(c,"Strange Endurance")}${choiceHTML(c,"Eredar Lineage")}<div id="sec-conditions">${rcStatusHTML(c)}</div>
    <div class="rc-setup" data-table-more="setup">
    <div class="portrait-box">${picOk(c.portrait) ? `<img class="portrait" src="${esc(c.portrait)}" alt="Portrait of ${esc(c.name)}" width="96" height="96">` : `<span class="portrait empty" aria-hidden="true">No portrait</span>`}<label class="btn sm portrait-up">${picOk(c.portrait) ? "Change portrait" : "Upload portrait"}<input type="file" accept="image/*" data-portrait hidden></label>${picOk(c.portrait) ? `<button class="btn sm" type="button" data-ra="portraitDel">Remove portrait</button>` : ""}</div>
    <div class="rc-grid">
      <label class="rc-name">Name<input class="title-input" type="text" data-rf="name" value="${esc(c.name)}" aria-label="Character name"></label>
      <label>Level<input type="number" min="1" max="20" data-rlv="1" value="${c.level}" title="Changes save automatically. Changing the level rebuilds hit points, proficiency, features, spell slots and ability scores; your notes, inventory and spells stay."></label>
      <label>Gender<select data-rf="gender">${c.gender ? "" : `<option value="">Not set</option>`}${GENDERS.map(([v, l]) => `<option value="${v}" ${c.gender === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label>Alignment<input type="text" data-rf="align" value="${esc(c.align || "")}"></label>
      <label>Player<input type="text" data-rf="player" value="${esc(c.player || "")}" placeholder="Player name"></label>
      <label>Experience<input type="number" min="0" data-rf="xp" value="${esc(c.xp ?? "")}" placeholder="XP"></label>
      ${sheetSubclassFieldHTML(c)}
      ${subclassPrintingHTML(c)}
    </div>
    <div class="gen-sub"><span class="tag gold">${esc(raceLabel(c))} ${esc((c.multi || []).length ? classLine(c) : c.cls)}</span>${(c.multi || []).length ? `<span class="tag">Level ${totalLv(c)}</span>` : ""}<span class="tag">${esc(edOf(c))} rules</span><span class="tag">${esc(c.bg)}</span>${c.custom ? `<span class="tag">Custom build</span>` : ""}</div>
    <div class="head-actions">
    ${lvBarHTML(c, false, true)}
    <div class="actions">
      ${[c, ...(c.multi || [])].filter(x => Object.hasOwn(CLASS_DATA, x.cls)).map(x => progressionButton(edOf(c), "class", x.cls, x.subclass || "", x.cls + " progression")).join("")}
      ${Object.hasOwn(PC_RACES[edOf(c)], c.race) ? progressionButton(edOf(c), "species", c.race, c.sub || c.ancestry || "", "Species progression") : ""}
      <button class="btn sm" type="button" data-ra="cards" title="Printable cards for this character's prepared spells">Spell cards</button><button class="btn sm" type="button" data-ra="sheet" title="Export character sheet">Export sheet</button><button class="btn sm" type="button" data-ra="copy">Copy as text</button><button class="btn sm" type="button" data-pcfile title="A Forge character file you can import again, here or on another device">Save as file</button>${edOf(c) === "2024" && typeof gbAvailable === "function" && gbAvailable() ? `<button class="btn sm" type="button" data-pcconvert title="Make a Gestalt version of this character; this one stays as it is">⇄ Convert to Gestalt</button>` : ""}${characterDeleteButton(c)}
    </div>
    </div>
    ${hbRejectedHTML(c)}${hbStale(c) ? `<div class="lv-bar"><span class="lv-need">⚠ Homebrew this character uses has changed.</span><button class="btn sm" type="button" data-hbupdate="${esc(c.id)}" title="Rebuilds the numbers from the homebrew; current HP, notes, inventory and spells stay">Update sheet</button></div>` : ""}
    ${characterPartyActions(c)}
    </div>
    <div class="sheet-head-foot" data-ru-head-foot><div class="rest-btns"><button class="btn primary" type="button" data-rest="short" title="One hour: spend hit dice to heal and regain short-rest abilities">☾ Short rest</button><button class="btn primary" type="button" data-rest="long" title="${coreElfTrance(c)?"Trance: confirm "+coreLongRestHours(c)+" game hours of meditation and other rest requirements":everlastingSpecies(c)?"Everlasting: confirm four hours inactive, motionless and conscious":(revisedEberronSpecies(c,"warforged")||azerothSpecies(c,"mechagnome"))?"Sentry’s Rest: confirm six hours motionless and conscious":tomeDormancyEligible(c)?"Confirm six hours of dormancy and other long-rest requirements":"Eight hours: confirm the usual rest requirements"}">✦ Long rest${coreElfTrance(c)?" (4h Trance)":everlastingSpecies(c)?" (4h Everlasting)":(revisedEberronSpecies(c,"warforged")||azerothSpecies(c,"mechagnome"))?" (6h Sentry’s Rest)":tomeDormancyEligible(c)?" (6h dormancy)":""}</button></div></div>
  </div>
  ${readinessHTML(c)}
  <div class="grid2 rc-two" style="margin-top:0">
    <div class="sec" data-table-group="skills"><div class="sec-h"><h3>Skills</h3><span class="sp"></span><span class="muted" data-table-desktop-help style="font-size:13px">Click a name to cycle none → ● → ★; click a number to roll</span></div>
      <div class="skills">${c.skills.map((s, i) => `<div class="${s.p ? "p" : ""} ${s.x ? "x" : ""} rc-sk"><button type="button" class="sk-name" data-rsk="${i}" title="Change proficiency">${s.p ? "● " : ""}${esc(s.s)} <span class="muted" style="font-size:12px">${AB_NAME[s.ab]}</span></button><button type="button" class="sk-roll roll-b" data-roll="skill:${i}" title="Roll ${esc(s.s)}">${rollMark(c, "check", s.ab, { skill: s.s })}${sgn(s.v)}</button></div>`).join("")}</div></div>
    <div class="sec" id="sec-attacks" data-table-group="play"><div class="sec-h"><h3>Attacks</h3></div>
      <label class="ru-attack-reorder check"><input type="checkbox"><span>Reorder attacks</span></label>
      <div id="rcAtk">${rcAttacksHTML(c)}</div>
      <p class="hint" data-table-desktop-help style="margin:4px 0 0">${pcFx(c).form ? "From your beast form. End Wild Shape under Abilities to go back." : "From your equipped weapons. Tick <b>Equip</b> in the inventory to change them."}</p>
      ${fightSlots(c) ? `<div class="field" style="margin:10px 0 0"><label>Fighting style${fightSlots(c) > 1 ? "s" : ""}</label><div class="row" style="flex-wrap:wrap">${[...Array(fightSlots(c)).keys()].map(n => `<select data-fstyle="${n}" aria-label="Fighting style ${n + 1}"><option value="">Choose…</option>${fightStyleOptions(c, n).filter(o => o === (c.fightStyles || [])[n] || !(c.fightStyles || []).includes(o)).map(o => `<option ${(c.fightStyles || [])[n] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`).join("")}</div>${(c.fightStyles || []).slice(0, fightSlots(c)).filter(Boolean).map(o => `<p class="hint" style="margin:4px 0 0"><b>${esc(o)}:</b> ${esc(fightStyleText(o))}</p>`).join("")}</div>` : ""}
      ${(c.extras || []).length ? `<ul class="plain" style="margin-top:10px">${c.extras.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    </div>
  </div>
  <div class="sec" data-table-group="play" data-table-abilities><div class="sec-h"><h3>Abilities</h3>${edOf(c)==="2014"&&classFeatureLevel(c,"Ranger")>=1?`<label class="muted" style="font-size:13px;margin-left:10px"><input type="checkbox" data-opt-ranger${c.optRanger?" checked":""}> Tasha's optional Ranger features</label>`:""}<span class="sp"></span><span class="muted" data-table-desktop-help style="font-size:13px">Actions, reactions and boosts from your features · − spends a use, + gives one back</span></div><div id="rcAbl">${rcAbilitiesHTML(c)}</div></div>
  <div class="sec inventory-effects" id="sec-magic-items" data-table-group="gear"><div class="sec-h"><h3>Magic Item Abilities</h3></div><div id="rcItemFeatures">${inventoryEffectsHTML(c)}</div></div>
  ${c.spell ? `<div class="sec" id="sec-spells" data-table-group="spells"><div class="sec-h"><h3>Spells</h3><span class="sp"></span>${castUndoHTML(c)}<button class="btn sm" type="button" data-ra="prep">✦ Prepare spells</button></div>${landChoiceMissing(c) ? `<p class="hint" id="landMissing">Circle of the Land: pick your land under Features (Your land) to get your circle spells.</p>` : ""}
    <div class="spell-top">${armorCastingWarningHTML(c)}<p style="margin:0 0 4px"><b>Spell save DC ${esc(c.spell.dc)}</b> · spell attack ${esc(sgn(c.spell.atk))} · ability ${AB_NAME[c.spell.ab]}${(c.spell.others || []).length ? ` <span class="muted">(${esc(c.spell.cls || c.cls)})</span>` : ""}</p>${(c.spell.others || []).map(o => `<p style="margin:0 0 4px"><b>${esc(o.cls)}: DC ${esc(o.dc)}</b> · spell attack ${esc(sgn(o.atk))} · ${AB_NAME[o.ab]}</p>`).join("")}
        ${rcSlotsHTML(c)}
        <button class="btn sm" type="button" style="margin-top:10px" data-spells="${esc(c.spell.list || c.spell.cls || c.cls)}|${esc(c.spell.max)}|${c.spell.cantrips ? 1 : 0}">✦ Browse ${esc(c.spell.list || c.spell.cls || c.cls)} spells</button>
        ${pcCastClasses(c).some(k=>k.third?.id)?'<button type="button" class="btn sm" data-jump="features">Choose subclass spells</button>':""}</div>
    ${speciesSpellChoicesHTML(c)}${wizardSpellChoicesHTML(c)}
    <div class="prep-h">${L.word === "known" ? "Spells known" : "Prepared spells"}</div>
    <div id="rcPrepared">${preparedHTML(c, true)}</div>${prepPanelHTML(c, "rc")}</div>` : hasSheetSpells(c) || itemSpellList(c).length ? `<div class="sec" id="sec-spells" data-table-group="spells"><div class="sec-h"><h3>Spells</h3><span class="sp"></span>${castUndoHTML(c)}</div>${armorCastingWarningHTML(c)}${speciesSpellChoicesHTML(c)}<div id="rcPrepared">${preparedHTML(c, true)}</div></div>` : ""}
  ${invocationsSecHTML(c)}
  ${profSecHTML(c)}
  ${backgroundSelectionsHTML(c)}
  ${featsSecHTML(c)}
  ${compSectionHTML(c)}
  <div class="sec" id="sec-gear" data-table-group="gear"><div class="sec-h"><h3>Inventory</h3>${inventoryAttunementHead(c)}<span class="sp"></span>${itemChargeUnset(c).length ? `<button class="btn sm" type="button" data-ra="itemFill" title="Set the charges of items that have none tracked yet">⚡ Fill charges</button>` : ""}${itemDawnTargets(c).length ? `<button class="btn sm" type="button" data-ra="itemDawn" title="Recharge magic items for a new dawn">🌅 New dawn</button>` : ""}<a class="btn sm" href="#items" data-ra="browse" style="text-decoration:none">Browse items</a><button class="btn sm primary" type="button" data-ra="addInv">+ Add item</button></div>
    ${inventoryAttunementWarning(c)}
    <div class="row rc-coins">${["cp", "sp", "ep", "gp", "pp"].map(k => `<label>${k.toUpperCase()}<input type="number" min="0" data-rcoin="${k}" value="${+c.coins[k] || 0}"></label>`).join("")}</div>
    ${c.inv.length ? `<table class="foes rc-inv"><thead><tr><th>Qty</th><th>Item</th><th>Notes</th><th>Equip</th><th>Attuned</th><th></th></tr></thead><tbody>${c.inv.map((i, ix) => `<tr>
      <td><input type="number" min="0" data-rinv="qty" data-iid="${esc(i.id)}" value="${esc(i.qty)}" style="width:64px" aria-label="Quantity"></td>
      <td><img class="inv-art" data-invart="${esc(i.id)}" hidden alt=""><input type="text" data-rinv="n" data-iid="${esc(i.id)}" value="${esc(i.n)}" placeholder="Item name" aria-label="Item">${inventoryDetailsButton(i)}</td>
      <td><input type="text" data-rinv="note" data-iid="${esc(i.id)}" value="${esc(i.note || "")}" placeholder="Notes" aria-label="Notes"></td>
      <td><input type="checkbox" data-rinv="eq" data-iid="${esc(i.id)}" ${i.eq ? "checked" : ""} aria-label="Equip ${esc(i.n)}"></td>
      <td data-attunement-cell>${inventoryAttunementControl(i, edOf(c))}</td>
      <td class="inv-acts"><button class="icon-btn" type="button" data-rmove="up" data-iid="${esc(i.id)}" title="Move up" aria-label="Move ${esc(i.n || "item")} up" ${ix ? "" : "disabled"}>↑</button><button class="icon-btn" type="button" data-rmove="down" data-iid="${esc(i.id)}" title="Move down" aria-label="Move ${esc(i.n || "item")} down" ${ix < c.inv.length - 1 ? "" : "disabled"}>↓</button>${invSellGp(i) !== null ? `<button class="icon-btn" type="button" data-rsell="${esc(i.id)}" title="Sell one for half its value (${esc(fmtGp(invSellGp(i)))})" aria-label="Sell one ${esc(i.n || "item")}">🪙</button>` : ""}<button class="icon-btn" type="button" data-rdel="${esc(i.id)}" title="Remove" aria-label="Remove ${esc(i.n || "item")}">✕</button></td></tr>`).join("")}</tbody></table>` : `<p class="muted">Nothing carried yet. Add items here, or give them from the Items tab.</p>`}
    <p class="hint">Attuned to ${inventoryAttunementCount(c)} magic items · ${(() => { const LD = pcLoad(c); return `carrying <b class="${LD.lb > LD.cap ? "over" : ""}">${LD.lb} lb</b> of ${LD.cap} lb${LD.lb > LD.cap ? " — over your carrying capacity: speed 5 ft" : LD.variant && LD.lb > LD.heavy ? " — heavily encumbered" : LD.variant && LD.lb > LD.enc ? " — encumbered" : ""}`; })()}.</p>
    ${edOf(c) === "2014" ? `<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" data-varenc ${c.varEnc ? "checked" : ""}> Use variant encumbrance (−10 ft over ${pcLoad(c).enc} lb, −20 ft and disadvantage over ${pcLoad(c).heavy} lb)</label>` : ""}</div>
  <div class="grid2 rc-two" style="margin-top:0">
    <div class="sec" id="sec-features"><div class="sec-h"><h3>Features & Traits</h3></div>${featuresListHTML(c, true)}
      <textarea aria-label="Extra features, feats, and boons" data-rf="featNotes" placeholder="Extra features, feats, boons…" style="margin-top:8px">${esc(c.featNotes || "")}</textarea></div>
    <div class="sec" data-table-group="gear" data-table-equipped><div class="sec-h"><h3>Equipped Items</h3></div><div id="rcEquipped">${rcEquippedHTML(c)}</div><div id="rcACLine">${rcACLine(c)}</div></div>
  </div>
  <div class="sec" id="sec-notes" data-table-more="notes"><div class="sec-h"><h3>Personality & Backstory</h3></div>
    <div class="rc-grid2">${[["trait", "Personality trait"], ["ideal", "Ideal"], ["bond", "Bond"], ["flaw", "Flaw"]].map(([k, l]) => `<label>${l}<input type="text" data-rf="${k}" value="${esc(c[k] || "")}"></label>`).join("")}</div>
    <label class="lbl" for="rc-field-hook" style="margin-top:12px">Hook</label><input type="text" id="rc-field-hook" data-rf="hook" value="${esc(c.hook || "")}">
    <label class="lbl" for="rc-field-hd-story" style="margin-top:12px">Backstory</label><textarea id="rc-field-hd-story" data-rf="hd.story" style="min-height:100px">${esc(D.story)}</textarea>
    <label class="lbl" for="rc-field-hd-questions" style="margin-top:12px">Unanswered questions (one per line)</label><textarea id="rc-field-hd-questions" data-rf="hd.questions">${esc((D.questions || []).join("\n"))}</textarea>
    <label class="lbl" for="rc-field-hd-use" style="margin-top:12px">For the DM</label><textarea id="rc-field-hd-use" data-rf="hd.use">${esc(D.use || "")}</textarea>
    <label class="lbl" for="rc-field-look" style="margin-top:12px">Appearance</label><textarea id="rc-field-look" data-rf="look" placeholder="Age, height, eyes, hair, distinguishing marks…">${esc(c.look || "")}</textarea>
    <label class="lbl" for="rc-field-notes" style="margin-top:12px">Notes</label><textarea id="rc-field-notes" data-rf="notes" placeholder="Allies, rivals, session notes…">${esc(c.notes || "")}</textarea>
  </div>${rollDockHTML(c)}`;
}
/* Section shortcuts reveal the associated phone tab before scrolling. */
const sheetJumpLinksHTML = c => [["hp", "❤ HP"], ["attacks", "⚔ Attacks"], ...(hasSheetSpells(c) ? [["spells", "✦ Spells"]] : []), ["magic-items", "Magic Items"], ...(hasInvocations(c) ? [["invocations", "✧ Invocations"]] : []), ["gear", "🎒 Gear"], ["notes", "📝 Notes"]].map(([k, l]) => `<a role="button" tabindex="0" data-jump="${k}">${l}</a>`).join("");
function sheetJump(k) {
  const t = document.getElementById("sec-" + k); if (!t) return;
  revealSheetTableTarget(t); foldOpen(t);
  if (k === "gbscores") $("#gbSetupHeading", t)?.focus({ preventScroll: true });
  t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" });
}
document.addEventListener("click", e => { const a = e.target.closest("[data-jump]"); if (a) { e.preventDefault(); sheetJump(a.dataset.jump); } });
document.addEventListener("keydown", e => { const a = e.target.closest && e.target.closest("[data-jump]"); if (a && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sheetJump(a.dataset.jump); } });
// how many Spells filters are on, levels included (the More filters button counts the ones it hides)
function spFilterCount() {
  const f = document.getElementById("spForm"); if (!f) return 0;
  return ["spClass", "spSchool", "spTime", "spConc", "spDmg", "spSave", "spBook"].filter(id => (document.getElementById(id) || {}).value).length
    + f.querySelectorAll("#spLevels .chip.on").length + ["spRitual", "spNoM", "spFav"].filter(id => (document.getElementById(id) || {}).checked).length;
}
function spFiltersSync() { const b = document.getElementById("spFiltersBtn"); if (!b) return; const n = spFilterCount(), open = document.getElementById("spForm").classList.contains("filters-open"); const lv = document.querySelectorAll("#spLevels .chip.on").length; b.innerHTML = `More filters ${open ? "▴" : "▾"}${n - lv ? ` · ${n - lv} on` : `<span class="sp-more-h"> class, school, damage, save, book…</span>`}`; b.setAttribute("aria-expanded", String(open)); }
document.getElementById("spFiltersBtn").addEventListener("click", () => { document.getElementById("spForm").classList.toggle("filters-open"); spFiltersSync(); });
["change", "click", "input"].forEach(ev => document.getElementById("spForm").addEventListener(ev, () => setTimeout(spFiltersSync)));
spFiltersSync();
(function initRoster() {
  $("#rosterList").addEventListener("click", e => { const b = e.target.closest("[data-rc]"); if (b) { RC.id = b.dataset.rc; CB.on = false; pcShow("sheet"); renderRosterTab(); rosterFoldPhone();
    if (document.body.classList.contains("phone-table")) {
      setSheetSwitcher(false, false);
      window.scrollTo(0, 0);
      $("[data-sheet-switch]")?.focus({ preventScroll: true });
    }
    else showResult("#rosterMain"); } });
  const main = $("#rosterMain");
  const resSet = (c, key, left) => { const r = pcResources(c).find(x => x.key === key); if (!r || r.max === Infinity) return; c.used = c.used || {}; c.used[key] = r.max - clamp(left, 0, r.max); pcPersist(); renderRosterMain(); };
  main.addEventListener("click", async e => {
    const c = rosterCur();
    if (CharacterProgression.isGestalt(c) && c.gestaltBuild && !GP.gestaltRecordError(c)) {
      const skill = e.target.closest("[data-gbskillroll]"), save = e.target.closest("[data-gbsaveroll]");
      const initiative = e.target.closest('[data-ru-phone-action="initiative"]');
      if (skill || save || initiative) {
        const view = gestaltView(c), armor = view.S.ac;
        const rollView = { ...view, active: { ...view.active, Rage: c.gestaltRage === true },
          armorUntrained: armor.untrained, acStealthDis: armor.stealthDis, luckyNext: false };
        if (initiative) {
          rollD20(rollView, "Initiative", view.S.init.value, "init", "dex", { logCharacter: c });
        } else if (save) {
          const s = view.S.saves.find(s => s.a === save.dataset.gbsaveroll);
          if (s) rollD20(rollView, `${AB_FULL[s.a]} save`, s.v, "save", s.a, { proficient: s.p, logCharacter: c });
        } else {
          const s = view.S.skills.find(s => s.s === skill.dataset.gbskillroll);
          if (s) rollD20(rollView, s.s, s.v, "check", s.ab, { skill: s.s, proficient: s.p || s.x, logCharacter: c });
        }
        return;
      }
      if (e.target.closest("[data-rdtoggle]")) { ROLL.open = !ROLL.open; $("#rollDock").outerHTML = rollDockHTML(c); $("[data-rdtoggle]")?.focus(); return; }
      if (e.target.closest("[data-rdclear]")) { c.rollLog = []; pcPersist(); $("#rollDock").outerHTML = rollDockHTML(c); $("[data-rdtoggle]")?.focus(); return; }
      if (e.target.matches("[data-rdshare]")) { localStorage.setItem(SHARE_ROLLS_KEY, e.target.checked ? "1" : "0"); toast(e.target.checked ? "Your rolls now show in the DM's activity feed and on the live table" : "Your rolls stay on your screen"); }
      return;
    }
    if (!pcUsesStandardRules(c)) return;
    const hp = e.target.closest("[data-table-hp]");
    if (hp) {
      const previous = +c.hpCur || 0,combatBefore=combatManualPCBefore(c);
      c.hpCur = clamp(previous + Number(hp.dataset.tableHp), 0, +c.hp || 0);
      commitSheetHP(c, previous, c.hpCur,combatBefore);
      const next = main.querySelector('[data-table-hp="' + hp.dataset.tableHp + '"]:not(:disabled)') || $("[data-table-hp]:not(:disabled)", main);
      next?.focus({ preventScroll: true });
      return;
    }
    const review = e.target.closest("[data-readiness], [data-readiness-reviewed]");
    if (review) {
      if (review.hasAttribute("data-readiness-reviewed")) {
        delete c.importReview; pcPersist(); renderRosterMain();
      } else {
        const target = main.querySelector(review.dataset.readiness);
        revealSheetTableTarget(target);
        const fold = target?.closest(".folded");
        fold?.querySelector(".fold-btn")?.click();
        target?.focus();
      }
      return;
    }
    const fateAward=e.target.closest("[data-fate-award]");
    if(fateAward){const enable=fateAward.dataset.fateAward==="add";if(canAwardLegacyFate(c)&&await confirmBox(enable?"Award Fate-Touched?":"Remove Fate-Touched?","DM-only overlay; the current background remains unchanged.",enable?"Award":"Remove")&&setLegacyFate(c,enable)){pcPersist();renderRosterMain();toast(enable?"Fate-Touched awarded.":"Fate-Touched removed.");}return;}
    if(e.target.closest("[data-bgkit]")){if(backgroundEquipmentClaim(c)){pcRecompute(c);pcPersist();renderRosterMain();toast("Background starting equipment added.");}return;}
    const br=e.target.closest("[data-bgchoice-remove]");
    if(br){if(backgroundSelectionChange(c,br.dataset.bgchoiceRemove,br.dataset.bgchoiceValue,true)){pcPersist();renderRosterMain();}return;}
    if(e.target.closest("[data-core-turn]")){if(edOf(c)==="2024"&&classFeatureLevel(c,"Sorcerer")>=20){delete c.apotheosisUsedThisTurn;pcPersist();renderRosterMain();toast("New turn: Arcane Apotheosis allowance reset.");}return;}
    if(e.target.closest("[data-wizard-book-start]")){if(wizardBookStart(c)){syncGrantedSpells(c);pcPersist();renderRosterMain();}return;}
    const bookLost=e.target.closest("[data-wizard-book-lost]");
    if(bookLost){
      const expected=wizardBookLossSnapshot(c);if(!expected)return;
      const backup=wizardBackupEntries(c).length;
      const body=(backup?"Your tracked backup becomes the active spellbook.":"The replacement spellbook starts empty.")+" The old book stops supplying spells. Your current prepared spells remain prepared. Confirm the loss with your DM first.";
      if(!await confirmBox("Replace lost spellbook?",body,"Replace spellbook"))return;
      if(rosterCur()!==c||!bookLost.isConnected||!wizardBookReplaceLost(c,expected)){toast("The sheet changed. Review the lost book before continuing.");return;}
      syncGrantedSpells(c);pcPersist();renderRosterMain();
      const panel=$("[data-wizard-backup-panel]",main);if(panel)panel.open=true;
      return;
    }
    const ownCopy=e.target.closest("[data-wizard-own-copy]");
    if(ownCopy){
      const pick=ownCopy.closest("[data-wizard-own-copy-controls]")?.querySelector("[data-wizard-own-pick]");
      const key=pick?.value,from=ownCopy.dataset.wizardOwnCopy,q=key&&wizardBookOwnCopyQuote(c,key,from);
      if(!q)return;
      const target=from==="backup"?"backup":"replacement";
      if(!await confirmBox("Record finished transcription?",q.spell.n+" takes "+q.hours+(q.hours===1?" hour":" hours")+" to transcribe into your "+target+" book. Confirm only once it is done.","Pay "+q.gp+" GP"))return;
      const current=wizardBookOwnCopyQuote(c,key,from);
      if(rosterCur()!==c||!pick.isConnected||pick.value!==key||!current||current.spell!==q.spell||current.gp!==q.gp||current.hours!==q.hours){toast("The sheet changed. Review the transcription before continuing.");return;}
      const message=wizardBookOwnCopy(c,key,from);if(message){toast(message);return;}
      syncGrantedSpells(c);pcPersist();renderRosterMain();
      const panel=$("[data-wizard-backup-panel]",main);if(panel)panel.open=true;
      return;
    }
    const bookSave=e.target.closest("[data-wizard-book-record], [data-wizard-book-copy]");
    if(bookSave){
      const pick=bookSave.closest("[data-wizard-book-controls]")?.querySelector("[data-wizard-book-add]");
      const key=pick?.value;
      if(!key)return;
      if(bookSave.hasAttribute("data-wizard-book-copy")){
        const q=wizardBookCopyQuote(c,key);
        if(!q)return;
        if(!await confirmBox("Record finished spell copy?",q.spell.n+" requires "+q.hours+(q.hours===1?" hour":" hours")+" of copying. Confirm only once the copying is done. This deducts "+q.gp+" GP from this character.","Pay "+q.gp+" GP"))return;
        const current=wizardBookCopyQuote(c,key);
        if(rosterCur()!==c||!pick.isConnected||pick.value!==key||!current||current.spell!==q.spell||current.gp!==q.gp||current.hours!==q.hours){toast("The sheet changed. Review the copy before continuing.");return;}
        const message=wizardBookCopy(c,key);if(message){toast(message);return;}
      }else if(!wizardBookAdd(c,key)){toast("Choose an eligible new spell.");return;}
      syncGrantedSpells(c);pcPersist();renderRosterMain();$("[data-wizard-book-add]",main)?.focus();
      return;
    }
    const memorize=e.target.closest("[data-wizard-memorize-swap]");
    if(memorize){
      const panel=memorize.closest("[data-wizard-memorize]");
      if(wizardMemorizeSwap(c,panel?.querySelector("[data-wizard-memorize-out]")?.value,panel?.querySelector("[data-wizard-memorize-in]")?.value)){
        syncGrantedSpells(c);pcPersist();renderRosterMain();toast("Wizard preparation updated.");
      }else toast("Choose two currently eligible Wizard spells.");
      return;
    }
    const bookCast=e.target.closest("[data-wizard-book-cast]");
    if(bookCast){const ed=edOf(c),catalogKey=bookCast.dataset.wizardBookCast,s=spellByCatalogKey(ed,catalogKey);if(s&&wizardBookContains(c,s))castDialog(c,ed,s.n,{catalogKey});return;}
    const wr=e.target.closest("[data-wizard-book-remove]");if(wr){if(wizardBookRemove(c,wr.dataset.wizardBookRemove)){syncGrantedSpells(c);pcPersist();renderRosterMain();}else toast("Remove this spell from prepared and class-feature choices first.");return;}
    const cr = e.target.closest("[data-choicerm]");
    if (cr) {
      const [k, ...parts] = cr.dataset.choicerm.split("|"), id=parts.join("|");
      if(k==="Fey Gift Cantrip")return;
      if(k==="Feat: Weapon Master"&&edOf(c)==="2024"&&weaponMasterSelected(c)){toast("Change Weapon Master mastery after a Long Rest in Abilities.");return;}
      if(k==="Replicate Magic Item"){
        if(!choiceOf(c,k).includes(id))return;
        const replicas=()=>artificerReplicas(c).filter(i=>i.ref===id);
        const affected=replicas();
        if(affected.length){
          if(!(await confirmBox("Remove this magic item plan?", affected.map(i=>i.n).join(", ")+" will vanish from your inventory. Keep the plan to keep its replicas.", "Remove plan")))return;
          const current=replicas();
          if(rosterCur()!==c||!choiceOf(c,k).includes(id)||current.length!==affected.length||affected.some(i=>!current.includes(i))){
            toast("The sheet changed. Check the plan before removing it.");return;
          }
        }
      }
      c.choices = { ...(c.choices || {}) };
      c.choices[k] = choiceOf(c, k).filter(x => x !== id);
      if(k.startsWith("Repeat feat:")&&k.endsWith(":list"))for(const part of ["ability","can","one"])delete c.choices[k.slice(0,-4)+part];
      if(k==="Replicate Magic Item")artificerForgetPlan(c,id);
      if(k==="Eldritch Invocations")removeWarlockLessonChoices(c,id);
      syncGrantedSpells(c); pcRecompute(c); pcPersist(); renderRosterMain(); return;
    }
    const mr = e.target.closest("[data-mirm]");
    if (mr) { const k = "Feat: Magic Initiate"; c.choices = { ...(c.choices || {}) }; c.choices[k] = choiceOf(c, k).filter(x => x !== mr.dataset.mirm); syncGrantedSpells(c); pcRecompute(c); pcPersist(); renderRosterMain(); return; }
    const ic = e.target.closest("[data-item-cast]");
    if (ic) { const msg = itemSpellCast(c, +ic.dataset.itemCast, +ic.dataset.itemCastK); if (!msg) { toast("That item can't cast this now."); renderRosterMain(); return; } pcRecompute(c); pcPersist(); renderRosterMain(); toast(msg); return; }
    const cb = e.target.closest("[data-spell]");
    if (cb && cb.closest("#rcPrepared")) { const [ed,...n]=cb.dataset.spell.split("|"); const key=cb.dataset.preparedKey,p=key&&c.prepared.find(x=>preparedEntryKey(x)===key); if(key&&!p){toast("Spell selection changed; reopen the sheet.");return;} castDialog(c,ed,n.join("|"),p?{prepared:p}:{});return; }
    const rb = e.target.closest("[data-roll], [data-quick-roll]");
    if (rb) {
      const [k, v] = (rb.dataset.roll || rb.dataset.quickRoll).split(":"), xb = itemSaveBonus(c),luckBefore=+c.used?.luckfeat||0;
      if (k === "check") rollD20(c, `${AB_FULL[v]} check`, c.mods[v], "check", v);
      else if (k === "save") rollD20(c, `${AB_FULL[v]} save`, c.mods[v] + (c.saves.includes(v) ? c.prof : 0) + xb, "save", v);
      else if (k === "skill") { const s = c.skills[+v]; rollD20(c, s.s, s.v, "check", s.ab, { skill: s.s }); }
      else if (k === "init") {
        rollD20(c,"Initiative",c.init,"init","dex");
        if(arcaneArcherInitiative(c)){pcPersist();renderRosterMain();toast("Ever-Ready Shot restored one Arcane Shot use.");}
        if(samuraiInitiative(c)){pcPersist();renderRosterMain();toast("Tireless Spirit restored one Fighting Spirit use.");}
        if(demonHunterInitiative(c)){pcPersist();renderRosterMain();toast("Soul Shatter restored one soul fragment.");}
      }
      else if (k === "atk") { const a = c.attacks[+v]; if(!a)return;if(a.extraAttack&&!await confirmBox("Confirm extra attack",a.alt,"Roll attack"))return; const r = rollD20(c, `${a.name} attack`, a.hit, "attack", a.ab, { tags: a.tags, crit: a.crit }); ROLL.lastCrit = r && r.crit ? a.name : ""; }
      else if (k === "dmg"||k==="crit"||k==="savage"||k==="heavy"||k==="piercer"||k==="charge") {
        const a=c.attacks[+v];if(!a)return;
        if(k==="savage"&&(!savageAttackerEligible(c,a)||!await confirmBox("Use Savage Attacker?","Confirm a weapon hit and that the feat has not been used on this turn. Roll weapon dice twice and keep the higher total.","Roll damage")))return;
        if(k==="heavy"&&(!revisedHeavyMasteryEligible(c,a)||!await confirmBox("Heavy Weapon Mastery?","Confirm this weapon hit during the Attack action on your turn. Bonus-action and reaction attacks do not qualify.","Roll damage + proficiency")))return;
        if(k==="piercer"&&(!piercerEligible(c,a)||c.piercerUsed||!await confirmBox("Use Piercer?","Confirm a piercing hit and unused allowance. The lowest base damage die will be rerolled once; the replacement is retained even if lower.","Roll damage")))return;
        if(k==="charge"&&(!chargerDamageEligible(c,a)||!await confirmBox("Charge Attack?","Confirm at least 10 ft straight movement immediately before this melee Attack-action hit on your turn. Select damage instead of push.","Roll damage + d8")))return;
        const total=rollDamage(c,`${a.name} damage`,a,k==="crit"||ROLL.lastCrit===a.name,{savage:k==="savage",heavyMastery:k==="heavy",piercer:k==="piercer",charge:k==="charge"});
        if(k==="crit"&&total!==null)combatManualPCNote(c,`${c.name}: ${a.name} critical damage roll · ${total} damage`);
        ROLL.lastCrit="";
      }
      if(k==="savage"||k==="piercer"||k==="charge"||k==="init"&&c.alertSwapReady||(+c.used?.luckfeat||0)!==luckBefore)renderRosterMain();
      return;
    }
    if (e.target.closest("[data-rdtoggle]")) { ROLL.open = !ROLL.open; $("#rollDock").outerHTML = rollDockHTML(c); const t = $("[data-rdtoggle]"); if (t) t.focus(); return; }
    if(e.target.matches("[data-lucky-next]")){const r=revisedLuckyResource(c);if(r&&resLeft(c,r)&&e.target.checked)c.luckyNext=true;else delete c.luckyNext;pcPersist();return;}
    if(e.target.matches("[data-halfling-luck]")){c.halflingLuck=e.target.checked;pcPersist();return;}
    if (e.target.matches("[data-rdshare]")) { localStorage.setItem(SHARE_ROLLS_KEY, e.target.checked ? "1" : "0"); toast(e.target.checked ? "Your rolls now show in the DM's activity feed and on the live table" : "Your rolls stay on your screen"); return; }
    if (e.target.closest("[data-rdclear]")) { c.rollLog = []; pcPersist(); $("#rollDock").outerHTML = rollDockHTML(c); return; }
    const cd = e.target.closest("[data-cond]");
    if (cd) {
      const k=cd.dataset.cond,adding=!condOn(c,k);
      const apply=cause=>{
        if(cause===null)return;
        const r=pcCondToggle(c,k,adding,cause,{items:false}); /* the sheet's buttons never checked item immunities */
        if(r.msg)toast(r.msg);
        if(!r.ok)return;
        pcPersist();renderRosterMain();$(`[data-cond="${k}"]`,main)?.focus();
      };
      if(adding&&k==="unconscious"&&speciesMagicalSleepProtection(c))
        choiceBox("Cause of unconsciousness",speciesMagicalSleepProtection(c)+" protects against magical sleep, not all unconsciousness.",WARFORGED_UNCONSCIOUS_CAUSES,"Apply").then(apply);
      else apply("other");
      return;
    }
    const ex = e.target.closest("[data-exh]");
    if (ex) {
      const delta=+ex.dataset.exh;
      const apply=cause=>{
        if(cause===null)return;
        if(delta<0&&darakhulHungerBlocked(c)){toast("Hunger for Flesh prevents exhaustion recovery until the recovery meal.");return;}
        const protection=delta>0&&speciesConditionProtection(c,"exhaustion",cause);
        if(protection){toast(protection);return;}
        c.exh=clamp(exhOf(c)+delta,0,6);
        if(delta>0&&exhOf(c)>=6&&!c.death?.dead){c.death={s:0,f:0,dead:true};toast(`${c.name} dies of exhaustion (level 6)`);} /* both rule sets: level 6 is death */
        pcRecompute(c);pcPersist();renderRosterMain();
        const f=$(`[data-exh="${delta}"]`,main);if(f&&!f.disabled)f.focus();
      };
      if(delta>0&&speciesExhaustionProtection(c))choiceBox("Cause of Exhaustion","Choose the effect that would add one level.",WARFORGED_EXHAUSTION_CAUSES,"Apply").then(apply);
      else apply("other");
      return;
    }
    if (e.target.closest("[data-concend]")) { toast(`Concentration on ${c.conc.spell} ends.`); delete c.conc; delete c.concCheck; pcPersist(); renderRosterMain(); return; }
    if (e.target.closest("[data-concsave]")) { concSave(c); pcPersist(); renderRosterMain(); return; }
    if (e.target.closest("[data-deathsave]")) { const before=combatManualPCBefore(c);deathSave(c);pcRecompute(c);pcPersist();renderRosterMain();const roll=c.rollLog?.[0];combatManualPCRecord(c,before,`${c.name}: death save rolled${roll?.total!=null?` · ${roll.total}`:""}`);return; }
    const deathAdjust=e.target.closest("[data-death-adjust]");
    if (deathAdjust) { const before=combatManualPCBefore(c),track=deathAdjust.dataset.deathAdjust;if(deathSaveAdjust(c,track)){pcRecompute(c);pcPersist();renderRosterMain();combatManualPCRecord(c,before,`${c.name}: manually added a death-save ${track==="s"?"success":"failure"}`);} return; }
    if (e.target.closest("[data-stabilize]")) { const before=combatManualPCBefore(c);c.death = { s: 0, f: 0, stable: true }; pcPersist(); renderRosterMain(); toast(`${c.name} is stable at 0 hit points.`);combatManualPCRecord(c,before,`${c.name}: manually stabilized at 0 HP`);return; }
    if (e.target.closest("[data-revive]")) { const before=combatManualPCBefore(c);c.death = { s: 0, f: 0 }; c.hpCur = 1; pcHealed(c, true); pcRecompute(c); pcPersist(); renderRosterMain();combatManualPCRecord(c,before,`${c.name}: manually revived to 1 HP`);return; }
    const fungal=e.target.closest("[data-fungal-action]");
    if(fungal){
      const op=fungal.dataset.fungalAction,id=fungal.dataset.fungalId;
      if(op==="fortitude"&&!(await confirmBox("Undead Fortitude", "Confirm the damage was nonradiant and noncritical and the Zombie succeeded at its Constitution save.", "Restore 1 HP")))return;
      const result=fungalSheetAction(c,id,op);
      pcPersist();renderRosterMain();
      if(result?.kind)actResultDialog(c,result);
      else if(result)toast(result);
      return;
    }
    const ccOpenBtn=e.target.closest("[data-cc-open]");
    if(ccOpenBtn){ccOpen(c,ccOpenBtn.dataset.ccOpen);return;}
    const ccRollBtn=e.target.closest("[data-cc-roll]");
    if(ccRollBtn){
      const msg=ccRoll(c,ccRollBtn.dataset.ccRoll,+ccRollBtn.dataset.ccIndex);
      if(msg&&typeof msg==="object"){if(msg.amount!==undefined)actResultDialog(c,msg);else toast(msg.msg);}else if(msg)toast(msg);return;
    }
    const cfBtn=e.target.closest("[data-cannon-fight]");
    if(cfBtn){cannonFightDialog(c,cfBtn.dataset.cannonFight);return;}
    const comp=e.target.closest("[data-companion-op]");
    if(comp){
      const key=comp.dataset.companionKey,op=comp.dataset.companionOp;if(!Object.hasOwn(SUB_COMPANIONS,key))return;
      if(op==="track"){companionEncounterDialog(c,key);return;}
      let msg="";
      if(op==="summon")msg=companionSummon(c,key,$('[data-companion-form="'+key+'"]',main)?.value,$('[data-companion-pay="'+key+'"]',main)?.value);
      else if(op==="confirmPrinting"&&key==="beast14")msg=companionConfirmLegacyForm(c,$('[data-companion-form="beast14"]',main)?.value);
      else if(op==="revive")msg=companionRevive(c,key,$('[data-companion-revive="'+key+'"]',main)?.value,$('[data-companion-recent="'+key+'"]',main)?.checked);
      else if(op==="finish")msg=companionFinishRevive(c,key);
      else if(op==="dismiss"&&["drake","wildfire","reanimated"].includes(key)&&c.subCompanions){delete c.subCompanions[key];msg="Summon ended.";}
      else msg=companionRoll(c,key,op);
      pcRecompute(c);pcPersist();renderRosterMain();
      if(msg&&typeof msg==="object"){if(msg.aoe)actAoeDialog(c,msg);else if(msg.amount)actResultDialog(c,msg);else toast(msg.msg);}else if(msg)toast(msg);return;
    }
    const ab = e.target.closest("[data-act]");
    if(ab){
      const action=ab.dataset.act, select=()=>$(`[data-actsel="${CSS.escape(action)}"]`,main)?.value||null, choice=select();
      if(action==="Replicate Magic Item"||action==="Apply Infusion"){
        const targets=artificerReplacementTargets(c,action,choice);
        if(targets?.length){
          const labels=targets.map(x=>x.label).join(", "),legacy=action==="Apply Infusion";
          const message=legacy?"These items will lose their current infusion: "+labels+". The original objects stay in your inventory.":"These replicas will vanish from your inventory: "+labels+".";
          if(!(await confirmBox(legacy?"Replace an active infusion?":"Replace an active replica?",message,legacy?"Apply infusion":"Create replica")))return;
          const current=rosterCur()===c&&select()===choice?artificerReplacementTargets(c,action,choice):null;
          if(!current||current.length!==targets.length||current.some((x,i)=>x.item!==targets[i].item||x.origin!==targets[i].origin||x.label!==targets[i].label)){
            toast("The sheet changed. Review the replacement before continuing.");return;
          }
        }
      }
      const msg=actRun(c,action,choice);pcRecompute(c);pcPersist();renderRosterMain();
      if(msg&&typeof msg==="object"){if(msg.aoe)actAoeDialog(c,msg);else if(msg.amount)actResultDialog(c,msg);else toast(msg.msg);}
      else if(msg)toast(msg);
      return;
    }
    const u = e.target.closest("[data-use]");
    if (u) { const r = pcResources(c).find(x => x.key === u.dataset.use); if (r) { resSet(c, r.key, resLeft(c, r) - +u.dataset.d); const f = $(`[data-use="${r.key}"][data-d="${u.dataset.d}"]`, main); if (f && !f.disabled) f.focus(); } return; }
    if (e.target.closest("[data-spdauto]")) { c.speedManual = false; pcACApply(c); pcPersist(); renderRosterMain(); toast(`Speed ${c.speed} ft`); return; }
    if (e.target.closest("[data-acauto]")) { c.acManual = false; pcACApply(c); pcPersist(); renderRosterMain(); toast(`Armor class ${c.ac} from equipment`); return; }
    const rs = e.target.closest("[data-rest]");
    if (rs && rs.dataset.rest === "short") { shortRestDialog(c); return; }
    if (rs) {
      const kind = rs.dataset.rest, back = pcRest(c, kind), fxEnded = c.fxEnded; delete c.fxEnded; pcPersist(); renderRosterMain();
      toast(kind === "long" ? `${c.name} takes a long rest${coreElfTrance(c)?" (4-hour Trance)":""}: ${darakhulHungerBlocked(c)?"Hunger for Flesh blocks HP and exhaustion recovery":"full hit points"}${back.length ? ", " + back.join(", ").toLowerCase() + " restored" : ""}${fxEnded ? ". Active effects ended" : ""}` : back.length ? `${c.name} takes a short rest: ${back.join(", ").toLowerCase()} regained${fxEnded ? ". Active abilities ended" : ""}` : `${c.name} takes a short rest.${fxEnded ? " Active abilities ended." : " Nothing to regain."}`);
      if (kind === "long") itemDawnAsk(c, true);
    }
  });
  main.addEventListener("change", e => {
    const t = e.target, c = rosterCur();
    if (t.name === "rollMode") { ROLL.mode = t.value; return; }
    if (!pcUsesStandardRules(c)) return;
    if (t.hasAttribute && t.hasAttribute("data-opt-ranger")) { c.optRanger = t.checked ? true : undefined; pcPersist(); renderRosterMain(); return; }
    if(t.dataset.fungalHp){
      const zombie=(c.fungalZombies||[]).find(row=>row.id===t.dataset.fungalHp);
      if(zombie&&fungalZombiePresent(zombie)&&Number.isFinite(t.valueAsNumber)){
        zombie.hp=clamp(Math.trunc(t.valueAsNumber),0,zombie.max);pcPersist();
      }
      renderRosterMain();return;
    }
    if(t.hasAttribute("data-subclass-print")){
      if(setSubclassPrinting(c,t.dataset.subclassPrint,t.value))pcPersist();
      renderRosterMain();return;
    }
    if(t.dataset.artilleristCannonHp){
      const message=artilleristSetCannonHP(c,t.dataset.artilleristCannonHp,t.valueAsNumber);
      if(message)pcPersist();
      toast(message||"Enter a whole HP value within this cannon's range.");
      renderRosterMain();return;
    }
    if(t.dataset.companionHp){companionSetHP(c,t.dataset.companionHp,t.value);pcRecompute(c);pcPersist();renderRosterMain();return;}
    if(t.hasAttribute("data-companion-variant")){
      const variant=t.value,previous=c.beastCompanionVariant||"natural";
      if(!["natural","primal"].includes(variant)||variant===previous)return;
      const apply=()=>{c.beastCompanionVariant=variant;pcRecompute(c);pcPersist();renderRosterMain();};
      if(c.subCompanions?.[previous==="primal"?"primal14":"beast14"]){
        t.value=previous;
        confirmBox("Switch companion rules?","This releases the companion recorded under your current rules.","Switch rules").then(confirmed=>{if(confirmed)apply();});
      }else apply();
      return;
    }
    if(t.hasAttribute("data-wizard-own-pick")){
      $("[data-wizard-own-copy]",t.closest("[data-wizard-own-copy-controls]")).disabled=!t.value;
    }else if(t.hasAttribute("data-wizard-book-add")){
      const panel=t.closest("[data-wizard-book-controls]"),q=t.value?wizardBookCopyQuote(c,t.value):null;
      $("[data-wizard-book-record]",panel).disabled=!t.value;
      const copy=$("[data-wizard-book-copy]",panel);copy.hidden=!q;copy.disabled=!q;
      $("[data-wizard-book-quote]",panel).textContent=q?q.gp+" GP and "+q.hours+(q.hours===1?" hour":" hours")+" for copying an outside spell."+(q.savant?" Includes your school’s Savant discount.":""):t.value?"Record this spell after handling any copying requirements at the table.":"";
    }
    else if (t.dataset.left) resSet(c, t.dataset.left, parseInt(t.value) || 0);
    else if (t.dataset.fstyle !== undefined) { c.fightStyles = c.fightStyles || []; c.fightStyles[+t.dataset.fstyle] = t.value; pcRecompute(c); pcPersist(); renderRosterMain(); }
    else if(t.hasAttribute("data-species-size")&&speciesSizeOptions(edOf(c),c.race).includes(t.value)){
      c.speciesSize=t.value;pcRecompute(c);pcPersist();renderRosterMain();$("[data-species-size]",main)?.focus();
    }

    else if (t.dataset.varenc !== undefined) { c.varEnc = t.checked; pcRecompute(c); pcPersist(); renderRosterMain(); }
    else if (t.dataset.bgchoice) { if(t.value&&backgroundSelectionChange(c,t.dataset.bgchoice,t.value)){pcPersist();renderRosterMain();} }
    else if(t.hasAttribute("data-high-elf-cantrip")){if(t.value&&highElfCantripChange(c,t.value)){pcPersist();renderRosterMain();}}
    else if(t.hasAttribute("data-fey-gift-cantrip")){if(t.value&&feyGiftCantripChange(c,t.value)){pcPersist();renderRosterMain();}}
    else if(t.hasAttribute("data-eladrin-season")){if(changeEladrinSeason(c,t.value)){pcPersist();renderRosterMain();}}
    else if(t.hasAttribute("data-tome-dormancy")&&tomeDormancyEligible(c)&&!c.death?.dead){c.tomeDormant=t.checked;pcPersist();renderRosterMain();}
    else if(t.hasAttribute("data-species-sunlight")&&sunlightSensitive(c)){
      if(Object.hasOwn(SUNLIGHT_EXPOSURE,t.value))c.speciesSunlight=t.value;
      else delete c.speciesSunlight;
      pcPersist();renderRosterMain();
      $("[data-species-sunlight]",main)?.focus();
    }
    else if(t.hasAttribute("data-half-elf-skill")){if(halfElfSkillChange(c,Number(t.dataset.halfElfSkill),t.value)){pcPersist();renderRosterMain();}}
    else if(t.hasAttribute("data-human-skill")){if(humanSpeciesSkillChange(c,t.value)){pcPersist();renderRosterMain();}}
    else if(t.hasAttribute("data-human-feat")){
      const name=t.value,F=humanSpeciesFeatOptions(c).find(f=>f[0]===name);if(!F)return;
      const abs=featAbs(F).filter(a=>(+c.scores[a]||0)<20);
      const apply=ab=>{if(humanSpeciesFeatApply(c,name,ab||"")){pcPersist();renderRosterMain();toast(name+" added as a Human starting feat");}else renderRosterMain();};
      if(featAbs(F).length&&!abs.length){toast("No eligible ability score increase.");renderRosterMain();return;}
      if(abs.length>1)choiceBox(name+": raise which score?","Choose the ability increased by the feat.",abs.map(a=>[a,AB_FULL[a]]),"Choose feat").then(a=>{if(a!==null)apply(a);else renderRosterMain();});
      else apply(abs[0]||"");
    }
    else if (t.dataset.choice) { if (t.value) { const k = t.dataset.choice,S=featRepeatChoiceRule(c,k)||CHOICES[k]; if(k===REVISED_HIGH_ELF_CANTRIP||k==="Fey Gift Cantrip"||!S||!S.opts(c).some(([id])=>id===t.value)||choiceOf(c,k).includes(t.value)||choiceOf(c,k).filter(id=>S.opts(c).some(([x])=>x===id)).length>=S.n(c))return; c.choices = { ...(c.choices || {}) }; c.choices[k] = [...choiceOf(c, k), t.value]; syncGrantedSpells(c); pcRecompute(c); pcPersist(); renderRosterMain(); const f = $(`[data-choice="${CSS.escape(k)}"]`, main); if (f) f.focus(); } }
    else if (t.dataset.mi) { if (t.value) { const k = "Feat: Magic Initiate"; c.choices = { ...(c.choices || {}) }; let L = choiceOf(c, k); if (t.dataset.mi === "list") L = [`list:${t.value}`]; else L = [...L, `${t.dataset.mi}:${t.value}`]; c.choices[k] = [...new Set(L)]; syncGrantedSpells(c); pcRecompute(c); pcPersist(); renderRosterMain(); } }
    else if (t.dataset.concset !== undefined) { const v = t.value.trim().slice(0, 60); if (v) { concStart(c, v); pcPersist(); renderRosterMain(); } }
    else if (t.dataset.rf === "hp") { /* QA 2026-12-20: max HP of 4 or -8 was kept as typed, leaving "10 / 4" in the header */
      const max = Math.max(1, Math.trunc(+t.value) || 1); t.value = max; c.hp = max;
      if ((+c.hpCur || 0) > max) { c.hpCur = max; const cur = main.querySelector('[data-rf="hpCur"]'); if (cur) cur.value = max; }
      pcPersist(); renderRosterMain();
    }
    else if (t.dataset.rf === "hpCur" || t.hasAttribute("data-quick-hp")) {
      const quick = t.hasAttribute("data-quick-hp");
      if (quick && !Number.isFinite(t.valueAsNumber)) { t.value = c.hpCur; return; }
      const prev = quick ? +(c.hpCur || 0) : t.dataset.prev === undefined || t.dataset.prev === "" ? null : +t.dataset.prev;
      const now = quick ? clamp(Math.trunc(t.valueAsNumber), 0, +c.hp || 0) : clamp(Math.trunc(+t.value || 0), 0, +c.hp || 0);
      if (quick) c.hpCur = now; else { c.hpCur = now; t.value = now; /* QA 2026-12-20: the header's Current HP box took 999 or -5 as typed */ }
      t.dataset.prev = t.value;
      const combatBefore=sheetCombatBefore.get(t)||[];sheetCombatBefore.delete(t);
      commitSheetHP(c, prev, now,combatBefore);
    }
    else if (t.dataset.rf==="hpTemp") { const previous=t.dataset.prev===undefined?null:+t.dataset.prev,combatBefore=sheetCombatBefore.get(t)||[];sheetCombatBefore.delete(t);pcRecompute(c);pcPersist();renderRosterMain();if(previous!==null&&previous!==(+(c.hpTemp)||0))combatManualPCRecord(c,combatBefore,`${c.name}: manual temporary HP adjustment ${previous} → ${+(c.hpTemp)||0}`); }
    else if (t.dataset.formhp) { c.formHp = Math.max(0, parseInt(t.value) || 0); pcPersist(); renderRosterMain(); }
    else if (t.dataset.actpersist) { c.active = c.active || {}; if (t.value) c.active[t.dataset.actpersist] = t.value; else delete c.active[t.dataset.actpersist]; pcRecompute(c); pcPersist(); renderRosterMain(); }
    else if (t.dataset.fx) { c.fx = c.fx || {}; c.fx[t.dataset.fx] = t.checked; pcACApply(c); pcPersist(); renderRosterMain(); }
    else if (t.dataset.acbonus) { c.acBonus = clamp(parseInt(t.value) || 0, -10, 20); pcACApply(c); pcPersist(); renderRosterMain(); }
  });
  main.addEventListener("input", e => {
    const c = rosterCur(); if (!pcUsesStandardRules(c)) return; const t = e.target;
    if (["rcPrepQ", "rcPrepLv", "rcPrepEd"].includes(t.id)) { renderPrepList(c, "rc"); return; }
    if (t.dataset.rf) {
      const k = t.dataset.rf, v = t.value;
      if (k.startsWith("hd.")) { c.hookDetail = c.hookDetail || { story: "", questions: [], use: "" }; const f = k.slice(3); c.hookDetail[f] = f === "questions" ? v.split("\n").map(x => x.trim()).filter(Boolean) : v; }
      else if (["hp", "hpCur", "hpTemp", "ac", "speed", "xp"].includes(k)) { if(k==="hpTemp"&&(!+v||+v>+c.hpTemp))delete c.armorerFieldSuit; c[k] = v === "" ? "" : (k==="hpTemp"?Math.max(0,+v):k==="hpCur"?Math.max(0,+v):+v); if(k==="hpTemp"&&!+v)endSymbioticEntity(c); if (k === "ac") { c.acManual = v !== "" && +v !== c.acAuto; const l = $("#rcACLine"); if (l) l.innerHTML = rcACLine(c); } if (k === "speed") { c.speedManual = v !== "" && +v !== c.speedAuto; const l = $("#rcSpeedLine"); if (l) l.innerHTML = rcSpeedLine(c); } }
      else c[k] = v;
      const vital = $(`[data-quick-vital="${CSS.escape(k)}"]`, main);
      if (vital) vital.textContent = c[k] || 0;
      if (k === "hp") $("[data-quick-hp]", main).max = c.hp;
      if (t.tagName === "TEXTAREA") autoGrow(t);
      if (k === "name") {
        $(".mobile-sheet-quick h3", main).textContent = c.name;
        renderRoster();
      }
      pcPersist(); return;
    }
    if (t.dataset.rcoin) { c.coins[t.dataset.rcoin] = Math.max(0, +t.value || 0); pcACApply(c); const sl = $("#rcSpeedLine"); if (sl) sl.innerHTML = rcSpeedLine(c); const sp = $('[data-rf="speed"]', main); if (sp && !c.speedManual) sp.value = c.speed; $("[data-quick-vital=speed]", main).textContent = c.speed; pcPersist(); return; }
    if (t.dataset.rinv) {
      const i = c.inv.find(x => x.id === t.dataset.iid); if (!i) return; const f = t.dataset.rinv;
      if(gearIntegratedItem(c,i.id)&&["qty","n"].includes(f)){t.value=i[f];toast("Remove the integrated weapon using Always Armed before editing this item.");return;}
      if((i.artificerOrigin||i.artificerInfusion)&&["qty","n"].includes(f)){t.value=i[f];toast("Artificer-created and infused items are individual objects. Use the class feature to change them.");return;}
      if(f==="attuned"&&t.checked){const issue=inventoryAttunementIssue(c,inventoryCatalogItem(i,edOf(c)));if(issue){t.checked=false;toast(issue);return;}}
      if(f==="attuned"&&t.checked&&!i.attuned&&artificerAttunedCount(c)>=artificerAttunementLimit(c)){t.checked=false;toast("Attunement limit reached.");return;}
      if(f==="attuned"&&t.checked){const note=inventoryAttunementNote(c,inventoryCatalogItem(i,edOf(c)));if(note)toast(note);}
      i[f] = f === "attuned" || f === "eq" ? t.checked : f === "qty" ? clamp(Math.trunc(+t.value || 0), 0, 99999) : t.value;
      if (f === "qty") t.value = i.qty; /* QA 2026-12-20: 999999999999 and 2.5 were kept; Gestalt already capped at 99,999 whole items */
      c.attacks = pcAttacks(c); pcACApply(c); pcPersist();
      if (f === "attuned" || f === "eq") renderRosterMain();
      else {
        if (f === "n") {
          const row = t.closest("tr");
          $("[data-attunement-cell]", row).innerHTML = inventoryAttunementControl(i, edOf(c));
          $("#rcAttunementCount", main).outerHTML = inventoryAttunementCount(c);
          $("#rcAttuneHead", main).outerHTML = inventoryAttunementHead(c);
          $("#rcAttuneOver", main).outerHTML = inventoryAttunementWarning(c);
          $("[data-item-details]", row).setAttribute("aria-label", i.n ? "Item details for " + i.n : "Item details");
          $('[data-rinv="eq"]', row).setAttribute("aria-label", "Equip " + i.n);
        }
        const warning = $("#rcArmorCastingWarning", main);
        if (warning) warning.hidden = !c.armorUntrained;
        $('[data-roll="init"]', main).innerHTML = rollMark(c, "init", "dex") + sgn(c.init);
        c.skills.forEach((skill, index) => {
          $(`[data-roll="skill:${index}"]`, main).innerHTML = rollMark(c, "check", skill.ab, { skill: skill.s }) + sgn(skill.v);
        });
        const saveBonus = itemSaveBonus(c);
        AB.forEach(a => {
          $(`[data-roll="check:${a}"]`, main).innerHTML = rollMark(c, "check", a) + sgn(c.mods[a]);
          const trained = c.saves.includes(a), bonus = c.mods[a] + (trained ? c.prof : 0) + saveBonus;
          $(`[data-roll="save:${a}"]`, main).innerHTML = `save ${sgn(bonus)}${trained ? " ●" : ""}${rollMark(c, "save", a)}`;
        });
        $("[data-quick-vital=ac]", main).textContent = c.ac;
        $("[data-quick-vital=speed]", main).textContent = c.speed;
        $("#rcItemFeatures").innerHTML = inventoryEffectsHTML(c); $("#rcAtk").innerHTML = rcAttacksHTML(c); $("#rcEquipped").innerHTML = rcEquippedHTML(c); $("#rcACLine").innerHTML = rcACLine(c); $("#rcSpeedLine").innerHTML = rcSpeedLine(c); const a = $('[data-rf="ac"]', main); if (a && !c.acManual) a.value = c.ac; const sp = $('[data-rf="speed"]', main); if (sp && !c.speedManual) sp.value = c.speed;
      }
    }
  });
  main.addEventListener("change", e => {
    const c = rosterCur(); if (!pcUsesStandardRules(c)) return; const t = e.target;
    if (t.dataset.portrait !== undefined) {
      const f = t.files && t.files[0]; t.value = ""; if (!f) return;
      picShrink(f).then(u => { c.portrait = u; pcPersist(); renderRosterMain(); }).catch(() => toast("Couldn't use that picture. Try a different image."));
      return;
    }
    if (t.dataset.rf === "align") { renderRosterMain(); return; }
    if (t.dataset.rinv === "n") {
      const item = c.inv.find(i => i.id === t.dataset.iid);
      if (clearUnsupportedAttunement(c, item)) pcPersist();
      return;
    }
    if (t.dataset.rs) { const a = t.dataset.rs, v = clamp(parseInt(t.value) || 10, 1, 30), d = v - (+c.scores[a] || 0);
      if (d && !CharacterProgression.isGestalt(c)) { c.scoreAdj = { ...(c.scoreAdj || {}) }; c.scoreAdj[a] = (+c.scoreAdj[a] || 0) + d; if (!c.scoreAdj[a]) delete c.scoreAdj[a]; if (!Object.keys(c.scoreAdj).length) delete c.scoreAdj; } /* pcKeep carries it, so the next level-up keeps the typed score */
      c.scores[a] = v; pcRecompute(c); pcPersist(); renderRosterMain(); }
    else if (t.dataset.rlv) {
      const lv = clamp(parseInt(t.value) || 1, 1, 20);
      if (LV.c) return; // the Level up window is already open for this change
      if (lv > c.level) lvChain(c, lv); // asks for each subclass / ASI choice on the way up
      else if (lv < c.level) { Object.keys(c.asiPicks || {}).forEach(k => { if (+k > lv) delete c.asiPicks[k]; }); pcLevelTo(c, lv); pcPersist(); renderRoster(); renderRosterMain(); toast(`${c.name} is now level ${lv}`); }
      else t.value = c.level;
    }
  });
  main.addEventListener("click", async e => {
    const dr = e.target.closest("[data-draft]");
    if (dr) { const k = dr.dataset.draft; if (k === "forge") forgeOpen(); else if (k === "keep") keepPC(); else if (k === "reroll" && window.pcReroll) pcReroll(); else if (k === "discard") discardPC(); return; }
    const del = e.target.closest("[data-delete-character]");
    if (del) {
      del.disabled = true;
      try {
        const c = rosterCur();
        if (pcIsDraft(c)) await discardPC();
        else await deleteSavedCharacter(c);
      } finally { del.disabled = false; }
      return;
    }
    if (e.target.closest("[data-gbedit]")) { const g = rosterCur(); if (CharacterProgression.isGestalt(g)) gbEdit(g); return; }
    const c = rosterCur(); if (!pcUsesStandardRules(c)) return; const t = e.target;
    const sk = t.closest("[data-rsk]");
    if (sk) { const s = c.skills[+sk.dataset.rsk]; if(s.primalGranted||s.scholarGranted||s.loreGranted||s.orderGranted||s.domainGranted||s.domainExpert||s.envoyGranted||s.envoyExpert||s.peaceGranted||s.glamourGranted||s.archerGranted||s.xgeTrainingGranted||s.repeatSkilledGranted||s.generalFeatProf||s.generalFeatExpert){toast("Change the feature choice in Features instead.");return;} if (s.x) { s.x = false; s.p = false; } else if (s.p) s.x = true; else s.p = true; pcRecompute(c); pcPersist(); renderRosterMain(); return; }
    const a = t.closest("[data-ra]");
    if (a) {
      const k = a.dataset.ra;
      if (k === "portraitDel") { delete c.portrait; pcPersist(); renderRosterMain(); }
      else if (k === "sheet") openSheet(c);
      else if (k === "cards") openSpellCards(c);
      else if (k === "copy") { try { await navigator.clipboard.writeText(sheetText(c)); toast("Character sheet copied"); } catch { toast("Couldn't copy here"); } }
      else if (k === "camp") addPCToCampaign($("#rcCamp").value, c);
      else if (k === "joinParty" || k === "leaveParty") {
        a.disabled = true;
        try { await Portal.changeParty(c, k === "joinParty"); } finally { a.disabled = false; }
      }
      else if (k === "addInv") { c.inv.push({ id: uid("i"), n: "", qty: 1, note: "", att: false }); pcPersist(); renderRosterMain(); const ins = $$('[data-rinv="n"]', main); if (ins.length) ins[ins.length - 1].focus(); }
      else if (k === "browse") IT.target = c.id;
      else if (k === "itemDawn") itemDawnAsk(c, false);
      else if (k === "itemFill") itemChargeFillAsk(c);
      else if (k === "addFeat") { FT.target = c.id; FT.ed = edOf(c); FT.q = ""; const q = $("#ftQ"); if (q) q.value = ""; location.hash = "feats"; window.scrollTo(0, 0); }
      else if (k === "prep") {
        const p = $("#rcPrepPanel"); p.classList.toggle("hidden"); const open = !p.classList.contains("hidden");
        a.textContent = open ? "Close search" : "✦ Prepare spells";
        if (open) { $("#rcPrepEd").value = edOf(c) === "2014" ? "2014" : "2024"; /* the character's own rules, not the Spells tab's */ renderPrepList(c, "rc"); $("#rcPrepQ").focus(); }
      }
      return;
    }
    const rf = t.closest("[data-rmfeat]");
    if (rf) { const b = (c.bonusFeats || [])[+rf.dataset.rmfeat]; if (!b || !(await confirmBox(`Remove ${b.n}?`, `${c.name} loses ${b.n}${b.a ? ` and its +1 ${AB_FULL[b.a]}` : ""}.`, "Remove"))) return; c.bonusFeats.splice(+rf.dataset.rmfeat, 1); pcRebuild(c); toast(`${b.n} removed`); return; }
    /* ↑ ↓ move an inventory item (request, 2026-11-29; thin arrows, so they don't look like the ▼ that folds a section); focus stays on the same arrow so it can be pressed again */
    const mv = t.closest("[data-rmove]");
    if (mv) {
      const k = c.inv.findIndex(i => i.id === mv.dataset.iid), to = k + (mv.dataset.rmove === "up" ? -1 : 1);
      if (k < 0 || to < 0 || to >= c.inv.length) return;
      const [it] = c.inv.splice(k, 1); c.inv.splice(to, 0, it);
      renderRosterMain(); pcPersist();
      const again = document.querySelector(`#rosterMain [data-rmove="${mv.dataset.rmove}"][data-iid="${CSS.escape(it.id)}"]`);
      (again && !again.disabled ? again : document.querySelector(`#rosterMain [data-rmove][data-iid="${CSS.escape(it.id)}"]:not([disabled])`))?.focus({ preventScroll: true });
      return;
    }
    const sl = t.closest("[data-rsell]");
    if (sl) { const item = c.inv.find(i => i.id === sl.dataset.rsell); if (item && invSell(c, item)) { pcPersist(); renderRosterMain(); } return; }
    const dl = t.closest("[data-rdel]");
    if(dl){
      const item=c.inv.find(i=>i.id===dl.dataset.rdel);
      if(!item)return;
      if(gearIntegratedItem(c,item.id)){toast("Remove the integrated weapon from your arm first.");return;}
      artificerRemove(c,item);
      renderRosterMain();pcPersist();return;
    }
    const sb = t.closest("[data-spells]"); if (sb) { const [cl, mx, ca] = sb.dataset.spells.split("|"); SP.target = c.id; openSpellsFor(cl, +mx, ca === "1"); return; }
    const pb = t.closest("[data-prep]"); if (pb) { const s = spFind(pb.dataset.prep), on = togglePrep(c, s, pb.dataset.prep.split("-")[0]); pb.textContent = on ? "✓ Prepared" : "+ Prepare"; pb.classList.toggle("primary", !on); pcChanged(c); return; }
    const ub = t.closest("[data-unprep]"); if (ub) { const [ed, ...rest] = ub.dataset.unprep.split("|"), n = rest.join("|"); if(ub.dataset.preparedKey)removePreparedEntry(c,ub.dataset.preparedKey);else c.prepared=c.prepared.filter(x=>x.src||x.ed!==ed||x.n!==n); pcChanged(c); renderPrepList(c, "rc"); }
  });
  main.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.hasAttribute("data-quick-hp")) e.target.blur();
  });
  main.addEventListener("focusin", e => {
    if(e.target.matches('[data-rf="hpCur"],[data-rf="hpTemp"],[data-quick-hp]')){
      const c=rosterCur();sheetCombatBefore.set(e.target,combatManualPCBefore(c));
      if(e.target.matches('[data-rf="hpCur"]'))e.target.dataset.prev=e.target.value;
      if(e.target.matches('[data-rf="hpTemp"]'))e.target.dataset.prev=e.target.value;
    }
  });
})();

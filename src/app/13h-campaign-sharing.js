/* Campaign rules constrain new picks while saved sheets keep their original references. */
function normalizeSourceRules(value) {
  if (!value || !["2014", "2024"].includes(value.edition)) return null;
  return {
    edition: value.edition,
    books: Array.isArray(value.books) ? [...new Set(value.books.filter(x => typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x)))].slice(0, 100) : [],
    homebrew: value.homebrew === true,
  };
}
function currentSourceRules() {
  return normalizeSourceRules(window.Portal?.cloud ? Portal.sourceRules?.() : (Store.get(activeId) || Store.list()[0])?.sourceRules);
}
function sourceAllowed(rules, book, homebrew) { return !rules || (book ? rules.books.includes(book) : !homebrew || rules.homebrew); }
function campaignRaceChoices(ed) {
  const rules = currentSourceRules();
  return raceList(ed).filter(n => sourceAllowed(rules, PC_RACES[ed][n].src, PC_RACES[ed][n].hb));
}
function campaignLineageChoices(ed, race) {
  const rules = currentSourceRules();
  return Object.entries(PC_RACES[ed]?.[race]?.subs || {})
    .filter(([, lineage]) => sourceAllowed(rules, lineage.src, false)).map(([name]) => name);
}
function campaignClassChoices(ed) {
  const rules = currentSourceRules();
  return classList(ed).filter(n => sourceAllowed(rules, classData(ed, n).hbx?.book ? classData(ed, n).hbx.src : null, classData(ed, n).hb));
}
function campaignBackgroundChoices(ed) {
  const rules = currentSourceRules();
  return bgList(ed).filter(n => sourceAllowed(rules, HB_BG[n]?.src, !!HB_BG[n]));
}
function campaignSubclassChoices(ed, name, options) {
  const rules = currentSourceRules();
  return subclassList(ed, name, (src, hb) => sourceAllowed(rules, src, hb), options);
}
function characterSourceIssues(pc, rules) {
  if (!rules) return [];
  const ed = edOf(pc), issues = ed === rules.edition ? [] : [ed + " rules"];
  const check = (name, src, hb) => { if (name && !sourceAllowed(rules, src, hb)) issues.push(name); };
  const species = PC_RACES[ed]?.[pc.race], background = HB_BG[pc.bg];
  check(speciesName(ed,pc.race), species?.src, species?.hb);
  const lineage = species?.subs?.[pc.sub];
  if (lineage?.src && lineage.src !== species?.src) check(pc.sub, lineage.src, false);
  check(pc.bg, background?.src, !!background);
  for (const entry of [pc, ...(pc.multi || [])]) {
    const classEntry = classData(ed, entry.cls)?.hbx;
    check(entry.cls, classEntry?.book ? classEntry.src : null, classData(ed, entry.cls)?.hb);
    const options = { includeLegacyReferences: true };
    const sub = subclassList(ed, entry.cls, undefined, options).find(([name]) => name === entry.subclass);
    if (sub && !subclassList(ed, entry.cls, (src, hb) => sourceAllowed(rules, src, hb), options).some(([name]) => name === entry.subclass)) issues.push(sub[0]);
  }
  for (const name of pcFeatNames(pc)) {
    const feat = featInfo(ed, name);
    if (feat) check(name, feat[6], feat[5]);
  }
  if (pc.prepared?.length) {
    spLoad();
    for (const entry of pc.prepared) {
      const spell = SP.data[entry.ed || ed]?.find(s => s.n === entry.n);
      const elementalEvilShapeWater=ed==="2014"&&pc.race===ELEMENTAL_EVIL_GENASI&&pc.sub==="Water Genasi"&&entry.bookGrant&&entry.n==="Shape Water";
      if (spell) check(spell.n, elementalEvilShapeWater?"eepc":spell.src, spell.hb);
    }
  }
  for (const entry of pc.inv || []) {
    const item = inventoryCatalogItem(entry, ed);
    if (item) check(item.n || entry.n, item.src, item.kind === "custom");
  }
  return [...new Set(issues)];
}
function campaignSourcesHTML(c) {
  const rules = normalizeSourceRules(c.sourceRules);
  const books = Object.keys(dmBooks()).sort((a, b) => dmBook(a).name.localeCompare(dmBook(b).name));
  const warnings = partyChars(c).filter(({ pc }) => pc).map(({ pc }) => [pc, characterSourceIssues(pc, rules)]).filter(([, issues]) => issues.length);
  return `<form id="campaignSources">
    <h3>Campaign sourcebooks</h3>
    <label>Rules edition <select name="edition">
      <option value="">Open selection</option><option ${rules?.edition === "2014" ? "selected" : ""}>2014</option><option ${rules?.edition === "2024" ? "selected" : ""}>2024</option>
    </select></label>
    <p class="hint">An edition keeps its SRD enabled. Select additional sources to use when making new character and encounter choices.</p>
    <fieldset><legend>Additional sources</legend><label class="check"><input type="checkbox" name="homebrew" ${!rules || rules.homebrew ? "checked" : ""}> Campaign homebrew</label>
    ${books.map(code => `<label class="check"><input type="checkbox" name="books" value="${esc(code)}" ${!rules || rules.books.includes(code) ? "checked" : ""}> ${esc(dmBook(code).name)}</label>`).join("")}</fieldset>
    <button class="btn primary sm" type="submit">Save sourcebooks</button>
    ${warnings.length ? `<h4>Characters to review</h4><ul>${warnings.map(([pc, issues]) => `<li>${esc(pc.name)} · ${esc(issues.join(", "))}</li>`).join("")}</ul>` : ""}
  </form>`;
}
$("#campMain").addEventListener("submit", event => {
  if (event.target.id !== "campaignSources") return;
  event.preventDefault();
  const c = curCamp(); if (!c) return;
  const data = new FormData(event.target);
  c.sourceRules = normalizeSourceRules({ edition: data.get("edition"), books: data.getAll("books"), homebrew: data.has("homebrew") });
  Store.save(c); renderTracker(); pcSelectsRefresh();
  toast("Campaign sourcebooks saved");
});

/* ---- Gestalt campaign rules (Phase 10): kept in the Tracker campaign, shared with the journal, checked by the campaign API ---- */
function campaignGestaltHTML(c) {
  const R = CharacterProgression.normalizeGestaltRules(c.gestaltRules), log = Array.isArray(c.gestaltRulesLog) ? c.gestaltRulesLog.slice(-20).reverse() : [];
  const party = partyChars(c).filter(({ pc }) => pc && CharacterProgression.isGestalt(pc));
  const modes = [["standard", "Standard characters only"], ["mixed", "Standard and Gestalt characters"], ["gestalt", "Gestalt characters only"]];
  const unlinked = window.Portal?.cloud && Portal.isDM() && Portal.linkedTrackerId() !== c.id;
  return `<form id="campaignGestalt" class="sec" style="margin-top:14px">
    <h3>Gestalt rules</h3>
    <fieldset><legend>Characters in this campaign</legend>${modes.map(([v, l]) => `<label class="check"><input type="radio" name="gmode" value="${v}" ${R.mode === v ? "checked" : ""}> ${l}</label>`).join("")}</fieldset>
    <fieldset><legend>Gestalt variants allowed</legend>${Object.keys(CharacterProgression.GESTALT_VARIANTS).map(v => `<label class="check"><input type="checkbox" name="gvariant" value="${v}" ${R.variants.includes(v) ? "checked" : ""}> ${esc(gbVariantName(v))}</label>`).join("")}</fieldset>
    <label class="check"><input type="checkbox" name="gapproval" ${R.approval ? "checked" : ""}> New Gestalt characters need my approval (I can also approve one outside these rules)</label>
    <label class="check"><input type="checkbox" name="ggritty" ${R.gritty ? "checked" : ""}> Gritty resting: a Short Rest is 4 hours, a Long Rest 24 hours (PDF §13)</label>
    ${gbHomebrewRulesHTML(R)}
    ${gbEncWeightsHTML(c)}
    <fieldset data-gbrulings><legend>My rulings (interactions the rules leave to the DM, §4)</legend>
      ${R.rulings.length ? `<ul class="plain">${R.rulings.map(r => `<li data-gbruling="${esc(r.id)}">${esc(r.text)} ${r.at ? `<small class="muted">${esc(new Date(r.at).toLocaleDateString())}</small>` : ""} <button class="icon-btn" type="button" data-gbruledel="${esc(r.id)}" title="Withdraw this ruling">✕</button></li>`).join("")}</ul>` : `<p class="hint" style="margin:0 0 6px">None yet. Players see your rulings on their Gestalt sheets.</p>`}
      <div class="row"><input type="text" name="gruling" maxlength="500" placeholder="e.g. Rage and Hex: you can't keep Concentration on Hex while raging." aria-label="A new ruling"><button class="btn sm" type="button" data-gbruleadd style="flex:0 0 auto">Add ruling</button></div></fieldset>
    ${unlinked ? '<p class="hint">This Tracker campaign is not linked to the active shared party. To change the rules players must follow, open the Tracker campaign selected under Party → Campaign Tracker.</p>' : ""}
    <button class="btn primary sm" type="submit">Save Gestalt rules</button>
    <p class="hint" data-gestalt-sync role="status"></p>
    <p class="hint">Players' characters are checked against these when they're saved to the shared campaign. Characters made before a change keep working; you can always save any character yourself.</p>
    ${party.length ? `<h4>Gestalt characters in the party</h4><ul>${party.map(({ pc }) => { const st = CharacterProgression.gestaltPending(R, pc); return `<li data-gbrule="${esc(pc.id)}">${esc(pc.name)} · ${esc(gbVariantName(pc.gestaltVariant))}${pc.gestaltConvertedFrom && typeof pc.gestaltConvertedFrom === "object" ? ` · converted from ${esc(String(pc.gestaltConvertedFrom.name || "a Standard character"))}` : ""}${st ? ` · <b>${st === "outside" ? "outside these rules" : "waiting for approval"}</b> <button class="btn sm" type="button" data-gbapprove="${esc(pc.id)}">Approve</button>` : R.approved.includes(pc.id) ? ` · approved <button class="btn sm" type="button" data-gbunapprove="${esc(pc.id)}">Withdraw</button>` : ""}</li>`; }).join("")}</ul>` : ""}
    ${log.length ? `<details><summary>Rules changes</summary><ul>${log.map(x => `<li><small class="muted">${esc(new Date(x.at).toLocaleString())}</small> ${esc(x.text)}</li>`).join("")}</ul></details>` : ""}
  </form>`;
}
/* save the rules (and log what changed) in the Tracker campaign; signed in as the DM, the journal sends them to the server */
function gestaltRulesSet(c, next, names = {}) {
  const before = CharacterProgression.normalizeGestaltRules(c.gestaltRules), after = CharacterProgression.normalizeGestaltRules(next);
  const lines = CharacterProgression.gestaltRulesChanges(before, after, names), at = new Date().toISOString();
  c.gestaltRules = after;
  if (lines.length) c.gestaltRulesLog = [...(Array.isArray(c.gestaltRulesLog) ? c.gestaltRulesLog : []), ...lines.map(text => ({ at, text }))].slice(-50);
  Store.save(c);
  return lines;
}
$("#campMain").addEventListener("submit", async event => {
  if (event.target.id !== "campaignGestalt") return;
  event.preventDefault();
  const c = curCamp(); if (!c) return;
  const d = new FormData(event.target), R = CharacterProgression.normalizeGestaltRules(c.gestaltRules);
  const variants = d.getAll("gvariant");
  if (!variants.length) { toast("Allow at least one Gestalt variant."); return; }
  /* Phase 11: the DM's encounter weights (kept in the Tracker campaign only; players never see them) */
  const W0 = CharacterProgression.normalizeEncounterWeights(c.gestaltEncounter), W = CharacterProgression.normalizeEncounterWeights(Object.fromEntries(Object.keys(W0).map(k => [k, d.get("gweight-" + k)])));
  const wl = Object.keys(W).some(k => W[k] !== W0[k]) ? [`Encounter weights: ${gbEncWeightsText(W)}`] : [];
  c.gestaltEncounter = W;
  const lines = [...gestaltRulesSet(c, { ...R, mode: d.get("gmode"), variants, approval: d.has("gapproval"), gritty: d.has("ggritty"), classes: d.getAll("gclass"), legacy: d.has("glegacy"), multiclass: d.has("gmulticlass") }), ...wl];
  if (wl.length) { c.gestaltRulesLog = [...(Array.isArray(c.gestaltRulesLog) ? c.gestaltRulesLog : []), { at: new Date().toISOString(), text: wl[0] }].slice(-50); Store.save(c); }
  renderTracker(); pcSelectsRefresh();
  const status = $("#campaignGestalt [data-gestalt-sync]");
  const report = text => { if (status) status.textContent = text; toast(text); };
  if (!window.Portal?.cloud || !Portal.isDM()) {
    report(lines.length ? `Gestalt rules saved: ${lines.join("; ")}.` : "No changes.");
    return;
  }
  if (Portal.linkedTrackerId() !== c.id) {
    report("Saved in this Tracker only. The active shared party's Gestalt rules did not change.");
    return;
  }
  if (status) status.textContent = "Saved in Tracker. Syncing to the shared party…";
  const ok = await Portal.publishCampaignRules(c.id);
  if (status?.isConnected) report(ok ? "Gestalt rules synced to the shared party." : "Saved in Tracker, but not synced to the shared party yet. Use Save Gestalt rules to retry.");
});
/* 4.22: Enter in the ruling box adds it, rather than saving the whole form */
$("#campMain").addEventListener("keydown", event => {
  if (event.key !== "Enter" || !event.target.matches("#campaignGestalt input[name=gruling]")) return;
  event.preventDefault(); $("#campaignGestalt [data-gbruleadd]")?.click();
});
/* 4.22: the DM's rulings, added or withdrawn at once (logged and shared like the other rules) */
$("#campMain").addEventListener("click", event => {
  const add = event.target.closest("[data-gbruleadd]"), del = event.target.closest("[data-gbruledel]"); if (!add && !del) return;
  const c = curCamp(); if (!c) return;
  const R = CharacterProgression.normalizeGestaltRules(c.gestaltRules);
  if (add) {
    const box = $("#campaignGestalt input[name=gruling]"), text = String(box?.value || "").replace(/\s+/g, " ").trim();
    if (!text) { toast("Write the ruling first."); return; }
    if (R.rulings.length >= 50) { toast("That's 50 rulings: withdraw an old one first."); return; }
    gestaltRulesSet(c, { ...R, rulings: [...R.rulings, { id: uid("rl"), text, at: new Date().toISOString() }] });
    renderTracker(); toast("Ruling added: players see it on their Gestalt sheets."); return;
  }
  gestaltRulesSet(c, { ...R, rulings: R.rulings.filter(r => r.id !== del.dataset.gbruledel) });
  renderTracker(); toast("Ruling withdrawn.");
});
$("#campMain").addEventListener("click", event => {
  const b = event.target.closest("[data-gbapprove], [data-gbunapprove]"); if (!b) return;
  const c = curCamp(); if (!c) return;
  const R = CharacterProgression.normalizeGestaltRules(c.gestaltRules), id = b.dataset.gbapprove || b.dataset.gbunapprove, pc = partyPCById(id);
  gestaltRulesSet(c, { ...R, approved: b.dataset.gbapprove ? [...R.approved, id] : R.approved.filter(x => x !== id) }, { [id]: pc ? pc.name : id });
  renderTracker(); toast(b.dataset.gbapprove ? `${pc ? pc.name : "Character"} approved.` : "Approval withdrawn.");
});

/* Handouts carry only material explicitly revealed by the DM. */
const JOURNAL_IMAGE_MAX = 95000;
const JOURNAL_HANDOUT_MAX = 6;
function journalPictureOK(value) {
  return typeof value === "string" && value.length <= JOURNAL_IMAGE_MAX && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
function journalHandouts(c) {
  const rows = Array.isArray(c.handouts) ? c.handouts : [];
  return rows.filter(x => x && typeof x.id === "string" && typeof x.title === "string").slice(0, JOURNAL_HANDOUT_MAX);
}
function campaignHandoutsHTML(c) {
  const rows = journalHandouts(c);
  return `<div class="sec-h"><h3>Journal handouts</h3></div>
    <p class="hint">Reveal a clue, an uploaded image, an NPC portrait, or a snapshot of the current player map. Revealed handouts appear in the linked campaign's Journal.</p>
    ${rows.map(x => `<details class="lore-card"><summary>${esc(x.title)}</summary>
      ${journalPictureOK(x.picture) || npcUrlOk(x.url) ? `<img class="journal-handout-picture" src="${esc(journalPictureOK(x.picture) ? x.picture : x.url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
      ${mdHTML(String(x.notes || ""))}
      <div class="item-h"><span>${x.revealed ? "Revealed" : "Hidden"}</span>${sessionQueueButton("handouts", x)}
      <button class="btn sm" data-journal-reveal="${esc(x.id)}">${x.revealed ? "Hide" : "Reveal"}</button>
      <button class="btn sm danger" data-journal-delete="${esc(x.id)}">Delete</button></div></details>`).join("")}
    ${rows.length >= JOURNAL_HANDOUT_MAX ? `<p class="muted">Delete a handout to add another.</p>` : `<form id="journalHandoutForm" class="handout-form" autocomplete="off">
      <h4>New handout</h4>
      <div class="field"><label for="jhTitle">Title</label><input type="text" id="jhTitle" name="title" required maxlength="100" placeholder="e.g. A torn letter"></div>
      <div class="field"><label for="jhText">Player notes</label><textarea id="jhText" name="text" maxlength="4000" placeholder="What the players read. You can use **bold**, *italic* and - lists."></textarea></div>
      <div class="field row handout-pics">
        <div><span class="lbl">Picture</span><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label class="btn sm" style="flex:0 0 auto">🖼 Upload a picture…<input type="file" name="picture" accept="image/png,image/jpeg,image/webp" hidden></label><span class="muted" id="jhFileName">No picture chosen</span></div></div>
        <div><label for="jhImage">Or attach a campaign image</label><select id="jhImage" name="image"><option value="">None</option>
          ${currentMap ? '<option value="map">Current player map (with fog)</option>' : ""}
          ${(c.npcs || []).filter(n => n.img || npcUrlOk(n.imgUrl)).map(n => `<option value="${esc("npc:" + n.id)}">Portrait · ${esc(n.name)}</option>`).join("")}
        </select></div>
      </div>
      <button class="btn primary" type="submit">Save hidden handout</button>
      <p class="hint" style="margin:6px 0 0">Handouts start hidden. Press Reveal on one to show it in the players' Journal.</p>
    </form>`}`;
}
async function journalEncodeImage(source) {
  for (const size of [900, 640, 420, 280]) {
    const canvas = document.createElement("canvas"), scale = Math.min(1, size / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    const picture = canvas.toDataURL("image/webp", 0.7);
    if (journalPictureOK(picture)) return picture;
  }
  throw new Error("The picture could not be resized for the Journal.");
}
$("#campMain").addEventListener("submit", async event => {
  if (event.target.id !== "journalHandoutForm") return;
  event.preventDefault();
  const c = curCamp(), form = event.target, data = new FormData(form);
  if (!c || form.dataset.saving) return;
  const title = String(data.get("title") || "").trim().slice(0, 100);
  const notes = String(data.get("text") || "").trim().slice(0, 4000);
  const select = String(data.get("image") || ""), file = data.get("picture");
  if (!title) return;
  form.dataset.saving = "1";
  try {
    let canvas, url;
    if (file?.size) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a PNG, JPEG, or WebP image.");
      ({ cv: canvas } = await loadImageCanvas(file));
    }
    else if (select === "map" && currentMap) {
      canvas = document.createElement("canvas");
      drawDungeon(canvas, currentMap, $("#mapGrid").checked, { player: true, fog: HOST.fog || new Uint8Array(currentMap.W * currentMap.H), found: HOST.found, numbers: HOST.numbers, scale: 2 });
    } else if (select.startsWith("npc:")) {
      const npc = c.npcs.find(n => n.id === select.slice(4));
      if (npc?.img) {
        const blob = await MAPIMG.get(npc.img);
        if (!blob) throw new Error("That portrait isn't stored on this device.");
        ({ cv: canvas } = await loadImageCanvas(blob));
      } else if (npcUrlOk(npc?.imgUrl)) url = npc.imgUrl;
    }
    const picture = canvas ? await journalEncodeImage(canvas) : undefined;
    if (!notes && !picture && !url) { toast("Add player notes or a picture."); return; }
    if (Store.get(c.id) !== c || journalHandouts(c).length >= JOURNAL_HANDOUT_MAX) return;
    c.handouts = [...journalHandouts(c), { id: uid("handout"), title, notes, picture, url, revealed: false }];
    Store.save(c);
    if (curCamp() === c && subTab === "handouts") renderTracker();
  } catch (error) { toast(error.message || "Couldn't save that handout."); }
  finally { delete form.dataset.saving; }
});
$("#campMain").addEventListener("click", async event => {
  const button = event.target.closest("[data-journal-reveal],[data-journal-delete]");
  const c = curCamp();
  if (!button || !c) return;
  const { journalReveal, journalDelete } = button.dataset;
  const handout = journalHandouts(c).find(x => x.id === (journalReveal || journalDelete));
  if (!handout) return;
  if (journalDelete) {
    if (!(await confirmBox("Delete handout?", handout.title, "Delete")) || Store.get(c.id) !== c) return;
    c.handouts = journalHandouts(c).filter(x => x.id !== handout.id);
  } else handout.revealed = !handout.revealed;
  Store.save(c);
  if (curCamp() === c && subTab === "handouts") renderTracker();
});

/* the handout form's picture button shows the chosen file's name (2026-11-25: the form uses the Forge's own fields) */
$("#campMain").addEventListener("change", e => {
  if (e.target.name !== "picture" || !e.target.closest("#journalHandoutForm")) return;
  const f = e.target.files && e.target.files[0], out = $("#jhFileName"); if (out) out.textContent = f ? f.name : "No picture chosen";
});

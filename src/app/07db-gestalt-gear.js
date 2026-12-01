/* 07db-gestalt-gear.js: a Gestalt character's equipment and magic items (Gestalt Campaign Rules 2024, §§11, 12, 16;
   handoff Phase 9). One inventory and one purse (c.inv, c.coins, the Standard sheet's shapes), so the Items tab, item
   details and the inventory helpers (eqArmorOf, eqArmorBonus, inventoryNeedsAttunement, protItems, pcLoad) work on it.
   The chosen class's starting kit becomes real inventory once (c.gbKitMoved), with the background's gear and gold or
   50 gp. Attunement: the variant's limit plus features that raise it (GP.gestaltAttunementLimit), and "Required by a
   Wizard" or "a spellcaster" checked against both classes (GP.attunementRequirementError). AC comes from what is equipped
   (07d2). Checks: npm run test:gestalt-gear. */

/* the record seen by the Standard inventory helpers: worked-out scores, both classes' features, the 2024 rules */
function gbItemView(c) {
  const v = gestaltView(c);
  return { ...v, inv: Array.isArray(c.inv) ? c.inv : [], coins: c.coins || {}, ed: "2024", traits: v.traits || [] };
}
/* the starting kit becomes inventory once: the chosen class's equipment, and the background's gear and gold or 50 gp */
function gbInvEnsure(c) {
  if (c.gbKitMoved || !c.gestaltBuild || GP.gestaltRecordError(c)) return false;
  const inv = Array.isArray(c.inv) ? [...c.inv] : [], add = line => eqParseKit(line, "2024").forEach(({ n, qty, g }) => {
    const ex = inv.find(i => String(i.n).toLowerCase() === n.toLowerCase());
    if (ex) { ex.qty = (+ex.qty || 0) + qty; return; }
    inv.push({ id: uid("i"), ...(g ? { ref: g.id } : {}), n, qty, w: g ? (g.w || 0) / (g.packQty || 1) : 0, att: false, attuned: false, ...(g ? { value: String(g.c || "") } : {}), note: "", eq: !!g && (eqIsWeapon(g) || eqIsArmor(g)) });
  });
  (classData("2024", gbTrackClass2(c)).kit || []).forEach(add);
  const BG = bgInfo("2024", c.bg) || {}, coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0, ...(c.coins || {}) };
  /* as the Standard forge: 50 gp, or the background's gear (unless the book defers it) and its coins */
  if (c.gestaltBuild.bgGold50) coins.gp = (+coins.gp || 0) + 50;
  else {
    if (!BG.deferStartingEquipment) (BG.gear || []).forEach(add);
    for (const k of Object.keys(coins)) coins[k] = (+coins[k] || 0) + (+(BG.startingCoins?.[k] ?? (k === "gp" ? BG.gp : 0)) || 0);
  }
  c.inv = inv; c.coins = coins; c.gbKitMoved = true;
  return true;
}
const gbEquipped = c => (Array.isArray(c.inv) ? c.inv : []).filter(i => i && i.eq && (+i.qty || 0) > 0);
/* attunement: the limit, the attuned count, and what an item needs */
function gbAttuneLimit(c) { return GP.gestaltAttunementLimit(c.gestaltVariant, { artificer: gbTrackLevel(c, "Artificer"), thief: gbSubclassLevel(c, "Rogue", "Thief") }); }
const gbAttunedCount = c => (Array.isArray(c.inv) ? c.inv : []).filter(i => i && i.attuned && (+i.qty || 0) > 0 && inventoryNeedsAttunement(i, inventoryCatalogItem(i, "2024"))).length;
function gbAttuneError(c, i) {
  const ref = inventoryCatalogItem(i, "2024");
  return GP.attunementRequirementError(ref && typeof ref.att === "string" ? ref.att : "", gbTracks(c).map(t => t.classId), gestaltCasting(c).classes.length > 0);
}
/* protective items (Ring and Cloak of Protection…): the same item twice counts once (9.8) */
function gbProtItems(c, armored) {
  const seen = new Set();
  /* only the inventory: gestaltStats calls this, so no gestaltView here */
  return protItems({ ed: "2024", inv: Array.isArray(c.inv) ? c.inv : [] }, armored).filter(p => { const k = String(p.i.n || "").toLowerCase().replace(/\s+/g, " ").trim(); if (!(p.ac || p.save) || seen.has(k)) return false; seen.add(k); return true; });
}

function gestaltGearHTML(c) {
  const inv = Array.isArray(c.inv) ? c.inv : [], coins = c.coins || {}, lim = gbAttuneLimit(c), n = gbAttunedCount(c), LD = pcLoad(gbItemView(c));
  const row = i => {
    const ref = inventoryCatalogItem(i, "2024"), needs = inventoryNeedsAttunement(i, ref), req = needs ? gbAttuneError(c, i) : "";
    return `<tr data-gbitem="${esc(i.id)}"><td><input type="number" min="0" data-gbinv="qty" data-iid="${esc(i.id)}" value="${+i.qty || 0}" style="width:64px" aria-label="Quantity of ${esc(i.n)}"></td>
      <td><input type="text" data-gbinv="n" data-iid="${esc(i.id)}" value="${esc(i.n)}" aria-label="Item">${inventoryDetailsButton(i)}${req ? `<div class="hint enc">${esc(req)}</div>` : ""}</td>
      <td><input type="text" data-gbinv="note" data-iid="${esc(i.id)}" value="${esc(i.note || "")}" placeholder="Notes" aria-label="Notes for ${esc(i.n)}"></td>
      <td><input type="checkbox" data-gbinv="eq" data-iid="${esc(i.id)}" ${i.eq ? "checked" : ""} aria-label="Equip ${esc(i.n)}"></td>
      <td>${needs ? `<input type="checkbox" data-gbinv="attuned" data-iid="${esc(i.id)}" ${i.attuned ? "checked" : ""} ${req && !i.attuned ? "disabled" : ""} aria-label="Attune to ${esc(i.n)}">` : `<span class="muted">—</span>`}</td>
      <td><button class="icon-btn" type="button" data-gbinvrm="${esc(i.id)}" aria-label="Remove ${esc(i.n)}">✕</button></td></tr>`;
  };
  return `<div class="sec" id="sec-gbgear"><div class="sec-h"><h3>Equipment</h3><span class="sp"></span><a class="btn sm" href="#items" style="text-decoration:none">Browse items</a></div>
    <div class="row rc-coins">${["cp", "sp", "ep", "gp", "pp"].map(k => `<label>${k.toUpperCase()}<input type="number" min="0" data-gbcoin="${k}" value="${Math.max(0, +coins[k] || 0)}"></label>`).join("")}</div>
    ${inv.length ? `<div style="overflow-x:auto"><table class="foes rc-inv gb-inv"><thead><tr><th>Qty</th><th>Item</th><th>Notes</th><th>Equip</th><th>Attuned</th><th></th></tr></thead><tbody>${inv.map(row).join("")}</tbody></table></div>` : `<p class="muted">Nothing carried yet.</p>`}
    <details class="gb-prep" data-gbinvaddbox><summary class="btn sm">+ Add item</summary><div class="row" style="flex-wrap:wrap;margin-top:6px"><input type="search" data-gbinvq placeholder="Search equipment and magic items" aria-label="Search items" style="flex:2 1 200px"><button type="button" class="btn sm" data-gbinvcustom>Add as a custom item</button></div><div class="prep-res" data-gbinvres></div></details>
    <p class="hint" data-gbattune>Attuned to <b class="${n > lim ? "over" : ""}">${n} / ${lim}</b> magic items: ${esc(gbVariantName(c.gestaltVariant))} allows ${GP.GESTALT_VARIANTS[c.gestaltVariant].baseAttunement}${lim > GP.GESTALT_VARIANTS[c.gestaltVariant].baseAttunement ? `, raised by your features` : ""} (§16). An item that needs a class may use either of yours (§12).</p>
    <p class="hint" data-gbload>Carrying <b class="${LD.lb > LD.cap ? "over" : ""}">${LD.lb} lb</b> of ${LD.cap} lb (STR × 15${LD.cap > (+gestaltStats(c).scores.str || 10) * 15 ? ", doubled" : ""})${LD.lb > LD.cap ? ": over your carrying capacity, so your speed is 5 ft" : ""}.</p></div>`;
}
function gbItemResults(q) {
  itLoad(); const words = String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return "";
  const L = (IT.data["2024"] || []).filter(x => x && x.n && !x.referenceOnly && words.every(w => x.n.toLowerCase().includes(w))).sort((a, b) => a.n.length - b.n.length).slice(0, 30);
  return L.length ? L.map(x => `<button type="button" class="btn sm" data-gbinvadd="${esc(x.id || x.n)}">${esc(x.n)} <small class="muted">${esc(x.kind === "magic" ? x.r || "magic" : x.cat || "")}</small></button>`).join("") : `<p class="muted" style="margin:4px 0">No matching items.</p>`;
}

(function initGestaltGear() {
  const main = $("#rosterMain");
  const cur = () => { const c = rosterCur(); return CharacterProgression.isGestalt(c) && c.gestaltBuild && !GP.gestaltRecordError(c) ? c : null; };
  const done = (c, msg) => { pcPersist(); renderRosterMain(); if (msg) toast(msg); };
  const item = (c, id) => (Array.isArray(c.inv) ? c.inv : []).find(x => x && x.id === id);
  main.addEventListener("input", e => {
    const t = e.target; if (!t.matches("[data-gbinvq]")) return; const box = $("[data-gbinvres]", main); if (box) box.innerHTML = gbItemResults(t.value);
  });
  main.addEventListener("change", e => {
    const t = e.target, c = cur(); if (!c) return;
    if (t.dataset.gbcoin) { c.coins = { ...(c.coins || {}), [t.dataset.gbcoin]: Math.max(0, Math.min(1e9, Math.trunc(+t.value || 0))) }; done(c); return; }
    if (!t.dataset.gbinv) return;
    const i = item(c, t.dataset.iid), f = t.dataset.gbinv; if (!i) return;
    if (f === "attuned" && t.checked) {
      const err = gbAttuneError(c, i); if (err) { t.checked = false; toast(err); return; }
      if (gbAttunedCount(c) >= gbAttuneLimit(c)) { t.checked = false; toast(`Attunement limit reached: ${gbAttuneLimit(c)} items (§16).`); return; }
    }
    if (f === "eq" || f === "attuned") i[f] = t.checked;
    else if (f === "qty") i.qty = Math.max(0, Math.min(99999, Math.trunc(+t.value || 0)));
    else if (f === "n" || f === "note") i[f] = String(t.value).slice(0, f === "n" ? 200 : 500);
    done(c);
  });
  main.addEventListener("click", e => {
    const c = cur(); if (!c) return; let b;
    if (b = e.target.closest("[data-gbinvrm]")) { c.inv = (c.inv || []).filter(x => x.id !== b.dataset.gbinvrm); done(c); return; }
    if (b = e.target.closest("[data-gbinvadd]")) {
      itLoad(); const x = (IT.data["2024"] || []).find(y => (y.id || y.n) === b.dataset.gbinvadd); if (!x) return;
      const inv = Array.isArray(c.inv) ? [...c.inv] : [];
      inv.push({ id: uid("i"), ...(x.id ? { ref: x.id } : {}), n: x.n, qty: 1, w: +x.w || 0, att: false, attuned: false, ...(x.c ? { value: String(x.c) } : {}), note: "", eq: false });
      c.inv = inv; done(c, `${x.n} added.`); const d = $("[data-gbinvaddbox]", main); if (d) d.open = true; return;
    }
    if (e.target.closest("[data-gbinvcustom]")) {
      const q = ($("[data-gbinvq]", main) || {}).value || ""; const n = String(q).trim().slice(0, 200); if (!n) { toast("Type the item's name first."); return; }
      c.inv = [...(Array.isArray(c.inv) ? c.inv : []), { id: uid("i"), n, qty: 1, w: 0, att: false, attuned: false, note: "", eq: false }]; done(c, `${n} added.`);
    }
  });
})();

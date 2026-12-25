/* 07db-gestalt-gear.js: a Gestalt character's equipment and magic items (Gestalt Campaign Rules 2024, §§11, 12, 16;
   handoff Phase 9). One inventory and one purse (c.inv, c.coins, the Standard sheet's shapes), so the Items tab, item
   details and the inventory helpers (eqArmorOf, eqArmorBonus, inventoryNeedsAttunement, protItems, pcLoad) work on it.
   The chosen class's starting kit becomes real inventory once (c.gbKitMoved), with the background's gear and gold or
   50 gp. Attunement: the larger of the variant's limit and the feature's (GP.gestaltAttunementLimit), and "Required by a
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
      <td>${invSellGp(i) !== null ? `<button class="icon-btn" type="button" data-gbsell="${esc(i.id)}" title="Sell one for half its value (${esc(fmtGp(invSellGp(i)))})" aria-label="Sell one ${esc(i.n)}">🪙</button>` : ""}<button class="icon-btn" type="button" data-gbinvrm="${esc(i.id)}" aria-label="Remove ${esc(i.n)}">✕</button></td></tr>`;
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
  const L = (IT.data["2024"] || []).concat(itCustomList()).filter(x => x && x.n && !x.referenceOnly && words.every(w => x.n.toLowerCase().includes(w))).sort((a, b) => a.n.length - b.n.length).slice(0, 30);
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
      const note = inventoryAttunementNote(c, inventoryCatalogItem(i, "2024")); if (note) toast(note);
    }
    if (f === "eq" || f === "attuned") i[f] = t.checked;
    else if (f === "qty") i.qty = Math.max(0, Math.min(99999, Math.trunc(+t.value || 0)));
    else if (f === "n" || f === "note") i[f] = String(t.value).slice(0, f === "n" ? 200 : 500);
    done(c);
  });
  main.addEventListener("click", e => {
    const c = cur(); if (!c) return; let b;
    if (b = e.target.closest("[data-gbsell]")) { const it = item(c, b.dataset.gbsell); if (it && invSell(c, it)) done(c); return; }
    if (b = e.target.closest("[data-gbinvrm]")) { c.inv = (c.inv || []).filter(x => x.id !== b.dataset.gbinvrm); done(c); return; }
    if (b = e.target.closest("[data-gbinvadd]")) {
      itLoad(); const x = (IT.data["2024"] || []).concat(itCustomList()).find(y => (y.id || y.n) === b.dataset.gbinvadd); if (!x) return;
      const inv = Array.isArray(c.inv) ? [...c.inv] : [];
      inv.push({ id: uid("i"), ...(x.id ? { ref: x.id } : {}), ...(x.kind === "custom" ? { itemRules: inventoryRulesSnapshot(x), att: !!x.att } : {}), n: x.n, qty: 1, w: +x.w || 0, attuned: false, ...(x.c ? { value: String(x.c) } : {}), note: "", eq: false });
      c.inv = inv; done(c, `${x.n} added.`); const d = $("[data-gbinvaddbox]", main); if (d) d.open = true; return;
    }
    if (e.target.closest("[data-gbinvcustom]")) {
      const q = ($("[data-gbinvq]", main) || {}).value || ""; const n = String(q).trim().slice(0, 200); if (!n) { toast("Type the item's name first."); return; }
      c.inv = [...(Array.isArray(c.inv) ? c.inv : []), { id: uid("i"), n, qty: 1, w: 0, att: false, attuned: false, note: "", eq: false }]; done(c, `${n} added.`);
    }
  });
})();

/* ---- part 2: attacks (9.12, 9.9), item effects and item spells (9.13) ---- */
/* The Standard attack engine (pcAttacks) on a view of the record: the Monk class when Martial Arts is usable (no armor, no
   shield), Rage while raging, both classes' Fighting Styles; then the Gestalt rules on top: one Weapon Mastery list of the
   greater count (§4.4), armor without training (§11), Sneak Attack (§10). */
function gestaltAttacks(c) {
  const v = gbItemView(c), S = v.S, T = gbTracks(c), monkOk = !gbMonkError(c, S);
  const main = (monkOk && T.find(t => t.classId === "Monk")) || T.find(t => t.classId !== "Monk") || T[0];
  const s = { ...v, cls: main.classId, level: main.level, subclass: gbSubclassName(main.subclassId) || null, multi: [], fightStyles: gbStyles(c), fx: {}, active: c.gestaltRage ? { Rage: true } : {}, attacks: [], hbAc: 0, atkBonus: 0 };
  let list = [];
  try { list = pcAttacks(s); } catch (e) { console.warn("Gestalt attacks:", e); list = []; }
  const mastery = [...new Set(choiceOf(c, "Weapon Mastery: Gestalt"))].slice(0, gbMasteryCount(c)), rogue = gbTrackLevel(c, "Rogue");
  /* the best critical range from either subclass (Champion's Improved Critical), whichever track the engine ran as */
  const crit = Math.min(20, ...T.filter(t => t.subclassId && t.level >= subclassLevel("2024", t.classId)).map(t => +subBonuses("2024", gbSubclassName(t.subclassId), t.level, S.mods, S.prof).crit || 20));
  const tactical = gbTrackLevel(c, "Fighter") >= 9 ? " (Tactical Master: Push, Sap or Slow may replace)" : "";
  return list.map(a => {
    const i = a.iid && (c.inv || []).find(x => x.id === a.iid), w = i && eqWeaponOf(i, "2024"), tags = (a.tags || []).filter(t => !/^Mastery:/.test(t));
    const prop = w && (w.st.find(([k]) => k === "Mastery") || [])[1];
    if (prop && mastery.includes(w.n) && gbWeaponProficient(c, w)) tags.push(`Mastery: ${prop}${tactical}`);
    const props = w ? ((w.st.find(([k]) => k === "Properties") || [])[1] || "") : "";
    if (rogue && w && (/Finesse/.test(props) || /Ranged/.test(w.cat))) tags.push(`Sneak Attack ${GP.sneakAttackDice(rogue)}d6 once a turn`);
    return { ...a, tags, ...(crit < 20 && (a.iid || a.unarmed) ? { crit } : {}), armorDis: S.ac.untrained && ["str", "dex"].includes(a.ab) };
  });
}
function gestaltAttacksHTML(c) {
  const A = gestaltAttacks(c), rows = gestaltView(c).feats, ea = rows.filter(f => /^Extra Attack/.test(f.f)).map(f => GP.attacksFromFeature(f.f));
  const n = Math.max(1, ...ea);
  return `<div class="sec" id="sec-gbatk"><div class="sec-h"><h3>Attacks</h3><span class="sp"></span><span class="tag" data-gbatkcount>${n} attack${n > 1 ? "s" : ""} per Attack action</span></div>
    ${A.length ? `<ul class="plain">${A.map((a, k) => `<li class="gb-atk" data-gbatk="${k}"><div>${atkLine(a)}</div>
      ${a.save ? "" : `<div class="atk-btns"><button type="button" class="btn sm" data-gbatkroll="${k}">Roll to hit</button>${a.dmg ? `<button type="button" class="btn sm" data-gbdmgroll="${k}">Roll damage</button><button type="button" class="btn sm" data-gbcritroll="${k}" title="A critical hit: the damage dice twice">Critical</button>` : ""}</div>`}</li>`).join("")}</ul>` : `<p class="muted">Equip a weapon under Equipment to attack with it.</p>`}
    <p class="hint">Weapons from what is equipped, with either class's training (§3.1); one Weapon Mastery list of the greater count (§4.4); the strongest Extra Attack (§4.2).</p></div>`;
}
/* spells an equipped, active magic item lets you cast: charged spells from its data, and "the X spell" in its rules */
function gbItemSpells(c) {
  const out = [];
  for (const i of gbEquipped(c)) {
    const ref = inventoryCatalogItem(i, "2024"); if (!ref || ref.kind === "gear" || !inventoryEffectActive(i, ref)) continue;
    const names = new Set(Object.keys(ref.spellChargeCosts || {}));
    /* capped, and each word bounded below, so long text without spaces can't make the patterns slow */
    const text = String(ref.d || "").slice(0, 20000).replace(/[*_]/g, "");
    /* "… the Fireball spell": the longest name ending at "spell" */
    for (const m of text.matchAll(/([A-Z][\w'’]{0,30}(?:\s(?:[A-Z][\w'’]{0,30}|of|the|and|from|with|to)){0,5})\s+spell/g)) {
      const words = m[1].trim().split(/\s+/);
      for (let k = 0; k < words.length; k++) { const n = words.slice(k).join(" "); if (spellOf("2024", n)) { names.add(spellOf("2024", n).n); break; } }
    }
    /* "cast Magic Missile", "cast the Light cantrip": the longest name starting after "cast" */
    for (const m of text.matchAll(/\bcast (?:the |a |an )?([A-Z][\w'’]{0,30}(?:\s(?:[A-Z][\w'’]{0,30}|of|the|and|from|with|to)){0,5})/g)) {
      const words = m[1].trim().split(/\s+/);
      for (let k = words.length; k > 0; k--) { const n = words.slice(0, k).join(" "); if (spellOf("2024", n)) { names.add(spellOf("2024", n).n); break; } }
    }

    /* a spell table flattened to text ("Burning Hands  1    Wall of Fire  4"): a name, two or more spaces, its charge cost */
    const costs = { ...(ref.spellChargeCosts || {}) };
    for (const m of text.matchAll(/([A-Z][\w'’]{0,30}(?:\s(?:[A-Z][\w'’]{0,30}|of|the|and|from|with|to)){0,5})\s{2,}(\d{1,2})\b/g)) {
      const words = m[1].trim().split(/\s+/);
      for (let k = 0; k < words.length; k++) { const sp = spellOf("2024", words.slice(k).join(" ")); if (sp) { names.add(sp.n); if (!Number.isInteger(costs[sp.n])) costs[sp.n] = +m[2]; break; } }
    }
    /* "expend 1 charge to cast Web" (a wand): the cost of the spell named after it */
    for (const m of text.matchAll(/\bexpend (\d{1,2}) charges? to cast ([A-Z][\w'’]{0,30}(?:\s(?:[A-Z][\w'’]{0,30}|of|the)){0,4})/g)) {
      const words = m[2].trim().split(/\s+/);
      for (let k = words.length; k > 0; k--) { const sp = spellOf("2024", words.slice(0, k).join(" ")); if (sp) { if (!Number.isInteger(costs[sp.n])) costs[sp.n] = +m[1]; break; } }
    }
    /* "For 1 charge, you cast the level 1 version of the spell" (a wand): the charge cost of the spell it names */
    const base = text.match(/\bFor (\d{1,2}) charges?, you cast the level \d+ version of the spell/);
    if (base) for (const n of names) if (!Number.isInteger(costs[n])) costs[n] = +base[1];
    for (const n of names) if (spellOf("2024", n)) out.push({ id: String(i.id), item: String(i.n), spell: spellOf("2024", n).n, cost: costs[n], max: GP.itemChargesMax(ref.d) });
  }
  return out;
}
/* 5.14: charges an item's spell has left (its maximum from the item's text, less what's been spent on it) */
function gbItemLeft(c, x) { const spent = (c.gbItemSpent || {})[x.id]; return Math.max(0, x.max - (Number.isInteger(spent) ? spent : 0)); }
/* casting a spell an equipped, active item grants: no spell slot, but the turn's action economy and Concentration apply,
   and the item's charges are spent. Returns the message to show. */
function gbCastItem(c, itemId, spell) {
  const x = gbItemSpells(c).find(e => e.id === String(itemId) && e.spell === spell);
  if (!x) return "That item doesn't grant that spell, or it isn't equipped and active.";
  const sp = spellOf("2024", spell); if (!sp) return "That spell isn't in the spell list.";
  if (c.gestaltRage) return "You can't cast spells while raging (§10).";
  const ACS = gestaltStats(c).ac; if (ACS.untrained) return `You can't cast spells while wearing ${ACS.untrainedShield ? "a shield" : "armor"} you aren't trained with.`;
  const spentNow = Number.isInteger((c.gbItemSpent || {})[x.id]) ? c.gbItemSpent[x.id] : 0;
  const ch = GP.itemSpellCharge(x.max, spentNow, x.cost); if (ch.error) return ch.error;
  const T = gbTurn(c), tr = GP.castTurnError(T || undefined, { time: GP.castingTime(sp.t), slot: false, raging: false });
  if (tr.error) return tr.error;
  if (Number.isInteger(x.max)) c.gbItemSpent = { ...(c.gbItemSpent || {}), [x.id]: ch.spent };
  if (T) c.gestaltTurn = { ...tr.turn, leveled: tr.turn.leveled || sp.l >= 1 };
  if (sp.co) { c.conc = { spell }; delete c.concCheck; } /* no class: the record allows only the classes here */
  return `Cast ${spell} from ${x.item}${Number.isInteger(x.cost) && x.cost > 0 ? ` (${x.cost} charge${x.cost === 1 ? "" : "s"})` : ""}.`;
}
/* charges that come back in full at dawn (their text says so) are cleared on a Long Rest; those that regain a roll stay as spent */
function gbItemsAfterLongRest(c) {
  if (!c.gbItemSpent) return;
  const keep = {};
  for (const [id, n] of Object.entries(c.gbItemSpent)) {
    const i = (Array.isArray(c.inv) ? c.inv : []).find(x => x && String(x.id) === id), ref = i && inventoryCatalogItem(i, "2024");
    const full = !!ref && /regains? all (of )?(its|the) charges|regains? all .* at dawn/i.test(String(ref.d || "").slice(0, 20000));
    if (i && !full) keep[id] = n;
  }
  if (Object.keys(keep).length) c.gbItemSpent = keep; else delete c.gbItemSpent;
}
function gestaltItemEffectsHTML(c) {
  /* the shared list (13f) shows a placeholder when no item applies: the Gestalt sheet leaves the section out then */
  const raw = inventoryEffectsHTML(gbItemView(c)), fx = /^<p class="muted">Equip a magic item/.test(raw) ? "" : `<div class="inventory-effects">${raw}</div>`, sp = gbItemSpells(c);
  if (!fx && !sp.length) return "";
  return `<div class="sec" id="sec-gbitems"><div class="sec-h"><h3>Magic items</h3></div>
    ${sp.length ? `<div data-gbitemspells><b>Spells from items:</b> ${sp.map(x => `<button type="button" class="linkish" data-gbspellref="${esc(x.spell)}">${esc(x.spell)}</button> <small class="muted">(${esc(x.item)}${Number.isInteger(x.cost) ? `, ${x.cost} charge${x.cost === 1 ? "" : "s"}` : ""}${Number.isInteger(x.max) ? `; ${gbItemLeft(c, x)} of ${x.max} left` : ""})</small> <button type="button" class="btn sm" data-gbitemcast="${esc(x.id)}" data-gbitemspell="${esc(x.spell)}">Cast</button>${Number.isInteger(x.max) ? ` <label class="gb-mini">left <input type="number" min="0" max="${esc(x.max)}" value="${esc(gbItemLeft(c, x))}" data-gbitemleft="${esc(x.id)}" data-gbitemmax="${esc(x.max)}" aria-label="Charges left on ${esc(x.item)}"></label>` : ""}`).join("<br>")}</div>` : ""}
    ${fx}<p class="hint">Only equipped items count, and items that need attunement once you're attuned (§12).</p></div>`;
}
(function initGestaltItemCasts() {
  /* the charges left, set by hand (after a dawn roll, or when the sheet is out of step) */
  $("#rosterMain").addEventListener("change", e => {
    const t = e.target.closest("[data-gbitemleft]"); if (!t) return;
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c)) return;
    const max = +t.dataset.gbitemmax, left = Math.max(0, Math.min(max, Math.trunc(+t.value) || 0)), id = t.dataset.gbitemleft;
    c.gbItemSpent = { ...(c.gbItemSpent || {}), [id]: max - left }; pcPersist(); renderRosterMain(); toast(`Charges left set to ${left} of ${max}.`);
  });
  $("#rosterMain").addEventListener("click", e => {
    const b = e.target.closest("[data-gbitemcast]"); if (!b) return;
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c)) return;
    const msg = gbCastItem(c, b.dataset.gbitemcast, b.dataset.gbitemspell); toast(msg);
    if (msg.startsWith("Cast ")) { pcPersist(); renderRosterMain(); }
  });
})();
(function initGestaltAttacks() {
  $("#rosterMain").addEventListener("click", e => {
    const b = e.target.closest("[data-gbatkroll], [data-gbdmgroll], [data-gbcritroll]"); if (!b) return;
    const c = rosterCur(); if (!CharacterProgression.isGestalt(c) || !c.gestaltBuild || GP.gestaltRecordError(c)) return;
    const crit = b.dataset.gbcritroll !== undefined, a = gestaltAttacks(c)[+(b.dataset.gbatkroll ?? b.dataset.gbdmgroll ?? b.dataset.gbcritroll)]; if (!a) return;
    if (b.dataset.gbatkroll !== undefined) {
      const d = gbRoll(a.armorDis ? 2 : 1, 20), r = a.armorDis ? Math.min(...d) : d[0];
      toast(`${a.name}: d20 ${a.armorDis ? `(${d.join(", ")}, disadvantage) ` : ""}${r} ${a.hit < 0 ? "−" : "+"} ${Math.abs(a.hit)} = ${r + a.hit}${r === 20 ? " — critical hit!" : r === 1 ? " — a miss" : ""}.`);
    } else {
      const m = String(a.dmg).match(/^(\d+)d(\d+)([+-]\d+)?$/);
      if (!m) { toast(`${a.name}: ${a.dmg} ${a.type || ""} damage.`); return; }
      const d = gbRoll(+m[1] * (crit ? 2 : 1), +m[2]), t = d.reduce((x, y) => x + y, 0) + (+m[3] || 0);
      toast(`${a.name}${crit ? " (critical hit, dice doubled)" : ""}: ${d.join(" + ")}${m[3] ? ` ${+m[3] < 0 ? "−" : "+"} ${Math.abs(+m[3])}` : ""} = ${t} ${a.type || ""} damage${(a.extra || []).length ? `, plus ${a.extra.join(", ")}` : ""}.`);
    }
  });
})();

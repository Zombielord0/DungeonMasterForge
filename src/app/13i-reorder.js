/* 13i-reorder.js: rearranging the character sheet (owner, 2026-11-29; docs/superpowers/specs/2026-11-29-sheet-reorder-design.md).
   - Boxes: each person's own order, in this browser, for every sheet they open (dmforge.sheetLayout.v1; a display choice,
     not in backups). ↑ ↓ in each box's title bar, a grip ⠿ to drag by, and Reset box order.
   - Entries in lists (attacks, abilities, features, prepared spells): the order is kept on the character (c.order), so the
     player and the DM see the same order. ↑ ↓ (‹ › for spell bubbles) and drag on laptops.
   The arrows are thin and grey on purpose, so they don't look like the gold ▼ that folds a box. */
const LAYOUT_KEY = "dmforge.sheetLayout.v1";

/* ---------------- entries in lists ---------------- */
/* items in the character's saved order for this list. Returns [item, key, original index]; keys are names, with #2, #3…
   for repeats. Items the saved order doesn't name keep their usual place, after the ones it names. */
function orderList(c, list, items, keyOf) {
  const seen = new Map();
  const rows = items.map((x, i) => { const base = String(keyOf(x)); const n = (seen.get(base) || 0) + 1; seen.set(base, n); return [x, n > 1 ? base + "#" + n : base, i]; });
  const want = c && c.order && Array.isArray(c.order[list]) ? c.order[list] : null;
  if (!want || !want.length) return rows;
  const pos = new Map(want.map((k, i) => [k, i]));
  const at = r => pos.has(r[1]) ? pos.get(r[1]) : Infinity;
  return rows.slice().sort((a, b) => (at(a) - at(b)) || (a[2] - b[2]));
}
/* the move buttons for one entry; i of n in its group (the ends can't move further) */
function orderBtns(list, key, i, n, sideways) {
  if (n < 2) return "";
  const k = esc(key), name = esc(String(key).replace(/#\d+$/, "").split("|").pop());
  const [up, down, wu, wd] = sideways ? ["‹", "›", "earlier", "later"] : ["↑", "↓", "up", "down"];
  return `<span class="omove${sideways ? " side" : ""}"><span class="box-grip" draggable="true" data-odrag="${list}" data-okey="${k}" title="Drag to move" aria-hidden="true">⠿</span><button type="button" class="icon-btn" data-omove="up" data-olist="${list}" data-okey="${k}" title="Move ${wu}" aria-label="Move ${name} ${wu}" ${i ? "" : "disabled"}>${up}</button><button type="button" class="icon-btn" data-omove="down" data-olist="${list}" data-okey="${k}" title="Move ${wd}" aria-label="Move ${name} ${wd}" ${i < n - 1 ? "" : "disabled"}>${down}</button></span>`;
}
/* move key next to its neighbour (or to where it was dropped) within its group, and keep the whole list's order */
function orderMove(list, key, how, scopeEl, targetKey, after) {
  const c = rosterCur(), main = $("#rosterMain"); if (!c || !main) return false;
  const keysIn = el => [...el.querySelectorAll(`[data-omove="up"][data-olist="${list}"]`)].map(b => b.dataset.okey);
  const all = keysIn(main), group = keysIn(scopeEl || main);
  const i = group.indexOf(key); if (i < 0) return false;
  let next = group.slice();
  if (how === "drop") {
    if (targetKey === key || !group.includes(targetKey)) return false;
    next.splice(i, 1); next.splice(next.indexOf(targetKey) + (after ? 1 : 0), 0, key);
  } else {
    const j = i + (how === "up" ? -1 : 1); if (j < 0 || j >= group.length) return false;
    [next[i], next[j]] = [next[j], next[i]];
  }
  /* put the group's new order back into the whole list */
  let g = 0; const full = all.map(k => group.includes(k) ? next[g++] : k);
  c.order = { ...(c.order || {}), [list]: full };
  pcPersist(); renderRosterMain();
  return true;
}

/* Section widths are display preferences, separate from order and from saved characters. */
const SHEET_WIDTH_KEY = "dmforge.sheetWidths.v1";
const SHEET_RESIZABLE = "[data-table-abilities], #sec-magic-items, #sec-features, #sec-notes, #sec-gbitems, #sec-gbres";
const SHEET_WIDTHS = new Set(["quarter", "half", "three-quarters", "full"]);
const layoutWidthOptions = '<option value="">Auto width</option><option value="quarter">Quarter width</option><option value="half">Half width</option><option value="three-quarters">Three-quarter width</option><option value="full">Full width</option>';
const sheetWidthKey = (box, mode) => mode + "|" + (box.id || box.dataset.box || "abilities");

function sheetWidthsSave(prefs) {
  try {
    if (prefs.size) localStorage.setItem(SHEET_WIDTH_KEY, JSON.stringify(Object.fromEntries(prefs)));
    else localStorage.removeItem(SHEET_WIDTH_KEY);
  } catch { }
}

function sheetWidthsGet() {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem(SHEET_WIDTH_KEY) || "{}") || {})); }
  catch { return new Map(); }
}

const sheetCustomWidth = width => typeof width === "string" && /^span-(?:[3-9]|1[0-2])$/.test(width) ? Number(width.slice(5)) : null;
const validSheetWidth = width => SHEET_WIDTHS.has(width) || sheetCustomWidth(width) !== null;

function sheetWidthSet(box, width) {
  if (SHEET_WIDTHS.has(width)) box.dataset.sectionWidth = width;
  else delete box.dataset.sectionWidth;
  const span = sheetCustomWidth(width);
  if (span) {
    box.dataset.customWidth = String(span);
    box.style.setProperty("--sheet-custom-span", span);
    box.style.setProperty("--sheet-compact-span", Math.max(6, span));
  } else {
    delete box.dataset.customWidth;
    box.style.removeProperty("--sheet-custom-span");
    box.style.removeProperty("--sheet-compact-span");
  }
}

function sheetWidthSelect(select, width) {
  select.querySelector("[data-layout-custom-option]")?.remove();
  const span = sheetCustomWidth(width);
  if (span) {
    const option = new Option(`Custom (${Math.round(span * 100 / 12)}%)`, width);
    option.dataset.layoutCustomOption = "";
    select.add(option);
  }
  select.value = validSheetWidth(width) ? width : "";
}

function sheetWidthsApply(main, mode) {
  const prefs = sheetWidthsGet();
  for (const box of main.querySelectorAll(SHEET_RESIZABLE)) {
    const h = box.firstElementChild, title = foldTitle(h), key = sheetWidthKey(box, mode);
    const width = prefs.get(key);
    box.classList.add("sheet-flex-section");
    sheetWidthSet(box, width);
    h.insertAdjacentHTML("beforeend", `<select class="sheet-section-width" data-section-width-key="${esc(key)}"
      title="Section width" aria-label="${esc(title)} section width">${layoutWidthOptions}</select>`);
    sheetWidthSelect(h.querySelector(".sheet-section-width"), width);
  }
}

document.addEventListener("change", e => {
  const select = e.target.closest("#rosterMain [data-section-width-key]");
  if (!select) return;
  const key = select.dataset.sectionWidthKey, width = select.value, prefs = sheetWidthsGet();
  if (validSheetWidth(width)) prefs.set(key, width); else prefs.delete(key);
  sheetWidthsSave(prefs);
  const main = $("#rosterMain"), box = select.closest(".sheet-flex-section");
  sheetWidthSet(box, width);
  const editor = $$("[data-layout-width]", $("#sheetLayoutAppearance") || document).find(el => el.dataset.layoutWidth === key);
  if (editor) sheetWidthSelect(editor, width);
  updateSheetResizeHandle(box);
  growSheetTextareas(box);
});

/* ---------------- boxes ---------------- */
function sheetStoredList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? [...new Set(v.filter(x => typeof x === "string"))].slice(0, 80) : [];
  } catch { return []; }
}
const sheetLayoutGet = () => sheetStoredList(LAYOUT_KEY);
function sheetLayoutSet(keys) { try { if (keys && keys.length) localStorage.setItem(LAYOUT_KEY, JSON.stringify(keys)); else localStorage.removeItem(LAYOUT_KEY); } catch { } }
const isSheetBox = el => el && el.nodeType === 1 && el.firstElementChild && el.firstElementChild.classList.contains("sec-h") && (el.classList.contains("sec") || el.classList.contains("card"));
const boxKeyOf = el => (el.id ? el.id.replace(/^sec-/, "") : "") || (typeof foldTitle === "function" ? foldTitle(el.firstElementChild) : "").toLowerCase();
/* the saved order, with boxes it doesn't know in their default place */
function boxOrder(def, saved) {
  const out = saved.filter(k => def.includes(k));
  def.forEach((k, i) => {
    if (out.includes(k)) return;
    let at = 0; for (let j = i - 1; j >= 0; j--) { const p = out.indexOf(def[j]); if (p >= 0) { at = p + 1; break; } }
    out.splice(at, 0, k);
  });
  return out;
}
/* after the sheet is drawn: gather its boxes into one grid in the saved order, and add the move controls */
function sheetBoxesApply(main) {
  const found = [];
  for (const el of [...main.children]) {
    if (el.matches(".grid2.rc-two")) { [...el.children].forEach(ch => { if (isSheetBox(ch)) found.push([ch, true, el]); }); continue; }
    if (isSheetBox(el)) found.push([el, false, null]);
  }
  if (found.length < 2) return;
  const wrap = document.createElement("div"); wrap.className = "sheet-boxes";
  (found[0][2] || found[0][0]).before(wrap);
  const byKey = new Map();
  found.forEach(([el, half]) => { const k = boxKeyOf(el); if (!k || byKey.has(k)) return; el.dataset.box = k; el.classList.toggle("box-half", half); byKey.set(k, el); });
  const saved = sheetLayoutGet();
  const playKey = attr => [...byKey].find(([, el]) => el.hasAttribute(attr))?.[0];
  const priority = ["attacks", playKey("data-table-vitals"), playKey("data-table-abilities"), "magic-items"];
  const keys = [...byKey.keys()];
  const playFirst = !hdrPhone.matches && !saved.length;
  const order = playFirst ? [...priority.filter(k => byKey.has(k)), ...keys.filter(k => !priority.includes(k))] : boxOrder(keys, saved);
  wrap.toggleAttribute("data-ru-play-default", playFirst);
  order.forEach((k, i) => {
    const el = byKey.get(k); wrap.appendChild(el);
    const h = el.firstElementChild, title = (typeof foldTitle === "function" ? foldTitle(h) : k) || k;
    h.insertAdjacentHTML("afterbegin", `<span class="box-grip" draggable="true" data-boxgrip="${esc(k)}" title="Drag to move this box" aria-hidden="true">⠿</span>`);
    h.insertAdjacentHTML("beforeend", `<span class="omove box-move"><button type="button" class="icon-btn" data-boxmove="up" data-box-k="${esc(k)}" title="Move this box up" aria-label="Move ${esc(title)} up" ${i ? "" : "disabled"}>↑</button><button type="button" class="icon-btn" data-boxmove="down" data-box-k="${esc(k)}" title="Move this box down" aria-label="Move ${esc(title)} down" ${i < order.length - 1 ? "" : "disabled"}>↓</button></span>`);
  });
  found.forEach(([, , g]) => { if (g && !g.children.length) g.remove(); });
  if (saved.length) wrap.insertAdjacentHTML("afterend", `<p class="box-reset"><button type="button" class="btn sm" data-boxreset>Reset box order</button> <span class="muted">Your box order is kept in this browser for every sheet you open.</span></p>`);
}
function boxMove(key, how, targetKey, after) {
  const main = $("#rosterMain"); if (!main) return;
  const keys = [...main.querySelectorAll(".sheet-boxes > [data-box]")].map(el => el.dataset.box), i = keys.indexOf(key);
  if (i < 0) return;
  if (how === "drop") {
    if (targetKey === key || !keys.includes(targetKey)) return;
    keys.splice(i, 1); keys.splice(keys.indexOf(targetKey) + (after ? 1 : 0), 0, key);
  } else {
    const j = i + (how === "up" ? -1 : 1); if (j < 0 || j >= keys.length) return;
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  /* keep boxes this sheet doesn't have (a warlock's Invocations) where they were in the saved order */
  const saved = sheetLayoutGet(), rest = saved.filter(k => !keys.includes(k));
  sheetLayoutSet([...keys, ...rest]);
  renderRosterMain();
}
/* focus the same control again after a redraw, or its partner when it reached an end */
function refocusMove(sel, alt) {
  const b = document.querySelector(sel);
  (b && !b.disabled ? b : document.querySelector(alt))?.focus({ preventScroll: true });
}
document.addEventListener("click", e => {
  const bm = e.target.closest("#rosterMain [data-boxmove]");
  if (bm) {
    const k = bm.dataset.boxK, how = bm.dataset.boxmove; boxMove(k, how);
    refocusMove(`[data-box-k="${CSS.escape(k)}"][data-boxmove="${how}"]`, `[data-box-k="${CSS.escape(k)}"][data-boxmove]:not([disabled])`);
    return;
  }
  if (e.target.closest("#rosterMain [data-boxreset]")) { sheetLayoutSet([]); renderRosterMain(); return; }
  const om = e.target.closest("#rosterMain [data-omove]");
  if (om) {
    e.preventDefault(); e.stopPropagation(); /* a spell bubble's arrows sit next to its open-the-spell button */
    const list = om.dataset.olist, k = om.dataset.okey, how = om.dataset.omove;
    if (orderMove(list, k, how, om.closest("[data-oscope]"))) {
      const q = `[data-olist="${list}"][data-okey="${CSS.escape(k)}"]`;
      refocusMove(`${q}[data-omove="${how}"]`, `${q}[data-omove]:not([disabled])`);
    }
  }
}, true);

/* Layout editing is display-only, with separate layouts for the two wide sheets.
   Phone Table View keeps its own navigation and layout; hiding a desktop card never hides a phone control. */
const sheetHideKey = mode => "dmforge.sheetHidden." + mode + ".v1";
const GESTALT_LAYOUT_KEY = "dmforge.sheetLayout.gestalt.v1";
let sheetResizeMode = null;
let returnFromAppearance = null;
const EDITABLE_GESTALT_PANEL = "#sec-gbatk,#sec-gbturn,#sec-gbres,#sec-gbgear,#sec-gbitems,#sec-spells,#sec-invocations,#sec-features,#sec-gbfeats,.sec[data-table-group=skills]";
const desktopSheetPanels = (main, mode) => mode === "standard"
  ? [...main.querySelectorAll(".sheet-boxes > [data-box]")]
  : [...(main.querySelector(".gb-sheet")?.children || [])].filter(el => el.matches(EDITABLE_GESTALT_PANEL) && isSheetBox(el));
const sheetPanelKey = (el, mode) => mode === "standard" ? el.dataset.box : boxKeyOf(el);

function sheetListSave(key, list) {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
  } catch { }
}

function applyDesktopSheetLayout(main, mode) {
  let panels = desktopSheetPanels(main, mode);
  if (!panels.length) return;
  if (mode === "standard" && $(".sheet-boxes[data-ru-play-default]", main)) {
    const setup = $('[data-table-more="setup"]', main), boxes = $(".sheet-boxes", main);
    if (setup && boxes) boxes.after(setup);
    const conditions = $("#sec-conditions", boxes), scores = $("[data-table-vitals] .abil", boxes);
    if (conditions && scores) scores.before(conditions);
  }
  if (mode === "gestalt" && panels.length > 1) {
    const byKey = new Map(panels.map(el => [sheetPanelKey(el, mode), el]));
    const saved = sheetStoredList(GESTALT_LAYOUT_KEY);
    const order = boxOrder([...byKey.keys()], saved);
    // Keep setup, vitals and campaign status in their original slots.
    const slots = panels.map(el => {
      const marker = document.createComment("panel slot"); el.before(marker); return marker;
    });
    slots.forEach((slot, i) => slot.replaceWith(byKey.get(order[i])));
    if (!saved.length) {
      const sheet = $(".gb-sheet", main), setup = $("[data-ru-gestalt-setup]", sheet);
      const first = ["#sec-gbatk", "#sec-gbturn", "#sec-gbcombat"].map(sel => $(sel, sheet)).filter(Boolean);
      if (setup) {
        const pending = $("[data-gbpending]", sheet);
        if (pending) setup.before(pending);
        setup.before(...first);
        sheet.setAttribute("data-ru-play-default", "");
      }
    }
    panels = desktopSheetPanels(main, mode);
  }
  const widths = sheetWidthsGet(), hidden = new Set(sheetStoredList(sheetHideKey(mode)));
  const jumps = mode === "standard" ? $("#sheetJumpLinks") : $(".sheet-jump", main);
  panels.forEach(box => {
    const key = sheetPanelKey(box, mode);
    const title = foldTitle(box.firstElementChild) || key;
    const widthKey = sheetWidthKey(box, mode);
    box.classList.add("sheet-flex-section");
    sheetWidthSet(box, widths.get(widthKey));
    box.firstElementChild.insertAdjacentHTML("beforeend", `<button class="btn sm sheet-resize-grip" type="button" role="slider"
      aria-label="Resize ${esc(title)} panel" aria-orientation="horizontal" data-layout-resize="${esc(widthKey)}"
      title="Drag to resize, or use the arrow keys">↔</button>`);
    box.classList.toggle("hidden", hidden.has(key));
    const jump = [...(jumps?.querySelectorAll("[data-jump]") || [])].find(a => a.dataset.jump === key);
    jump?.classList.toggle("hidden", hidden.has(key));
  });
  const strip = document.createElement("div");
  strip.className = "actions";
  strip.innerHTML = `<button class="btn sm" type="button" data-layout-shortcut="${mode}">Customize layout</button>
    ${sheetResizeMode === mode ? '<button class="btn sm" type="button" data-layout-finish-resize>Done resizing</button>' : ""}`;
  main.prepend(strip);
  main.toggleAttribute("data-sheet-resize-editing", sheetResizeMode === mode);
  panels.forEach(updateSheetResizeHandle);
  const dialog = $("#sheetLayoutAppearance[open]");
  if (dialog) renderSheetLayoutAppearance(dialog);
}

function currentSheetLayoutMode() {
  return $("#rosterMain [data-layout-shortcut]")?.dataset.layoutShortcut;
}

function renderSheetLayoutAppearance(dialog) {
  const body = $(".character-reference-body", dialog), scroll = body.scrollTop;
  const mode = hdrPhone.matches ? null : currentSheetLayoutMode();
  const panels = mode ? desktopSheetPanels($("#rosterMain"), mode) : [];
  const widths = sheetWidthsGet(), hidden = new Set(mode ? sheetStoredList(sheetHideKey(mode)) : []);
  const rows = panels.map((box, i) => {
    const key = sheetPanelKey(box, mode), title = foldTitle(box.firstElementChild) || key;
    return `<div class="field" data-layout-panel="${esc(key)}"><strong>${esc(title)}</strong>
      <div class="actions">
        <button class="btn sm" type="button" data-layout-move="up" aria-label="Move ${esc(title)} earlier"${i ? "" : " disabled"}>↑ Earlier</button>
        <button class="btn sm" type="button" data-layout-move="down" aria-label="Move ${esc(title)} later"${i < panels.length - 1 ? "" : " disabled"}>↓ Later</button>
        <button class="btn sm" type="button" data-layout-visible aria-label="${hidden.has(key) ? "Show" : "Hide"} ${esc(title)}">${hidden.has(key) ? "Show" : "Hide"}</button>
        <select class="sheet-section-width" data-layout-width="${esc(sheetWidthKey(box, mode))}" aria-label="${esc(title)} panel width">${layoutWidthOptions}</select>
      </div></div>`;
  }).join("");
  body.innerHTML = `<section${mode ? ` data-sheet-layout-editor="${mode}"` : ""}>
    <h3>Character Sheet Layout</h3>
    <p class="hint">Reorder panels, hide or restore them, and choose widths. Layouts are saved in this browser, separately for Standard and Gestalt, and do not change character data or phone Table View.</p>
    ${panels.length ? `<p><b>${mode === "gestalt" ? "Gestalt" : "Standard"} sheet</b></p><div class="actions">
      <button type="button" class="btn sm" data-layout-reset>Reset layout</button>
      ${sheetResizeEnabled.matches ? '<button type="button" class="btn sm" data-layout-direct-resize>Resize directly on sheet</button>' : ""}</div>
      <div class="grid2">${rows}</div>` : hdrPhone.matches
      ? '<p class="muted">Open a character sheet on a wider screen to edit its layout.</p>'
      : '<p class="muted">Open a character sheet to edit its layout.</p><button type="button" class="btn sm" data-layout-view-sheet>Open Characters</button>'}
    </section>`;
  for (const field of $$("[data-layout-width]", body)) sheetWidthSelect(field, widths.get(field.dataset.layoutWidth));
  body.scrollTop = scroll;
}

function showLayoutOnSheet(mode = null) {
  sheetResizeMode = mode;
  const dialog = $("#sheetLayoutAppearance[open]");
  if (dialog) { returnFromAppearance = null; dialog.close(); }
  if (location.hash !== "#roster") location.hash = "#roster";
  else if (mode) {
    renderRosterMain();
    $("#rosterMain [data-layout-finish-resize]")?.focus();
  }
}

function openSheetLayoutAppearance(returnTo = null) {
  let dialog = $("#sheetLayoutAppearance");
  if (!dialog) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="sheetLayoutAppearance" class="character-reference" aria-labelledby="sheetLayoutAppearanceTitle">
      <div class="character-reference-heading"><h2 id="sheetLayoutAppearanceTitle">Appearance &amp; Layout</h2>
      <button type="button" class="btn sm" data-layout-close autofocus>Close</button></div>
      <div class="character-reference-body"></div></dialog>`);
    dialog = $("#sheetLayoutAppearance");
    dialog.addEventListener("close", () => {
      const back = returnFromAppearance;
      returnFromAppearance = null;
      if (back) back();
      else if (location.hash === "#roster") ($("#rosterMain [data-layout-finish-resize]") || $("#rosterMain [data-layout-shortcut]"))?.focus({preventScroll:true});
    });
    dialog.addEventListener("keydown", event => { if (event.key === "Escape") event.stopPropagation(); });
  }
  returnFromAppearance = returnTo;
  // Settings are also reachable from Account before the roster has been opened.
  if (!hdrPhone.matches && !currentSheetLayoutMode() && rosterCur()) renderRosterMain();
  $("[data-layout-close]", dialog).textContent = returnTo ? "Back to Account" : "Close";
  renderSheetLayoutAppearance(dialog);
  if (!dialog.open) dialog.showModal();
  $(".character-reference-body", dialog).scrollTop = 0;
}
window.openSheetLayoutAppearance = openSheetLayoutAppearance;

document.addEventListener("click", e => {
  const action = e.target.closest?.("[data-layout-shortcut],[data-layout-finish-resize],#sheetLayoutAppearance button");
  if (!action) return;
  if (action.hasAttribute("data-layout-shortcut")) openSheetLayoutAppearance();
  if (action.hasAttribute("data-layout-finish-resize")) {
    sheetResizeMode = null;
    if (sheetResizeDrag) cancelSheetResize();
    renderRosterMain();
    $("#rosterMain [data-layout-shortcut]")?.focus({preventScroll:true});
  }
  if (action.hasAttribute("data-layout-close")) $("#sheetLayoutAppearance")?.close();
  if (action.hasAttribute("data-layout-direct-resize")) showLayoutOnSheet(currentSheetLayoutMode());
  if (action.hasAttribute("data-layout-view-sheet")) showLayoutOnSheet();
});

for (const query of [matchMedia("(max-width:600px)"), matchMedia("(min-width:901px)")]) query.addEventListener("change", () => {
  const dialog = $("#sheetLayoutAppearance[open]");
  if (dialog) renderSheetLayoutAppearance(dialog);
});

function refocusLayout(key, action) {
  const editor = $('[data-sheet-layout-editor]');
  const row = [...(editor?.querySelectorAll("[data-layout-panel]") || [])].find(el => el.dataset.layoutPanel === key);
  (row?.querySelector(action + ":not(:disabled)") || row?.querySelector("[data-layout-visible]") || $("#sheetLayoutAppearance [data-layout-reset]"))?.focus({preventScroll: true});
}

document.addEventListener("click", e => {
  const editor = e.target.closest?.("#sheetLayoutAppearance [data-sheet-layout-editor]");
  if (!editor) return;
  const mode = editor.dataset.sheetLayoutEditor, row = e.target.closest("[data-layout-panel]");
  const key = row?.dataset.layoutPanel;
  const action = e.target.closest("[data-layout-reset], [data-layout-visible], [data-layout-move]");
  if (!action) return;
  if (action.hasAttribute("data-layout-reset")) {
    sheetListSave(mode === "standard" ? LAYOUT_KEY : GESTALT_LAYOUT_KEY, []);
    sheetListSave(sheetHideKey(mode), []);
    const prefs = sheetWidthsGet();
    for (const widthKey of prefs.keys()) if (widthKey.startsWith(mode + "|")) prefs.delete(widthKey);
    sheetWidthsSave(prefs);
  } else if (action.hasAttribute("data-layout-visible")) {
    const hidden = new Set(sheetStoredList(sheetHideKey(mode)));
    if (hidden.has(key)) hidden.delete(key); else hidden.add(key);
    sheetListSave(sheetHideKey(mode), [...hidden]);
  } else if (mode === "standard") {
    boxMove(key, action.dataset.layoutMove);
    refocusLayout(key, `[data-layout-move="${action.dataset.layoutMove}"]`);
    return;
  } else {
    const order = desktopSheetPanels($("#rosterMain"), mode).map(el => sheetPanelKey(el, mode));
    const i = order.indexOf(key), j = i + (action.dataset.layoutMove === "up" ? -1 : 1);
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    sheetListSave(GESTALT_LAYOUT_KEY, [...order, ...sheetStoredList(GESTALT_LAYOUT_KEY).filter(k => !order.includes(k))]);
  }
  renderRosterMain();
  refocusLayout(key, action.hasAttribute("data-layout-move") ? `[data-layout-move="${action.dataset.layoutMove}"]` : "[data-layout-visible]");
});

document.addEventListener("change", e => {
  const select = e.target.closest?.("#sheetLayoutAppearance [data-layout-width]");
  if (!select) return;
  const main = $("#rosterMain"), mode = select.closest("[data-sheet-layout-editor]").dataset.sheetLayoutEditor;
  const key = select.dataset.layoutWidth, width = select.value, prefs = sheetWidthsGet();
  if (validSheetWidth(width)) prefs.set(key, width); else prefs.delete(key);
  sheetWidthsSave(prefs);
  const box = desktopSheetPanels(main, mode).find(el => sheetWidthKey(el, mode) === key);
  if (!box) return;
  sheetWidthSet(box, width);
  const quick = box.querySelector("[data-section-width-key]");
  if (quick) sheetWidthSelect(quick, width);
  updateSheetResizeHandle(box);
  growSheetTextareas(box);
});

/* Width snapping follows the 12 desktop columns; the phone layout never sees these handles. */
const sheetResizeWide = matchMedia("(min-width:1200px)");
const sheetResizeEnabled = matchMedia("(min-width:901px)");
const sheetResizeMin = () => sheetResizeWide.matches ? 3 : 6;
const sheetClampSpan = span => Math.min(12, Math.max(sheetResizeMin(), span));
let sheetResizeDrag = null;

function sheetSpanForBox(box) {
  const preset = {quarter: 3, half: 6, "three-quarters": 9, full: 12}[box.dataset.sectionWidth];
  if (!sheetResizeWide.matches && preset === 9) return 12; // compact three-quarter preset is full
  return sheetClampSpan(Number(box.dataset.customWidth) || preset || (box.classList.contains("box-half") ? 6 : 12));
}

function updateSheetResizeHandle(box) {
  const handle = box.firstElementChild?.querySelector("[data-layout-resize]");
  if (!handle) return;
  const percent = span => Math.round(span * 100 / 12);
  const current = percent(sheetSpanForBox(box));
  handle.setAttribute("aria-valuemin", percent(sheetResizeMin()));
  handle.setAttribute("aria-valuemax", 100);
  handle.setAttribute("aria-valuenow", current);
  handle.setAttribute("aria-valuetext", current + "% width");
}

function persistSheetResize(handle, box, span) {
  const key = handle.dataset.layoutResize, width = "span-" + span, prefs = sheetWidthsGet();
  prefs.set(key, width);
  sheetWidthsSave(prefs);
  const editor = $$("[data-layout-width]", $("#sheetLayoutAppearance") || document).find(el => el.dataset.layoutWidth === key);
  const quick = box.firstElementChild.querySelector("[data-section-width-key]");
  if (editor) sheetWidthSelect(editor, width);
  if (quick) sheetWidthSelect(quick, width);
  growSheetTextareas(box);
}

function cancelSheetResize() {
  const drag = sheetResizeDrag;
  sheetResizeDrag = null;
  if (!drag) return;
  if (drag.handle.hasPointerCapture(drag.pointer)) drag.handle.releasePointerCapture(drag.pointer);
  if (!drag.box.isConnected) return;
  drag.box.classList.remove("sheet-resize-active");
  sheetWidthSet(drag.box, drag.previous);
  updateSheetResizeHandle(drag.box);
  growSheetTextareas(drag.box);
}

document.addEventListener("pointerdown", e => {
  const handle = e.target.closest?.("#rosterMain [data-layout-resize]");
  if (!handle || !sheetResizeEnabled.matches || !e.isPrimary || e.button !== 0 || sheetResizeDrag) return;
  const box = handle.closest(".sheet-flex-section"), grid = box.parentElement;
  const style = getComputedStyle(grid), gap = parseFloat(style.columnGap) || 0;
  const width = grid.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
  if (!width) return;
  e.preventDefault();
  handle.focus({preventScroll:true});
  try { handle.setPointerCapture(e.pointerId); } catch { return; }
  const from = sheetSpanForBox(box);
  sheetResizeDrag = { handle, box, from, span: from, anchor: e.clientX, pointer: e.pointerId, step: (width + gap) / 12,
    previous: box.dataset.customWidth ? "span-" + box.dataset.customWidth : box.dataset.sectionWidth };
  box.classList.add("sheet-resize-active");
});

document.addEventListener("pointermove", e => {
  const drag = sheetResizeDrag;
  if (!drag || drag.pointer !== e.pointerId) return;
  if (!drag.box.isConnected) { cancelSheetResize(); return; }
  const span = sheetClampSpan(drag.from + Math.round((e.clientX - drag.anchor) / drag.step));
  if (span === drag.span) return;
  drag.span = span;
  sheetWidthSet(drag.box, span === drag.from ? drag.previous : "span-" + span);
  updateSheetResizeHandle(drag.box);
});

document.addEventListener("pointerup", e => {
  const drag = sheetResizeDrag;
  if (!drag || drag.pointer !== e.pointerId) return;
  sheetResizeDrag = null;
  drag.box.classList.remove("sheet-resize-active");
  if (drag.box.isConnected && drag.span !== drag.from) persistSheetResize(drag.handle, drag.box, drag.span);
});
for (const type of ["pointercancel", "lostpointercapture"]) document.addEventListener(type, e => {
  if (sheetResizeDrag?.pointer === e.pointerId) cancelSheetResize();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && sheetResizeDrag) { e.preventDefault(); cancelSheetResize(); return; }
  const handle = e.target.closest?.("#rosterMain [data-layout-resize]");
  if (!handle || !sheetResizeEnabled.matches || !["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  cancelSheetResize();
  const box = handle.closest(".sheet-flex-section"), current = sheetSpanForBox(box);
  const span = sheetClampSpan(e.key === "Home" ? sheetResizeMin() : e.key === "End" ? 12
    : current + (["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1));
  if (span === current) return;
  sheetWidthSet(box, "span-" + span);
  updateSheetResizeHandle(box);
  persistSheetResize(handle, box, span);
});
for (const mq of [sheetResizeWide, sheetResizeEnabled]) mq.addEventListener("change", () => {
  cancelSheetResize();
  $$("#rosterMain [data-layout-resize]").forEach(handle => updateSheetResizeHandle(handle.closest(".sheet-flex-section")));
});

/* ---------------- drag and drop (laptops; phones use the arrows) ---------------- */
const DRAG = { kind: "", key: "", list: "", scope: null };
const dropMark = (el, after) => { document.querySelectorAll(".drop-before,.drop-after").forEach(x => x.classList.remove("drop-before", "drop-after")); if (el) el.classList.add(after ? "drop-after" : "drop-before"); };
const isAfter = (el, e, sideways) => { const r = el.getBoundingClientRect(); return sideways ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2; };
document.addEventListener("dragstart", e => {
  const grip = e.target.closest && e.target.closest("#rosterMain [data-boxgrip]");
  const og = !grip && e.target.closest && e.target.closest("#rosterMain [data-odrag]"), row = og && og.closest("[data-orow]");
  if (!grip && !row) return;
  if (grip) Object.assign(DRAG, { kind: "box", key: grip.dataset.boxgrip, list: "", scope: null });
  else Object.assign(DRAG, { kind: "list", key: og.dataset.okey, list: og.dataset.odrag, scope: row.closest("[data-oscope]") || $("#rosterMain") });
  try { e.dataTransfer.setData("text/plain", DRAG.key); e.dataTransfer.effectAllowed = "move"; } catch { }
  const el = grip ? grip.closest("[data-box]") : row; if (el) { el.classList.add("dragging"); try { e.dataTransfer.setDragImage(el, 20, 20); } catch { } }
});
const dropTarget = e => {
  if (DRAG.kind === "box") { const el = e.target.closest && e.target.closest("#rosterMain .sheet-boxes > [data-box]"); return el ? [el, el.dataset.box, false] : null; }
  if (DRAG.kind === "list") { const el = e.target.closest && e.target.closest(`#rosterMain [data-orow="${DRAG.list}"]`); if (!el || (DRAG.scope && !DRAG.scope.contains(el))) return null; return [el, el.dataset.okey, el.matches(".prep-chip")]; }
  return null;
};
document.addEventListener("dragover", e => {
  const t = DRAG.kind && dropTarget(e); if (!t) return;
  e.preventDefault(); try { e.dataTransfer.dropEffect = "move"; } catch { }
  dropMark(t[1] === DRAG.key ? null : t[0], isAfter(t[0], e, t[2]));
});
document.addEventListener("drop", e => {
  const t = DRAG.kind && dropTarget(e); if (!t) return;
  e.preventDefault(); dropMark(null);
  const after = isAfter(t[0], e, t[2]);
  if (DRAG.kind === "box") boxMove(DRAG.key, "drop", t[1], after);
  else orderMove(DRAG.list, DRAG.key, "drop", DRAG.scope, t[1], after);
  DRAG.kind = "";
});
document.addEventListener("dragend", () => { DRAG.kind = ""; dropMark(null); document.querySelectorAll("#rosterMain .dragging").forEach(x => x.classList.remove("dragging")); });

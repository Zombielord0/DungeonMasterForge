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
const SHEET_WIDTHS = new Set(["half", "full"]);

function sheetWidthsGet() {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem(SHEET_WIDTH_KEY) || "{}") || {})); }
  catch { return new Map(); }
}

function sheetWidthSet(box, width) {
  if (SHEET_WIDTHS.has(width)) box.dataset.sectionWidth = width;
  else delete box.dataset.sectionWidth;
}

function sheetWidthsApply(main, mode) {
  const prefs = sheetWidthsGet();
  for (const box of main.querySelectorAll(SHEET_RESIZABLE)) {
    const h = box.firstElementChild, title = foldTitle(h), key = mode + "|" + (box.id || "abilities");
    const width = prefs.get(key);
    box.classList.add("sheet-flex-section");
    sheetWidthSet(box, width);
    h.insertAdjacentHTML("beforeend", `<select class="sheet-section-width" data-section-width-key="${esc(key)}"
      title="Section width" aria-label="${esc(title)} section width"><option value="">Auto width</option><option value="half">Half width</option><option value="full">Full width</option></select>`);
    h.querySelector(".sheet-section-width").value = SHEET_WIDTHS.has(width) ? width : "";
  }
}

document.addEventListener("change", e => {
  const select = e.target.closest("#rosterMain [data-section-width-key]");
  if (!select) return;
  const key = select.dataset.sectionWidthKey, width = select.value, prefs = sheetWidthsGet();
  if (SHEET_WIDTHS.has(width)) prefs.set(key, width); else prefs.delete(key);
  try {
    if (prefs.size) localStorage.setItem(SHEET_WIDTH_KEY, JSON.stringify(Object.fromEntries(prefs)));
    else localStorage.removeItem(SHEET_WIDTH_KEY);
  } catch { }
  const box = select.parentElement.parentElement;
  sheetWidthSet(box, width);
  growSheetTextareas(box);
});

/* ---------------- boxes ---------------- */
function sheetLayoutGet() { try { const v = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string").slice(0, 80) : []; } catch { return []; } }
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
  const saved = sheetLayoutGet(), order = boxOrder([...byKey.keys()], saved);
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

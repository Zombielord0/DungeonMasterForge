/* The campaign outline (2026-12-17, feature request "Campaign Outline"): entries under each chapter on the
   Tracker's Overview, as a tree. Each chapter keeps ch.outline = [{ id, kind, title, done, note, fold, kids: [] }].
   Entries can be added, ticked off, nested (+ Child, Move in / Move out), moved up and down and folded.
   The outline is the DM's own: it never goes to the players' Journal or the TV, except that done entries' titles join the next recap. */
const OUTLINE_KINDS = [
  ["beat", "📖", "Story beat"], ["objective", "🎯", "Objective"], ["side", "👑", "Side quest"], ["subplot", "🧵", "Sub-plot"],
  ["thread", "🪢", "Active thread"], ["clue", "🔍", "Clue"], ["event", "⚡", "Event"], ["npc", "🎭", "NPC moment"], ["note", "📝", "Note"]
];
const OUTLINE_MAX_DEPTH = 6; /* levels under a chapter */
let outlineSel = null; /* the entry whose details are open */

function outlineKind(k) { return OUTLINE_KINDS.find(x => x[0] === k) || OUTLINE_KINDS[0]; }
/* A chapter's or entry's list, tolerant of older saves and odd imported files. */
function outlineList(x) { return Array.isArray(x) ? x.filter(n => n && typeof n === "object" && typeof n.id === "string") : []; }
function outlineNew(kind = "beat") { return { id: uid("o"), kind, title: "", done: false, note: "", kids: [] }; }
function outlineFind(c, id) {
  const walk = (holder, key, parent, depth) => {
    const valid = outlineList(holder[key]);
    if (!Array.isArray(holder[key]) || valid.length !== holder[key].length) holder[key] = valid;
    const list = holder[key]; /* the saved array itself, so moves change the campaign */
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n.id === id) return { node: n, list, index: i, parent, depth };
      const r = walk(n, "kids", n, depth + 1); if (r) return r;
    }
    return null;
  };
  for (const ch of c.chapters || []) { const r = walk(ch, "outline", null, 1); if (r) return { ...r, ch }; }
  return null;
}
function outlineCount(list) {
  let done = 0, tot = 0;
  (function w(l) { outlineList(l).forEach(n => { tot++; if (n.done) done++; w(n.kids); }); })(list);
  return { done, tot };
}
function outlineHeight(n) { return 1 + Math.max(0, ...outlineList(n.kids).map(outlineHeight)); }
function outlineAll(c) { const out = []; (c.chapters || []).forEach(ch => (function w(l) { outlineList(l).forEach(n => { out.push({ n, ch }); w(n.kids); }); })(ch.outline)); return out; }

function outlineNodeHTML(n, depth) {
  const [, icon, label] = outlineKind(n.kind), kids = outlineList(n.kids), sel = outlineSel === n.id, id = esc(n.id);
  const name = n.title || "New entry";
  return `<li class="ol-node${n.done ? " done" : ""}" data-oid="${id}" role="treeitem" aria-level="${depth}"${kids.length ? ` aria-expanded="${!n.fold}"` : ""}>
    <div class="ol-row${sel ? " sel" : ""}">
      ${kids.length ? `<button type="button" class="ol-fold" data-oact="fold" data-oid="${id}" aria-label="${n.fold ? "Show" : "Hide"} entries under ${esc(name)}">${n.fold ? "▸" : "▾"}</button>` : `<span class="ol-fold" aria-hidden="true"></span>`}
      <input type="checkbox" data-okey="done" data-oid="${id}" ${n.done ? "checked" : ""} aria-label="Done: ${esc(name)}">
      <button type="button" class="ol-icon" data-oact="select" data-oid="${id}" title="${esc(label)}: show details" aria-label="${esc(label)}: ${sel ? "hide" : "show"} details" aria-expanded="${sel}">${icon}</button>
      <input type="text" class="ol-title" data-okey="title" data-oid="${id}" value="${esc(n.title || "")}" placeholder="${esc(label)}" aria-label="${esc(label)} title">
      ${n.note && !sel ? `<span class="ol-has-note" title="Has notes" aria-hidden="true">✎</span>` : ""}
      <span class="ol-ctl">
        <button type="button" class="btn sm" data-oact="up" data-oid="${id}" title="Move up" aria-label="Move ${esc(name)} up">▲</button>
        <button type="button" class="btn sm" data-oact="down" data-oid="${id}" title="Move down" aria-label="Move ${esc(name)} down">▼</button>
        <button type="button" class="btn sm" data-oact="child" data-oid="${id}" title="Add an entry under this one">+ Child</button>
        <button type="button" class="icon-btn" data-oact="del" data-oid="${id}" title="Remove" aria-label="Remove ${esc(name)}">✕</button>
      </span>
    </div>
    ${sel ? `<div class="ol-detail">
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
        <label class="ol-kind">Type <select data-okey="kind" data-oid="${id}">${OUTLINE_KINDS.map(([k, ic, lb]) => `<option value="${k}"${outlineKind(n.kind)[0] === k ? " selected" : ""}>${ic} ${lb}</option>`).join("")}</select></label>
        <button type="button" class="btn sm" data-oact="out" data-oid="${id}" title="Make it a sibling of the entry it's under">⇤ Move out</button>
        <button type="button" class="btn sm" data-oact="in" data-oid="${id}" title="Put it under the entry above">Move in ⇥</button>
      </div>
      <textarea class="ol-note" data-okey="note" data-oid="${id}" placeholder="Notes: who, where, what's at stake, what happens next…" aria-label="Notes for ${esc(name)}">${esc(n.note || "")}</textarea>
    </div>` : ""}
    ${kids.length && !n.fold ? `<ul class="ol-tree" role="group">${kids.map(k => outlineNodeHTML(k, depth + 1)).join("")}</ul>` : ""}
  </li>`;
}
function chapterOutlineHTML(ch) {
  const list = outlineList(ch.outline), { done, tot } = outlineCount(list);
  return `<div class="ol-wrap" data-och="${esc(ch.id)}">
    <div class="row ol-head"><b>Outline</b>${tot ? `<span class="muted">${done}/${tot} done</span>` : ""}<span class="sp"></span><button type="button" class="btn sm" data-oact="add" data-och="${esc(ch.id)}">+ Add entry</button></div>
    ${tot ? `<ul class="ol-tree" role="tree" aria-label="Outline for ${esc(ch.title || "this chapter")}">${list.map(n => outlineNodeHTML(n, 1)).join("")}</ul>`
      : `<p class="muted ol-empty">Break this chapter into objectives, side quests, sub-plots and threads. Entries can have entries of their own.</p>`}
  </div>`;
}

/* After a change: draw again and put the keyboard back where it was. */
function outlineRedraw(id, what) {
  renderTracker();
  const el = id && campMain.querySelector(`[data-oid="${CSS.escape(id)}"]${what || ".ol-title"}`);
  if (el) el.focus({ preventScroll: false });
}
/* Moves: each returns true when something changed. */
function outlineMove(c, id, how) {
  const f = outlineFind(c, id); if (!f) return false;
  const { node, list, index, parent, depth, ch } = f;
  if (how === "up" || how === "down") {
    const j = index + (how === "up" ? -1 : 1); if (j < 0 || j >= list.length) return false;
    [list[index], list[j]] = [list[j], list[index]]; return true;
  }
  if (how === "in") {
    const prev = list[index - 1]; if (!prev) return false;
    if (depth + outlineHeight(node) > OUTLINE_MAX_DEPTH) { toast(`An outline goes ${OUTLINE_MAX_DEPTH} levels deep at most.`); return false; }
    list.splice(index, 1); prev.kids = outlineList(prev.kids); prev.kids.push(node); prev.fold = false; return true;
  }
  if (how === "out") {
    if (!parent) return false;
    const up = outlineFind(c, parent.id), outer = up ? up.list : outlineList(ch.outline);
    list.splice(index, 1); outer.splice((up ? up.index : outer.indexOf(parent)) + 1, 0, node); return true;
  }
  return false;
}
async function outlineAct(c, act, id, chId) {
  if (act === "add") {
    const ch = (c.chapters || []).find(x => x.id === chId); if (!ch) return;
    const n = outlineNew(); ch.outline = outlineList(ch.outline); ch.outline.push(n);
    Store.save(c); outlineRedraw(n.id); return;
  }
  const f = outlineFind(c, id); if (!f) return;
  const { node, list, index, depth } = f;
  if (act === "select") { outlineSel = outlineSel === id ? null : id; outlineRedraw(id, outlineSel ? ".ol-note" : ".ol-icon"); return; }
  if (act === "fold") { node.fold = !node.fold; Store.save(c); outlineRedraw(id, ".ol-fold"); return; }
  if (act === "child") {
    if (depth >= OUTLINE_MAX_DEPTH) { toast(`An outline goes ${OUTLINE_MAX_DEPTH} levels deep at most.`); return; }
    const n = outlineNew("objective"); node.kids = outlineList(node.kids); node.kids.push(n); node.fold = false;
    Store.save(c); outlineRedraw(n.id); return;
  }
  if (act === "sibling") {
    const n = outlineNew(node.kind); list.splice(index + 1, 0, n);
    Store.save(c); outlineRedraw(n.id); return;
  }
  if (act === "del") {
    const under = outlineCount(node.kids).tot;
    if (node.title || node.note || under) {
      const label = node.title ? `“${node.title}”` : "this entry";
      if (!(await confirmBox("Remove entry?", `Remove ${label}${under ? ` and the ${under} ${under === 1 ? "entry" : "entries"} under it` : ""}? This can't be undone.`, "Remove"))) return;
    }
    const now = outlineFind(c, id); if (!now) return;
    now.list.splice(now.index, 1); if (outlineSel === id) outlineSel = null;
    Store.save(c);
    const next = now.list[now.index] || now.list[now.index - 1] || now.parent;
    outlineRedraw(next ? next.id : null, next ? ".ol-title" : "");
    if (!next) campMain.querySelector(`[data-oact="add"][data-och="${CSS.escape(now.ch.id)}"]`)?.focus();
    return;
  }
  if (["up", "down", "in", "out"].includes(act)) {
    if (outlineMove(c, id, act)) { Store.save(c); outlineRedraw(id, `[data-oact="${act}"]`); }
    return;
  }
}
campMain.addEventListener("click", e => {
  const c = curCamp(); if (!c) return;
  const b = e.target.closest("[data-oact]");
  if (b) { outlineAct(c, b.dataset.oact, b.dataset.oid, b.dataset.och); return; }
  /* a click on an entry's empty space opens or closes its details, as its icon does */
  const row = e.target.closest(".ol-row");
  if (row && e.target === row) outlineAct(c, "select", row.closest(".ol-node").dataset.oid);
});
campMain.addEventListener("input", e => {
  const t = e.target; if (!t.dataset || !t.dataset.okey) return;
  const c = curCamp(); if (!c) return;
  const f = outlineFind(c, t.dataset.oid); if (!f) return;
  const k = t.dataset.okey;
  if (k === "done") {
    f.node.done = t.checked; t.closest(".ol-node").classList.toggle("done", t.checked);
    if (!t.checked) delete f.node.recapped;
    const wrap = t.closest(".ol-wrap"), { done, tot } = outlineCount(f.ch.outline), s = wrap && wrap.querySelector(".ol-head .muted");
    if (s) s.textContent = `${done}/${tot} done`;
  } else if (k === "kind") {
    f.node.kind = outlineKind(t.value)[0]; Store.save(c); outlineRedraw(f.node.id, `[data-okey="kind"]`); return;
  } else if (k === "title" || k === "note") f.node[k] = t.value;
  else return;
  Store.save(c);
});
campMain.addEventListener("keydown", e => {
  const t = e.target; if (!t.classList || !t.classList.contains("ol-title") || e.isComposing) return;
  const c = curCamp(); if (!c) return;
  const id = t.dataset.oid;
  if (e.key === "Enter") { e.preventDefault(); outlineAct(c, e.shiftKey ? "child" : "sibling", id); return; }
  if (e.altKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    const how = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "out", ArrowRight: "in" }[e.key];
    if (outlineMove(c, id, how)) { Store.save(c); outlineRedraw(id); }
  }
});

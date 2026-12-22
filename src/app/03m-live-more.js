/* 03m-live-more.js: Live table stage 5C (2026-12-22, docs/superpowers/specs/2026-12-21-live-table-stage5-design.md, Stage C):
   players opening doors, and drawing on the map. Both sides are here: the DM's checks first, the player's page after.
   - Doors: only with dynamic lighting on. A player's scene lists the doors they can use now (liveDoorsFor); { t:"door" } asks the
     DM's page to open or close one, and liveOnDoor checks everything again. Every refusal is the one "blocked" answer.
   - Drawing: strokes that last LIVE_DRAW_MS and are never saved (LIVE_DRAWS). Each player is sent only the parts of a stroke that
     lie on squares they can see (liveMarksSync), with a random key for who drew it, never an account id.
   The shared rules for strokes are in 03i-live-marks.js. Check: npm run test:live5c. */

/* ---- the DM's side: one refusal for everything ---- */
const LIVE_MORE_NOPE_AT = new Map(); /* uid|what -> when the last over-the-limit answer went */
/* n: the short id a player gave their own stroke, echoed so their page takes just that stroke away. It is the player's own
   value and says nothing about the table; the answer is otherwise the same for every reason. */
function liveMoreNope(uid, what, limited, n) {
  if (limited) {
    const k = uid + "|" + what, now = Date.now(); if (now - (LIVE_MORE_NOPE_AT.get(k) || 0) < 1000) return;
    if (LIVE_MORE_NOPE_AT.size > 400) LIVE_MORE_NOPE_AT.clear();
    LIVE_MORE_NOPE_AT.set(k, now);
  }
  liveSend(uid, n ? { t: "nope", id: "", why: "blocked", what, n } : { t: "nope", id: "", why: "blocked", what });
}

/* ---- doors ---- */
/* The doors one player can open or close right now: [{ id, x, y, open }], nearest first (x, y: the middle of the door's edge,
   in squares). A door counts when the DM's switch is on, lighting is on, movement isn't locked, the door is on the DM's list
   (never an unfound secret door), and one of its two side squares is seen right now by this player's heroes and is within one
   square of their own hero that the DM hasn't hidden. A locked door is listed like any other: only pressing it tells. */
function liveDoorsFor(uid, d, lt) {
  uid = String(uid);
  if (!d || LIVE.doors === false || LIVE.locked || !lt || !liveLightActive(d)) return [];
  const c = curCampForMap(); if (!c || !window.Portal || !Portal.ownerOf) return [];
  const heroes = mapCampaignTokens().filter(t => { if (t.hidden || t.kind !== "pc") return false; const p = livePartyOf(t, c); return !!(p && p.pcId && Portal.ownerOf(p.pcId) === uid); });
  if (!heroes.length) return [];
  const W = d.W, H = d.H, open = new Set(liveLightOf().open), out = [];
  const gap = (t, x, y) => { const s = (t.size || 1) - 1, dx = x < t.x ? t.x - x : x > t.x + s ? x - t.x - s : 0, dy = y < t.y ? t.y - y : y > t.y + s ? y - t.y - s : 0; return Math.max(dx, dy); };
  for (const o of liveDoorList(d)) {
    const dr = o.dr, sides = [[dr.x, dr.y], [dr.x + (dr.dx || 0), dr.y + (dr.dy || 0)]];
    if (!sides.some(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && lt.lit[y * W + x] === 1 && heroes.some(t => gap(t, x, y) <= 1))) continue;
    const e = mapDoorEdge(dr), mx = (e[0].x + e[1].x) / 2, my = (e[0].y + e[1].y) / 2;
    out.push({ id: o.k, x: mx, y: my, open: open.has(o.k), far: Math.min(...heroes.map(t => Math.hypot(t.x + (t.size || 1) / 2 - mx, t.y + (t.size || 1) / 2 - my))) });
  }
  return out.sort((a, b) => a.far - b.far).slice(0, 12).map(o => ({ id: o.id, x: o.x, y: o.y, open: o.open }));
}
/* { t:"door", map, id, open }: true when the request was allowed (the door may already be as asked), false for every refusal */
function liveOnDoor(uid, m) {
  uid = String(uid); const d = currentMap;
  if (!liveHostCurrent() || !d || LIVE.blackout || LIVE.locked || LIVE.doors === false || !liveLightActive(d)) return false;
  if (!m || typeof m.map !== "string" || m.map !== liveMapId(d) || typeof m.id !== "string" || m.id.length > 12 || typeof m.open !== "boolean") return false;
  hostLoad(d);
  const o = liveDoorsFor(uid, d, liveLightFor(uid, d, liveFog(d))).find(x => x.id === m.id); if (!o) return false;
  if (liveLightOf().locked.includes(m.id)) return false;
  if (o.open === m.open) return true;
  if (!liveDoorSet(m.id, m.open)) return false;
  const who = liveCleanText(LIVE.peers.get(uid)?.name || LIVE_PLAYER_NAMES.get(uid) || "Player", 40) || "Player";
  toast(who + (m.open ? " opened a door." : " closed a door."));
  return true;
}
liveOn("door", (m, uid) => {
  if (LIVE.role !== "dm" || LIVE.peers.get(uid)?.state !== "open") return;
  if (!liveRate(uid, "door")) { liveMoreNope(uid, "door", true); return; }
  if (!liveOnDoor(uid, m)) liveMoreNope(uid, "door");
});

/* ---- drawing: the DM's page keeps every stroke of this session ---- */
/* oldest first: { id, map, owner (uid or "dm"), k (the owner's random key), c, p, at } */
const LIVE_DRAWS = [];
const LIVE_DRAW_EACH = 8, LIVE_DRAW_DM = 20, LIVE_DRAW_ALL = 60;
let LIVE_DM_STROKE = null, LIVE_DM_DRAW_C = 0, liveDrawTimer = 0;
/* strokes that are gone before their time: every player who was sent one is told */
function liveDrawGone(ids) {
  if (!ids.length) return;
  liveSendAll(uid => { const st = LIVE_SENT.get(uid), had = st && st.marks ? ids.filter(id => st.marks.has(id)) : []; for (const id of had) st.marks.delete(id); return had.length ? { t: "marks", del: had } : null; });
}
/* a checked stroke joins the table. The owner's oldest goes when they have too many, the table's oldest when it is full */
function liveDrawAdd(owner, c, p, map) {
  const d = currentMap; if (LIVE.role !== "dm" || !d || map !== liveMapId(d)) return null;
  const ok = liveDrawClean({ c, p }, d.W, d.H); if (!ok) return null;
  owner = String(owner);
  const gone = [], cap = owner === "dm" ? LIVE_DRAW_DM : LIVE_DRAW_EACH;
  const drop = i => { gone.push(LIVE_DRAWS[i].id); LIVE_DRAWS.splice(i, 1); };
  while (LIVE_DRAWS.filter(s => s.owner === owner).length >= cap) drop(LIVE_DRAWS.findIndex(s => s.owner === owner));
  while (LIVE_DRAWS.length >= LIVE_DRAW_ALL) drop(0);
  const a = new Uint8Array(8); crypto.getRandomValues(a);
  const s = { id: [...a].map(b => (b % 36).toString(36)).join(""), map, owner, k: liveRulerKey(owner), c: ok.c, p: ok.p, at: Date.now() };
  LIVE_DRAWS.push(s); liveDrawGone(gone);
  liveRefresh(); liveDrawTick(); mapOverlayDraw();
  return s;
}
/* 30 seconds old, or left behind on another map: gone (players' pages count the 30 seconds themselves) */
function liveDrawSweep() {
  const now = Date.now(), map = currentMap && liveHostCurrent() ? liveMapId(currentMap) : null, gone = [];
  for (let i = LIVE_DRAWS.length - 1; i >= 0; i--) {
    const s = LIVE_DRAWS[i];
    if (now - s.at >= LIVE_DRAW_MS) LIVE_DRAWS.splice(i, 1);
    else if (map && s.map !== map) { gone.push(s.id); LIVE_DRAWS.splice(i, 1); }
  }
  liveDrawGone(gone);
}
function liveDrawTick() {
  if (liveDrawTimer) return;
  liveDrawTimer = setTimeout(() => { liveDrawTimer = 0; liveDrawSweep(); if (typeof mapOverlayDraw === "function" && currentMap) mapOverlayDraw(); if (LIVE_DRAWS.length || LIVE_DM_STROKE) liveDrawTick(); }, 500);
}
/* Clear drawings: the DM's, every player's, and each player's own on their own page */
function liveDrawClear() {
  LIVE_DRAWS.length = 0; LIVE_DM_STROKE = null;
  for (const st of LIVE_SENT.values()) if (st.marks) st.marks.clear();
  liveSendAll(() => ({ t: "marks", clear: true }));
  if (currentMap) mapOverlayDraw();
}
/* Go live, End, a closed table: nothing is kept */
function liveDrawReset() { LIVE_DRAWS.length = 0; LIVE_DM_STROKE = null; LIVE_MORE_NOPE_AT.clear(); }
/* a removed player's strokes go with them */
function liveDrawForget(uid) {
  const gone = []; for (let i = LIVE_DRAWS.length - 1; i >= 0; i--) if (LIVE_DRAWS[i].owner === uid) { gone.push(LIVE_DRAWS[i].id); LIVE_DRAWS.splice(i, 1); }
  liveDrawGone(gone); if (gone.length && currentMap) mapOverlayDraw();
}
/* what one player is sent (called from liveSyncPeer, after their scene): each stroke once, never their own, and only the runs
   of it that lie on squares in their own picture (pf). A stroke that shows them nothing is not sent at all. */
function liveMarksSync(uid, st, pf, d) {
  if (!st.marks) st.marks = new Set();
  const map = liveMapId(d), now = Date.now(); let add = [];
  const flush = () => { if (add.length) liveSend(uid, { t: "marks", add }); add = []; };
  for (const s of LIVE_DRAWS) {
    if (s.map !== map || s.owner === uid || st.marks.has(s.id) || now - s.at >= LIVE_DRAW_MS) continue;
    st.marks.add(s.id);
    liveDrawClip(s.p, pf, d.W, d.H).slice(0, 20).forEach((p, i) => add.push({ id: i ? s.id + "~" + i : s.id, k: s.k, c: s.c, p, age: Math.max(0, now - s.at) }));
    if (add.length >= 8) flush();
  }
  flush();
  if (st.marks.size > 400) st.marks = new Set(LIVE_DRAWS.map(s => s.id).filter(id => st.marks.has(id)));
}
/* { t:"draw", map, c, p } from a player: the switch is on, the stroke is sound, and every part of it lies on squares its
   author can see. Anything else is refused whole. */
function liveOnDraw(uid, m) {
  uid = String(uid); const d = currentMap;
  if (!liveHostCurrent() || !d || LIVE.blackout || LIVE.draw !== true) return false;
  if (!m || typeof m.map !== "string" || m.map !== liveMapId(d)) return false;
  const ok = liveDrawClean(m, d.W, d.H); if (!ok || liveHeroHidden(uid)) return false;
  hostLoad(d);
  if (!liveSceneFor(uid)) return false; /* builds this player's own squares (LIVE_FOGS), the lighting ones included */
  const fog = LIVE_FOGS.get(uid); if (!fog) return false;
  for (let i = 0; i + 3 < ok.p.length; i += 2) if (!liveDrawSegOk(fog, d.W, d.H, ok.p[i], ok.p[i + 1], ok.p[i + 2], ok.p[i + 3])) return false;
  return !!liveDrawAdd(uid, ok.c, ok.p, m.map);
}
/* a player's own id for a stroke: a short lower-case code or nothing (anything else is never sent back) */
function liveStrokeN(v) { return typeof v === "string" && /^[a-z0-9]{1,8}$/.test(v) ? v : ""; }
/* { t:"draw", map, c, p, n }: an accepted stroke is acknowledged to its author alone ({ t:"marks", ok:[n] }); a refused one
   gets the one answer with the same n; one over the rate limit usually gets no answer at all */
liveOn("draw", (m, uid) => {
  if (LIVE.role !== "dm" || LIVE.peers.get(uid)?.state !== "open") return;
  const n = liveStrokeN(m && m.n);
  if (!liveRate(uid, "draw")) { liveMoreNope(uid, "draw", true, n); return; }
  if (!liveOnDraw(uid, m)) { liveMoreNope(uid, "draw", false, n); return; }
  if (n) liveSend(uid, { t: "marks", ok: [n] });
});
/* on the DM's map overlay (map units: CS a square, the grid starting at TOP): everyone's strokes, and the one being drawn */
function liveDrawsDraw(g) {
  const d = currentMap; if (LIVE.role !== "dm" || !d) return;
  const map = liveMapId(d), now = Date.now();
  for (const s of LIVE_DRAWS) if (s.map === map) liveDrawPaint(g, s, CS, 0, TOP, CS / 8, now);
  const w = LIVE_DM_STROKE; if (w && w.p.length >= 4) liveDrawPaint(g, { c: w.c, p: w.p, at: now }, CS, 0, TOP, CS / 8, now);
}
/* the DM's Draw tool: a press starts a stroke, the drag grows it, letting go puts it on the table */
function liveDmDrawPt(e) { const d = currentMap, q = liveDmPoint(e); return [Math.max(0, Math.min(d.W * 10, Math.round(q.x * 10))), Math.max(0, Math.min(d.H * 10, Math.round(q.y * 10)))]; }
function liveDmDrawDown(e) {
  const d = currentMap; if (!d) return true;
  LIVE_DM_STROKE = { id: e.pointerId, c: LIVE_DM_DRAW_C, p: liveDmDrawPt(e) };
  try { e.target.setPointerCapture(e.pointerId); } catch { }
  liveDrawTick(); return true;
}
function liveDmDrawEnd(e, keep) {
  const w = LIVE_DM_STROKE, d = currentMap; if (!w || (e && e.pointerId !== w.id)) return;
  LIVE_DM_STROKE = null;
  if (keep && d && liveHostCurrent()) { if (e) liveDrawGrow(w.p, ...liveDmDrawPt(e)); if (w.p.length === 2) w.p.push(w.p[0], w.p[1]); liveDrawAdd("dm", w.c, w.p, liveMapId(d)); }
  if (d) mapOverlayDraw();
}
$("#mapCanvas").addEventListener("pointermove", e => {
  const w = LIVE_DM_STROKE, d = currentMap; if (!w || e.pointerId !== w.id || !d) return;
  if (liveDrawGrow(w.p, ...liveDmDrawPt(e))) { /* full: this one goes on the table and the drag carries on in a new one */
    const last = w.p.slice(-2); if (liveHostCurrent()) liveDrawAdd("dm", w.c, w.p, liveMapId(d));
    LIVE_DM_STROKE = { id: w.id, c: w.c, p: last };
  }
  mapOverlayDraw();
});
$("#mapCanvas").addEventListener("pointerup", e => liveDmDrawEnd(e, true));
$("#mapCanvas").addEventListener("pointercancel", e => liveDmDrawEnd(e, false));
function liveSwatchUi(panel, c) { if (panel) panel.querySelectorAll("[data-live-draw-c]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.liveDrawC === c))); }
/* the DM's buttons for this stage (called from liveUi and liveToolUi in 03g) */
function liveMoreUi() {
  const on = LIVE.role === "dm";
  const ds = $("#liveDoorsOn"), dw = $("#liveDrawOn"); if (!ds || !dw) return;
  const doors = LIVE.doors !== false, draw = LIVE.draw === true;
  ds.hidden = !on; ds.setAttribute("aria-pressed", String(doors)); ds.classList.toggle("primary", doors);
  dw.hidden = !on; dw.setAttribute("aria-pressed", String(draw)); dw.classList.toggle("primary", draw);
  if (typeof liveFloorUi === "function") liveFloorUi();
}
function liveMoreToolUi(on) {
  const b = $("#liveDmDraw"); if (!b) return;
  const drawing = MAPUI.liveTool === "draw";
  if (!drawing && LIVE_DM_STROKE) LIVE_DM_STROKE = null;
  b.setAttribute("aria-pressed", String(drawing)); b.classList.toggle("primary", drawing);
  $("#liveDmDrawPanel").hidden = !(on && drawing); $("#liveDmDrawHint").hidden = !drawing;
  liveSwatchUi($("#liveDmDrawPanel"), LIVE_DM_DRAW_C);
}
$("#liveDmDraw").addEventListener("click", () => liveToolSet(MAPUI.liveTool === "draw" ? null : "draw"));
$("#liveDmDrawPanel").addEventListener("click", e => { const b = e.target.closest("[data-live-draw-c]"); if (!b) return; const c = +b.dataset.liveDrawC; if (Number.isInteger(c) && c >= 0 && c < LIVE_DRAW_COLORS.length) LIVE_DM_DRAW_C = c; liveSwatchUi($("#liveDmDrawPanel"), LIVE_DM_DRAW_C); });
$("#liveDrawClear").addEventListener("click", () => { if (LIVE.role !== "dm") return; liveDrawClear(); toast("Drawings cleared."); });
$("#liveDoorsOn").addEventListener("click", () => { LIVE.doors = LIVE.doors === false; liveUi(); liveRefresh(); toast(LIVE.doors ? "With Lighting on, players can open and close doors next to their own heroes." : "Only you open and close doors now."); });
$("#liveDrawOn").addEventListener("click", () => { LIVE.draw = LIVE.draw !== true; liveUi(); liveRefresh(); toast(LIVE.draw ? "Players can draw on the map. Marks fade after 30 seconds." : "Only you draw on the map now."); });

/* ================= the player's page ================= */
/* a scene's new parts, cleaned (called from the scene handler in 03h): doors as { id, x, y, open } and nothing else; draw as a yes */
function liveSceneMore(m) {
  const W = m.map.W, H = m.map.H, half = v => Number.isFinite(v) && Math.round(v * 2) === v * 2;
  const doors = Array.isArray(m.doors) ? m.doors.filter(o => o && typeof o === "object" && typeof o.id === "string" && /^\d{1,4},\d{1,4}$/.test(o.id) && half(o.x) && half(o.y) && o.x >= 0 && o.y >= 0 && o.x <= W && o.y <= H).slice(0, 12).map(o => ({ id: o.id, x: o.x, y: o.y, open: o.open === true })) : [];
  if (doors.length) m.doors = doors; else delete m.doors;
  if (m.draw !== true) delete m.draw;
  if (!m.draw && LIVEV.mode === "draw") { LIVEV.mode = "move"; LIVEV.stroke = null; }
}
/* marks: the others' strokes as the DM's page sent them, and this player's own (own: true), each for LIVE_DRAW_MS. An own
   stroke waits (pend) until the DM's page acknowledges it; one that is never answered goes after LIVE_DRAW_WAIT */
const LIVE_DRAW_WAIT = 2500;
function liveMarksSweep() { const now = Date.now(); LIVEV.marks = LIVEV.marks.filter(s => now - s.at < LIVE_DRAW_MS && !(s.own && s.pend && now - s.at > LIVE_DRAW_WAIT)); }
function liveMarksTick() {
  if (LIVEV.marksT) return;
  LIVEV.marksT = setTimeout(() => { LIVEV.marksT = 0; liveMarksSweep(); liveRedraw(); if (LIVEV.marks.length) liveMarksTick(); }, 500);
}
/* { t:"marks", add:[{ id, k, c, p, age }] } | { t:"marks", del:[ids] } | { t:"marks", clear:true } | { t:"marks", ok:[n] }: only from the DM's page,
   and every stroke is checked again here before it is drawn */
liveOn("marks", (m, uid) => {
  const sc = LIVEV.scene; if (LIVE.role !== "player" || uid !== "dm" || !m || !sc) return;
  if (m.clear === true) LIVEV.marks = [];
  if (Array.isArray(m.ok)) for (const v of m.ok.slice(0, 20)) { const n = liveStrokeN(v), s = n ? LIVEV.marks.find(x => x.own && x.n === n) : null; if (s) s.pend = false; }
  if (Array.isArray(m.del)) for (const id of m.del.slice(0, 200)) if (typeof id === "string" && id.length <= 16) LIVEV.marks = LIVEV.marks.filter(s => s.own || (s.id !== id && !s.id.startsWith(id + "~")));
  if (Array.isArray(m.add)) for (const a of m.add.slice(0, 40)) {
    if (!a || typeof a !== "object" || typeof a.id !== "string" || !/^[a-z0-9]{2,16}(~\d{1,2})?$/.test(a.id)) continue;
    const ok = liveDrawClean(a, sc.map.W, sc.map.H); if (!ok) continue;
    const age = Number.isFinite(a.age) && a.age > 0 ? Math.min(a.age, LIVE_DRAW_MS) : 0;
    const s = { id: a.id, k: typeof a.k === "string" && /^[a-z0-9]{1,12}$/.test(a.k) ? a.k : "", c: ok.c, p: ok.p, at: Date.now() - age };
    const i = LIVEV.marks.findIndex(x => !x.own && x.id === s.id); if (i >= 0) LIVEV.marks[i] = s; else LIVEV.marks.push(s);
  }
  const others = LIVEV.marks.filter(s => !s.own); if (others.length > 80) { const cut = new Set(others.slice(0, others.length - 80)); LIVEV.marks = LIVEV.marks.filter(s => !cut.has(s)); }
  liveMarksSweep(); if (LIVEV.marks.length) liveMarksTick(); liveRedraw();
});
/* drawn right over the map picture and under the fog (liveDraw in 03h), so no mark ever shows on a square that is covered */
function liveMarksPaint(g, gm) {
  const now = Date.now(), lw = Math.max(gm.ppg / 9, 2.5 / LIVEV.zoom);
  for (const s of LIVEV.marks) liveDrawPaint(g, s, gm.ppg, 0, 0, lw, now);
  const w = LIVEV.stroke; if (w && w.p.length >= 4) liveDrawPaint(g, { c: w.c, p: w.p, at: now }, gm.ppg, 0, 0, lw, now);
}
/* the player's own Draw mode: one finger draws (two still pinch) */
function liveStrokePt(p) { const gm = liveGeom(), w = liveToWorld(p.x, p.y); return [Math.max(0, Math.min(gm.W * 10, Math.round(w.x / gm.ppg * 10))), Math.max(0, Math.min(gm.H * 10, Math.round(w.y / gm.ppg * 10)))]; }
function liveStrokeDown(p) { LIVEV.stroke = { c: LIVEV.drawC, p: liveStrokePt(p) }; }
function liveStrokeMove(p) {
  const w = LIVEV.stroke; if (!w) return;
  if (liveDrawGrow(w.p, ...liveStrokePt(p))) { const last = w.p.slice(-2); liveStrokeSend(w); LIVEV.stroke = { c: w.c, p: last }; }
  liveRedraw();
}
function liveStrokeUp(p, keep) {
  const w = LIVEV.stroke; LIVEV.stroke = null; if (!w) return;
  if (keep) { liveDrawGrow(w.p, ...liveStrokePt(p)); if (w.p.length === 2) w.p.push(w.p[0], w.p[1]); liveStrokeSend(w); }
  liveRedraw();
}
/* checked here as the DM's page will check it, so an honest page is hardly ever refused; shown at once on this page */
function liveStrokeSend(w) {
  const sc = LIVEV.scene; if (!sc || sc.draw !== true || LIVE.role !== "player") return;
  const ok = liveDrawClean(w, sc.map.W, sc.map.H); let fog = null; try { fog = fogDecode(sc.fog, sc.map.W * sc.map.H); } catch { fog = null; }
  let seen = !!ok && !!fog;
  for (let i = 0; seen && i + 3 < ok.p.length; i += 2) seen = liveDrawSegOk(fog, sc.map.W, sc.map.H, ok.p[i], ok.p[i + 1], ok.p[i + 2], ok.p[i + 3]);
  if (!seen) { if (typeof toast === "function") toast("You can only draw on squares you can see."); return; }
  /* the same pace the DM's page allows: 6 at once, then one every 700 ms */
  const now = Date.now(), r = LIVEV.drawRate || (LIVEV.drawRate = { n: 6, at: now });
  r.n = Math.min(6, r.n + (now - r.at) / 700); r.at = now;
  if (r.n < 1) { if (typeof toast === "function") toast("Give it a moment before drawing more."); return; }
  r.n -= 1;
  const a = new Uint8Array(6); crypto.getRandomValues(a); const n = [...a].map(b => (b % 36).toString(36)).join("");
  liveSend("dm", { t: "draw", map: sc.map.id, c: ok.c, p: ok.p, n });
  LIVEV.marks.push({ id: "own" + n, n, k: "", c: ok.c, p: ok.p, at: now, own: true, pend: true });
  const mine = LIVEV.marks.filter(s => s.own); if (mine.length > LIVE_DRAW_EACH) LIVEV.marks.splice(LIVEV.marks.indexOf(mine[0]), 1);
  liveMarksTick();
}
/* doors this player can use: a round mark on each (green when open), drawn over the tokens in screen pixels */
function liveDoorPx(o) { const gm = liveGeom(); return { x: o.x * gm.ppg * LIVEV.zoom + LIVEV.panX, y: o.y * gm.ppg * LIVEV.zoom + LIVEV.panY }; }
function liveDoorsPaint(g) {
  const sc = LIVEV.scene; if (!sc || !sc.doors) return;
  const r = livePhone() ? 13 : 10;
  for (const o of sc.doors) {
    const c = liveDoorPx(o);
    g.beginPath(); g.arc(c.x, c.y, r, 0, 7); g.fillStyle = "rgba(20,16,10,.88)"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = o.open ? "#86efac" : "#f6bd62"; g.stroke();
    /* a small door: a frame, and a leaf that stands ajar when it is open */
    g.lineWidth = 1.6; g.strokeStyle = o.open ? "#86efac" : "#f6bd62"; g.fillStyle = o.open ? "#86efac" : "#f6bd62";
    const w = r * .7, h = r * 1.05;
    g.strokeRect(c.x - w / 2, c.y - h / 2, w, h);
    if (o.open) { g.beginPath(); g.moveTo(c.x - w / 2, c.y - h / 2); g.lineTo(c.x + w * .1, c.y - h * .3); g.lineTo(c.x + w * .1, c.y + h * .7); g.lineTo(c.x - w / 2, c.y + h / 2); g.closePath(); g.fill(); }
    else { g.fillRect(c.x - w / 2, c.y - h / 2, w, h); g.fillStyle = "#14100a"; g.beginPath(); g.arc(c.x + w * .2, c.y, 1.4, 0, 7); g.fill(); }
  }
}
function liveDoorAt(sx, sy) {
  const sc = LIVEV.scene; if (!sc || !sc.doors) return null;
  let best = null, bd = livePhone() ? 24 : 16;
  for (const o of sc.doors) { const c = liveDoorPx(o), dist = Math.hypot(c.x - sx, c.y - sy); if (dist < bd) { bd = dist; best = o; } }
  return best;
}
/* a tap (no drag) in Move mode: a door's mark under it is pressed, unless a token's middle is nearer than the mark's */
function liveDoorTap(me) {
  const o = liveDoorAt(me.x, me.y); if (!o) return;
  const t = liveTokenAt(me.x, me.y);
  if (t) { const c = liveTokC(t), q = liveDoorPx(o); if (Math.hypot(c.x - me.x, c.y - me.y) < Math.hypot(q.x - me.x, q.y - me.y)) return; }
  liveDoorSend(o);
}
function liveDoorSend(o) {
  const sc = LIVEV.scene, now = Date.now(); if (!sc || !o || LIVE.role !== "player" || now - (LIVEV.doorAt || 0) < 1000) return;
  LIVEV.doorAt = now; liveSend("dm", { t: "door", map: sc.map.id, id: o.id, open: !o.open });
  liveHud(); setTimeout(liveHud, 1050);
}
/* the bar's buttons for this stage (called from liveHud in 03h) */
function liveMoreHud() {
  const sc = LIVEV.scene, dr = document.getElementById("liveDraw"), dp = document.getElementById("liveDrawPanel"), db = document.getElementById("liveDoor"); if (!dr || !dp || !db) return;
  const can = !!(sc && sc.draw === true && LIVE.role === "player");
  if (!can && LIVEV.mode === "draw") LIVEV.mode = "move";
  if (LIVEV.mode !== "draw") LIVEV.stroke = null;
  dr.hidden = !can; dr.setAttribute("aria-pressed", String(LIVEV.mode === "draw")); dr.classList.toggle("primary", LIVEV.mode === "draw");
  dp.hidden = LIVEV.mode !== "draw"; liveSwatchUi(dp, LIVEV.drawC);
  if (LIVEV.mode === "draw") { const h = document.getElementById("liveHint"); if (h) h.textContent = "Drag on the map to draw. Everyone sees it on the squares they can see. It fades after 30 seconds."; }
  const o = sc && sc.doors && LIVE.role === "player" ? sc.doors[0] : null;
  db.hidden = !o; if (o) { db.textContent = o.open ? "🚪 Close door" : "🚪 Open door"; db.disabled = Date.now() - (LIVEV.doorAt || 0) < 1000; }
}
/* the DM's page said no (one answer for every reason) */
function liveMoreRefused(what, n) {
  /* only the stroke that was refused goes (by the id this page gave it); one that was never answered goes by itself */
  if (what === "draw") { n = liveStrokeN(n); if (n) LIVEV.marks = LIVEV.marks.filter(s => !(s.own && s.n === n)); liveRedraw(); if (typeof toast === "function") toast("That drawing wasn't allowed."); return; }
  LIVEV.doorAt = 0; liveHud(); if (typeof toast === "function") toast("You can't open or close that door right now.");
}
$("#liveDraw").addEventListener("click", () => { if (!LIVEV.scene || LIVEV.scene.draw !== true) return; LIVEV.mode = "draw"; LIVEV.drag = null; LIVEV.areaDraft = null; liveRulerEnd(); liveHud(); liveRedraw(); });
$("#liveDrawPanel").addEventListener("click", e => { const b = e.target.closest("[data-live-draw-c]"); if (!b) return; const c = +b.dataset.liveDrawC; if (Number.isInteger(c) && c >= 0 && c < LIVE_DRAW_COLORS.length) LIVEV.drawC = c; liveSwatchUi($("#liveDrawPanel"), LIVEV.drawC); });
$("#liveDoor").addEventListener("click", () => { const sc = LIVEV.scene; if (sc && sc.doors) liveDoorSend(sc.doors[0]); });

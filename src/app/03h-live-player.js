/* The Live table, the player's side (2026-12-09, docs/superpowers/specs/2026-12-08-live-table-design.md).
   #live shows the DM's map full screen: the map picture, the DM's fog as black, tokens (drawn with tokenDraw), names as canvas text only.
   Messages in: scene (with the spell areas), map + its picture, patch + its picture (stage 5A), token pictures, ping, nope, rulers (others' shared rulers), bubble (dice).
   Messages out: move (squares), ping (fractions 0-1), hello, ruler (squares, only with Share on and while held), area, areaDel, roll.
   Stage 5B: look in (the DM's Bring everyone here: the view centres on a square this page can already see), endTurn out.
   Nothing here puts text from the table into HTML. Check: npm run test:live. */
const LIVEV = { scene: null, mapImg: null, mapImgId: null, mapNext: null, mapRev: null, mapPx: 0, mapN: 0, mapVer: 0, patches: new Map(), picQ: Promise.resolve(), picWait: 0, picAsked: 0, pics: new Map(), zoom: 1, panX: 0, panY: 0, fitted: "", drag: null, mode: "move", showNames: false, hover: null, pointers: new Map(), pending: null, pings: [], had: false, raf: 0, hold: 0, pinch: null,
  ruler: null, rulers: new Map(), share: false, rulerOut: { last: 0, timer: 0, keep: 0, sent: false },
  area: { shape: "sphere", size: 20, width: 5 }, areaDraft: null, areaAt: 0,
  statusOpen: false, statusId: null, markHint: null, markHintT: 0,
  marks: [], stroke: null, drawC: 0, /* stage 5C: drawings on the table (others' and this player's own), the one being drawn, the colour picked */
  bubbles: [], dice: { open: false, die: 20, n: 1, mod: 0, mode: "normal", who: null }, diceWhoHtml: "" };
const LIVE_PIC_MAXN = 80;
const liveVisible = () => !!document.querySelector("#view-live.active");
const livePhone = () => window.matchMedia("(max-width:760px)").matches;
function liveGeom() {
  const sc = LIVEV.scene; if (!sc) return null;
  const m = sc.map, ppg = m.ppg || 1; return { W: m.W, H: m.H, ppg, pw: m.W * ppg, ph: m.H * ppg };
}
function liveCv() { return document.getElementById("liveCanvas"); }
/* the canvas follows its box; the picture is fitted into it the first time a map shows (and when the box was empty before) */
function liveSize() {
  const cv = liveCv(), st = document.getElementById("liveStage"); if (!cv || !st) return false;
  const r = st.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const gm = liveGeom();
  if (gm && r.width > 10 && LIVEV.fitted !== gm.W + "x" + gm.H + ":" + (LIVEV.scene.map.id)) {
    LIVEV.fitted = gm.W + "x" + gm.H + ":" + LIVEV.scene.map.id;
    LIVEV.zoom = Math.min(r.width / gm.pw, r.height / gm.ph); LIVEV.panX = (r.width - gm.pw * LIVEV.zoom) / 2; LIVEV.panY = (r.height - gm.ph * LIVEV.zoom) / 2;
  }
  return true;
}
function liveClamp() {
  const gm = liveGeom(), st = document.getElementById("liveStage"); if (!gm || !st) return;
  const r = st.getBoundingClientRect(), fit = Math.min(r.width / gm.pw, r.height / gm.ph);
  LIVEV.zoom = Math.max(fit * .6, Math.min(LIVEV.zoom, fit * 8, 6));
  const w = gm.pw * LIVEV.zoom, h = gm.ph * LIVEV.zoom, keep = 80;
  LIVEV.panX = Math.min(r.width - keep, Math.max(keep - w, LIVEV.panX)); LIVEV.panY = Math.min(r.height - keep, Math.max(keep - h, LIVEV.panY));
}
/* ---- the zoom buttons (2026-12-22): −, + and Fit on the map, with the zoom read against the whole-map fit (100%).
   This screen only: the view is the player's own, and nothing about it is sent to anyone. ---- */
/* The buttons step through ZOOM_STOPS (03-dungeon-map.js), the same list as the DM's map, from the whole map (100%) up to
   liveClamp's top: 8 times the fit, 6 screen pixels a map pixel at most. A pinch or the wheel still goes down to 60%. */
const LIVE_ZOOM_LO = 1;
function liveFitZoom() {
  const gm = liveGeom(), st = document.getElementById("liveStage"); if (!gm || !st) return 0;
  const r = st.getBoundingClientRect(); return r.width > 10 && r.height > 10 ? Math.min(r.width / gm.pw, r.height / gm.ph) : 0;
}
function liveZoomUi() {
  const box = document.getElementById("liveZoom"); if (!box) return;
  const fit = liveFitZoom(), cover = document.getElementById("livePaused"), off = !LIVEV.scene || !fit || !!(cover && !cover.hidden);
  if (box.hidden !== off) box.hidden = off; if (off) return;
  const rel = LIVEV.zoom / fit, hi = Math.min(8, 6 / fit), v = document.getElementById("liveZoomVal"), txt = Math.round(rel * 100) + "%";
  if (v.textContent !== txt) v.textContent = txt;
  const o = document.getElementById("liveZoomOut"), i = document.getElementById("liveZoomIn"), atLo = rel <= LIVE_ZOOM_LO + 1e-6, atHi = rel >= hi - 1e-6, had = document.activeElement;
  if (o.disabled !== atLo) { o.disabled = atLo; if (atLo && had === o) i.focus({ preventScroll: true }); }
  if (i.disabled !== atHi) { i.disabled = atHi; if (atHi && had === i) o.focus({ preventScroll: true }); }
}
/* − and +: a step, about the middle of the view */
function liveZoomStep(dir) {
  const fit = liveFitZoom(), st = document.getElementById("liveStage"); if (!fit || !LIVEV.scene) return;
  const rel = LIVEV.zoom / fit, hi = Math.min(8, 6 / fit), stops = ZOOM_STOPS.filter(s => s < hi - 1e-6).concat(hi);
  const to = dir > 0 ? stops.find(s => s > rel + 1e-6) || hi : [...stops].reverse().find(s => s < rel - 1e-6) || LIVE_ZOOM_LO;
  const r = st.getBoundingClientRect(), sx = r.width / 2, sy = r.height / 2, before = liveToWorld(sx, sy);
  LIVEV.zoom = to * fit; liveClamp(); LIVEV.panX = sx - before.x * LIVEV.zoom; LIVEV.panY = sy - before.y * LIVEV.zoom; liveRedraw();
}
/* Fit: the view a map opens with, the whole map in the middle */
function liveZoomFit() {
  const fit = liveFitZoom(), gm = liveGeom(), st = document.getElementById("liveStage"); if (!fit || !gm) return;
  const r = st.getBoundingClientRect(); LIVEV.zoom = fit; LIVEV.panX = (r.width - gm.pw * fit) / 2; LIVEV.panY = (r.height - gm.ph * fit) / 2; liveRedraw();
}
/* screen (CSS px inside the stage) <-> map picture pixels */
const liveToWorld = (sx, sy) => ({ x: (sx - LIVEV.panX) / LIVEV.zoom, y: (sy - LIVEV.panY) / LIVEV.zoom });
/* a token's radius on screen: its size on the map, but at least 22 px on phones (11 on laptops) so it can be tapped, except
   that the minimum never takes more than 45% of the way to another token's centre, so tokens side by side stay apart */
function liveTokR(t) {
  const gm = liveGeom(), r = (t.size || 1) * gm.ppg * LIVEV.zoom * .42;
  let min = livePhone() ? 22 : 11;
  if (r >= min) return r;
  const c = liveTokC(t);
  for (const o of LIVEV.scene.tokens) {
    if (o.id === t.id) continue;
    const oc = liveTokC(o); min = Math.min(min, Math.hypot(oc.x - c.x, oc.y - c.y) * .45);
  }
  return Math.max(r, min);
}
function liveTokC(t) {
  const gm = liveGeom(), s = t.size || 1; let x = t.x, y = t.y;
  if (LIVEV.pending && LIVEV.pending.id === t.id) { x = LIVEV.pending.x; y = LIVEV.pending.y; }
  if (LIVEV.drag && LIVEV.drag.id === t.id) { x = LIVEV.drag.x; y = LIVEV.drag.y; }
  return { x: (x + s / 2) * gm.ppg * LIVEV.zoom + LIVEV.panX, y: (y + s / 2) * gm.ppg * LIVEV.zoom + LIVEV.panY };
}
/* page position (CSS px) and radius of a token, and of a square's centre: for the checks */
function liveTokenPx(id) {
  const t = LIVEV.scene && LIVEV.scene.tokens.find(t => t.id === id); if (!t) return null;
  const c = liveTokC(t), r = document.getElementById("liveCanvas").getBoundingClientRect(); return { x: r.left + c.x, y: r.top + c.y, r: liveTokR(t) };
}
function liveCellPx(x, y) {
  const gm = liveGeom(), r = document.getElementById("liveCanvas").getBoundingClientRect();
  return { x: r.left + (x + .5) * gm.ppg * LIVEV.zoom + LIVEV.panX, y: r.top + (y + .5) * gm.ppg * LIVEV.zoom + LIVEV.panY };
}
function liveTokenAt(sx, sy) {
  const sc = LIVEV.scene; if (!sc) return null;
  let best = null, bd = 1e9;
  for (const t of sc.tokens) { const c = liveTokC(t), d = Math.hypot(c.x - sx, c.y - sy); if (d <= liveTokR(t) + (livePhone() ? 4 : 2) && d < bd) { best = t; bd = d; } }
  return best;
}
function liveDraw() {
  const cv = liveCv(); if (!cv || !liveVisible() || !liveSize()) return;
  liveZoomUi();
  const g = cv.getContext("2d"), dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width), sc = LIVEV.scene, gm = liveGeom();
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#07080d"; g.fillRect(0, 0, cv.width, cv.height);
  if (!sc || !gm) return;
  liveClamp();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.save(); g.translate(LIVEV.panX, LIVEV.panY); g.scale(LIVEV.zoom, LIVEV.zoom);
  if (LIVEV.mapImg && LIVEV.mapImgId === sc.map.id) g.drawImage(LIVEV.mapImg, 0, 0, gm.pw, gm.ph);
  else { g.fillStyle = "#1c1b19"; g.fillRect(0, 0, gm.pw, gm.ph); }
  liveMarksPaint(g, gm); /* stage 5C: drawings go under the fog, so none shows on a covered square */
  /* the DM's fog: black, a run of squares at a time */
  let fog = null; try { fog = fogDecode(sc.fog, gm.W * gm.H); } catch { fog = null; }
  g.fillStyle = "#000";
  if (!fog) g.fillRect(0, 0, gm.pw, gm.ph);
  else for (let y = 0; y < gm.H; y++) { let x = 0; while (x < gm.W) { if (fog[y * gm.W + x] === 1) { x++; continue; } let e = x; while (e < gm.W && fog[y * gm.W + e] !== 1) e++; g.fillRect(x * gm.ppg - .5, y * gm.ppg - .5, (e - x) * gm.ppg + 1, gm.ppg + 1); x = e; } }
  /* lighting: squares in the picture that nobody sees right now are greyed (or black when the DM turned seen-before off) */
  if (fog && typeof sc.lit === "string") {
    let lit = null; try { lit = fogDecode(sc.lit, gm.W * gm.H); } catch { lit = null; }
    /* dim light (2026-12-23): a shade over the squares seen now that are only dimly lit */
    const dim = lit ? liveDimMask(sc, fog, lit, gm.W * gm.H) : null;
    /* each shade is one path filled once: the rows overlap a little to hide seams, and filled one by one the overlap was
       painted twice, a darker line where rows meet */
    const shade = (is, style) => { g.beginPath(); let any = false;
      for (let y = 0; y < gm.H; y++) { let x = 0; while (x < gm.W) { if (!is(y * gm.W + x)) { x++; continue; } let e = x; while (e < gm.W && is(y * gm.W + e)) e++; g.rect(x * gm.ppg - .5, y * gm.ppg - .5, (e - x) * gm.ppg + 1, gm.ppg + 1); any = true; x = e; } }
      if (any) { g.fillStyle = style; g.fill(); } };
    if (dim) shade(i => dim[i] === 1, LIVE_DIM_SHADE);
    if (lit) shade(i => fog[i] === 1 && lit[i] !== 1, sc.seen === false ? "#000" : "rgba(5,6,12,.62)");
  }
  /* spell areas: shaded squares and the outline, the owner's name at the origin (canvas text only); the one being aimed on top */
  const lw = 1 / LIVEV.zoom;
  for (const a of sc.areas || []) liveAreaPaint(g, a, gm.W, gm.H, gm.ppg, { color: a.mine ? "#f6bd62" : "#7dd3fc", lw, label: a.by });
  if (LIVEV.areaDraft) liveAreaPaint(g, LIVEV.areaDraft, gm.W, gm.H, gm.ppg, { color: "#f6bd62", lw, dashed: true });
  g.restore();
  /* tokens: the one being dragged last, so it sits on top */
  const list = sc.tokens.slice().sort((a, b) => (LIVEV.drag && LIVEV.drag.id === a.id ? 1 : 0) - (LIVEV.drag && LIVEV.drag.id === b.id ? 1 : 0));
  for (const t of list) {
    const c = liveTokC(t), r = liveTokR(t), img = t.pic ? LIVEV.pics.get(t.pic) || null : null;
    if (c.x < -r || c.y < -r || c.x > cv.width / dpr + r || c.y > cv.height / dpr + r) continue;
    if (t.mine || t.canMove) { g.beginPath(); g.arc(c.x, c.y, r + 4, 0, 7); g.lineWidth = 2.5; g.strokeStyle = t.mine ? "#f6bd62" : "#7dd3fc"; g.stroke(); }
    if (t.turn === true) { g.beginPath(); g.arc(c.x, c.y, r + 8, 0, 7); g.lineWidth = 3; g.strokeStyle = "#fbbf24"; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]); }
    tokenDraw(g, { ...t, marks: liveMarksShown(t) }, c.x, c.y, r, img, { player: true });
    if (t.facing) { const a = (t.facing - 90) * Math.PI / 180; g.beginPath(); g.arc(c.x + Math.cos(a) * (r + 3), c.y + Math.sin(a) * (r + 3), 3, 0, 7); g.fillStyle = "#f6bd62"; g.fill(); }
  }
  liveDoorsPaint(g); /* stage 5C: the doors this player can open or close */
  /* names: canvas text only. Each name goes below its token, else above, else a line further out; a name that would
     still run into another is left out (hover, or tap and hold, shows it). The hovered token's name is placed first. */
  g.font = "600 13px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
  const placed = [], hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const named = list.filter(t => LIVEV.showNames || LIVEV.hover === t.id).sort((a, b) => (b.id === LIVEV.hover) - (a.id === LIVEV.hover));
  for (const t of named) {
    const c = liveTokC(t), r = liveTokR(t), name = String(t.name).slice(0, 40), w = g.measureText(name).width + 4, h = 17;
    const ys = [c.y + r + 15, c.y - r - 6, c.y + r + 15 + h, c.y - r - 6 - h];
    let y = null;
    for (const cy of ys) { const b = { x: c.x - w / 2, y: cy - 13, w, h }; if (!placed.some(p => hit(p, b))) { y = cy; placed.push(b); break; } }
    if (y === null) { if (t.id !== LIVEV.hover) continue; y = ys[0]; }
    g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText(name, c.x, y); g.fillStyle = "#f3e3b8"; g.fillText(name, c.x, y);
    /* holding or hovering a token adds its markers' full names on a line under (or over) its name: canvas text only */
    const ml = t.id === LIVEV.hover ? liveMarksShown(t).join(", ") : "";
    if (ml) {
      g.font = "600 12px Georgia, serif"; const y2 = y < c.y ? y - 15 : y + 15, w2 = g.measureText(ml).width + 4;
      placed.push({ x: c.x - w2 / 2, y: y2 - 12, w: w2, h: 15 });
      g.strokeText(ml, c.x, y2); g.fillStyle = "#d8c8f5"; g.fillText(ml, c.x, y2); g.font = "600 13px Georgia, serif";
    }
  }
  /* the distance of a drag */
  const d = LIVEV.drag;
  if (d && d.moved) {
    const t = sc.tokens.find(t => t.id === d.id); if (t) {
      const a = liveTokC({ ...t, x: d.sx, y: d.sy, id: "_" }), b = liveTokC(t), lab = liveDragLabel(d, t), col = lab.over ? "#ef4444" : "#f6bd62";
      g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
      g.font = "700 15px Cinzel, Georgia, serif"; g.textAlign = "center"; const w = g.measureText(lab.text).width + 14, ly = b.y - liveTokR(t) - 14;
      g.fillStyle = "rgba(20,16,10,.9)"; g.fillRect(b.x - w / 2, ly - 16, w, 22); g.fillStyle = col; g.fillText(lab.text, b.x, ly);
    }
  }
  /* pings */
  const now = performance.now(); LIVEV.pings = LIVEV.pings.filter(p => now - p.at < 2200);
  for (const p of LIVEV.pings) {
    const k = (now - p.at) / 2200, x = p.x * gm.pw * LIVEV.zoom + LIVEV.panX, y = p.y * gm.ph * LIVEV.zoom + LIVEV.panY;
    g.globalAlpha = 1 - k; g.lineWidth = 3; g.strokeStyle = "#f6bd62"; g.beginPath(); g.arc(x, y, 8 + k * 38, 0, 7); g.stroke();
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = "#f6bd62"; g.fill();
    if (p.by) { g.font = "600 13px Georgia, serif"; g.textAlign = "center"; g.strokeStyle = "rgba(0,0,0,.85)"; g.lineWidth = 4; g.strokeText(p.by, x, y - 18); g.fillStyle = "#f3e3b8"; g.fillText(p.by, x, y - 18); }
    g.globalAlpha = 1;
  }
  /* stage 5B: the DM's "Bring everyone here" ring, 2.6 s */
  const lk = LIVEV.look;
  if (lk && now - lk.at < 2600) {
    const k = (now - lk.at) / 2600, x = (lk.x + .5) * gm.ppg * LIVEV.zoom + LIVEV.panX, y = (lk.y + .5) * gm.ppg * LIVEV.zoom + LIVEV.panY;
    g.globalAlpha = 1 - k * .8; g.lineWidth = 4; g.strokeStyle = "#f6bd62";
    for (const r of [26 + (k * 3 % 1) * 30, 14]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    g.font = "700 14px Cinzel, Georgia, serif"; g.textAlign = "center"; g.strokeStyle = "rgba(0,0,0,.85)"; g.lineWidth = 4; g.strokeText("The DM points here", x, y - 34); g.fillStyle = "#f3e3b8"; g.fillText("The DM points here", x, y - 34);
    g.globalAlpha = 1;
  } else if (lk) LIVEV.look = null;
  /* rulers: everyone else's shared ones, then the player's own on top */
  const sq = (x, y) => ({ x: (x + .5) * gm.ppg * LIVEV.zoom + LIVEV.panX, y: (y + .5) * gm.ppg * LIVEV.zoom + LIVEV.panY });
  for (const r of LIVEV.rulers.values()) liveRulerDraw(g, sq(r.x0, r.y0), sq(r.x1, r.y1), liveRulerLabel(r), "#7dd3fc");
  if (LIVEV.ruler) liveRulerDraw(g, sq(LIVEV.ruler.x0, LIVEV.ruler.y0), sq(LIVEV.ruler.x1, LIVEV.ruler.y1), liveRulerLabel(LIVEV.ruler), "#f6bd62");
  /* dice bubbles over their tokens, on top of everything (canvas text only) */
  const bt = Date.now(); LIVEV.bubbles = LIVEV.bubbles.filter(b => bt - b.at < LIVE_BUBBLE_MS);
  for (const t of sc.tokens) {
    const texts = LIVEV.bubbles.filter(b => b.id === t.id).map(b => b.text); if (!texts.length) continue;
    const c = liveTokC(t); liveBubbleDraw(g, c.x, c.y, liveTokR(t), texts);
  }
  if ((LIVEV.pings.length || LIVEV.look) && !LIVEV.raf) LIVEV.raf = requestAnimationFrame(() => { LIVEV.raf = 0; liveDraw(); });
}
/* ---- measuring (stage 2): a ruler from square centre to square centre, 5 ft a square (liveFeetSq) ---- */
/* "25 ft", or "25 ft · Pia" for someone else's; the name is canvas text only */
function liveRulerLabel(r) { return liveFeetSq(r.x0, r.y0, r.x1, r.y1) + " ft" + (r && r.by ? " · " + String(r.by).slice(0, 40) : ""); }
/* a dashed line between two points on a 2D canvas, with its label in a dark box at the far end (both sides use it) */
function liveRulerDraw(g, a, b, label, color, sc = 1) {
  g.save(); g.setLineDash([6 * sc, 5 * sc]); g.lineWidth = 2.5 * sc; g.strokeStyle = "rgba(0,0,0,.7)"; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  g.lineWidth = 2 * sc; g.strokeStyle = color; g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(a.x, a.y, 3.5 * sc, 0, 7); g.arc(b.x, b.y, 3.5 * sc, 0, 7); g.fillStyle = color; g.fill();
  g.font = `700 ${14 * sc}px Cinzel, Georgia, serif`; g.textAlign = "center"; g.textBaseline = "alphabetic";
  const w = g.measureText(label).width + 14 * sc, ly = b.y - 14 * sc;
  g.fillStyle = "rgba(20,16,10,.9)"; g.fillRect(b.x - w / 2, ly - 16 * sc, w, 22 * sc); g.fillStyle = color; g.fillText(label, b.x, ly);
  g.restore();
}
/* sending a held ruler: at most one message every 100 ms; send() runs with whatever the ruler is when its turn comes.
   While it stays shared (st.sent), it is sent again every 2 s, so a ruler held still doesn't hit the others' 5 s expiry */
function liveRulerOut(st, send) {
  clearTimeout(st.timer); st.timer = 0;
  const go = () => { st.timer = 0; st.last = Date.now(); clearTimeout(st.keep); st.keep = 0; send(); if (st.sent) st.keep = setTimeout(() => liveRulerOut(st, send), 2000); };
  const wait = st.last + 100 - Date.now();
  if (wait <= 0) go(); else st.timer = setTimeout(go, wait);
}
/* the player's own ruler: shared while held when Share is on */
function liveRulerPush() {
  liveRulerOut(LIVEV.rulerOut, () => {
    const r = LIVEV.ruler, sc = LIVEV.scene;
    if (r && LIVEV.share && sc) { liveSend("dm", { t: "ruler", map: sc.map.id, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }); LIVEV.rulerOut.sent = true; }
    else if (LIVEV.rulerOut.sent) { liveSend("dm", { t: "ruler", off: true }); LIVEV.rulerOut.sent = false; }
  });
}
/* let go of the player's own ruler (release, cancel, a pinch, a new map, leaving): the others are told at once */
function liveRulerEnd() {
  const o = LIVEV.rulerOut; clearTimeout(o.timer); clearTimeout(o.keep); o.timer = 0; o.keep = 0;
  if (o.sent) { liveSend("dm", { t: "ruler", off: true }); o.sent = false; }
  if (LIVEV.ruler) { LIVEV.ruler = null; const ft = document.getElementById("liveDist"); if (ft) ft.hidden = true; }
}
/* everyone else's rulers, and their 5 s expiry timers */
function liveRulersClear() { for (const r of LIVEV.rulers.values()) clearTimeout(r.timer); LIVEV.rulers.clear(); }
/* a drag's label (5 ft a square; a diagonal counts 5 ft too), from the token's move allowance (the DM's page sends it on heroes this player can move): "15 ft"; in a fight
   "15 ft · 25 / 30 ft this turn"; past the allowance "35 ft · over your 30 ft speed" (" this turn" in a fight), drawn red */
function liveDragLabel(d, t) {
  const ft = liveFeetSq(d.sx, d.sy, d.x, d.y), m = t && t.move;
  if (!m || !Number.isFinite(m.speed)) return { text: ft + " ft", over: false };
  const used = Number.isFinite(m.used) ? m.used : 0, lim = m.speed * (1 + (Number.isFinite(m.dash) ? m.dash : 0));
  if (m.fight) {
    const tot = used + ft;
    return tot > lim ? { text: `${ft} ft · over your ${lim} ft speed this turn`, over: true } : { text: `${ft} ft · ${tot} / ${lim} ft this turn`, over: false };
  }
  return ft > m.speed ? { text: `${ft} ft · over your ${m.speed} ft speed`, over: true } : { text: ft + " ft", over: false };
}
/* the hero the Dash button is for: the player's own hero in a fight first, else a granted one */
function liveDashToken() {
  const ts = ((LIVEV.scene && LIVEV.scene.tokens) || []).filter(t => t.canMove && t.move && t.move.fight);
  return ts.find(t => t.mine) || ts[0] || null;
}
function liveRedraw() { if (liveVisible()) liveDraw(); }

/* ---- dice on the table (stage 2, task 11): bubbles over tokens, and the 🎲 panel ---- */
/* a token's dice bubbles on a 2D canvas (both sides and the TV): rounded boxes stacked above the token, the newest nearest,
   at most 2. Canvas text only; sc scales them (1 = screen pixels) */
function liveBubbleDraw(g, cx, cy, r, texts, sc = 1) {
  const list = (texts || []).slice(-2).map(t => String(t).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 80)).filter(Boolean);
  if (!list.length) return;
  g.save(); g.font = `600 ${13 * sc}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.setLineDash([]);
  const h = 22 * sc, gap = 4 * sc;
  let bottom = cy - r - 7 * sc;
  for (let i = list.length - 1; i >= 0; i--) {
    const text = list[i], w = g.measureText(text).width + 16 * sc, x = cx - w / 2, y = bottom - h;
    g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, 6 * sc); else g.rect(x, y, w, h);
    if (i === list.length - 1) { g.moveTo(cx - 5 * sc, bottom); g.lineTo(cx, bottom + 5 * sc); g.lineTo(cx + 5 * sc, bottom); }
    g.fillStyle = "#f6ecd2"; g.fill(); g.lineWidth = 1.5 * sc; g.strokeStyle = "#c9a24b"; g.stroke();
    g.fillStyle = "#2a1d0e"; g.fillText(text, cx, y + h / 2 + .5 * sc);
    bottom = y - gap;
  }
  g.restore();
}
/* the player's page passes a shared roll on to the table (portal.js shareRoll calls this); the DM's page checks it */
function liveRollOut(cid, text) {
  if (LIVE.role !== "player" || LIVE.peers.get("dm")?.state !== "open" || typeof cid !== "string" || !cid || typeof text !== "string") return;
  liveSend("dm", { t: "roll", cid: cid.slice(0, 64), text: text.slice(0, 80) });
}
const LIVE_DICE = [4, 6, 8, 10, 12, 20, 100], LIVE_DICE_MODES = ["normal", "adv", "dis"];
/* the panel's settings, made sound: a known die, 1 to 10 of them, a modifier of -20 to +20 */
function liveDiceFix(st) {
  st.die = Number(st.die); if (!LIVE_DICE.includes(st.die)) st.die = 20;
  const int = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  st.n = int(st.n, 1, 10, 1); st.mod = int(st.mod, -20, 20, 0);
  if (!LIVE_DICE_MODES.includes(st.mode)) st.mode = "normal";
  return st;
}
function liveDiceExpr(st) { return st.n + "d" + st.die + (st.mod ? (st.mod > 0 ? "+" : "") + st.mod : ""); }
/* the hero the roll is for: the one picked in the panel, else the player's first hero on the table */
function liveDiceTok() { const toks = liveStatusToks(); return toks.find(t => t.id === LIVEV.dice.who) || toks[0] || null; }
function liveDiceUi() {
  const b = document.getElementById("liveDice"), p = document.getElementById("liveDicePanel"), toks = liveStatusToks(), st = liveDiceFix(LIVEV.dice);
  if (!toks.length) st.open = false;
  if (b) { b.disabled = !toks.length; b.setAttribute("aria-pressed", String(st.open)); b.classList.toggle("primary", st.open); }
  if (!p) return;
  p.hidden = !st.open; if (p.hidden) return;
  const t = liveDiceTok(); st.who = t.id;
  for (const x of p.querySelectorAll("[data-live-die]")) { const on = Number(x.dataset.liveDie) === st.die; x.setAttribute("aria-pressed", String(on)); x.classList.toggle("primary", on); }
  for (const x of p.querySelectorAll("[data-live-dmode]")) { const on = x.dataset.liveDmode === st.mode; x.setAttribute("aria-pressed", String(on)); x.classList.toggle("primary", on); }
  p.querySelector("[data-live-dmoderow]").hidden = st.die !== 20;
  p.querySelector("[data-live-dcount]").value = String(st.n); p.querySelector("[data-live-dmod]").value = String(st.mod);
  document.getElementById("liveDiceExpr").textContent = liveDiceExpr(st) + (st.die === 20 && st.mode !== "normal" ? (st.mode === "adv" ? " with advantage" : " with disadvantage") : "");
  /* the hero buttons, only for a player with more than one hero on the table (named from their own sheets) */
  const who = document.getElementById("liveDiceWho"), nameOf = x => { const pc = liveStatusPC(x); return pc && pc.name ? String(pc.name) : "Your hero"; };
  const html = toks.length > 1 ? toks.map(x => `<button class="btn${x.id === t.id ? " primary" : ""}" type="button" data-live-dice-who="${esc(x.id)}" aria-pressed="${x.id === t.id}">${esc(nameOf(x))}</button>`).join("") : "";
  who.hidden = !html; if (html !== LIVEV.diceWhoHtml) { LIVEV.diceWhoHtml = html; who.innerHTML = html; }
}
/* Roll: rollDice for each die, twice for advantage or disadvantage on a d20; logged on the hero's own sheet and always shared
   (a roll at the table is public), so the DM, the activity feed and the bubble all get it */
function liveDiceRoll() {
  if (LIVE.role !== "player") return;
  const st = liveDiceFix(LIVEV.dice), t = liveDiceTok(), c = liveStatusPC(t);
  if (!t) return;
  if (!c) { toast("Your character isn't loaded on this screen yet."); return; }
  const expr = liveDiceExpr(st), mode = st.die === 20 ? st.mode : "normal", sum = a => a.reduce((s, v) => s + v, 0);
  const once = () => Array.from({ length: st.n }, () => rollDice("1d" + st.die).total);
  const a = once(), b = mode === "normal" ? null : once();
  const keep = !b ? a : mode === "adv" ? (sum(b) > sum(a) ? b : a) : (sum(b) < sum(a) ? b : a);
  const e = { label: "Table: " + expr, total: sum(keep) + st.mod, mode };
  if (st.die === 20) { e.d = b ? [...a, ...b] : a; if (st.mod) e.bonus = st.mod; if (st.n === 1 && keep[0] === 20) e.nat20 = true; }
  else e.note = "d" + st.die + ": " + a.join(" + ");
  rollLog(c, e, { share: true });
  toast(e.label + ": " + e.total);
}

/* ---- condition markers (stage 2, task 10): the badges a token shows, and the Status panel for the player's own hero ---- */
/* a token's marker names as drawn: what the DM sent, or, just after the player changed their own hero, that change at once
   (until the next scene or 15 s) */
function liveMarksShown(t) {
  if (!t) return [];
  const h = LIVEV.markHint;
  if (h && h.id === t.id && Date.now() - h.at < 15000) return h.marks.slice();
  return Array.isArray(t.marks) ? t.marks.slice() : [];
}
/* the player's own heroes on the table (the DM sends cid only on those) */
function liveStatusToks() { return ((LIVEV.scene && LIVEV.scene.tokens) || []).filter(t => t.mine && typeof t.cid === "string" && t.cid); }
/* the player's own character for a token: the open sheet if it's that one, else the roster's */
function liveStatusPC(t) { return !t ? null : currentPC && currentPC.id === t.cid ? currentPC : PCS.roster.find(c => c.id === t.cid) || null; }
/* the Status button and panel: the player's heroes (named from their own sheets) and the 14 conditions as toggles */
function liveStatusUi() {
  const b = document.getElementById("liveStatusBtn"), p = document.getElementById("liveStatusPanel"), toks = liveStatusToks();
  if (!toks.length) LIVEV.statusOpen = false;
  if (b) { b.hidden = !toks.length; b.setAttribute("aria-pressed", String(LIVEV.statusOpen)); b.classList.toggle("primary", LIVEV.statusOpen); }
  if (!p) return;
  p.hidden = !LIVEV.statusOpen;
  if (p.hidden) { p.replaceChildren(); LIVEV.statusHtml = ""; return; }
  const t = toks.find(x => x.id === LIVEV.statusId) || toks[0]; LIVEV.statusId = t.id;
  const on = liveMarksShown(t), nameOf = x => { const pc = liveStatusPC(x); return pc && pc.name ? String(pc.name) : "Your hero"; };
  const html = `<div class="live-status-who" role="group" aria-label="Hero">${toks.map(x => `<button class="btn${x.id === t.id ? " primary" : ""}" type="button" data-live-status-tok="${esc(x.id)}" aria-pressed="${x.id === t.id}">${esc(nameOf(x))}</button>`).join("")}</div>`
    + `<div class="live-cond-grid" role="group" aria-label="Conditions">${CONDS.map(([k, l, d]) => { const pr = on.includes(liveMarkName(k)); return `<button class="btn${pr ? " primary" : ""}" type="button" data-live-cond="${esc(k)}" aria-pressed="${pr}" title="${esc(d)}">${esc(l)}</button>`; }).join("")}</div>`;
  if (html !== LIVEV.statusHtml || !p.firstChild) { LIVEV.statusHtml = html; p.innerHTML = html; } /* unchanged: kept, so focus stays put */
}
/* a toggle in the Status panel: the player's own sheet, saved the usual way (the DM's page picks it up through the character
   sync and sends new scenes); nothing about it goes over the table's channel */
function liveStatusToggle(k) {
  if (LIVE.role !== "player") return;
  const t = liveStatusToks().find(x => x.id === LIVEV.statusId), c = liveStatusPC(t);
  if (!t) return;
  if (!c) { toast("Your character isn't loaded on this screen yet."); return; }
  /* the new state comes from the player's own sheet; the marks shown (which a scene can overwrite before the sync) are display only */
  const name = liveMarkName(k), shown = liveMarksShown(t), on = !condOn(c, k);
  const r = liveCondWrite(c, k, on); if (r.msg) toast(r.msg); if (!r.ok) return;
  pcPersist();
  /* the marker at once, until the DM's next scene */
  let next = shown.filter(n => n !== name); if (on) next.push(name);
  if (!c.conc) next = next.filter(n => n !== "Concentrating");
  const rank = n => { const i = LIVE_MARK_ORDER.findIndex(k => liveMarkName(k) === n || (k === "exhaustion" && /^Exhaustion\b/.test(n))); return i < 0 ? 99 : i; };
  LIVEV.markHint = { id: t.id, marks: next.sort((a, b) => rank(a) - rank(b)).slice(0, 8), at: Date.now() };
  clearTimeout(LIVEV.markHintT); LIVEV.markHintT = setTimeout(() => { LIVEV.markHint = null; liveStatusUi(); liveRedraw(); }, 15000);
  liveStatusUi(); liveRedraw();
}

/* ---- spell areas (stage 2): the panel and the drawing, shared with the DM's page (03g) and the TV ---- */
const LIVE_AREA_NAMES = { sphere: "Sphere", cone: "Cone", line: "Line", cube: "Cube" };
/* a panel's settings, made sound: a known shape, a size of 5 ft steps up to the shape's limit, a width of 5 to 30 ft */
function liveAreaFix(st) {
  if (!LIVE_AREA_SHAPES.includes(st.shape)) st.shape = "sphere";
  const five = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round((Number(v) || lo) / 5) * 5));
  st.size = five(st.size, 5, LIVE_AREA_MAX[st.shape]); st.width = five(st.width, 5, 30);
  return st;
}
function liveAreaPanelShow(panel, st) {
  if (!panel) return;
  liveAreaFix(st);
  for (const b of panel.querySelectorAll("[data-live-shape]")) { const on = b.dataset.liveShape === st.shape; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("primary", on); }
  panel.querySelector("[data-live-size]").value = String(st.size); panel.querySelector("[data-live-width]").value = String(st.width);
  panel.querySelector("[data-live-widthrow]").hidden = st.shape !== "line";
}
/* the shape buttons, − and + (5 ft steps) and the number boxes of one panel, kept in st */
function liveAreaPanelWire(panel, st) {
  if (!panel) return;
  panel.addEventListener("click", e => {
    const sh = e.target.closest("[data-live-shape]"), stp = e.target.closest("[data-live-step]");
    if (sh) st.shape = sh.dataset.liveShape;
    else if (stp) st[stp.dataset.liveStep] = (Number(st[stp.dataset.liveStep]) || 0) + (Number(stp.dataset.by) || 0);
    else return;
    liveAreaPanelShow(panel, st);
  });
  panel.addEventListener("change", e => {
    if (e.target.matches("[data-live-size]")) st.size = e.target.value;
    else if (e.target.matches("[data-live-width]")) st.width = e.target.value;
    else return;
    liveAreaPanelShow(panel, st);
  });
}
/* the area message for these settings at an origin: width on lines only, and a sphere's dir is 0 */
function liveAreaOf(st, o) {
  const a = { shape: st.shape, x: o.x, y: o.y, dir: st.shape === "sphere" ? 0 : Math.round((o.dir || 0) * 1e4) / 1e4, size: st.size };
  if (st.shape === "line") a.width = st.width;
  return a;
}
/* aiming: the angle from the origin to the pointer (in squares), kept while the pointer is still on the origin */
function liveAreaAim(a, wx, wy) { const dx = wx - a.x, dy = wy - a.y; if (Math.hypot(dx, dy) > .3) a.dir = Math.atan2(dy, dx); }
/* the true outline, in a space where one square is sq */
function liveAreaPath(g, a, sq) {
  const s = a.size / 5 * sq, ox = a.x * sq, oy = a.y * sq, dir = a.dir || 0, co = Math.cos(dir), si = Math.sin(dir);
  g.beginPath();
  if (a.shape === "sphere") g.arc(ox, oy, s, 0, Math.PI * 2);
  else if (a.shape === "cube") g.rect(ox, oy, (co >= -1e-9 ? 1 : -1) * s, (si >= -1e-9 ? 1 : -1) * s);
  else if (a.shape === "cone") { const h = Math.atan(.5); g.moveTo(ox, oy); g.arc(ox, oy, s, dir - h, dir + h); g.closePath(); }
  else { const w = (a.width || 5) / 10 * sq, nx = -si * w, ny = co * w; g.moveTo(ox + nx, oy + ny); g.lineTo(ox + nx + co * s, oy + ny + si * s); g.lineTo(ox - nx + co * s, oy - ny + si * s); g.lineTo(ox - nx, oy - ny); g.closePath(); }
}
/* an area on a 2D canvas whose grid starts at 0,0 with squares of sq: its squares (liveAreaCells) shaded, the outline, a dot at the
   origin and the label above it. o: { color, lw (one screen pixel), dashed, label }. The label is canvas text only. */
function liveAreaPaint(g, a, W, H, sq, o = {}) {
  const lw = o.lw || 1, col = o.color || "#7dd3fc";
  g.save(); g.globalAlpha = .28; g.fillStyle = col;
  for (const i of liveAreaCells(a, W, H)) g.fillRect((i % W) * sq, Math.floor(i / W) * sq, sq, sq);
  g.globalAlpha = 1; liveAreaPath(g, a, sq);
  g.lineWidth = 3.5 * lw; g.strokeStyle = "rgba(0,0,0,.6)"; g.stroke();
  if (o.dashed) g.setLineDash([6 * lw, 4 * lw]);
  g.lineWidth = 2 * lw; g.strokeStyle = col; g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(a.x * sq, a.y * sq, 3 * lw, 0, 7); g.fillStyle = col; g.fill();
  const t = o.label ? String(o.label).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 40) : "";
  if (t) {
    g.font = `600 ${13 * lw}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "bottom";
    g.lineWidth = 4 * lw; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText(t, a.x * sq, a.y * sq - 6 * lw); g.fillStyle = "#f3e3b8"; g.fillText(t, a.x * sq, a.y * sq - 6 * lw);
  }
  g.restore();
}
/* "Your areas" under the panel: each with ✕ (areaDel). Only the shape and size go into the page, never names. */
function liveAreaMineUi() {
  const ul = document.getElementById("liveAreaMine"); if (!ul) return;
  const mine = ((LIVEV.scene && LIVEV.scene.areas) || []).filter(a => a.mine);
  ul.innerHTML = mine.length ? mine.map(a => `<li><span>${esc(LIVE_AREA_NAMES[a.shape] || "Area")} ${esc(String(a.size))} ft</span><button class="btn" type="button" data-live-area-del="${esc(String(a.id))}" aria-label="Remove this area">✕</button></li>`).join("") : '<li class="muted">None on the table.</li>';
}

/* ---- what the player's page shows around the map ---- */
/* the cover over the map: shown whenever the player isn't connected, so a stale map never looks live. Its text comes
   from LIVE.why (design, section 4); while the connection is unsteady only the top bar says "reconnecting…" */
const LIVE_WHY_TEXT = {
  joining: "Joining the table…", dropped: "The DM left, waiting…",
  off: "The DM's table has closed. You'll rejoin when the DM goes live again.",
  removed: "The DM removed you from this table.", replaced: "The table is open on your other screen.",
  /* stage 5B: a join that failed says why, as far as this page can tell */
  notin: "You're not in this campaign, so you can't join its table. Open the campaign you joined, or ask the DM for its code.",
  noanswer: "The DM's browser didn't answer. The DM's page may be closed, asleep or offline. Ask the DM to check it's still live, then press Try again.",
  nosite: "Couldn't reach the site. Check your internet and try again.",
  nortc: "This browser can't make the connection the table needs. A VPN, a privacy extension or a browser setting may be blocking it. Turn that off or try another browser, then press Try again."
};
/* "failed": the DM's browser answered, but the link between the two never opened. Whether the site has a relay changes the advice;
   only that yes or no is used here, never a server's address */
function liveFailText() {
  /* the site never said which servers it has: nothing is claimed about a relay */
  if (!LIVE.iceKnown) return "Couldn't connect to the DM's table. Your network or the DM's may be blocking the connection. Try Wi-Fi or another network, then press Try again.";
  return liveHasRelay(LIVE.ice)
    ? "Couldn't connect to the DM's table, even through the site's relay. Your network or the DM's is blocking the connection. Try Wi-Fi or another network, then press Try again."
    : "Couldn't connect to the DM's table. Your network or the DM's blocked a direct connection, and this site has no relay set up to get around that. Phone data and strict school or office networks often do this: try Wi-Fi or another network, then press Try again.";
}
/* a join that takes long says what it is waiting for */
function liveJoinText() {
  if (!LIVE.joining || Date.now() - (LIVE.joinAt || 0) < LIVE_SLOW_MS) return LIVE_WHY_TEXT.joining;
  return LIVE.joinStep === "link" ? "Still joining: connecting to the DM's browser. A slow or strict network can take a while…" : LIVE.joinStep === "answer" ? "Still joining: waiting for the DM's browser to answer…" : "Still joining…";
}
function liveOverlay() {
  const o = document.getElementById("livePaused"), tx = document.getElementById("livePausedText"), b = document.getElementById("liveRetry"); if (!o) return;
  const p = LIVE.peers.get("dm"), conn = !!(p && p.state === "open" && LIVE.role === "player");
  const rc = document.getElementById("liveConn"); if (rc) rc.hidden = !(conn && p.unsteady);
  const dark = conn && LIVEV.dark; /* the DM's Blackout */
  o.hidden = conn && !dark; liveZoomUi(); /* the zoom buttons go while the cover is up */
  if (conn && !dark) return;
  if (dark) { tx.textContent = "The DM has paused the table."; b.hidden = true; return; }
  const dm = !!(Portal.isDM && Portal.isDM()), why = dm ? null : LIVE.why || (LIVE.joining ? "joining" : null);
  const text = dm ? "This is the players' view." : why === "failed" ? liveFailText() : why === "joining" ? liveJoinText() : LIVE_WHY_TEXT[why] || (LIVEV.had ? "The DM's table is paused." : "The DM isn't live yet.");
  if (why === "dropped") { /* the last dots pulse (still with reduced motion) */
    const s = document.createElement("span"); s.className = "live-dots"; s.textContent = "…";
    tx.replaceChildren(text.slice(0, -1), s);
  } else tx.textContent = text;
  b.hidden = dm || why === "joining" || why === "removed" || why === "replaced" || why === "notin";
  o.dataset.why = dm ? "" : why || "";
}
function liveHud() {
  const sc = LIVEV.scene, nm = document.getElementById("liveName"); if (nm) nm.textContent = sc ? String(sc.map.name || "The table") + (sc.locked ? " · movement locked" : "") : "The table";
  const mv = document.getElementById("liveMove"), pg = document.getElementById("livePing"), nn = document.getElementById("liveNames");
  if (mv) { mv.setAttribute("aria-pressed", String(LIVEV.mode === "move")); mv.classList.toggle("primary", LIVEV.mode === "move"); }
  if (pg) { pg.setAttribute("aria-pressed", String(LIVEV.mode === "ping")); pg.classList.toggle("primary", LIVEV.mode === "ping"); }
  const ms = document.getElementById("liveMeasure"), sh = document.getElementById("liveRulerShareBox");
  if (ms) { ms.setAttribute("aria-pressed", String(LIVEV.mode === "measure")); ms.classList.toggle("primary", LIVEV.mode === "measure"); }
  if (sh) sh.hidden = LIVEV.mode !== "measure";
  const ar = document.getElementById("liveArea"), ap = document.getElementById("liveAreaPanel");
  if (ar) { ar.setAttribute("aria-pressed", String(LIVEV.mode === "area")); ar.classList.toggle("primary", LIVEV.mode === "area"); }
  if (ap) { ap.hidden = LIVEV.mode !== "area"; if (!ap.hidden) { liveAreaPanelShow(ap, LIVEV.area); liveAreaMineUi(); } }
  if (nn) { nn.setAttribute("aria-pressed", String(LIVEV.showNames)); nn.classList.toggle("primary", LIVEV.showNames); }
  const h = document.getElementById("liveHint"); if (h) h.textContent = LIVEV.mode === "ping" ? "Tap the map to point something out to everyone." : LIVEV.mode === "measure" ? "Drag from a token or square to measure. With Share on, the table sees it while you hold." : LIVEV.mode === "area" ? "Press where the spell starts, drag to aim, let go to place it." : "Drag a token you’re allowed to move. Drag the map to look around." + (sc && sc.enforce ? " The DM enforces speed." : "");
  liveMoreHud(); liveStatusUi(); liveDiceUi();
  const ds = document.getElementById("liveDash"), dt = liveDashToken();
  const et = document.getElementById("liveEndTurn"), myTurn = !!(sc && sc.endTurn === true && LIVE.role === "player");
  if (et) { et.hidden = !myTurn; et.disabled = myTurn && Date.now() < (LIVEV.endTurnAt || 0) + 1500; }
  if (ds) { ds.hidden = !dt; ds.disabled = !!(dt && dt.move.dash >= 2); ds.textContent = dt && dt.move.dash ? `Dash (${dt.move.dash})` : "Dash"; }
}
function liveViewRoute(v) {
  document.documentElement.classList.toggle("live-open", v === "live");
  if (v !== "live") return;
  liveBanner(false); liveHud(); liveOverlay();
  requestAnimationFrame(() => { LIVEV.fitted = ""; liveDraw(); const w = LIVEV.lookWait; if (w && Date.now() - w.at < 15000) liveLookApply(w); });
  if (Portal.isDM && Portal.isDM()) return;
  const p = LIVE.peers.get("dm");
  if (!(p && p.state === "open") && !LIVE.joining) { const j = liveJoin(); liveOverlay(); j.then(liveOverlay); }
}

/* the scene's dim mask as squares, or null when there is none or it isn't sound. Only a square that is drawn (fog) and seen
   now (lit) can be dim, whatever was sent: a bad or old field gives the picture without dim light, never more */
function liveDimMask(sc, fog, lit, n) {
  if (!sc || typeof sc.dim !== "string" || !fog || !lit) return null;
  let dim = null; try { dim = fogDecode(sc.dim, n); } catch { dim = null; } if (!dim) return null;
  for (let k = 0; k < n; k++) dim[k] = dim[k] === 1 && fog[k] === 1 && lit[k] === 1 ? 1 : 0;
  return dim;
}
/* ---- messages ---- */
/* every handler here is the player's: on the DM's page (or with no table) it does nothing */
liveOn("scene", m => {
  if (LIVE.role !== "player" || !m || !m.map || !Array.isArray(m.tokens) || typeof m.fog !== "string") return;
  /* areas: only sound ones are drawn (the same check as the DM's) */
  m.areas = Array.isArray(m.areas) ? m.areas.filter(a => a && typeof a.id === "string" && liveAreaOk({ shape: a.shape, x: a.x, y: a.y, dir: a.dir, size: a.size, ...(a.width !== undefined ? { width: a.width } : {}) }, m.map.W, m.map.H)).slice(0, 30) : [];
  /* lighting (stage 3): the squares seen now, as the same run-length text as the fog, and whether seen-before squares stay drawn */
  if (m.lit !== undefined && (typeof m.lit !== "string" || m.lit.length > 400000)) delete m.lit;
  /* dim light: the same text with the same cap, and only ever together with lit */
  if (m.dim !== undefined && (typeof m.dim !== "string" || m.dim.length > 400000 || typeof m.lit !== "string")) delete m.dim;
  m.seen = m.seen !== false;
  m.fight = liveFightClean(m.fight); m.handout = liveHandoutClean(m.handout);
  /* markers: names only, at most 8 of at most 24 characters; cid only as a short string */
  for (const t of m.tokens) {
    if (!t || typeof t !== "object") continue;
    t.marks = Array.isArray(t.marks) ? t.marks.filter(x => typeof x === "string").slice(0, 8).map(x => x.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 24)) : [];
    if (t.cid !== undefined && (typeof t.cid !== "string" || t.cid.length > 64)) delete t.cid;
    t.turn = t.turn === true;
  }
  /* End turn: a yes, and the value to send back with it (letters and digits only); one without the other is a no */
  m.turnKey = typeof m.turnKey === "string" && /^[a-z0-9]{6,32}$/.test(m.turnKey) ? m.turnKey : "";
  m.endTurn = m.endTurn === true && !!m.turnKey; if (!m.endTurn) m.turnKey = "";
  liveSceneMore(m); /* stage 5C: doors and the drawing switch, cleaned */
  const old = LIVEV.scene; LIVEV.scene = m; LIVEV.pending = null; LIVEV.had = true;
  LIVEV.markHint = null; clearTimeout(LIVEV.markHintT);
  if (!old || old.map.id !== m.map.id) { LIVEV.fitted = ""; if (LIVEV.mapImgId !== m.map.id) { LIVEV.mapImg = null; } liveRulersClear(); if (old) liveRulerEnd(); LIVEV.areaDraft = null; LIVEV.bubbles = []; LIVEV.marks = []; LIVEV.stroke = null; }
  liveAreaMineUi();
  if (LIVEV.drag && !m.tokens.some(t => t.id === LIVEV.drag.id)) LIVEV.drag = null;
  LIVEV.endTurnAt = 0;
  liveHud(); liveTurnsUi(); liveHandoutUi(); liveRedraw();
  /* a "look" that came just before the scene that shows its square */
  const lw = LIVEV.lookWait; if (lw) { if (Date.now() - lw.at < 15000) liveLookApply(lw); else LIVEV.lookWait = null; }
});
/* ---- stage 5B (2026-12-22): Bring everyone here ----
   { t:"look", map, x, y } from the DM: this map, whole numbers on the map, and a square this page's own scene already shows.
   Then the view centres there (the zoom is kept) and a ring marks the spot; the player can pan away at once. It moves only the
   camera. A look for a square not shown yet waits (15 s at most) for the scene that shows it, or for the table to be opened. */
function liveLookApply(m) {
  const sc = LIVEV.scene, gm = liveGeom();
  if (!sc || !gm || sc.map.id !== m.map) return false;
  if (m.x >= gm.W || m.y >= gm.H) { LIVEV.lookWait = null; return true; } /* off the map: dropped */
  let fog = null; try { fog = fogDecode(sc.fog, gm.W * gm.H); } catch { fog = null; }
  if (!fog || fog[m.y * gm.W + m.x] !== 1) return false;
  const st = document.getElementById("liveStage");
  if (!liveVisible() || !st || !liveSize()) return false; /* the table isn't on screen: applied when it opens */
  const r = st.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return false;
  LIVEV.lookWait = null;
  LIVEV.panX = r.width / 2 - (m.x + .5) * gm.ppg * LIVEV.zoom; LIVEV.panY = r.height / 2 - (m.y + .5) * gm.ppg * LIVEV.zoom; liveClamp();
  LIVEV.look = { x: m.x, y: m.y, at: performance.now() };
  liveRedraw();
  return true;
}
liveOn("look", (m, uid) => {
  if (LIVE.role !== "player" || uid !== "dm" || !m || typeof m.map !== "string" || !m.map || m.map.length > 400) return;
  if (!Number.isInteger(m.x) || !Number.isInteger(m.y) || m.x < 0 || m.y < 0 || m.x >= LIVE_PIC_SIDE || m.y >= LIVE_PIC_SIDE) return;
  const w = { map: m.map, x: m.x, y: m.y, at: Date.now() };
  LIVEV.lookWait = w; liveLookApply(w);
});
/* ---- the map picture and its patches (stage 5A, 2026-12-21) ----
   The first picture for a map comes whole ({ t:"map", id, px, rev } then the picture "map:<id>") and is kept on a canvas.
   After that the DM sends only newly revealed squares: { t:"patch", map, rev, n, x, y, w, h, px } then the picture
   "patch:<rev>:<n>", drawn onto that canvas at its squares. Pictures are handled one at a time in the order they arrive.
   A patch that doesn't fit (another map or picture, out of order, off the map, the wrong size) is dropped, and the DM is
   asked for a whole picture again. */
const LIVE_PATCH_OK = /^[a-z0-9]{1,16}$/, LIVE_PIC_SIDE = 4096;
/* at most this many pictures wait to be decoded (a whole picture is asked for again when a map picture or patch is turned
   away). The DM marks a token picture or handout as sent once, so the limit sits above the largest honest burst: a join sends
   the map, the handout and up to LIVE_PIC_MAXN token pictures while the map is still decoding. Only a flood is cut.
   No decoded picture is kept past its kind's size: maps and token pictures 4,096 px a side, handouts 4,000 (liveHandoutClean) */
const LIVE_PIC_QUEUE = LIVE_PIC_MAXN + 16, LIVE_HANDOUT_SIDE = 4000;
liveOn("map", m => {
  if (LIVE.role !== "player" || !m || typeof m.id !== "string" || m.id.length > 400) return;
  if (LIVEV.mapImgId !== m.id) LIVEV.mapImg = null;
  LIVEV.mapNext = { id: m.id, rev: typeof m.rev === "string" && LIVE_PATCH_OK.test(m.rev) ? m.rev : null, px: Number.isInteger(m.px) && m.px >= 1 && m.px <= 128 ? m.px : 0 };
});
liveOn("patch", m => {
  if (LIVE.role !== "player" || !m || typeof m.map !== "string" || m.map.length > 400 || typeof m.rev !== "string" || !LIVE_PATCH_OK.test(m.rev)) return;
  if (![m.n, m.x, m.y, m.w, m.h, m.px].every(Number.isInteger) || m.n < 1 || m.n > 1e6 || m.x < 0 || m.y < 0 || m.w < 1 || m.h < 1 || m.px < 1 || m.px > 128) return;
  if (m.x + m.w > LIVE_PIC_SIDE || m.y + m.h > LIVE_PIC_SIDE || m.w * m.px > LIVE_PIC_SIDE || m.h * m.px > LIVE_PIC_SIDE) return;
  while (LIVEV.patches.size >= 8) LIVEV.patches.delete(LIVEV.patches.keys().next().value);
  LIVEV.patches.set(m.rev + ":" + m.n, { map: m.map, rev: m.rev, n: m.n, x: m.x, y: m.y, w: m.w, h: m.h, px: m.px });
});
/* ask the DM for a whole picture again (the DM's page limits how often a hello counts) */
function livePicAsk() { const now = Date.now(); if (now - LIVEV.picAsked < 3000) return; LIVEV.picAsked = now; liveSend("dm", { t: "hello" }); }
/* draw one patch onto the map picture; false when it doesn't belong there */
function liveMapPatch(meta, bmp) {
  const cv = LIVEV.mapImg, px = meta.px;
  if (!cv || !cv.getContext || LIVEV.mapImgId !== meta.map || !LIVEV.mapRev || LIVEV.mapRev !== meta.rev || LIVEV.mapPx !== px || meta.n !== LIVEV.mapN + 1) return false;
  const W = cv.width / px, H = cv.height / px;
  if (!Number.isInteger(W) || !Number.isInteger(H) || meta.x + meta.w > W || meta.y + meta.h > H) return false;
  if (bmp.width !== meta.w * px || bmp.height !== meta.h * px) return false;
  cv.getContext("2d").drawImage(bmp, meta.x * px, meta.y * px);
  LIVEV.mapN = meta.n; LIVEV.mapVer++;
  return true;
}
async function livePicIn(id, blob, meta) {
  let bmp; try { bmp = await createImageBitmap(blob); } catch { if (id.startsWith("patch:")) livePicAsk(); return; }
  const shut = () => { try { bmp.close(); } catch { } };
  if (LIVE.role !== "player") { shut(); return; }
  const side = id.startsWith("handout:") ? LIVE_HANDOUT_SIDE : LIVE_PIC_SIDE;
  if (bmp.width < 1 || bmp.height < 1 || bmp.width > side || bmp.height > side) { shut(); if (id.startsWith("patch:")) livePicAsk(); return; }
  if (id.startsWith("handout:")) { LIVEV.handoutImg = bmp; LIVEV.handoutId = id.slice(8); liveHandoutUi(); if (location.hash !== "#live") toast("The DM sent a handout. Open the Live table to read it."); return; }
  if (id.startsWith("map:")) {
    /* kept on a canvas, so patches can be drawn onto it */
    const cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height; cv.getContext("2d").drawImage(bmp, 0, 0);
    LIVEV.mapImg = cv; LIVEV.mapImgId = id.slice(4); LIVEV.mapRev = meta ? meta.rev : null; LIVEV.mapPx = meta ? meta.px : 0; LIVEV.mapN = 0; LIVEV.mapVer++; shut();
  }
  else if (id.startsWith("patch:")) { const ok = !!meta && liveMapPatch(meta, bmp); shut(); if (!ok) { livePicAsk(); return; } }
  else { LIVEV.pics.set(id, bmp); while (LIVEV.pics.size > LIVE_PIC_MAXN) LIVEV.pics.delete(LIVEV.pics.keys().next().value); }
  liveRedraw();
}
liveOn("dark", m => { if (LIVE.role !== "player" || !m) return; LIVEV.dark = m.on === true; liveOverlay(); });
liveOn("blob", m => {
  if (LIVE.role !== "player" || !m || !m.blob) return;
  /* which header this picture belongs to is settled now, in arrival order; the decoding waits its turn */
  const id = String(m.id); let meta = null;
  if (id.startsWith("map:")) { const h = LIVEV.mapNext; meta = h && h.id === id.slice(4) ? h : null; }
  else if (id.startsWith("patch:")) { meta = LIVEV.patches.get(id.slice(6)) || null; LIVEV.patches.delete(id.slice(6)); }
  if (LIVEV.picWait >= LIVE_PIC_QUEUE) { if (id.startsWith("patch:") || id.startsWith("map:")) livePicAsk(); return; }
  LIVEV.picWait++;
  LIVEV.picQ = LIVEV.picQ.then(() => livePicIn(id, m.blob, meta)).catch(() => { }).then(() => { LIVEV.picWait--; });
});
liveOn("ping", m => {
  if (LIVE.role !== "player" || !m || typeof m.x !== "number" || typeof m.y !== "number" || !(m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1)) return;
  LIVEV.pings.push({ x: m.x, y: m.y, by: typeof m.by === "string" ? m.by.slice(0, 30) : "", at: performance.now() }); if (LIVEV.pings.length > 8) LIVEV.pings.shift();
  liveRedraw();
});
liveOn("nope", m => {
  if (LIVE.role !== "player") return;
  /* stage 5B: an End turn the DM's page refused (one answer for every reason) */
  if (m && m.what === "turn") { LIVEV.endTurnAt = 0; liveHud(); if (typeof toast === "function") toast("You can't end the turn right now."); return; }
  if (m && (m.what === "door" || m.what === "draw")) { liveMoreRefused(m.what, m.n); return; } /* stage 5C */
  LIVEV.pending = null; LIVEV.drag = null; liveRedraw();
  /* an area refused (its id is empty) soon after one was sent */
  const area = !!(m && m.id === "" && LIVEV.areaAt && Date.now() - LIVEV.areaAt < 5000); if (area) LIVEV.areaAt = 0;
  if (typeof toast === "function") toast(area ? "A spell area has to start next to a square you can see." : m && m.why === "locked" ? "The DM has locked movement." : m && m.why === "speed" ? "That's farther than your speed." : "You can't move there.");
});
liveOn("peer", () => {
  if (LIVE.role !== "player") return;
  if (window.Portal) Portal.liveRelay = true; /* the DM's browser passes the change counter on from here */
  liveOverlay(); liveRedraw();
  clearTimeout(LIVEV.hello); LIVEV.hello = setTimeout(() => { if (!LIVEV.scene && LIVE.peers.get("dm")) liveSend("dm", { t: "hello" }); }, 2500);
});
liveOn("leave", (m, uid) => {
  if (LIVE.role !== "player") return;
  if (uid === "dm") { liveRulersClear(); liveRulerEnd(); LIVEV.bubbles = []; }
  if (window.Portal && Portal.liveRelay) { Portal.liveRelay = false; if (Portal.pulseNow) Portal.pulseNow(); } /* back to asking for itself, straight away */
  /* an unplanned drop of a table we had joined: say so and rejoin by itself (never after Leave, a replacing join, replaced or removed) */
  if (uid === "dm" && !LIVE.quiet && !LIVE.joining && LIVE.auto && !LIVE_WHY_STOP.includes(LIVE.why)) { LIVE.why = "dropped"; liveRejoin(); }
  liveOverlay(); liveRedraw();
});
/* someone else's shared ruler, relayed by the DM: { key, by, x0, y0, x1, y1 } or { key, off: true }; gone 5 s after its last word */
liveOn("rulers", (m, uid) => {
  if (LIVE.role !== "player" || uid !== "dm" || !m || typeof m.key !== "string" || !m.key || m.key.length > 16) return;
  const old = LIVEV.rulers.get(m.key);
  if (m.off === true) { if (old) { clearTimeout(old.timer); LIVEV.rulers.delete(m.key); liveRedraw(); } return; }
  const sc = LIVEV.scene, v = [m.x0, m.y0, m.x1, m.y1];
  if (!sc || !v.every(Number.isInteger) || m.x0 < 0 || m.x1 < 0 || m.y0 < 0 || m.y1 < 0 || m.x0 >= sc.map.W || m.x1 >= sc.map.W || m.y0 >= sc.map.H || m.y1 >= sc.map.H) return;
  if (!old && LIVEV.rulers.size >= 30) return;
  if (old) clearTimeout(old.timer);
  const r = { x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, by: typeof m.by === "string" ? m.by.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 40) : "" };
  r.timer = setTimeout(() => { if (LIVEV.rulers.get(m.key) === r) { LIVEV.rulers.delete(m.key); liveRedraw(); } }, 5000);
  LIVEV.rulers.set(m.key, r); liveRedraw();
});
/* a dice bubble: { id, text } for a token in this player's scene; at most 2 a token, each for 4 s; canvas text only */
liveOn("bubble", (m, uid) => {
  if (LIVE.role !== "player" || uid !== "dm" || !m || typeof m.id !== "string" || m.id.length > 64 || typeof m.text !== "string") return;
  const sc = LIVEV.scene; if (!sc || !sc.tokens.some(t => t.id === m.id)) return;
  const text = m.text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 80); if (!text) return;
  const same = LIVEV.bubbles.filter(b => b.id === m.id);
  if (same.length >= 2) LIVEV.bubbles.splice(LIVEV.bubbles.indexOf(same[0]), 1);
  LIVEV.bubbles.push({ id: m.id, text, at: Date.now() }); if (LIVEV.bubbles.length > 40) LIVEV.bubbles.shift();
  setTimeout(liveRedraw, LIVE_BUBBLE_MS + 30);
  liveRedraw();
});
liveOn("unsteady", (m, uid) => { if (LIVE.role === "player" && uid === "dm") liveOverlay(); });
liveOn("steady", (m, uid) => { if (LIVE.role === "player" && uid === "dm") liveOverlay(); });
liveOn("pulse", (m, uid) => { if (uid === "dm" && LIVE.role === "player" && m && window.Portal && Portal.pulseFromLive) Portal.pulseFromLive(m.p); });

/* ---- touch, mouse and keys ---- */
function liveLocal(e) { const r = document.getElementById("liveStage").getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function liveCell(sx, sy, t) {
  const gm = liveGeom(), w = liveToWorld(sx, sy), s = t.size || 1;
  return { x: Math.round(w.x / gm.ppg - s / 2), y: Math.round(w.y / gm.ppg - s / 2) };
}
const liveCvEl = document.getElementById("liveCanvas");
liveCvEl.addEventListener("pointerdown", e => {
  if (!LIVEV.scene) return;
  const p = liveLocal(e); LIVEV.pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y, id: e.pointerId, at: Date.now(), touch: e.pointerType === "touch" });
  try { liveCvEl.setPointerCapture(e.pointerId); } catch { }
  if (LIVEV.pointers.size === 2) { /* a pinch: whatever one finger started is dropped */
    LIVEV.drag = null; LIVEV.areaDraft = null; LIVEV.stroke = null; liveRulerEnd(); clearTimeout(LIVEV.hold); const [a, b] = [...LIVEV.pointers.values()];
    LIVEV.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: LIVEV.zoom }; liveRedraw(); return;
  }
  if (LIVEV.pointers.size > 2) return;
  const t = liveTokenAt(p.x, p.y), me = LIVEV.pointers.get(e.pointerId);
  if (t && e.pointerType === "touch") { clearTimeout(LIVEV.hold); LIVEV.hold = setTimeout(() => { if (me.still !== false) { LIVEV.hover = t.id; liveRedraw(); } }, 450); }
  if (LIVEV.mode === "draw" && LIVEV.scene.draw === true) { liveStrokeDown(p); me.kind = "draw"; liveRedraw(); } /* stage 5C */
  else if (LIVEV.mode === "area") { /* the origin, snapped to a corner (or an edge's middle for cones and lines) */
    const gm = liveGeom(), w = liveToWorld(p.x, p.y), st = liveAreaFix(LIVEV.area), o = liveAreaSnap(st.shape, w.x / gm.ppg, w.y / gm.ppg);
    LIVEV.areaDraft = liveAreaOf(st, { x: Math.max(0, Math.min(gm.W, o.x)), y: Math.max(0, Math.min(gm.H, o.y)), dir: 0 }); me.kind = "area";
    liveRedraw();
  }
  else if (LIVEV.mode === "measure") { /* from the token's square, or the square under the finger */
    const gm = liveGeom(), c = t && (t.size || 1) === 1 ? { x: t.x, y: t.y } : liveCell(p.x, p.y, { size: 1 });
    const x = Math.max(0, Math.min(gm.W - 1, c.x)), y = Math.max(0, Math.min(gm.H - 1, c.y));
    liveRulerEnd(); LIVEV.ruler = { x0: x, y0: y, x1: x, y1: y }; me.kind = "ruler";
    const ft = document.getElementById("liveDist"); ft.hidden = false; ft.textContent = liveRulerLabel(LIVEV.ruler);
    if (LIVEV.share) liveRulerPush();
    liveRedraw();
  }
  else if (LIVEV.mode === "move" && t && t.canMove && !LIVEV.scene.locked) { LIVEV.drag = { id: t.id, sx: t.x, sy: t.y, x: t.x, y: t.y, moved: false, size: t.size || 1 }; me.kind = "token"; }
  else if (LIVEV.mode === "move" && t && t.canMove && LIVEV.scene.locked && typeof toast === "function") { toast("The DM has locked movement."); me.kind = "pan"; }
  else me.kind = "pan";
  e.preventDefault();
});
liveCvEl.addEventListener("pointermove", e => {
  const me = LIVEV.pointers.get(e.pointerId), p = liveLocal(e);
  if (!me) { /* a mouse hovering */
    if (e.pointerType === "mouse" && LIVEV.scene) { const t = liveTokenAt(p.x, p.y), id = t ? t.id : null; if (id !== LIVEV.hover) { LIVEV.hover = id; liveCvEl.style.cursor = t && t.canMove && LIVEV.mode === "move" ? "grab" : ""; liveRedraw(); } }
    return;
  }
  const dx = p.x - me.x, dy = p.y - me.y; me.x = p.x; me.y = p.y;
  if (Math.hypot(p.x - me.sx, p.y - me.sy) > 6) { me.still = false; me.moved = true; }
  if (LIVEV.pointers.size === 2 && LIVEV.pinch) {
    const [a, b] = [...LIVEV.pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const before = liveToWorld(mx, my); LIVEV.zoom = LIVEV.pinch.z * d / LIVEV.pinch.d; liveClamp();
    LIVEV.panX = mx - before.x * LIVEV.zoom; LIVEV.panY = my - before.y * LIVEV.zoom; liveRedraw(); return;
  }
  if (me.kind === "draw") { liveStrokeMove(p); clearTimeout(LIVEV.hold); LIVEV.hover = null; return; }
  if (me.kind === "token" && LIVEV.drag) {
    if (!me.moved) return;
    const t = LIVEV.scene.tokens.find(t => t.id === LIVEV.drag.id); if (!t) return;
    const c = liveCell(p.x, p.y, t), gm = liveGeom();
    LIVEV.drag.x = Math.max(0, Math.min(gm.W - (t.size || 1), c.x)); LIVEV.drag.y = Math.max(0, Math.min(gm.H - (t.size || 1), c.y)); LIVEV.drag.moved = true;
    const ft = document.getElementById("liveDist"), lab = liveDragLabel(LIVEV.drag, t); ft.hidden = false; ft.textContent = lab.text; ft.classList.toggle("over", lab.over);
    clearTimeout(LIVEV.hold); LIVEV.hover = null; liveRedraw(); return;
  }
  if (me.kind === "area" && LIVEV.areaDraft) {
    const gm = liveGeom(), w = liveToWorld(p.x, p.y);
    if (LIVEV.areaDraft.shape !== "sphere") { liveAreaAim(LIVEV.areaDraft, w.x / gm.ppg, w.y / gm.ppg); liveRedraw(); }
    clearTimeout(LIVEV.hold); LIVEV.hover = null; return;
  }
  if (me.kind === "ruler" && LIVEV.ruler) {
    const gm = liveGeom(), c = liveCell(p.x, p.y, { size: 1 }), r = LIVEV.ruler;
    const x = Math.max(0, Math.min(gm.W - 1, c.x)), y = Math.max(0, Math.min(gm.H - 1, c.y));
    if (x !== r.x1 || y !== r.y1) {
      r.x1 = x; r.y1 = y; document.getElementById("liveDist").textContent = liveRulerLabel(r);
      if (LIVEV.share) liveRulerPush();
      liveRedraw();
    }
    clearTimeout(LIVEV.hold); LIVEV.hover = null; return;
  }
  if (me.kind === "pan" && me.moved) { LIVEV.panX += dx; LIVEV.panY += dy; clearTimeout(LIVEV.hold); liveRedraw(); }
});
function liveUp(e) {
  const me = LIVEV.pointers.get(e.pointerId); if (!me) return;
  LIVEV.pointers.delete(e.pointerId); clearTimeout(LIVEV.hold);
  if (LIVEV.pointers.size < 2) LIVEV.pinch = null;
  const ft = document.getElementById("liveDist");
  if (me.kind === "draw") liveStrokeUp(liveLocal(e), e.type === "pointerup" && LIVEV.pointers.size === 0);
  else if (me.kind === "ruler") { liveRulerEnd(); liveRedraw(); }
  else if (me.kind === "area") {
    const a = LIVEV.areaDraft; LIVEV.areaDraft = null;
    if (a && e.type === "pointerup" && LIVEV.scene) { LIVEV.areaAt = Date.now(); liveSend("dm", { t: "area", map: LIVEV.scene.map.id, ...liveAreaOf(a, a) }); }
    liveRedraw();
  }
  else if (me.kind === "token" && LIVEV.drag) {
    const d = LIVEV.drag; LIVEV.drag = null; ft.hidden = true;
    if (e.type === "pointerup" && d.moved && (d.x !== d.sx || d.y !== d.sy)) {
      LIVEV.pending = { id: d.id, x: d.x, y: d.y };
      liveSend("dm", { t: "move", map: LIVEV.scene.map.id, id: d.id, x: d.x, y: d.y });
    } else if (e.type === "pointerup" && !me.moved && LIVEV.pointers.size === 0) liveDoorTap(me); /* stage 5C: a tap on a door's mark beside the hero */
    liveRedraw();
  } else if (me.kind === "pan" && !me.moved && e.type === "pointerup" && LIVEV.mode === "ping" && LIVEV.scene && LIVEV.pointers.size === 0) {
    const gm = liveGeom(), w = liveToWorld(me.x, me.y), fx = w.x / gm.pw, fy = w.y / gm.ph;
    if (fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1) { liveSend("dm", { t: "ping", x: fx, y: fy }); LIVEV.pings.push({ x: fx, y: fy, by: "", at: performance.now() }); liveRedraw(); }
  } else if (me.kind === "pan" && !me.moved && e.type === "pointerup" && LIVEV.mode === "move" && LIVEV.scene && LIVEV.pointers.size === 0) {
    liveDoorTap(me); /* stage 5C: a tap on a door's mark */
  }
  if (me.touch && LIVEV.hover) setTimeout(() => { if (!LIVEV.pointers.size) { LIVEV.hover = null; liveRedraw(); } }, 1500);
}
liveCvEl.addEventListener("pointerup", liveUp); liveCvEl.addEventListener("pointercancel", liveUp);
liveCvEl.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && LIVEV.hover) { LIVEV.hover = null; liveRedraw(); } });
liveCvEl.addEventListener("wheel", e => {
  if (!LIVEV.scene) return; e.preventDefault();
  const p = liveLocal(e), before = liveToWorld(p.x, p.y); LIVEV.zoom *= Math.exp(-e.deltaY * .0015); liveClamp();
  LIVEV.panX = p.x - before.x * LIVEV.zoom; LIVEV.panY = p.y - before.y * LIVEV.zoom; liveRedraw();
}, { passive: false });
$("#liveZoomIn").addEventListener("click", () => liveZoomStep(1));
$("#liveZoomOut").addEventListener("click", () => liveZoomStep(-1));
$("#liveZoomFit").addEventListener("click", liveZoomFit);
$("#liveMove").addEventListener("click", () => { LIVEV.mode = "move"; LIVEV.areaDraft = null; liveRulerEnd(); liveHud(); liveRedraw(); });
$("#livePing").addEventListener("click", () => { LIVEV.mode = "ping"; LIVEV.areaDraft = null; liveRulerEnd(); liveHud(); liveRedraw(); });
$("#liveMeasure").addEventListener("click", () => { LIVEV.mode = "measure"; LIVEV.drag = null; LIVEV.areaDraft = null; liveHud(); liveRedraw(); });
$("#liveEndTurn").addEventListener("click", () => {
  const sc = LIVEV.scene; if (LIVE.role !== "player" || !sc || sc.endTurn !== true || Date.now() < (LIVEV.endTurnAt || 0) + 1500) return;
  LIVEV.endTurnAt = Date.now(); liveSend("dm", { t: "endTurn", k: sc.turnKey }); liveHud();
  setTimeout(liveHud, 1600); /* the button comes back if no new scene took it away */
});
$("#liveDash").addEventListener("click", () => { const t = liveDashToken(); if (t && LIVE.role === "player") liveSend("dm", { t: "dash", id: t.id }); });
$("#liveStatusBtn").addEventListener("click", () => { LIVEV.statusOpen = !LIVEV.statusOpen; if (LIVEV.statusOpen) { LIVEV.dice.open = false; liveDiceUi(); } liveStatusUi(); });
$("#liveStatusPanel").addEventListener("click", e => {
  const h = e.target.closest("[data-live-status-tok]"), k = e.target.closest("[data-live-cond]");
  if (h) { LIVEV.statusId = h.dataset.liveStatusTok; liveStatusUi(); }
  else if (k) { liveStatusToggle(k.dataset.liveCond); document.querySelector(`#liveStatusPanel [data-live-cond="${CSS.escape(k.dataset.liveCond)}"]`)?.focus(); }
});
$("#liveDice").addEventListener("click", () => { if (!liveStatusToks().length) return; LIVEV.dice.open = !LIVEV.dice.open; if (LIVEV.dice.open) { LIVEV.statusOpen = false; liveStatusUi(); } liveDiceUi(); });
$("#liveDicePanel").addEventListener("click", e => {
  const st = LIVEV.dice, die = e.target.closest("[data-live-die]"), stp = e.target.closest("[data-live-dstep]"), md = e.target.closest("[data-live-dmode]"), who = e.target.closest("[data-live-dice-who]");
  if (e.target.closest("#liveDiceRoll")) { liveDiceRoll(); return; }
  if (die) st.die = Number(die.dataset.liveDie);
  else if (stp) st[stp.dataset.liveDstep] = (Number(st[stp.dataset.liveDstep]) || 0) + (Number(stp.dataset.by) || 0);
  else if (md) st.mode = md.dataset.liveDmode;
  else if (who) st.who = who.dataset.liveDiceWho;
  else return;
  liveDiceUi();
});
$("#liveDicePanel").addEventListener("change", e => {
  if (e.target.matches("[data-live-dcount]")) LIVEV.dice.n = e.target.value;
  else if (e.target.matches("[data-live-dmod]")) LIVEV.dice.mod = e.target.value;
  else return;
  liveDiceUi();
});
$("#liveArea").addEventListener("click", () => { LIVEV.mode = "area"; LIVEV.drag = null; liveRulerEnd(); liveHud(); liveRedraw(); });
liveAreaPanelWire(document.getElementById("liveAreaPanel"), LIVEV.area);
$("#liveAreaMine").addEventListener("click", e => { const b = e.target.closest("[data-live-area-del]"); if (b && LIVE.role === "player") liveSend("dm", { t: "areaDel", id: b.dataset.liveAreaDel }); });
$("#liveRulerShare").addEventListener("change", e => { LIVEV.share = !!e.target.checked; if (LIVEV.ruler) liveRulerPush(); });
$("#liveNames").addEventListener("click", () => { LIVEV.showNames = !LIVEV.showNames; liveHud(); liveRedraw(); });
$("#liveLeave").addEventListener("click", () => { location.hash = Portal.isDM && Portal.isDM() ? "map" : "roster"; });
$("#liveRetry").addEventListener("click", () => { liveViewRoute("live"); });
window.addEventListener("resize", () => { if (liveVisible()) { LIVEV.fitted = ""; liveRedraw(); } });

/* ---- stage 4: the fight and handouts (the DM's browser decides what each player may see; here it is only shown, text only) ---- */
function liveFightClean(f) {
  if (!f || typeof f !== "object" || !Array.isArray(f.rows)) return null;
  const rows = [];
  for (const r of f.rows.slice(0, 40)) {
    if (!r || typeof r !== "object") continue;
    const clean = x => String(x).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 60);
    rows.push({ n: typeof r.n === "string" ? clean(r.n) : "?", cur: r.cur === true, s: r.s === "Bloodied" || r.s === "Down" ? r.s : "", u: r.u === true,
      c: Array.isArray(r.c) ? r.c.filter(x => typeof x === "string").slice(0, 6).map(x => clean(x).slice(0, 24)) : [] });
  }
  return { round: Number.isInteger(f.round) && f.round >= 0 && f.round < 10000 ? f.round : 0, rows };
}
function liveHandoutClean(h) {
  if (!h || typeof h !== "object" || typeof h.id !== "string" || h.id.length > 24) return null;
  if (!Number.isInteger(h.w) || !Number.isInteger(h.h) || h.w < 1 || h.h < 1 || h.w > 4000 || h.h > 4000) return null;
  return { id: h.id, w: h.w, h: h.h };
}
function liveTurnsUi() {
  const box = document.getElementById("liveTurns"); if (!box) return;
  const f = LIVEV.scene && LIVEV.scene.fight;
  if (!f || !f.rows.length) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false; box.replaceChildren();
  const h = document.createElement("b"); h.textContent = "Round " + f.round; box.appendChild(h);
  for (const r of f.rows) {
    const li = document.createElement("span"); li.className = "live-turn" + (r.cur ? " cur" : "") + (r.u ? " unseen" : "") + (r.s === "Down" ? " down" : "");
    li.textContent = r.n + (r.s ? " · " + r.s : "") + (r.c.length ? " · " + r.c.join(", ") : ""); box.appendChild(li);
  }
}
function liveHandoutUi() {
  const ov = document.getElementById("liveHandout"), cv = document.getElementById("liveHandoutCv"); if (!ov || !cv) return;
  const h = LIVEV.scene && LIVEV.scene.handout;
  if (!h) { ov.hidden = true; LIVEV.handoutDismissed = ""; return; }
  if (LIVEV.handoutDismissed === h.id || LIVEV.handoutId !== h.id || !LIVEV.handoutImg) { ov.hidden = true; return; }
  cv.width = h.w; cv.height = h.h; const g = cv.getContext("2d"); g.clearRect(0, 0, h.w, h.h); g.drawImage(LIVEV.handoutImg, 0, 0, h.w, h.h);
  ov.hidden = false;
}
document.addEventListener("click", e => {
  if (e.target && e.target.id === "liveHandoutClose") { const h = LIVEV.scene && LIVEV.scene.handout; LIVEV.handoutDismissed = h ? h.id : ""; liveHandoutUi(); }
});

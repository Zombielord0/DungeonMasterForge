/* 03i-live-marks.js: the Live table's shared rules (stage 2). Pure functions with no page access, loaded by the DM's page and the players' pages:
   distances in feet, the squares a spell area covers, area checks and snapping, and condition-marker names. */

/* feet between two squares: 5 ft a square, diagonals count 5 ft too */
function liveFeetSq(x0, y0, x1, y1) { return 5 * Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); }

const LIVE_AREA_SHAPES = ["cone", "sphere", "line", "cube"];
const LIVE_AREA_MAX = { cone: 120, sphere: 120, cube: 120, line: 300 };

/* is this spell area sane? (the DM's page checks every area a player sends; W and H are the map's squares) */
function liveAreaOk(a, W, H) {
  if (!a || typeof a !== "object" || !LIVE_AREA_SHAPES.includes(a.shape)) return false;
  if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) return false;
  const { size, width, dir, x, y } = a, half = v => Number.isFinite(v) && Math.round(v * 2) === v * 2;
  if (!Number.isInteger(size) || size % 5 || size < 5 || size > LIVE_AREA_MAX[a.shape]) return false;
  if (width !== undefined && !(a.shape === "line" && Number.isInteger(width) && width % 5 === 0 && width >= 5 && width <= 30)) return false;
  if (!Number.isFinite(dir) || Math.abs(dir) > 7) return false;
  if (!half(x) || !half(y) || x < 0 || x > W || y < 0 || y > H) return false;
  if ((a.shape === "sphere" || a.shape === "cube") && (!Number.isInteger(x) || !Number.isInteger(y))) return false;
  return true;
}

/* the nearest legal origin for a point in squares: a grid corner for spheres and cubes, a corner or an edge middle for cones and lines */
function liveAreaSnap(shape, wx, wy) {
  const k = shape === "sphere" || shape === "cube" ? 1 : 2;
  const x = Math.round(wx * k) / k, y = Math.round(wy * k) / k;
  /* a square's centre is neither: move to the nearer of its edges' middles */
  if (k === 2 && !Number.isInteger(x) && !Number.isInteger(y)) return Math.abs(wx - x) >= Math.abs(wy - y) ? { x: Math.round(wx), y } : { x, y: Math.round(wy) };
  return { x, y };
}

/* the squares a spell area covers, as indices y * W + x, sorted. A square is inside when its centre is inside the shape. */
function liveAreaCells(a, W, H) {
  const E = 1e-9, s = a.size / 5, w = (a.width || 5) / 5, dir = a.dir || 0, co = Math.cos(dir), si = Math.sin(dir), out = [];
  const sx = co >= -E ? 1 : -1, sy = si >= -E ? 1 : -1;
  const r = Math.max(Math.ceil(s), Math.ceil(w / 2)) + 1;
  const x0 = Math.max(0, Math.floor(a.x) - r), x1 = Math.min(W - 1, Math.ceil(a.x) + r);
  const y0 = Math.max(0, Math.floor(a.y) - r), y1 = Math.min(H - 1, Math.ceil(a.y) + r);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const cx = i + .5 - a.x, cy = j + .5 - a.y;
    let inside = false;
    if (a.shape === "sphere") inside = Math.hypot(cx, cy) <= s + E;
    else if (a.shape === "cube") { const u = cx * sx, v = cy * sy; inside = u >= -E && u <= s + E && v >= -E && v <= s + E; }
    else {
      const t = cx * co + cy * si, q = -cx * si + cy * co;
      if (a.shape === "cone") inside = t > E && Math.hypot(cx, cy) <= s + E && Math.abs(q) <= t / 2 + E;
      else if (a.shape === "line") inside = t > E && t <= s + E && (Math.abs(q) < w / 2 - E || (Math.abs(Math.abs(q) - w / 2) <= E && q > 0));
    }
    if (inside) out.push(j * W + i);
  }
  return out;
}

/* condition markers: two-letter codes, the three kinds the sheets add, and what a marker is called */
const LIVE_MARK_CODES = { blinded: "Bl", charmed: "Ch", deafened: "De", frightened: "Fr", grappled: "Gr", incapacitated: "In", invisible: "Iv", paralyzed: "Pa", petrified: "Pe", poisoned: "Po", prone: "Pr", restrained: "Re", stunned: "St", unconscious: "Un", conc: "Co", exhaustion: "Ex" };
/* the only markers a token with an alias shows (plainly visible ones) */
const LIVE_ALIAS_MARKS = ["prone", "grappled", "restrained", "unconscious", "petrified"];
function liveMarkName(k, n) {
  if (k === "conc") return "Concentrating";
  if (k === "exhaustion") return "Exhaustion " + n;
  const c = CONDS.find(x => x[0] === k);
  return c ? c[1] : String(k);
}
/* a marker's two-letter badge code from its name (Exhaustion n is "Ex"); an unknown name gives its first two letters */
function liveMarkCode(name) {
  const n = String(name);
  if (/^Exhaustion\b/.test(n)) return LIVE_MARK_CODES.exhaustion;
  for (const k of Object.keys(LIVE_MARK_CODES)) if (k !== "exhaustion" && liveMarkName(k) === n) return LIVE_MARK_CODES[k];
  return n.replace(/[^\p{L}]/gu, "").slice(0, 2) || "?";
}
/* where n badges sit on a token of radius r at (cx, cy): a row of small discs across its top edge. { x, y, r } each */
function tokBadgeSpots(n, cx, cy, r) {
  const br = Math.max(4.5, r * .34), gap = br * 2 + 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => ({ x: cx + (i - (n - 1) / 2) * gap, y: cy - r * .8, r: br }));
}

/* ---- which conditions a token carries (task 10). These read the DM's own data (sheets, fights, tokens), so they only run on
   the DM's page, at run time; the names they give are whitelisted against LIVE_MARK_CODES and carry nothing but a condition name ---- */
/* the fight whose conditions count: the TV's fight when it is this campaign's and Active, else the campaign's latest Active one */
function tokMarkFight(c) {
  if (!c) return null;
  const tv = hostEnc(); if (tv && tv.c.id === c.id && tv.e.status === "Active") return tv;
  let e = null; for (const x of c.encounters || []) if (x && x.status === "Active" && (!e || (x.startedAt || 0) > (e.startedAt || 0))) e = x;
  return e ? { c, e } : null;
}
/* where a token's conditions live: a hero's sheet ({ kind: "hero", p: party entry, pc }), a linked foe's fight entry
   ({ kind: "foe", e, w: fightWho's foe, m }), or the token itself ({ kind: "other" }, t.conds) */
function tokMarkSrc(t, c) {
  if (!t || !c) return { kind: "other" };
  if (t.kind === "pc") { const p = livePartyOf(t, c), pc = p && p.pcId ? partyPCById(p.pcId) : null; if (pc) return { kind: "hero", p, pc }; }
  if (t.kind === "foe" && t.foeId && t.encounterId) { const e = findEnc(c, t.encounterId), w = e && fightWho(c, e, "foe:" + t.foeId); if (w) return { kind: "foe", e, w, m: w.m }; }
  return { kind: "other" };
}
const LIVE_MARK_ORDER = Object.keys(LIVE_MARK_CODES);
/* a token's marker keys, in LIVE_MARK_CODES order, and its exhaustion level: hero -> its sheet's conditions, plus the fight's
   e.pcConds for it, conc, exhaustion; linked foe -> its fight conditions and conc; anything else -> t.conds */
function tokMarkInfo(t, c, f) {
  const s = tokMarkSrc(t, c), ks = new Set(); let exh = 0;
  const add = k => { if (typeof k === "string" && LIVE_MARK_ORDER.includes(k)) ks.add(k); };
  if (s.kind === "hero") {
    for (const [k] of CONDS) if (condOn(s.pc, k)) add(k);
    const fc = f && f.c.id === c.id ? ((f.e.pcConds || {})[s.p.id] || []) : [];
    for (const cd of Array.isArray(fc) ? fc : []) if (cd) add(cd.k);
    if (s.pc.conc) add("conc");
    exh = exhOf(s.pc); if (exh > 0) add("exhaustion");
    if (ks.has("exhaustion") && !exh) exh = Math.min(6, fc.filter(cd => cd && cd.k === "exhaustion").length) || 1;
  } else if (s.kind === "foe") {
    const list = Array.isArray(s.m.conds) ? s.m.conds : [];
    for (const cd of list) if (cd) add(cd.k);
    if (s.m.conc) add("conc");
    exh = Math.min(6, list.filter(cd => cd && cd.k === "exhaustion").length);
  } else for (const k of Array.isArray(t && t.conds) ? t.conds : []) if (CONDS.some(([x]) => x === k)) add(k);
  return { keys: LIVE_MARK_ORDER.filter(k => ks.has(k)), exh, src: s };
}
function tokMarks(t, c, f) { return tokMarkInfo(t, c, f).keys; }
/* the marker names for a token: at most 8, each at most 24 characters; an aliased token only the plainly visible ones */
function tokMarkNames(t, c, f, aliased = false) {
  const { keys, exh } = tokMarkInfo(t, c, f);
  return keys.filter(k => !aliased || LIVE_ALIAS_MARKS.includes(k)).slice(0, 8).map(k => liveMarkName(k, exh).slice(0, 24));
}

/* ---- drawing on the map (stage 5C, 2026-12-22): the rules both sides use ----
   A stroke is a colour from a fixed palette (its number) and a list of points, x then y, in whole tenths of a square.
   At most LIVE_DRAW_PTS points, and no step between two points longer than LIVE_DRAW_STEP tenths (2 squares), so a stroke is at
   most 126 squares long. It lasts LIVE_DRAW_MS and is never saved. */
const LIVE_DRAW_COLORS = ["#f6bd62", "#7dd3fc", "#f87171", "#86efac", "#c4a1ff", "#ffffff"];
const LIVE_DRAW_MS = 30000, LIVE_DRAW_PTS = 64, LIVE_DRAW_STEP = 20;
/* { c, p } as sent, checked against a map of W by H squares: a clean copy { c, p }, or null */
function liveDrawClean(m, W, H) {
  if (!m || typeof m !== "object" || !Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) return null;
  const c = m.c, p = m.p;
  if (!Number.isInteger(c) || c < 0 || c >= LIVE_DRAW_COLORS.length) return null;
  if (!Array.isArray(p) || p.length < 4 || p.length % 2 || p.length > LIVE_DRAW_PTS * 2) return null;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i], y = p[i + 1];
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > W * 10 || y > H * 10) return null;
    if (i && Math.hypot(x - p[i - 2], y - p[i - 1]) > LIVE_DRAW_STEP) return null;
  }
  return { c, p: p.slice() };
}
/* does the whole step from (x0,y0) to (x1,y1), in tenths, lie on squares this mask shows? Every square the line passes through
   is looked at (the line is cut where it crosses a grid line, and each piece's middle names its square) */
function liveDrawSegOk(fog, W, H, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, ts = [0, 1];
  if (dx) for (let gx = Math.ceil(Math.min(x0, x1) / 10) * 10; gx <= Math.max(x0, x1); gx += 10) ts.push((gx - x0) / dx);
  if (dy) for (let gy = Math.ceil(Math.min(y0, y1) / 10) * 10; gy <= Math.max(y0, y1); gy += 10) ts.push((gy - y0) / dy);
  ts.sort((a, b) => a - b);
  const at = t => { const cx = Math.min(W - 1, Math.floor((x0 + dx * t) / 10)), cy = Math.min(H - 1, Math.floor((y0 + dy * t) / 10)); return cx >= 0 && cy >= 0 && fog[cy * W + cx] === 1; };
  if (!fog || !at(0) || !at(1)) return false;
  for (let i = 0; i + 1 < ts.length; i++) if (ts[i + 1] - ts[i] > 1e-9 && !at((ts[i] + ts[i + 1]) / 2)) return false;
  return true;
}
/* the parts of a stroke one viewer may be sent: runs of whole steps that lie on squares their mask shows (a list of point lists) */
function liveDrawClip(p, fog, W, H) {
  const runs = []; let run = null;
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (liveDrawSegOk(fog, W, H, p[i], p[i + 1], p[i + 2], p[i + 3])) { if (!run) runs.push(run = [p[i], p[i + 1]]); run.push(p[i + 2], p[i + 3]); }
    else run = null;
  }
  return runs;
}
/* a stroke on a 2D canvas: sq = pixels a square, ox/oy = where the map starts; it fades over its last 5 seconds */
function liveDrawPaint(g, s, sq, ox, oy, lw, now) {
  const age = now - s.at, a = age >= LIVE_DRAW_MS ? 0 : Math.min(1, (LIVE_DRAW_MS - age) / 5000); if (a <= 0 || !s.p || s.p.length < 4) return;
  const px = i => ox + s.p[i] / 10 * sq, py = i => oy + s.p[i + 1] / 10 * sq;
  g.save(); g.globalAlpha = a; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(px(0), py(0));
  for (let i = 2; i < s.p.length; i += 2) g.lineTo(px(i), py(i));
  if (s.p.length === 4 && s.p[0] === s.p[2] && s.p[1] === s.p[3]) g.lineTo(px(0) + .01, py(0)); /* a dot */
  g.lineWidth = lw + 2; g.strokeStyle = "rgba(0,0,0,.6)"; g.stroke(); g.lineWidth = lw; g.strokeStyle = LIVE_DRAW_COLORS[s.c] || LIVE_DRAW_COLORS[0]; g.stroke();
  g.restore();
}
/* a drag as it grows: add the point (in tenths) when it is far enough from the last one, with points in between for a long jump.
   Returns true when the stroke is full */
function liveDrawGrow(p, x, y) {
  const lx = p[p.length - 2], ly = p[p.length - 1], dist = Math.hypot(x - lx, y - ly);
  if (dist < 3) return p.length >= LIVE_DRAW_PTS * 2;
  const n = Math.ceil(dist / (LIVE_DRAW_STEP - 2));
  for (let i = 1; i <= n && p.length < LIVE_DRAW_PTS * 2; i++) p.push(Math.round(lx + (x - lx) * i / n), Math.round(ly + (y - ly) * i / n));
  return p.length >= LIVE_DRAW_PTS * 2;
}

/* The Live table's dynamic lighting, stage 3 (2026-12-16): pure rules, no page access. Docs: docs/superpowers/specs/2026-12-16-live-table-stage3-design.md.
   Everything is in map squares (a point is x + .5 at a square's middle). Walls are segments [{x,y},{x,y}] between grid corners.
   A viewer sees a square when a straight line from their middle to the square's middle crosses no wall, and the square is lit
   (or inside their darkvision). The DM's browser works this out; players only ever get the finished mask. */
const LIVE_LIGHTS = [
  { key: "candle", name: "Candle", b: 5, d: 5 }, { key: "torch", name: "Torch", b: 20, d: 20 }, { key: "spell", name: "Light spell", b: 20, d: 20 },
  { key: "lantern", name: "Lantern", b: 30, d: 30 }, { key: "daylight", name: "Daylight spell", b: 60, d: 60 }
];
const LIVE_AMBIENT = { dark: 0, dim: 1, lit: 2 };
/* the shade over a square seen in dim light (2026-12-23): on the player's map and the TV. Bright squares have none; remembered ones are darker (.62) */
const LIVE_DIM_SHADE = "rgba(5,6,12,.36)";
/* a point's tiny shift off the exact square middle, so a line never runs exactly through a wall corner */
const LIVE_EPS_X = 0.0131, LIVE_EPS_Y = 0.0079;

/* a light as saved: only whole feet 0 to 300, so a typed radius can't break the maths */
function liveLightCleanFt(l) {
  if (!l || typeof l !== "object") return null;
  const f = v => { v = Math.round(+v); return Number.isFinite(v) ? Math.max(0, Math.min(300, v)) : 0; };
  const b = f(l.b), d = f(l.d); return b + d > 0 ? { b, d } : null;
}
function liveLightByKey(key) { const k = LIVE_LIGHTS.find(x => x.key === key); return k ? { b: k.b, d: k.d } : null; }
/* every sense that sees in the dark: darkvision, blindsight, truesight (their listed range) and Devil's Sight (120 ft); the longest, in feet (QA 2026-12-19) */
function liveSenseFt(texts) {
  let best = liveDarkvisionFt(texts);
  for (const s of texts || []) {
    const t = String(s), m = /\b(?:blindsight|truesight)\s*(\d+)\s*(?:ft|feet)/i.exec(t);
    if (m) best = Math.max(best, Math.min(300, +m[1]));
    else if (/\bdevil'?s sight\b/i.test(t)) best = Math.max(best, 120);
    else if (/\b(?:blindsight|truesight)\b/i.test(t)) best = Math.max(best, 10);
  }
  return best;
}
/* "Darkvision 60 ft", "Superior Darkvision 120 ft" and the like in a list of trait names: the longest range, in feet */
function liveDarkvisionFt(texts) {
  let best = 0;
  for (const s of texts || []) {
    const t = String(s), m = /darkvision\s*(\d+)\s*(?:ft|feet)/i.exec(t);
    if (m) best = Math.max(best, Math.min(300, +m[1]));
    else if (/\bsuperior darkvision\b/i.test(t)) best = Math.max(best, 120); /* a trait named without its range: the rules' usual ranges */
    else if (/\bdarkvision\b/i.test(t) && !/\bno darkvision\b/i.test(t)) best = Math.max(best, 60);
  }
  return best;
}

/* walls sorted into the squares they touch, so a line only tests the walls near it */
function liveWallIndex(W, H, walls) {
  const cells = new Map(), segs = [];
  for (const w of walls || []) {
    const a = w && w[0], b = w && w[1]; if (!a || !b) continue;
    const s = { ax: +a.x, ay: +a.y, bx: +b.x, by: +b.y }; if (![s.ax, s.ay, s.bx, s.by].every(Number.isFinite)) continue;
    segs.push(s);
    const x0 = Math.max(0, Math.floor(Math.min(s.ax, s.bx)) - 1), x1 = Math.min(W - 1, Math.floor(Math.max(s.ax, s.bx)));
    const y0 = Math.max(0, Math.floor(Math.min(s.ay, s.by)) - 1), y1 = Math.min(H - 1, Math.floor(Math.max(s.ay, s.by)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y * W + x; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(s); }
  }
  return { W, H, cells, count: segs.length };
}
/* do the line a to b and the wall s properly cross (touching an end doesn't count) */
function liveCrosses(ax, ay, bx, by, s) {
  const d1 = (bx - ax) * (s.ay - ay) - (by - ay) * (s.ax - ax), d2 = (bx - ax) * (s.by - ay) - (by - ay) * (s.bx - ax);
  if (!((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))) return false;
  const d3 = (s.bx - s.ax) * (ay - s.ay) - (s.by - s.ay) * (ax - s.ax), d4 = (s.bx - s.ax) * (by - s.ay) - (s.by - s.ay) * (bx - s.ax);
  return (d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0);
}
/* is the line from a to b (in square units) free of walls */
function liveRayClear(idx, ax, ay, bx, by) {
  if (!idx.count) return true;
  const len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(len * 2));
  let last = -1;
  for (let i = 0; i <= n; i++) {
    const x = Math.floor(ax + (bx - ax) * i / n), y = Math.floor(ay + (by - ay) * i / n);
    if (x < 0 || y < 0 || x >= idx.W || y >= idx.H) continue;
    const k = y * idx.W + x; if (k === last) continue; last = k;
    const l = idx.cells.get(k); if (!l) continue;
    for (const s of l) if (liveCrosses(ax, ay, bx, by, s)) return false;
  }
  return true;
}
/* the squares a point at (sx, sy) (a square's top-left plus half its size) has a clear line to, within radius squares.
   isFloor(x, y) tells open squares from wall: a wall square is seen when a seen floor square touches it. Uint8Array, 1 = seen */
function liveLineOfSight(idx, sx, sy, radius, isFloor) {
  const { W, H } = idx, out = new Uint8Array(W * H), r = Math.max(0, radius);
  const ox = sx + LIVE_EPS_X, oy = sy + LIVE_EPS_Y, cx = Math.floor(sx), cy = Math.floor(sy);
  const x0 = Math.max(0, Math.floor(sx - r)), x1 = Math.min(W - 1, Math.ceil(sx + r)), y0 = Math.max(0, Math.floor(sy - r)), y1 = Math.min(H - 1, Math.ceil(sy + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!isFloor(x, y)) continue;
    if (Math.hypot(x + .5 - sx, y + .5 - sy) > r + 0.0001) continue;
    if (liveRayClear(idx, ox, oy, x + .5 + LIVE_EPS_X, y + .5 + LIVE_EPS_Y)) out[y * W + x] = 1;
  }
  if (cx >= 0 && cy >= 0 && cx < W && cy < H) out[cy * W + cx] = 1;
  /* the wall squares next to a seen floor square are seen too, so players see the walls round them */
  const mark = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (out[y * W + x] !== 1 || !isFloor(x, y)) continue;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H || out[Y * W + X] || isFloor(X, Y)) continue;
      mark.push(Y * W + X);
    }
  }
  for (const k of mark) out[k] = 1;
  return out;
}
/* how brightly a light source lights each square: 2 bright, 1 dim, 0 none. A light's own square counts as bright */
function liveLightLevels(idx, x, y, light, isFloor, into) {
  const { W, H } = idx, lv = into || new Uint8Array(W * H), l = liveLightCleanFt(light); if (!l) return lv;
  const sx = x + .5, sy = y + .5, bright = l.b / 5, total = (l.b + l.d) / 5, seen = liveLineOfSight(idx, sx, sy, total, isFloor);
  for (let j = Math.max(0, Math.floor(sy - total)); j <= Math.min(H - 1, Math.ceil(sy + total)); j++) for (let i = Math.max(0, Math.floor(sx - total)); i <= Math.min(W - 1, Math.ceil(sx + total)); i++) {
    if (!seen[j * W + i]) continue;
    const dist = Math.hypot(i + .5 - sx, j + .5 - sy), v = dist <= bright + 0.0001 ? 2 : dist <= total + 0.0001 ? 1 : 0;
    if (v > lv[j * W + i]) lv[j * W + i] = v;
  }
  return lv;
}
/* what one viewer sees and how well: { x, y, size, dv (darkvision in feet) }, with the map's light levels (Uint8Array, 0 to 2,
   already holding the ambient light and every light source). For each square 0 (not seen), 1 (seen, dim) or 2 (seen, bright).
   A floor square in line of sight is seen on bright or dim light, and with no light inside the viewer's darkvision, where it
   counts as dim (2026-12-23). A wall square takes the best of the seen floor beside it. */
function liveSightLevels(idx, viewer, levels, isFloor) {
  const { W, H } = idx, size = Math.max(1, viewer.size || 1), sx = viewer.x + size / 2, sy = viewer.y + size / 2, dv = Math.max(0, +viewer.dv || 0) / 5;
  if (viewer.blind) { /* blinded or unconscious (QA 2026-12-19): only its own square is seen */
    const own = new Uint8Array(W * H);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const x = viewer.x + i, y = viewer.y + j; if (x >= 0 && y >= 0 && x < W && y < H) own[y * W + x] = 1; }
    return own;
  }
  const los = liveLineOfSight(idx, sx, sy, Math.max(W, H), isFloor), out = new Uint8Array(W * H), walls = [];
  for (let k = 0; k < W * H; k++) {
    if (!los[k]) continue;
    const x = k % W, y = (k - x) / W;
    if (!isFloor(x, y)) { walls.push(k); continue; } /* a wall square: seen when the floor next to it was (worked out below) */
    if (levels[k] > 0) out[k] = levels[k] > 1 ? 2 : 1; else if (Math.hypot(x + .5 - sx, y + .5 - sy) <= dv + 0.0001) out[k] = 1;
  }
  /* wall squares only show beside a floor square that is itself seen, as bright as the best of them */
  for (const k of walls) {
    const x = k % W, y = (k - x) / W; let best = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && isFloor(X, Y) && out[Y * W + X] > best) best = out[Y * W + X]; }
    out[k] = best;
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const X = viewer.x + i, Y = viewer.y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && !out[Y * W + X]) out[Y * W + X] = 1; } /* a hero always sees where they stand */
  return out;
}
/* the same as a yes or no: 1 for every square the viewer sees */
function liveSightMask(idx, viewer, levels, isFloor) { const lv = liveSightLevels(idx, viewer, levels, isFloor); for (let k = 0; k < lv.length; k++) if (lv[k]) lv[k] = 1; return lv; }
/* every viewer's levels joined: the best any of them has for each square */
function liveLevelsUnion(list, n) { const o = new Uint8Array(n); for (const m of list) if (m) for (let k = 0; k < n; k++) if (m[k] > o[k]) o[k] = m[k]; return o; }
/* every viewer's mask joined: 1 where any sees */
function liveMaskUnion(masks, n) { const o = new Uint8Array(n); for (const m of masks) if (m) for (let k = 0; k < n; k++) if (m[k]) o[k] = 1; return o; }
/* the squares both masks have: a is the DM's fog (1 = revealed), b a sight mask */
function liveMaskAnd(a, b) { const o = new Uint8Array(a.length); for (let k = 0; k < a.length; k++) o[k] = a[k] && b[k] ? 1 : 0; return o; }
/* b's squares added to a (in place); returns a */
function liveMaskAdd(a, b) { for (let k = 0; k < a.length; k++) if (b[k]) a[k] = 1; return a; }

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

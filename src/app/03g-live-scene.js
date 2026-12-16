/* The Live table: what each player is sent (2026-12-08, docs/superpowers/specs/2026-12-08-live-table-design.md).
   Only this file decides what leaves the DM's browser for a player. A scene holds the map's size, the fog, and tokens with
   their name (or alias), place, size, facing, picture id, "Bloodied"/"Down", and which tokens the player can move.
   Never added here: room key text, HP, AC, notes, foes on hidden squares, secret doors, traps. */
const LIVE_PICS = new Map(); /* picture id -> data URL, filled as scenes are built, for the sender to ship */
const LIVE_MOVE_GRANTS = new Map(); /* token id -> Set of player uids; only this live session */
const LIVE_PLAYER_NAMES = new Map(); /* players who have joined this session, retained across reconnects */
const LIVE_MOVE_TOKEN_NAMES = new Map(); /* names for grants when the DM changes maps */
const LIVE_REMOVED = new Map(); /* uid -> name of players the DM removed this session (the server refuses their offers); cleared on Go live and End */
function liveMoveReset() { LIVE_MOVE_GRANTS.clear(); LIVE_PLAYER_NAMES.clear(); LIVE_MOVE_TOKEN_NAMES.clear(); LIVE_REMOVED.clear(); liveRulersReset(); }
/* the one clean-up point for a player who is removed: everything this session holds for them (Task 8 adds areas) */
function liveForget(uid) {
  uid = String(uid);
  liveRulerGone(uid); LIVE_RULER_KEYS.delete(uid);
  LIVE_PLAYER_NAMES.delete(uid); LIVE_SENT.delete(uid);
  for (const [tokenId, players] of [...LIVE_MOVE_GRANTS]) {
    players.delete(uid);
    if (!players.size) { LIVE_MOVE_GRANTS.delete(tokenId); LIVE_MOVE_TOKEN_NAMES.delete(tokenId); }
  }
}
function liveHasMoveGrant(tokenId, uid) { return LIVE_MOVE_GRANTS.get(String(tokenId))?.has(String(uid)) === true; }
function liveSetMoveGrant(tokenId, uid, allowed) {
  tokenId = String(tokenId || ""); uid = String(uid || "");
  if (!liveHostCurrent() || !tokenId || !LIVE_PLAYER_NAMES.has(uid)) return false;
  const currentToken = mapCampaignTokens().find(t => String(t.id) === tokenId);
  if (allowed && !currentToken || !allowed && !liveHasMoveGrant(tokenId, uid)) return false;
  let players = LIVE_MOVE_GRANTS.get(tokenId);
  if (allowed) {
    if (!players) LIVE_MOVE_GRANTS.set(tokenId, players = new Set());
    players.add(uid);
    LIVE_MOVE_TOKEN_NAMES.set(tokenId, String(currentToken.name));
  } else if (players) {
    players.delete(uid);
    if (!players.size) { LIVE_MOVE_GRANTS.delete(tokenId); LIVE_MOVE_TOKEN_NAMES.delete(tokenId); }
  }
  liveRefresh(); liveUi();
  return true;
}
function liveMapId(d) { return fogKey(d.params); }
function livePicId(s) { /* a short hash of the data URL: the same picture always gets the same id */
  let h = 0x811c9dc5, g = 0x01000193 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); g = Math.imul(g + s.charCodeAt(i), 0x85ebca6b) ^ (g >>> 13); }
  return (h >>> 0).toString(36) + (g >>> 0).toString(36) + s.length.toString(36);
}
function liveMapPpg(d) { return Math.min(70, Math.floor(4096 / Math.max(d.W, d.H))); }
async function liveMapPicture(d) {
  let ppg = liveMapPpg(d);
  const fog = liveFog(d);
  while (true) {
    /* mapVttPicture can hand back the map's shared cached base (mapBase), whose context still carries a scale. Never draw on
       it: copy it onto a fresh canvas with no transform, and black out the hidden squares there, in device pixels. */
    const src = mapVttPicture(d, ppg), cv = document.createElement("canvas");
    cv.width = Math.round(d.W * ppg); cv.height = Math.round(d.H * ppg);
    const ctx = cv.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
    // Send a player-safe image, not a private image with only a client-side veil.
    for (let y=0; y<d.H; y++) for (let x=0; x<d.W;) {
      if (fog[y*d.W+x] === 1) { x++; continue; }
      const start=x;
      while(x<d.W && fog[y*d.W+x] !== 1) x++;
      ctx.fillStyle = "#000";
      ctx.fillRect(start*ppg,y*ppg,(x-start)*ppg,ppg);
    }
    // The fogged squares are solid black on the canvas before it is encoded, so the encoder never sees what's under
    // them: lossy WebP (JPEG where WebP can't be made) is safe and much smaller than PNG. Its only artefacts are faint
    // smudges of the visible squares at their edges. Reduce resolution only if needed to fit the 8 MB channel cap.
    const blob = await liveEncodePicture(cv);
    if (blob && blob.size <= LIVE_PIC_MAX) return { blob, ppg };
    if (ppg <= 1) throw new Error("The player-safe map image is too large to send");
    ppg = Math.max(1, Math.floor(ppg * 0.75));
  }
}
async function liveEncodePicture(cv) {
  const as = type => new Promise(r => cv.toBlob(r, type, 0.85));
  const webp = await as("image/webp");
  return webp && webp.type === "image/webp" ? webp : as("image/jpeg"); /* a browser without WebP hands back PNG */
}
function liveFog(d) { return HOST.fog && HOST.fog.length === d.W * d.H && HOST.key === liveMapId(d) ? HOST.fog : new Uint8Array(d.W * d.H); }
function liveSceneFor(uid) {
  const d = currentMap, c = curCampForMap(); if (!d) return null;
  const ppg = liveMapPpg(d);
  /* fail closed: the DM's fog counts only when it is this map's; otherwise every square is hidden (party tokens still go) */
  const fog = liveFog(d);
  const tokens = [];
  for (const t of tokenView()) {
    if (t.hidden) continue; /* hidden by the DM: never sent, not even to the hero's own player */
    const seen = t.kind === "pc" || fog[t.y * d.W + t.x] === 1;
    if (!seen) continue;
    const p = t.kind === "pc" && c ? (t.partyId ? (c.party || []).find(x => x.id === t.partyId) : (c.party || []).find(x => x.name === t.name || x.name === tokBase(t.name))) : null;
    /* an aliased token's real picture would give it away */
    const url = typeof t.alias === "string" ? null : tokPic(t), pic = url ? livePicId(url) : null;
    if (pic) LIVE_PICS.set(pic, url);
    const mine = !!(p && p.pcId && window.Portal && Portal.ownerOf && Portal.ownerOf(p.pcId) === uid);
    /* an aliased token goes as kind "unknown" (drawn grey): its real kind's colour would give a foe away */
    const aliased = typeof t.alias === "string";
    tokens.push({
      id: String(t.id), name: aliased ? (t.alias || "???") : String(t.name), kind: aliased ? "unknown" : t.kind, x: t.x, y: t.y,
      size: t.size || 1, facing: t.facing || 0, pic, state: t.state === "Bloodied" || t.state === "Down" ? t.state : "",
      mine, canMove: mine || liveHasMoveGrant(t.id, uid)
    });
  }
  return { t: "scene", map: { id: liveMapId(d), name: String(d.params.name || ""), W: d.W, H: d.H, ppg }, fog: fogEncode(fog), tokens, locked: !!LIVE.locked };
}

/* ---- the DM hosts (2026-12-09): Go live, what each player is sent, and the checks on a player's move ---- */
const LIVE_SENT = new Map(); /* uid -> what that player already has: { scene (JSON), pic (map picture key), pics (token picture ids) } */
const LIVE_MAPPICS = new Map(); /* map picture key -> Promise<{ blob, ppg }>; only the latest is kept */
let liveTimer = 0, liveRunning = false, liveAgain = false;
/* A fog brush stroke changes the fog many times a second. Each player gets the new fog in the scene at once (50 ms),
   but a new map picture (up to a few MB) only once the fog has stayed still for LIVE_PIC_SETTLE ms, so a drag sends one.
   Meanwhile the player keeps the older picture: newly revealed squares stay black a moment, and nothing hidden is sent. */
const LIVE_PIC_SETTLE = 500;
let livePicSeen = { key: "", at: 0 }, livePicTimer = 0;
function livePicSettled(key) {
  const now = Date.now();
  if (livePicSeen.key !== key) livePicSeen = { key, at: now };
  const wait = livePicSeen.at + LIVE_PIC_SETTLE - now;
  if (wait <= 0) return true;
  clearTimeout(livePicTimer); livePicTimer = setTimeout(liveRefresh, wait + 10);
  return false;
}
/* a short wait (50 ms), then each player is sent their scene if it changed since the last one */
function liveRefresh() { if (LIVE.role !== "dm") return; clearTimeout(liveTimer); liveTimer = setTimeout(liveRun, 50); }
async function liveRun() {
  if (liveRunning) { liveAgain = true; return; }
  liveRunning = true;
  try {
    do {
      liveAgain = false;
      if (!liveHostCurrent() || !currentMap) break;
      hostLoad(currentMap); /* the scene fails closed without this map's fog */
      for (const uid of [...LIVE.peers.keys()]) await liveSyncPeer(uid);
    } while (liveAgain);
  } catch (e) { console.error("live refresh", e); }
  liveRunning = false;
}
function livePicKey(d) { return liveMapId(d) + "|" + livePicId(fogEncode(liveFog(d))) + "|" + [...HOST.found].sort().join(";"); }
function liveDataBlob(url) {
  const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(url || "")); if (!m) return null;
  try { const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m[1] }); } catch { return null; }
}
async function liveSyncPeer(uid) {
  const p = LIVE.peers.get(uid), d = currentMap; if (!p || p.state !== "open" || !d || !liveHostCurrent()) return;
  const sc = liveSceneFor(uid); if (!sc) return;
  let st = LIVE_SENT.get(uid); if (!st) LIVE_SENT.set(uid, st = { scene: "", pic: "", picMap: "", pics: new Set() });
  const key = livePicKey(d), json = JSON.stringify(sc);
  let mapPic = null;
  /* a new map (or a new player) gets its picture at once; a fog change on the same map waits for the fog to settle */
  if (st.pic !== key && (st.picMap !== sc.map.id || livePicSettled(key))) {
    if (!LIVE_MAPPICS.has(key)) { LIVE_MAPPICS.clear(); LIVE_MAPPICS.set(key, liveMapPicture(d)); }
    mapPic = LIVE_MAPPICS.get(key);
    const r = await mapPic;
    if (!r || !r.blob) throw new Error("The player-safe map image couldn't be created");
    if (!liveHostCurrent() || LIVE.peers.get(uid) !== p || p.state !== "open" || currentMap !== d || livePicKey(d) !== key) return;
    st.pic = key; st.picMap = sc.map.id;
    liveSend(uid, { t: "map", id: sc.map.id, ppg: sc.map.ppg });
    mapPic = r;
  }
  if (json !== st.scene) { st.scene = json; liveSend(uid, sc); }
  if (mapPic) { if (!liveHostCurrent() || LIVE.peers.get(uid) !== p || p.state !== "open") return; await liveSendBlob(uid, "map:" + sc.map.id, mapPic.blob); }
  for (const t of sc.tokens) {
    if (!t.pic || st.pics.has(t.pic)) continue;
    if (LIVE.peers.get(uid) !== p || p.state !== "open") return;
    st.pics.add(t.pic);
    const b = liveDataBlob(LIVE_PICS.get(t.pic)); if (b) await liveSendBlob(uid, t.pic, b);
  }
}
/* a player's move: only their own or DM-granted token, on this map, onto an empty floor square, with no wall in the way */
function liveSegCross(a, b, c, e) {
  const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cr(a, b, c), d2 = cr(a, b, e), d3 = cr(c, e, a), d4 = cr(c, e, b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (p, q, r) => cr(p, q, r) === 0 && Math.min(p.x, q.x) <= r.x && r.x <= Math.max(p.x, q.x) && Math.min(p.y, q.y) <= r.y && r.y <= Math.max(p.y, q.y);
  return on(a, b, c) || on(a, b, e) || on(c, e, a) || on(c, e, b);
}
function liveOnMove(uid, m) {
  const d = currentMap, id = m && typeof m.id === "string" ? m.id : "";
  const no = why => { liveSend(uid, { t: "nope", id, why }); return false; };
  if (!liveHostCurrent() || !d || !m) return false;
  if (m.map !== liveMapId(d)) return no("map");
  if (LIVE.locked) return no("locked");
  const t = mapCampaignTokens().find(x => String(x.id) === id);
  const sc = t && liveSceneFor(uid), own = sc && sc.tokens.find(x => x.id === id);
  if (!t || !own || !own.canMove) return no("notmine");
  const x = m.x, y = m.y;
  /* one answer for every kind of refusal below, so a player can't probe for hidden squares, walls or foes */
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= d.W || y >= d.H) return no("blocked");
  if (liveFog(d)[y * d.W + x] !== 1) return no("blocked");
  if (d.grid && !(d.grid[y * d.W + x] > 0)) return no("blocked");
  /* a hidden token doesn't block: refusing the square would tell the player something is there */
  if (mapCampaignTokens().some(o => o !== t && !o.hidden && o.x === x && o.y === y)) return no("blocked");
  const a = { x: t.x + .5, y: t.y + .5 }, b = { x: x + .5, y: y + .5 };
  if (mapVttWalls(d).some(w => liveSegCross(a, b, w[0], w[1]))) return no("blocked");
  if (x === t.x && y === t.y) return true;
  t.facing = Math.atan2(y - t.y, x - t.x); t.x = x; t.y = y;
  tokChanged();
  return true;
}
function liveOnPing(uid, m) {
  if (!liveHostCurrent() || !m || !(m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1)) return;
  if (!liveRate(uid, "ping")) return;
  const p = LIVE.peers.get(uid); hostPing(+m.x, +m.y, p ? p.name : "Player");
}
liveOn("peer", (m, uid) => {
  if (LIVE.role !== "dm") return;
  const p = LIVE.peers.get(uid), back = LIVE_PLAYER_NAMES.has(uid);
  if (p) LIVE_PLAYER_NAMES.set(uid, String(p.name || "Player"));
  LIVE_SENT.delete(uid); liveRefresh(); liveUi();
  if (back && p && !p.swap && liveHostCurrent() && !LIVE_REMOVED.has(uid)) toast(LIVE_PLAYER_NAMES.get(uid) + " is back at the table");
});
liveOn("leave", (m, uid) => {
  if (LIVE.role !== "dm") return;
  LIVE_SENT.delete(uid); liveRulerGone(uid); liveUi();
  /* not during the DM's own End, nor when the same player's new connection replaces the old one, and never for a removed player */
  if (!LIVE.ending && !LIVE.quiet && liveHostCurrent() && !LIVE_REMOVED.has(uid) && LIVE_PLAYER_NAMES.has(uid)) toast(LIVE_PLAYER_NAMES.get(uid) + " left the table");
});
/* a connection inside its grace period: the row says reconnecting…, and no notice unless it drops for good */
liveOn("unsteady", () => { if (LIVE.role === "dm") livePlayersUi(); });
liveOn("steady", () => { if (LIVE.role === "dm") livePlayersUi(); });
liveOn("hello", (m, uid) => { if (LIVE.role !== "dm" || !liveRate(uid, "hello")) return; LIVE_SENT.delete(uid); liveRefresh(); });
liveOn("move", (m, uid) => {
  if (LIVE.role !== "dm") return;
  if (liveRate(uid, "move")) { liveOnMove(uid, m); return; }
  /* over the limit: the move is dropped, and the player hears "blocked" at most once a second so their drag lets go */
  const now = Date.now(); if (now - (LIVE_NOPE_AT.get(uid) || 0) < 1000) return; LIVE_NOPE_AT.set(uid, now);
  liveSend(uid, { t: "nope", id: m && typeof m.id === "string" ? m.id.slice(0, 64) : "", why: "blocked" });
});
liveOn("ping", (m, uid) => { if (LIVE.role === "dm") liveOnPing(uid, m); });

/* ---- measuring (stage 2): players' shared rulers are checked here and passed on; the DM's own ruler tool ---- */
/* uid -> a short random id for this session: what other players see instead of an account id */
const LIVE_RULER_KEYS = new Map();
/* uid -> a shared ruler being held { key, by, map, x0, y0, x1, y1, timer }: drawn on the DM's map, gone 5 s after its last word */
const LIVE_RULERS = new Map();
/* the DM's own ruler while the button is held: { id (pointer), x0, y0, x1, y1, out: { last, timer, sent } } */
let LIVE_DM_RULER = null;
function liveRulerKey(uid) {
  let k = LIVE_RULER_KEYS.get(uid);
  if (!k) { const a = new Uint8Array(6); crypto.getRandomValues(a); k = [...a].map(b => (b % 36).toString(36)).join(""); LIVE_RULER_KEYS.set(uid, k); }
  return k;
}
/* text from a player, before it is passed on: control characters out, cut short */
function liveCleanText(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, n); }
/* to everyone at the table except the ruler's owner */
function liveRulerRelay(uid, msg) { liveSendAll(u => u === uid ? null : msg); }
/* a player's ruler is gone (released, expired, left, removed): the others are told at once */
function liveRulerGone(uid) {
  const r = LIVE_RULERS.get(uid); if (!r) return;
  clearTimeout(r.timer); LIVE_RULERS.delete(uid);
  liveRulerRelay(uid, { t: "rulers", key: r.key, off: true });
  if (typeof mapOverlayDraw === "function") mapOverlayDraw();
}
/* Go live, End, or losing the table: no rulers, no keys, and the DM's ruler tool put away */
function liveRulersReset() {
  for (const r of LIVE_RULERS.values()) clearTimeout(r.timer);
  LIVE_RULERS.clear(); LIVE_RULER_KEYS.clear();
  if (LIVE_DM_RULER) { clearTimeout(LIVE_DM_RULER.out.timer); clearTimeout(LIVE_DM_RULER.out.keep); }
  LIVE_DM_RULER = null;
}
/* { t:"ruler", map, x0, y0, x1, y1 } or { t:"ruler", off:true }: integers on this map, within the rate limit, or nothing */
liveOn("ruler", (m, uid) => {
  if (LIVE.role !== "dm" || !liveHostCurrent() || !m || !liveRate(uid, "ruler")) return;
  const p = LIVE.peers.get(uid); if (!p || p.state !== "open") return;
  if (m.off === true) { liveRulerGone(uid); return; }
  const d = currentMap; if (!d || m.map !== liveMapId(d)) return;
  const v = [m.x0, m.y0, m.x1, m.y1];
  if (!v.every(Number.isInteger) || m.x0 < 0 || m.x1 < 0 || m.y0 < 0 || m.y1 < 0 || m.x0 >= d.W || m.x1 >= d.W || m.y0 >= d.H || m.y1 >= d.H) return;
  const old = LIVE_RULERS.get(uid); if (old) clearTimeout(old.timer);
  const r = { key: liveRulerKey(uid), by: liveCleanText(p.name || LIVE_PLAYER_NAMES.get(uid) || "Player", 40) || "Player", map: m.map, x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1 };
  r.timer = setTimeout(() => { if (LIVE_RULERS.get(uid) === r) { LIVE_RULERS.delete(uid); mapOverlayDraw(); } }, 5000);
  LIVE_RULERS.set(uid, r);
  liveRulerRelay(uid, { t: "rulers", key: r.key, by: r.by, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 });
  mapOverlayDraw();
});
/* the DM's ruler tool: while Measure is on, a press on the map measures instead of painting fog or dragging tokens */
function liveToolSet(tool) {
  if (LIVE_DM_RULER) liveDmRulerEnd();
  MAPUI.liveTool = tool || null;
  liveToolUi(); mapOverlayDraw();
}
function liveToolUi() {
  const on = LIVE.role === "dm" && liveHostCurrent(), box = $("#liveDmTools"); if (!box) return;
  if (!on && MAPUI.liveTool) { if (LIVE_DM_RULER) liveDmRulerEnd(); MAPUI.liveTool = null; }
  box.hidden = !on;
  const ms = $("#liveDmMeasure"), measuring = MAPUI.liveTool === "measure";
  ms.setAttribute("aria-pressed", String(measuring)); ms.classList.toggle("primary", measuring);
  $("#liveDmRulerShareBox").hidden = !measuring; $("#liveDmToolHint").hidden = !measuring;
}
/* the hosting pointerdown in 03-dungeon-map.js calls this first while MAPUI.liveTool is set; true = the press is taken */
function liveToolDown(e) {
  if (MAPUI.liveTool !== "measure") return false;
  const d = currentMap, c = canvasCell(e); if (!d || !c) return true;
  if (LIVE_DM_RULER) liveDmRulerEnd();
  const x = Math.max(0, Math.min(d.W - 1, c.x)), y = Math.max(0, Math.min(d.H - 1, c.y));
  LIVE_DM_RULER = { id: e.pointerId, x0: x, y0: y, x1: x, y1: y, out: { last: 0, timer: 0, keep: 0, sent: false } };
  try { e.target.setPointerCapture(e.pointerId); } catch { }
  liveDmRulerPush(); mapOverlayDraw();
  return true;
}
/* shared only with Share on and both ends on revealed squares; otherwise it stays on the DM's screen (and the table is told off) */
function liveDmRulerPush() {
  const r = LIVE_DM_RULER; if (!r) return;
  liveRulerOut(r.out, () => {
    const d = currentMap; if (LIVE_DM_RULER !== r || !d) return;
    const fog = liveFog(d), share = liveHostCurrent() && $("#liveDmRulerShare").checked && fog[r.y0 * d.W + r.x0] === 1 && fog[r.y1 * d.W + r.x1] === 1;
    if (share) { liveSendAll(() => ({ t: "rulers", key: liveRulerKey("dm"), by: "DM", x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 })); r.out.sent = true; }
    else if (r.out.sent) { liveSendAll(() => ({ t: "rulers", key: liveRulerKey("dm"), off: true })); r.out.sent = false; }
  });
}
function liveDmRulerEnd() {
  const r = LIVE_DM_RULER; if (!r) return;
  clearTimeout(r.out.timer); clearTimeout(r.out.keep); LIVE_DM_RULER = null;
  if (r.out.sent) liveSendAll(() => ({ t: "rulers", key: liveRulerKey("dm"), off: true }));
  r.out.sent = false;
  mapOverlayDraw();
}
/* drawn on the DM's map overlay (g is in map units: CS a square, the grid starting at TOP) */
function liveRulersDraw(g) {
  if (LIVE.role !== "dm" || !currentMap) return;
  const d = currentMap, id = liveMapId(d), at = (x, y) => ({ x: (x + .5) * CS, y: TOP + (y + .5) * CS });
  for (const r of LIVE_RULERS.values()) if (r.map === id) liveRulerDraw(g, at(r.x0, r.y0), at(r.x1, r.y1), liveRulerLabel(r), "#7dd3fc", CS / 24);
  const r = LIVE_DM_RULER; if (r) liveRulerDraw(g, at(r.x0, r.y0), at(r.x1, r.y1), liveRulerLabel(r), "#f6bd62", CS / 24);
}
$("#mapCanvas").addEventListener("pointermove", e => {
  const r = LIVE_DM_RULER, d = currentMap; if (!r || e.pointerId !== r.id || !d) return;
  const c = canvasCell(e); if (!c) return;
  const x = Math.max(0, Math.min(d.W - 1, c.x)), y = Math.max(0, Math.min(d.H - 1, c.y));
  if (x === r.x1 && y === r.y1) return;
  r.x1 = x; r.y1 = y; liveDmRulerPush(); mapOverlayDraw();
});
const liveDmRulerUp = e => { if (LIVE_DM_RULER && e.pointerId === LIVE_DM_RULER.id) liveDmRulerEnd(); };
$("#mapCanvas").addEventListener("pointerup", liveDmRulerUp); $("#mapCanvas").addEventListener("pointercancel", liveDmRulerUp);
$("#liveDmMeasure").addEventListener("click", () => liveToolSet(MAPUI.liveTool === "measure" ? null : "measure"));
$("#liveDmRulerShare").addEventListener("change", () => { if (LIVE_DM_RULER) liveDmRulerPush(); });
/* another tab (or this one after a reload) started hosting: this tab stops without ending the new table */
function liveTakenOver() {
  liveDropAll();
  LIVE.role = null; LIVE.sid = null; LIVE.camp = null; LIVE.tracker = null; liveBeatStop(); LIVE_SENT.clear(); liveMoveReset(); liveUi();
  if (typeof toast === "function") toast("Hosting moved to another tab.");
}
/* the server says this tab's table is off (ended in another tab, or no heartbeat got through for 3 minutes) */
function liveHostClosed() {
  liveDropAll();
  LIVE.role = null; LIVE.sid = null; LIVE.camp = null; LIVE.tracker = null; liveBeatStop(); LIVE_SENT.clear(); liveMoveReset(); liveUi();
  if (typeof toast === "function") toast("The live table has closed. Press Go live to open it again.");
}
/* the Run mode controls */
function liveUi() {
  const box = $("#liveBox"); if (!box) return;
  const on = LIVE.role === "dm", can = !!(window.Portal && Portal.linkedTrackerId && Portal.linkedTrackerId());
  box.hidden = !can && !on;
  if (typeof hostTools === "function") { hostTools(); if (currentMap) drawMapDM(); }
  $("#liveGo").hidden = on; $("#liveEnd").hidden = !on; $("#liveLock").hidden = !on;
  $("#liveLock").textContent = LIVE.locked ? "Unlock player movement" : "Lock player movement"; $("#liveLock").setAttribute("aria-pressed", String(!!LIVE.locked));
  const n = [...LIVE.peers.values()].filter(p => p.state === "open").length;
  $("#liveStatus").textContent = on ? "You're live. " + (n ? "" : "Nobody has joined yet. ") + "Players only see what you reveal." : "Signed-in players join from their own screens and move their own heroes. You keep the fog.";
  livePlayersUi(); livePermUi(); liveToolUi();
}
/* who is at the table: one row per player who joined this session, and each removed player */
function livePlayerState(uid) {
  if (LIVE_REMOVED.has(uid)) return "removed";
  const p = LIVE.peers.get(uid);
  if (p && p.state === "open") return p.unsteady ? "reconnecting…" : "connected";
  return "left";
}
function livePlayersUi() {
  const list = $("#livePlayers"); if (!list) return;
  const rows = [...LIVE_PLAYER_NAMES].filter(([uid]) => !LIVE_REMOVED.has(uid)).concat([...LIVE_REMOVED])
    .map(([uid, name]) => [uid, String(LIVE.peers.get(uid)?.name || name || "Player")]).sort((a, b) => a[1].localeCompare(b[1]));
  list.hidden = !rows.length;
  list.innerHTML = rows.map(([uid, name]) => {
    const st = livePlayerState(uid), out = st === "removed";
    return `<li><b>${esc(name)}</b><span class="live-state" data-state="${esc(st)}">${esc(st)}</span>` +
      (out ? `<button class="btn sm" type="button" data-live-unblock="${esc(uid)}">Let back in</button>` : `<button class="btn sm" type="button" data-live-remove="${esc(uid)}">Remove</button>`) + "</li>";
  }).join("");
}
/* Remove: the server refuses the player first, then they are told and dropped */
async function liveRemove(uid) {
  uid = String(uid || "");
  if (!liveHostCurrent() || !uid || LIVE_REMOVED.has(uid)) return false;
  const p = LIVE.peers.get(uid), name = String(p?.name || LIVE_PLAYER_NAMES.get(uid) || "Player");
  if (!await confirmBox("Remove " + name + " from the table?", "They can't rejoin until you end the table and go live again.", "Remove")) return false;
  if (!liveHostCurrent()) return false;
  const r = await Portal.api(livePath("/block"), { method: "PUT", body: { sid: LIVE.sid, uid, on: true } });
  if (!r.ok) { toast("Couldn't remove them. Try again."); return false; }
  LIVE_REMOVED.set(uid, name); liveForget(uid);
  const peer = LIVE.peers.get(uid);
  if (peer) {
    liveSend(uid, { t: "removed" });
    if (peer.state === "open") peer.state = "removing"; /* nothing more is sent to them or taken from them */
    /* let "removed" leave before the connection closes */
    const dc = peer.dc, t0 = Date.now();
    while (dc && dc.readyState === "open" && dc.bufferedAmount > 0 && Date.now() - t0 < 1000) await new Promise(res => setTimeout(res, 20));
    await new Promise(res => setTimeout(res, 150));
    liveDrop(uid, peer);
  }
  liveRefresh(); liveUi();
  return true;
}
/* Let back in: the server takes them off its list; they join again from their own screen */
async function liveUnblock(uid) {
  uid = String(uid || "");
  if (!liveHostCurrent() || !LIVE_REMOVED.has(uid)) return false;
  const r = await Portal.api(livePath("/block"), { method: "PUT", body: { sid: LIVE.sid, uid, on: false } });
  if (!r.ok) { toast("Couldn't let them back in. Try again."); return false; }
  const name = LIVE_REMOVED.get(uid); LIVE_REMOVED.delete(uid);
  LIVE_PLAYER_NAMES.set(uid, name); /* listed as "left" until they join again */
  liveUi();
  return true;
}
function livePermUi() {
  const box = $("#livePerms"); if (!box) return;
  const on = LIVE.role === "dm" && liveHostCurrent(); box.hidden = !on;
  const player = $("#liveGrantPlayer"), token = $("#liveGrantToken"), list = $("#liveGrantList"), add = $("#liveGrantAdd");
  if (!player || !token || !list || !add) return;
  const oldPlayer = player.value, oldToken = token.value;
  const players = [...LIVE_PLAYER_NAMES.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const tokens = mapCampaignTokens();
  player.innerHTML = '<option value="">Choose a player</option>' + players.map(([uid, name]) => `<option value="${esc(uid)}">${esc(name)}${LIVE.peers.get(uid)?.state === "open" ? "" : " (disconnected)"}</option>`).join("");
  token.innerHTML = '<option value="">Choose a token</option>' + tokens.map(t => `<option value="${esc(String(t.id))}">${esc(String(t.name))}</option>`).join("");
  if (players.some(([uid]) => uid === oldPlayer)) player.value = oldPlayer;
  if (tokens.some(t => String(t.id) === oldToken)) token.value = oldToken;
  const grants = [];
  for (const [tokenId, uids] of LIVE_MOVE_GRANTS) for (const uid of uids) {
    const t = tokens.find(x => String(x.id) === tokenId);
    grants.push({ tokenId, uid, tokenName: t ? String(t.name) : LIVE_MOVE_TOKEN_NAMES.get(tokenId) || "Token on another map", playerName: LIVE_PLAYER_NAMES.get(uid) || "Player", connected: LIVE.peers.get(uid)?.state === "open" });
  }
  grants.sort((a, b) => a.tokenName.localeCompare(b.tokenName) || a.playerName.localeCompare(b.playerName));
  list.innerHTML = grants.length ? grants.map(g => `<li><span>${esc(g.playerName)} may move <b>${esc(g.tokenName)}</b>${g.connected ? "" : " (disconnected)"}</span><button class="btn sm" type="button" data-live-revoke-player="${esc(g.uid)}" data-live-revoke-token="${esc(g.tokenId)}">Revoke</button></li>`).join("") : '<li class="muted">No extra movement permissions granted.</li>';
  add.disabled = !on || !player.value || !token.value || liveHasMoveGrant(token.value, player.value);
}
$("#livePlayers").addEventListener("click", e => {
  const rm = e.target.closest("[data-live-remove]"), ub = e.target.closest("[data-live-unblock]");
  if (rm) liveRemove(rm.dataset.liveRemove);
  else if (ub) liveUnblock(ub.dataset.liveUnblock);
});
$("#liveGrantPlayer").addEventListener("change", livePermUi);
$("#liveGrantToken").addEventListener("change", livePermUi);
$("#liveGrantAdd").addEventListener("click", () => liveSetMoveGrant($("#liveGrantToken").value, $("#liveGrantPlayer").value, true));
$("#liveGrantList").addEventListener("click", e => {
  const b = e.target.closest("[data-live-revoke-player]");
  if (b) liveSetMoveGrant(b.dataset.liveRevokeToken, b.dataset.liveRevokePlayer, false);
});
$("#liveGo").addEventListener("click", async () => {
  if (LIVE.role === "dm") return;
  if (!currentMap) { toast("Open a map first."); return; }
  const b = $("#liveGo"); b.disabled = true;
  try {
    const linked=Portal.linkedTrackerId();
    if (!linked) throw new Error("Link this map to a campaign before going live.");
    if (!curCampForMap()) selectMapCampaign(linked);
    if (curCampForMap()?.id !== linked) throw new Error("Switch to this map’s campaign before going live.");
    hostLoad(currentMap);
    LIVE_SENT.clear(); LIVE.locked = false; liveMoveReset();
    await liveHostStart();
    if (window.matchMedia && matchMedia("(pointer: coarse)").matches && innerWidth < 700) toast("Hosting from a phone works, but the table stops if this screen sleeps. A laptop is steadier.");
    else toast("You're live. Players can join the table.");
  } catch (e) { toast(e.message || "Couldn't go live."); }
  b.disabled = false; liveUi(); liveRefresh();
});
$("#liveEnd").addEventListener("click", async () => { await liveHostStop(); LIVE_SENT.clear(); liveUi(); toast("The live table has ended."); });
$("#liveLock").addEventListener("click", () => { LIVE.locked = !LIVE.locked; liveUi(); liveRefresh(); });
/* players on the table don't ask the change counter: after each of the DM page's own reads, every connected player is handed
   the counter just read (portal.js calls this; a failed read passes null and sends nothing). Hosting also counts as active. */
function liveOnDmPulse(p) { if (liveHostCurrent() && p && typeof p === "object") liveSendAll(() => ({ t: "pulse", p })); }
function liveHosting() { return LIVE.role === "dm"; }

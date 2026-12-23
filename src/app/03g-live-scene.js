/* The Live table: what each player is sent (2026-12-08, docs/superpowers/specs/2026-12-08-live-table-design.md).
   Only this file decides what leaves the DM's browser for a player. A scene holds the map's size, the fog, and tokens with
   their name (or alias), place, size, facing, picture id, "Bloodied"/"Down", and which tokens the player can move.
   Never added here: room key text, HP, AC, notes, foes on hidden squares, secret doors, traps. */
const LIVE_PICS = new Map(); /* picture id -> data URL, filled as scenes are built, for the sender to ship */
const LIVE_MOVE_GRANTS = new Map(); /* token id -> Set of player uids; only this live session */
const LIVE_PLAYER_NAMES = new Map(); /* players who have joined this session, retained across reconnects */
const LIVE_MOVE_TOKEN_NAMES = new Map(); /* names for grants when the DM changes maps */
const LIVE_BLOCK_OK = new Set(); /* removed players the current server session has been told about (liveBlockSync) */
const LIVE_REMOVED = new Map(); /* uid -> name of players the DM removed this session (the server refuses their offers); cleared on Go live and End */
/* token id -> { stamp, ft, dash }: feet moved by players and Dashes taken in the turn named by stamp. The DM's own drags never count */
const LIVE_MOVED = new Map();
let LIVE_BRING = null; /* stage 5B: the last "Bring everyone here" spot { map, x, y, at }, for the ring on the DM's own map */
function liveMoveReset() { LIVE.enforce = false; LIVE.endTurn = true; LIVE.doors = true; LIVE.draw = false; liveDrawReset(); LIVE_BRING = null; LIVE_TURN_KEY = { stamp: null, key: "" }; LIVE_MOVED.clear(); LIVE_MOVE_GRANTS.clear(); LIVE_PLAYER_NAMES.clear(); LIVE_MOVE_TOKEN_NAMES.clear(); LIVE_REMOVED.clear(); LIVE_BLOCK_OK.clear(); liveRulersReset(); liveAreasReset(); liveBubblesReset(); }
/* the one clean-up point for a player who is removed: everything this session holds for them, their rulers and areas included */
function liveForget(uid) {
  uid = String(uid);
  liveRulerGone(uid); liveDrawForget(uid); LIVE_RULER_KEYS.delete(uid); liveAreasGone(uid);
  LIVE_PLAYER_NAMES.delete(uid); LIVE_SENT.delete(uid); LIVE_FOGS.delete(uid);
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
/* The open map got a new id (a drawn map saved under a new name, mapDrawnReId): everything the table keeps for the map moves
   to the new id, so the sweeps for "another map" leave it alone. Players get the ordinary map change; their pages drop the
   drawings they hold then, so each player's strokes are sent again after the new scene (clipped for them, as ever). */
function liveMapRekey(k0, k1) {
  if (LIVE.mapId === k0) LIVE.mapId = k1;
  for (const a of LIVE_AREAS) if (a.map === k0) a.map = k1;
  if (LIVE_DM_AREA && LIVE_DM_AREA.map === k0) LIVE_DM_AREA.map = k1;
  for (const b of LIVE_BUBBLES) if (b.map === k0) b.map = k1;
  for (const r of LIVE_RULERS.values()) if (r.map === k0) r.map = k1;
  if (LIVE_BRING && LIVE_BRING.map === k0) LIVE_BRING.map = k1;
  for (const s of LIVE_DRAWS) if (s.map === k0) s.map = k1;
  for (const st of LIVE_SENT.values()) if (st.marks) st.marks.clear();
}
function livePicId(s) { /* a short hash of the data URL: the same picture always gets the same id */
  let h = 0x811c9dc5, g = 0x01000193 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); g = Math.imul(g + s.charCodeAt(i), 0x85ebca6b) ^ (g >>> 13); }
  return (h >>> 0).toString(36) + (g >>> 0).toString(36) + s.length.toString(36);
}
function liveMapPpg(d) { return Math.min(70, Math.floor(4096 / Math.max(d.W, d.H))); }
/* The player-safe canvas: the map picture with every square this fog hides painted solid black. Whole pictures and patches
   are both made from it, so nothing a player may not see is ever encoded. */
function liveSafeCanvas(d, fog, ppg) {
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
  return cv;
}
async function liveMapPicture(d, fog) {
  let ppg = liveMapPpg(d);
  fog = fog || liveFog(d);
  while (true) {
    const cv = liveSafeCanvas(d, fog, ppg);
    // The fogged squares are solid black on the canvas before it is encoded, so the encoder never sees what's under
    // them: lossy WebP (JPEG where WebP can't be made) is safe and much smaller than PNG. Its only artefacts are faint
    // smudges of the visible squares at their edges. Reduce resolution only if needed to fit the 8 MB channel cap.
    const blob = await liveEncodePicture(cv);
    if (blob && blob.size <= LIVE_PIC_MAX) return { blob, ppg };
    if (ppg <= 1) throw new Error("The player-safe map image is too large to send");
    ppg = Math.max(1, Math.floor(ppg * 0.75));
  }
}
/* ---- patches (stage 5A, 2026-12-21): after the first whole picture, only the newly revealed squares are sent ---- */
/* everything but the fog that decides how the map picture looks: the map, its size, its look, the found secret doors, and the
   map object and its picture cache (an edit to a drawn map throws the cache away). A change here means a whole new picture. */
const LIVE_OBJ_IDS = new WeakMap(); let liveObjN = 0;
function liveObjId(o) { if (!o || typeof o !== "object") return 0; let n = LIVE_OBJ_IDS.get(o); if (!n) LIVE_OBJ_IDS.set(o, n = ++liveObjN); return n; }
function livePicBase(d) {
  if (d.kind !== "image" && !d._base) d._base = new Map(); /* mapBase would make it on first use: made here so its identity is known before */
  /* an imported picture's grid: its square size and offset decide which pixels each square holds */
  const grid = d.kind === "image" ? [d.px, d.ox, d.oy].join(",") : "";
  return [liveMapId(d), d.W + "x" + d.H, d.params.style || "", [...HOST.found].sort().join(";"), liveObjId(d), liveObjId(d._base), grid].join("|");
}
/* the smallest rectangle of whole squares holding every square that is visible now and isn't in the player's picture yet, or null */
function livePatchRect(have, now, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (now[k] === 1 && have[k] !== 1) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/* A patch is cut from the player-safe canvas (never from the raw map), on whole-square pixel edges, so the squares inside
   the rectangle that this player may not see are already solid black before anything is encoded. */
let LIVE_SAFE = null; /* { key, cv }: the latest player-safe canvas, kept only while one round of sending runs */
async function livePatchPicture(d, fog, ppg, r) {
  const key = livePicBase(d) + "|" + ppg + "|" + livePicId(fogEncode(fog));
  if (!LIVE_SAFE || LIVE_SAFE.key !== key) LIVE_SAFE = { key, cv: liveSafeCanvas(d, fog, ppg) };
  const cv = document.createElement("canvas"); cv.width = r.w * ppg; cv.height = r.h * ppg;
  cv.getContext("2d").drawImage(LIVE_SAFE.cv, r.x * ppg, r.y * ppg, cv.width, cv.height, 0, 0, cv.width, cv.height);
  return liveEncodePicture(cv);
}
const livePicRev = () => Math.random().toString(36).slice(2, 10) || "r";
async function liveEncodePicture(cv) {
  const as = type => new Promise(r => cv.toBlob(r, type, 0.85));
  const webp = await as("image/webp");
  return webp && webp.type === "image/webp" ? webp : as("image/jpeg"); /* a browser without WebP hands back PNG */
}
function liveFog(d) { return HOST.fog && HOST.fog.length === d.W * d.H && HOST.key === liveMapId(d) ? HOST.fog : new Uint8Array(d.W * d.H); }
/* the name of the foe whose turn it is, for tokens placed by hand with no link to the fight (QA 2026-12-19) */
function liveTurnFoeName(ft) { const k = liveFightTurnKey(ft), m = ft && ft.e && (ft.e.enemies || []).find(x => String(x.id) === k); return m && !m.hidden ? String(m.name || "").trim().toLowerCase() : null; }
function liveSceneFor(uid) {
  const d = currentMap, c = curCampForMap(); if (!d) return null;
  const ppg = liveMapPpg(d);
  /* fail closed: the DM's fog counts only when it is this map's; otherwise every square is hidden (party tokens still go) */
  const dmFog = liveFog(d), mf = tokMarkFight(c);
  /* stage 3: with lighting on, this player's own squares: fog = what they may draw, lit = what they see now */
  const lt = liveLightFor(uid, d, dmFog), fog = lt ? lt.fog : dmFog;
  LIVE_FOGS.set(uid, fog);
  const tokens = [], ft = liveTableFight(), turnKey = liveFightTurnKey(ft); let turnNamed = false; /* one hand-placed token per foe carries the turn */
  for (const t of tokenView()) {
    const p = livePartyOf(t, c);
    const mine = !!(p && p.pcId && window.Portal && Portal.ownerOf && Portal.ownerOf(p.pcId) === uid);
    if (t.hidden && !mine) continue; /* hidden by the DM: never sent to anyone but the hero's own player (owner, 2026-12-16) */
    const here = (x, y) => fog[y * d.W + x] === 1 && (!lt || lt.lit[y * d.W + x] === 1);
    let seen = t.kind === "pc" || fog[t.y * d.W + t.x] === 1;
    /* QA 2026-12-19: any revealed square of a big foe counts, the same rule lighting uses */
    if (!seen && !lt) { const sz = t.size || 1; for (let j = 0; j < sz && !seen; j++) for (let i = 0; i < sz; i++) { if (t.x + i < d.W && t.y + j < d.H && fog[(t.y + j) * d.W + t.x + i] === 1) { seen = true; break; } } }
    /* with lighting on, a foe, NPC or object must stand on a square they see now, any square of its size */
    if (lt && t.kind !== "pc") { seen = false; const sz = t.size || 1; for (let j = 0; j < sz && !seen; j++) for (let i = 0; i < sz; i++) { if (t.x + i < d.W && t.y + j < d.H && here(t.x + i, t.y + j)) { seen = true; break; } } }
    if (!seen) continue;
    /* an aliased token's real picture would give it away */
    const url = typeof t.alias === "string" ? null : tokPic(t), pic = url ? livePicId(url) : null;
    if (pic) LIVE_PICS.set(pic, url);
    /* an aliased token goes as kind "unknown" (drawn grey): its real kind's colour would give a foe away */
    const aliased = typeof t.alias === "string";
    const canMove = mine || liveHasMoveGrant(t.id, uid), tok = {
      id: String(t.id), name: aliased ? (t.alias || "???") : String(t.name), kind: aliased ? "unknown" : t.kind, x: t.x, y: t.y,
      size: t.size || 1, facing: t.facing || 0, pic, state: t.state === "Bloodied" || t.state === "Down" ? t.state : "",
      mine, canMove,
      /* condition names only (tokMarkNames whitelists them); an aliased token only the plainly visible ones */
      marks: tokMarkNames(t, c, mf, aliased)
    };
    /* the player's own hero: its character id, so their Status panel can change their own sheet */
    if (mine) tok.cid = String(p.pcId).slice(0, 64);
    /* stage 4: whose turn it is in the fight on the table */
    if (turnKey && (t.kind === "pc" ? !!p && String(p.id) === turnKey : (t.foeId !== undefined ? String(t.foeId) === turnKey : !turnNamed && liveTurnFoeName(ft) === String(t.name || "").trim().toLowerCase()))) { tok.turn = true; if (t.kind !== "pc" && t.foeId === undefined) turnNamed = true; }
    /* the movement allowance, only on a hero this player can move: its speed and this turn's count, nothing else from the sheet */
    const al = canMove ? liveAllowance(t) : null;
    if (al) tok.move = { speed: al.speed, used: al.used, dash: al.dash, fight: al.fight };
    tokens.push(tok);
  }
  /* spell areas: only those starting next to a revealed square; their squares are worked out on the player's page */
  const areas = LIVE_AREAS.filter(liveAreaPublic).map(a => ({ ...liveAreaShown(a), mine: a.owner === uid }));
  const sc = { t: "scene", map: { id: liveMapId(d), name: String(d.params.name || ""), W: d.W, H: d.H, ppg }, fog: fogEncode(fog), tokens, locked: !!LIVE.locked, enforce: !!LIVE.enforce, areas };
  if (lt) { sc.lit = fogEncode(lt.lit); sc.seen = liveLightOf().seen; /* squares seen now; whether the rest stay drawn greyed */
    /* 2026-12-23: which of the squares seen now are in dim light (only ever squares in lit; left out when there are none) */
    if (lt.dim.some(v => v === 1)) sc.dim = fogEncode(lt.dim); }
  /* stage 4: the fight's turn order as this player may know it, and the handout the DM is showing */
  const sentById = new Map(sc.tokens.map(x => [x.id, x]));
  const fight = ft ? liveFightFor(uid, ft, mapCampaignTokens(), sentById) : null; if (fight) sc.fight = fight;
  const ho = liveHandoutScene(); if (ho) sc.handout = ho;
  /* stage 5B: only the player whose own hero's turn it is may end it (a yes, nothing else), while the DM's switch is on */
  if (ft && LIVE.endTurn !== false && !liveLairWaits(ft) && liveTurnOwner(ft) === String(uid)) { sc.endTurn = true; sc.turnKey = liveTurnKey(ft); }
  /* stage 5C: the doors this player can open or close right now (id, the middle of the door, open or closed: nothing about locks
     or doors they can't reach), and whether players may draw */
  const doors = liveDoorsFor(uid, d, lt); if (doors.length) sc.doors = doors;
  if (LIVE.draw === true) sc.draw = true;
  return sc;
}

/* ---- the DM hosts (2026-12-09): Go live, what each player is sent, and the checks on a player's move ---- */
/* uid -> what that player already has: { scene (JSON), pic (map picture key), pics (token picture ids) } and, for patches,
   picBase (livePicBase when their picture was made), picFog (the squares in their picture), picPpg, rev and n (the last patch) */
const LIVE_SENT = new Map();
const LIVE_MAPPICS = new Map(); /* picture base + fog -> Promise<{ blob, ppg }>; only the latest few are kept */
let liveTimer = 0, liveRunning = false, liveAgain = false;
/* A fog brush stroke changes the fog many times a second. Each player gets the new fog in the scene at once (50 ms),
   but a new map picture (up to a few MB) only once the fog has stayed still for LIVE_PIC_SETTLE ms, so a drag sends one.
   Meanwhile the player keeps the older picture: newly revealed squares stay black a moment, and nothing hidden is sent. */
const LIVE_PIC_SETTLE = 500;
const livePicSeen = new Map(); let livePicTimer = 0; /* picture key -> when it was first wanted (each player has their own picture with lighting on) */
function livePicSettled(key) {
  const now = Date.now();
  if (!livePicSeen.has(key)) { while (livePicSeen.size >= 40) livePicSeen.delete(livePicSeen.keys().next().value); livePicSeen.set(key, now); }
  const wait = livePicSeen.get(key) + LIVE_PIC_SETTLE - now;
  if (wait <= 0) return true;
  clearTimeout(livePicTimer); livePicTimer = setTimeout(liveRefresh, wait + 10);
  return false;
}
/* a short wait (50 ms), then each player is sent their scene if it changed since the last one */
function liveRefresh() {
  if (LIVE.role !== "dm") return;
  const held = liveOnLiveMap();
  if (!held && !LIVE.pauseSaid) { LIVE.pauseSaid = true; toast("You're live: players still see the map you ran. Open Run to show them this one."); }
  if (held) LIVE.pauseSaid = false;
  clearTimeout(liveTimer); liveTimer = setTimeout(liveRun, 50);
}
async function liveRun() {
  if (liveRunning) { liveAgain = true; return; }
  liveRunning = true;
  try {
    do {
      liveAgain = false;
      if (!liveHostCurrent() || !currentMap) break;
      hostLoad(currentMap); /* the scene fails closed without this map's fog */
      liveSweepAreas(); /* a new turn in the fight, or another map: unpinned areas go */
      liveBubblesSweep(); /* another map: its dice bubbles go */
      liveDrawSweep(); /* stage 5C: drawings that are 30 s old, or on another map, go */
      for (const uid of [...LIVE.peers.keys()]) await liveSyncPeer(uid);
      if (typeof liveResumeSave === "function") liveResumeSave(); /* stage 5A: the settings a reload brings back */
    } while (liveAgain);
  } catch (e) { console.error("live refresh", e); if (Date.now() - (LIVE.failSaid || 0) > 20000) { LIVE.failSaid = Date.now(); toast("Couldn't update the players' view just now. Try again, or end and restart Go live if it keeps happening."); } } /* QA 2026-12-19 */
  LIVE_SAFE = null; /* a canvas of up to 4096 px a side: not kept between rounds */
  liveRunning = false;
}
function livePicKey(d, fog) { return liveMapId(d) + "|" + livePicId(fogEncode(fog || liveFog(d))) + "|" + [...HOST.found].sort().join(";"); }
function liveDataBlob(url) {
  const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(url || "")); if (!m) return null;
  try { const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m[1] }); } catch { return null; }
}
async function liveSyncPeer(uid) {
  const p = LIVE.peers.get(uid), d = currentMap; if (!p || p.state !== "open" || !d || !liveHostCurrent()) return;
  let st = LIVE_SENT.get(uid); if (!st) LIVE_SENT.set(uid, st = { scene: "", pic: "", picMap: "", pics: new Set() });
  /* QA 2026-12-19: Blackout pauses the table: nothing about the map is sent while it is on */
  if (!!LIVE.blackout !== !!st.dark) { st.dark = !!LIVE.blackout; liveSend(uid, { t: "dark", on: st.dark }); if (!st.dark) st.scene = ""; }
  if (LIVE.blackout) return;
  const sc = liveSceneFor(uid); if (!sc) return;
  const pf = LIVE_FOGS.get(uid) || liveFog(d), key = livePicKey(d, pf), json = JSON.stringify(sc);
  /* stage 5A: a whole picture for a new map, a new player or a new look; after that only a patch of the newly revealed squares.
     Squares hidden again are never "un-sent": the fog in the scene covers them. */
  const base = livePicBase(d), same = !!st.picFog && st.picBase === base && st.picFog.length === pf.length;
  const fresh = () => liveHostCurrent() && LIVE.peers.get(uid) === p && p.state === "open" && currentMap === d && livePicBase(d) === base && livePicKey(d, LIVE_FOGS.get(uid) || liveFog(d)) === key;
  let whole = false, patch = null, mapPic = null;
  /* a new map (or a new player) gets its picture at once; a fog change on the same map waits for the fog to settle */
  if (!same) whole = st.picMap !== sc.map.id || !st.picFog || livePicSettled(key);
  else {
    const r = livePatchRect(st.picFog, pf, d.W, d.H);
    if (r && livePicSettled(key)) { if (r.w * r.h * 2 > d.W * d.H) whole = true; else patch = r; }
  }
  if (whole) {
    const mk = base + "|" + livePicId(fogEncode(pf));
    if (!LIVE_MAPPICS.has(mk)) { while (LIVE_MAPPICS.size >= 12) LIVE_MAPPICS.delete(LIVE_MAPPICS.keys().next().value); LIVE_MAPPICS.set(mk, liveMapPicture(d, pf)); }
    const r = await LIVE_MAPPICS.get(mk);
    if (!r || !r.blob) throw new Error("The player-safe map image couldn't be created");
    if (!fresh()) return;
    st.pic = key; st.picMap = sc.map.id; st.picBase = base; st.picFog = pf.slice(); st.picPpg = r.ppg; st.rev = livePicRev(); st.n = 0;
    /* px: the pixels a square has in this picture (patches come at the same); rev names this picture for its patches */
    liveSend(uid, { t: "map", id: sc.map.id, ppg: sc.map.ppg, px: r.ppg, rev: st.rev });
    mapPic = r;
  }
  if (json !== st.scene) { st.scene = json; liveSend(uid, sc); }
  liveMarksSync(uid, st, pf, d); /* stage 5C: the drawings, cut to the squares in this player's own picture */
  if (mapPic) { if (!liveHostCurrent() || LIVE.peers.get(uid) !== p || p.state !== "open") { st.picFog = null; st.pic = ""; return; } await liveSendBlob(uid, "map:" + sc.map.id, mapPic.blob); }
  if (patch) {
    const blob = await livePatchPicture(d, pf, st.picPpg, patch);
    if (!blob || !fresh() || LIVE_SENT.get(uid) !== st || !st.picFog) return; /* the fog moved on meanwhile: the next round sends what is new then */
    if (blob.size > LIVE_PIC_MAX) { st.picFog = null; liveAgain = true; return; }
    for (let y = patch.y; y < patch.y + patch.h; y++) for (let x = patch.x; x < patch.x + patch.w; x++) st.picFog[y * d.W + x] = pf[y * d.W + x] === 1 ? 1 : 0;
    st.pic = key; st.n++;
    liveSend(uid, { t: "patch", map: sc.map.id, rev: st.rev, n: st.n, x: patch.x, y: patch.y, w: patch.w, h: patch.h, px: st.picPpg });
    await liveSendBlob(uid, "patch:" + st.rev + ":" + st.n, blob);
  }
  if (sc.handout && st.handout !== sc.handout.id) {
    const hb = liveHandoutBlob(sc.handout.id), r = hb ? await hb : null;
    if (r && r.size <= LIVE_PIC_MAX && LIVE.peers.get(uid) === p && p.state === "open") { st.handout = sc.handout.id; await liveSendBlob(uid, "handout:" + sc.handout.id, r); }
  }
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
  /* the speed check, before fog, floor, tokens and walls: it uses only the token's square, the target and the allowance,
     so "speed" never tells a player anything about hidden squares */
  const al = liveAllowance(t), ft = liveFeetSq(t.x, t.y, x, y);
  if (al && LIVE.enforce && (al.stamp ? al.used + ft > al.speed * (1 + al.dash) : ft > al.speed)) return no("speed");
  if (liveFog(d)[y * d.W + x] !== 1) return no("blocked");
  if (d.grid && !(d.grid[y * d.W + x] > 0)) return no("blocked");
  /* a hidden token doesn't block: refusing the square would tell the player something is there */
  if (mapCampaignTokens().some(o => o !== t && !o.hidden && x >= o.x && x < o.x + (o.size || 1) && y >= o.y && y < o.y + (o.size || 1))) return no("blocked");
  const a = { x: t.x + .5, y: t.y + .5 }, b = { x: x + .5, y: y + .5 };
  if (mapVttWalls(d).some(w => liveSegCross(a, b, w[0], w[1]))) return no("blocked");
  if (x === t.x && y === t.y) return true;
  if (al && al.stamp) LIVE_MOVED.set(String(t.id), { stamp: al.stamp, ft: al.used + ft, dash: al.dash });
  t.facing = Math.atan2(y - t.y, x - t.x); t.x = x; t.y = y;
  tokChanged();
  return true;
}
/* a player whose hero the DM has hidden sends nothing that shows where they are (pings, rulers, spell areas), as with dice bubbles */
function liveHeroHidden(uid) {
  const c = curCampForMap(); if (!c || !window.Portal || !Portal.ownerOf) return false;
  return mapCampaignTokens().some(t => t.hidden && (() => { const pc = livePartyOf(t, c)?.pcId; return pc && Portal.ownerOf(pc) === String(uid); })());
}
function liveOnPing(uid, m) {
  if (!liveHostCurrent() || !m || !(m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1)) return;
  if (liveHeroHidden(uid)) return;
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
  LIVE_SENT.delete(uid); liveRulerGone(uid); liveAreasGone(uid); liveUi();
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
liveOn("dash", (m, uid) => { if (LIVE.role !== "dm" || LIVE.peers.get(uid)?.state !== "open" || !liveRate(uid, "dash")) return; liveOnDash(uid, m); });

/* ---- stage 5B (2026-12-22): End turn from a player's screen, and Bring everyone here ---- */
/* the account whose hero's turn it is in this fight, or null (a foe's or an ally's turn, a hero with no sheet or no owner) */
function liveTurnOwner(f) {
  const key = liveFightTurnKey(f); if (!key || !f.c || !window.Portal || !Portal.ownerOf) return null;
  if ((f.e.enemies || []).some(m => String(m.id) === key)) return null;
  const p = (f.c.party || []).find(x => String(x.id) === key);
  const owner = p && p.pcId ? Portal.ownerOf(p.pcId) : null;
  return owner ? String(owner) : null;
}
/* a lair action is waiting for the DM: nobody has the End turn button meanwhile */
function liveLairWaits(f) { return !!(f && f.e.bossKit && f.e.bossKit.state && f.e.bossKit.state.pending); }
/* A random value for the turn that is running, made again whenever the fight, the round or whose turn it is changes. Only the
   player who may end this turn is sent it, and their End turn must carry it back, so a press that arrives late can't end the
   next turn. It is random on purpose: it says nothing about the round or the order. */
let LIVE_TURN_KEY = { stamp: null, key: "" };
function liveTurnKey(f) {
  const stamp = f.c.id + ":" + f.e.id + ":" + (f.e.round || 0) + ":" + f.e.turn;
  if (LIVE_TURN_KEY.stamp !== stamp) { const a = new Uint8Array(12); crypto.getRandomValues(a); LIVE_TURN_KEY = { stamp, key: [...a].map(b => (b % 36).toString(36)).join("") }; }
  return LIVE_TURN_KEY.key;
}
/* { t:"endTurn", k }: the DM's switch is on, the table is showing, a fight is running and it is the turn of this player's own hero.
   Then the fight moves on exactly as the DM's Next turn does (encNextTurn: save reminders, conditions, the undo record). */
function liveOnEndTurn(uid, m) {
  uid = String(uid);
  if (!liveHostCurrent() || LIVE.blackout || LIVE.endTurn === false || Store.readOnly) return false;
  const f = liveTableFight(); if (!f || f.e.status !== "Active" || liveTurnOwner(f) !== uid) return false;
  if (liveLairWaits(f)) return false; /* a lair action is waiting for the DM */
  if (!m || typeof m.k !== "string" || m.k !== liveTurnKey(f)) return false; /* a press meant for an earlier turn */
  const hero = (f.c.party || []).find(x => String(x.id) === liveFightTurnKey(f)), who = liveCleanText(LIVE.peers.get(uid)?.name || LIVE_PLAYER_NAMES.get(uid) || "Player", 40) || "Player";
  const went = encNextTurn(f.c, f.e, { remote: true }); if (went === "none") return false;
  liveRefresh();
  /* a lair action comes first: the DM resolves it (their fight window opens), and the player gets the ordinary refusal, so
     nothing tells them a lair action is waiting. Their button goes until it is resolved. */
  if (went === "gate") { toast(who + " pressed End turn. Resolve the lair action first, then press Next turn."); return false; }
  toast(who + " ended " + liveCleanText(hero && hero.name || "their hero", 60) + "'s turn.");
  return true;
}
/* every refusal is the same answer, so it tells a player nothing; over the rate limit at most one answer a second */
const LIVE_TURN_NOPE_AT = new Map();
liveOn("endTurn", (m, uid) => {
  if (LIVE.role !== "dm" || LIVE.peers.get(uid)?.state !== "open") return;
  const no = () => liveSend(uid, { t: "nope", id: "", why: "blocked", what: "turn" });
  if (!liveRate(uid, "endTurn")) {
    const now = Date.now(); if (now - (LIVE_TURN_NOPE_AT.get(uid) || 0) < 1000) return;
    if (LIVE_TURN_NOPE_AT.size > 200) LIVE_TURN_NOPE_AT.clear();
    LIVE_TURN_NOPE_AT.set(uid, now); no(); return;
  }
  if (!liveOnEndTurn(uid, m)) no();
});
/* Bring everyone here: each connected player whose own fog shows this square is sent { t:"look", map, x, y } and their view
   centres on it. It only moves the camera: a player who can't see the square is sent nothing, so it tells them nothing.
   Returns how many views moved, or -1 when nothing could be sent. */
function liveBring(x, y) {
  const d = currentMap; if (LIVE.role !== "dm" || !d) return -1;
  if (!liveHostCurrent()) { toast("Open this table's map in Run first."); return -1; }
  if (LIVE.blackout) { toast("End the blackout first: nothing is sent to players while it is on."); return -1; }
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= d.W || y >= d.H) return -1;
  hostLoad(d);
  const id = liveMapId(d), k = y * d.W + x; let n = 0, all = 0;
  for (const [uid, p] of [...LIVE.peers]) {
    if (p.state !== "open") continue;
    all++;
    if (!liveSceneFor(uid)) continue; /* works out this player's fog as it is now (lighting included) */
    const fog = LIVE_FOGS.get(uid); if (!fog || fog.length !== d.W * d.H || fog[k] !== 1) continue;
    liveSend(uid, { t: "look", map: id, x, y }); n++;
  }
  LIVE_BRING = { map: id, x, y, at: Date.now() }; mapOverlayDraw(); setTimeout(() => { if (currentMap) mapOverlayDraw(); }, 2300);
  liveRefresh(); /* a scene that hasn't gone out yet follows at once (the player's page waits for it if the square is new to it) */
  toast(!all ? "Nobody is at the table yet." : !n ? "No player can see that spot yet, so nobody's view moved. Reveal it first." : n === all ? (n === 1 ? "The player's view moved there." : "All " + n + " players' views moved there.") : n + " of " + all + " players' views moved there. The others can't see that spot.");
  return n;
}
/* the ring on the DM's own map for 2.2 s (map units, the grid starting at TOP) */
function liveBringDraw(g) {
  const b = LIVE_BRING, d = currentMap; if (LIVE.role !== "dm" || !b || !d || b.map !== liveMapId(d) || Date.now() - b.at > 2200) return;
  const cx = (b.x + .5) * CS, cy = TOP + (b.y + .5) * CS;
  g.save(); g.lineWidth = CS / 8; g.strokeStyle = "#f6bd62"; g.beginPath(); g.arc(cx, cy, CS * .9, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, CS * .15, 0, 7); g.fillStyle = "#f6bd62"; g.fill(); g.restore();
}

/* ---- the movement limit (stage 2): a hero's speed, the count over its turn in a fight, Dash ---- */
/* the party entry a hero token stands for, or null */
function livePartyOf(t, c) {
  if (!t || t.kind !== "pc" || !c) return null;
  return (t.partyId ? (c.party || []).find(x => x.id === t.partyId) : (c.party || []).find(x => x.name === t.name || x.name === tokBase(t.name))) || null;
}
/* the walking speed the sheet shows: a typed one wins; pcSpeed counts speed-0 conditions and exhaustion. null without a character */
function liveSpeedOf(pc) {
  if (!pc) return null;
  /* a hand-typed speed only when it's a real number: a blank or missing one (+"" and +null are 0) falls back to the sheet's */
  const typed = pc.speed !== null && pc.speed !== undefined && String(pc.speed).trim() !== "" && Number.isFinite(+pc.speed);
  let v; try { v = pc.speedManual && typed ? +pc.speed : pcSpeed(pc).speed; } catch { return null; }
  return Number.isFinite(+v) ? Math.max(0, +v) : null;
}
/* "encounter id:round of this hero's latest turn start", or null when the hero isn't in the turn order. Worked out from the round and
   whose turn it is, so the count starts again exactly when the hero's turn begins */
function liveTurnStamp(c, e, pid) {
  const order = encOrder(c, e).map(o => o.key), i = order.indexOf(pid), ti = order.indexOf(e.turn);
  if (i < 0) return null;
  return `${e.id}:${ti >= 0 && i > ti ? (e.round || 1) - 1 : (e.round || 1)}`;
}
/* a hero token's allowance: { speed, used, dash, fight, stamp }; null for monsters, NPCs and heroes with no character loaded.
   Under a grant it is still the token's own character, never the mover's */
function liveAllowance(t) {
  const c = curCampForMap(), p = livePartyOf(t, c);
  const speed = liveSpeedOf(p && p.pcId ? partyPCById(p.pcId) : null); if (speed === null) return null;
  const f = liveTableFight(), stamp = f && f.c.id === c.id ? liveTurnStamp(f.c, f.e, p.id) : null;
  const r = stamp ? LIVE_MOVED.get(String(t.id)) : null, now = !!(r && r.stamp === stamp);
  return { speed, used: now ? r.ft : 0, dash: now ? r.dash : 0, fight: !!stamp, stamp };
}
/* Dash: { t: "dash", id }, for a hero the player can move, in a fight, at most twice a turn; each adds the speed once more */
function liveOnDash(uid, m) {
  if (!liveHostCurrent() || !m || typeof m.id !== "string") return false;
  const t = mapCampaignTokens().find(x => String(x.id) === m.id);
  const sc = t && liveSceneFor(uid), own = sc && sc.tokens.find(x => x.id === m.id);
  if (!t || !own || !own.canMove) return false;
  const al = liveAllowance(t); if (!al || !al.stamp || al.dash >= 2) return false;
  LIVE_MOVED.set(String(t.id), { stamp: al.stamp, ft: al.used, dash: al.dash + 1 });
  toast(String(LIVE.peers.get(uid)?.name || LIVE_PLAYER_NAMES.get(uid) || "Player") + " dashes (" + String(t.name) + ")");
  liveRefresh();
  return true;
}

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
  if (liveHeroHidden(uid)) { liveRulerGone(uid); return; }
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
  LIVE_DM_AREA = null;
  MAPUI.liveTool = tool || null;
  liveToolUi(); mapOverlayDraw();
}
function liveToolUi() {
  const on = LIVE.role === "dm" && liveHostCurrent(), box = $("#liveDmTools"); if (!box) return;
  if (!on && MAPUI.liveTool) { if (LIVE_DM_RULER) liveDmRulerEnd(); LIVE_DM_AREA = null; MAPUI.liveTool = null; }
  box.hidden = !on;
  const ms = $("#liveDmMeasure"), measuring = MAPUI.liveTool === "measure";
  ms.setAttribute("aria-pressed", String(measuring)); ms.classList.toggle("primary", measuring);
  $("#liveDmRulerShareBox").hidden = !measuring; $("#liveDmToolHint").hidden = !measuring;
  const ar = $("#liveDmArea"), placing = MAPUI.liveTool === "area";
  ar.setAttribute("aria-pressed", String(placing)); ar.classList.toggle("primary", placing);
  $("#liveDmAreaPanel").hidden = !(on && placing); $("#liveDmAreaHint").hidden = !placing;
  if (placing) liveDmAreaPanel();
  liveMoreToolUi(on);
  const br = $("#liveDmBring"), bringing = MAPUI.liveTool === "bring";
  if (br) { br.setAttribute("aria-pressed", String(bringing)); br.classList.toggle("primary", bringing); $("#liveDmBringHint").hidden = !bringing; }
  liveAreasUi(); liveLightUi();
}
/* the hosting pointerdown in 03-dungeon-map.js calls this first while MAPUI.liveTool is set; true = the press is taken */
function liveToolDown(e) {
  if (MAPUI.liveTool === "area") { liveDmAreaDown(e); return true; }
  if (MAPUI.liveTool === "bring") { /* one click picks the spot, then the tool puts itself away */
    const d = currentMap, c = canvasCell(e);
    if (d && c && c.x >= 0 && c.y >= 0 && c.x < d.W && c.y < d.H) { liveBring(c.x, c.y); liveToolSet(null); }
    return true;
  }
  if (MAPUI.liveTool === "door" || MAPUI.liveTool === "lock" || MAPUI.liveTool === "light") return liveLightToolDown(e, MAPUI.liveTool);
  if (MAPUI.liveTool === "draw") return liveDmDrawDown(e);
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
$("#liveDmBring").addEventListener("click", () => liveToolSet(MAPUI.liveTool === "bring" ? null : "bring"));
$("#liveDmRulerShare").addEventListener("change", () => { if (LIVE_DM_RULER) liveDmRulerPush(); });
/* ---- spell areas (stage 2): players' areas are checked here, the DM's own area tool, and what the TV shows ---- */
/* every area on the table this session, oldest first: { id, map, shape, x, y, dir, size, width (lines), by, owner (uid or "dm"), stamp, pin } */
const LIVE_AREAS = [];
const LIVE_AREA_EACH = 3, LIVE_AREA_ALL = 30;
/* the DM's area panel, and the DM's area while it is being aimed: { pid, map, area } */
const LIVE_DM_AREA_ST = { shape: "sphere", size: 20, width: 5 };
let LIVE_DM_AREA = null;
/* the fight on the table (builder's call 2): the TV's encounter if it is Active, otherwise the linked campaign's latest Active one */
function liveTableFight() {
  const cid = LIVE.tracker || (window.Portal && Portal.linkedTrackerId ? Portal.linkedTrackerId() : null), c = cid ? Store.get(cid) : null;
  if (!c) return null;
  const tv = hostEnc(); if (tv && tv.c.id === c.id && tv.e.status === "Active") return tv;
  let e = null; for (const x of c.encounters || []) if (x && x.status === "Active" && (!e || (x.startedAt || 0) > (e.startedAt || 0))) e = x;
  return e ? { c, e } : null;
}
/* "encounter id:round:whose turn", or null outside a fight: an area placed in a fight goes when this changes */
function liveTurnNow() { const f = liveTableFight(); return f ? f.e.id + ":" + (f.e.round || 0) + ":" + f.e.turn : null; }
/* what anyone else may know of an area: no owner, no stamp */
function liveAreaShown(a) { const o = { id: a.id, shape: a.shape, x: a.x, y: a.y, dir: a.dir, size: a.size, by: a.by }; if (a.shape === "line") o.width = a.width; return o; }
/* players see an area only when one of the squares touching its origin is revealed on the open map */
function liveAreaPublic(a) {
  const d = currentMap; if (!d || !a || a.map !== liveMapId(d)) return false;
  const fog = liveFog(d);
  for (let j = Math.max(0, Math.ceil(a.y) - 1); j <= Math.min(d.H - 1, Math.floor(a.y)); j++)
    for (let i = Math.max(0, Math.ceil(a.x) - 1); i <= Math.min(d.W - 1, Math.floor(a.x)); i++) if (fog[j * d.W + i] === 1) return true;
  return false;
}
/* the areas the players see, for the TV and the Player Display */
function liveAreasPublic() { return liveHostCurrent() ? LIVE_AREAS.filter(liveAreaPublic).map(liveAreaShown) : []; }
/* an area message, rebuilt from its known fields and checked, or null */
function liveAreaClean(m, d) {
  if (!m || !d) return null;
  const a = { shape: m.shape, x: m.x, y: m.y, dir: m.dir, size: m.size };
  if (m.width !== undefined) a.width = m.width;
  if (!liveAreaOk(a, d.W, d.H)) return null;
  if (a.shape === "line" && a.width === undefined) a.width = 5;
  return a;
}
/* the areas changed: players' scenes, the DM's map, the TV and the list follow */
function liveAreasChanged() { liveRefresh(); liveAreasUi(); if (currentMap) mapOverlayDraw(); hostSend(); }
/* 3 a player (their oldest goes) and 30 on the table (the oldest unpinned one goes; the oldest of all only when every one is pinned) */
function liveAreaAdd(a) {
  if (a.owner !== "dm") { const own = LIVE_AREAS.filter(x => x.owner === a.owner); if (own.length >= LIVE_AREA_EACH) LIVE_AREAS.splice(LIVE_AREAS.indexOf(own[0]), 1); }
  while (LIVE_AREAS.length >= LIVE_AREA_ALL) { const i = LIVE_AREAS.findIndex(x => !x.pin); LIVE_AREAS.splice(i >= 0 ? i : 0, 1); }
  LIVE_AREAS.push(a); liveAreasChanged();
  return a;
}
/* { t:"area", map, shape, x, y, dir, size, width }: on this map, sound, and starting next to a revealed square, or nothing */
function liveOnArea(who, m) {
  const d = currentMap; if (!liveHostCurrent() || !d || !m || m.map !== liveMapId(d)) return false;
  const a = liveAreaClean(m, d); if (!a) return false;
  a.map = m.map;
  if (!liveAreaPublic(a) || liveHeroHidden(who)) { liveSend(who, { t: "nope", id: "", why: "blocked" }); return false; }
  const p = LIVE.peers.get(who);
  liveAreaAdd({ id: uid("la"), ...a, by: liveCleanText(p && p.name || LIVE_PLAYER_NAMES.get(who) || "Player", 40) || "Player", owner: who, stamp: liveTurnNow(), pin: false });
  return true;
}
/* { t:"areaDel", id }: only the area's own player */
function liveOnAreaDel(who, m) {
  const id = m && typeof m.id === "string" ? m.id : "", a = LIVE_AREAS.find(x => x.id === id);
  if (!a || who === "dm" || a.owner !== who) return false;
  return liveAreaRemove(id);
}
function liveAreaRemove(id) { const i = LIVE_AREAS.findIndex(x => x.id === id); if (i < 0) return false; LIVE_AREAS.splice(i, 1); liveAreasChanged(); return true; }
/* 📌: a pinned area stays when the turn changes (Spirit Guardians, Cloudkill) */
function liveAreaPin(id, on) { const a = LIVE_AREAS.find(x => x.id === id); if (!a) return false; a.pin = !!on; liveAreasUi(); mapOverlayDraw(); liveResumeSave(); return true; }
/* a player removed or gone: their areas go too */
function liveAreasGone(who) {
  const n = LIVE_AREAS.length;
  for (let i = n - 1; i >= 0; i--) if (LIVE_AREAS[i].owner === who) LIVE_AREAS.splice(i, 1);
  if (LIVE_AREAS.length !== n) liveAreasChanged();
}
/* Go live, End, or losing the table: no areas */
function liveAreasReset() {
  const had = LIVE_AREAS.length; LIVE_AREAS.length = 0; LIVE_DM_AREA = null;
  if (had) { liveAreasUi(); if (currentMap) mapOverlayDraw(); hostSend(); } else liveAreasUi();
}
/* before each send: areas from another map go, and so do unpinned areas from an earlier turn of the fight */
function liveSweepAreas() {
  const d = currentMap, id = d ? liveMapId(d) : null, now = liveTurnNow(), n = LIVE_AREAS.length;
  for (let i = n - 1; i >= 0; i--) { const a = LIVE_AREAS[i]; if (a.map !== id || (a.stamp && !a.pin && a.stamp !== now)) LIVE_AREAS.splice(i, 1); }
  if (LIVE_DM_AREA && LIVE_DM_AREA.map !== id) LIVE_DM_AREA = null;
  if (LIVE_AREAS.length !== n) { liveAreasUi(); mapOverlayDraw(); hostSend(); }
}
liveOn("area", (m, who) => {
  if (LIVE.role !== "dm" || !liveHostCurrent() || !m || !liveRate(who, "area")) return;
  const p = LIVE.peers.get(who); if (!p || p.state !== "open") return;
  liveOnArea(who, m);
});
liveOn("areaDel", (m, who) => {
  if (LIVE.role !== "dm" || !liveHostCurrent() || !m || !liveRate(who, "areaDel")) return;
  const p = LIVE.peers.get(who); if (!p || p.state !== "open") return;
  liveOnAreaDel(who, m);
});
/* the DM's area tool: press for the origin, drag to aim, let go to place it */
function liveDmPoint(e) { const cv = $("#mapCanvas"), d = currentMap, r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * d.W / r.width, y: ((e.clientY - r.top) * (d.H * CS + TOP) / r.height - TOP) / CS }; }
function liveDmAreaPanel() { liveAreaPanelShow($("#liveDmAreaPanel"), LIVE_DM_AREA_ST); }
function liveDmAreaDown(e) {
  const d = currentMap; if (!d) return;
  const st = liveAreaFix(LIVE_DM_AREA_ST), w = liveDmPoint(e), o = liveAreaSnap(st.shape, w.x, w.y);
  LIVE_DM_AREA = { pid: e.pointerId, map: liveMapId(d), area: liveAreaOf(st, { x: Math.max(0, Math.min(d.W, o.x)), y: Math.max(0, Math.min(d.H, o.y)), dir: 0 }) };
  try { e.target.setPointerCapture(e.pointerId); } catch { }
  mapOverlayDraw();
}
$("#mapCanvas").addEventListener("pointermove", e => {
  const g = LIVE_DM_AREA; if (!g || e.pointerId !== g.pid || !currentMap) return;
  if (g.area.shape !== "sphere") { const w = liveDmPoint(e); liveAreaAim(g.area, w.x, w.y); mapOverlayDraw(); }
});
$("#mapCanvas").addEventListener("pointerup", e => {
  const g = LIVE_DM_AREA, d = currentMap; if (!g || e.pointerId !== g.pid) return;
  LIVE_DM_AREA = null;
  const a = d && liveHostCurrent() && g.map === liveMapId(d) ? liveAreaClean(liveAreaOf(g.area, g.area), d) : null;
  if (a) liveAreaAdd({ id: uid("la"), ...a, map: g.map, by: "DM", owner: "dm", stamp: liveTurnNow(), pin: false });
  else mapOverlayDraw();
});
$("#mapCanvas").addEventListener("pointercancel", e => { if (LIVE_DM_AREA && e.pointerId === LIVE_DM_AREA.pid) { LIVE_DM_AREA = null; mapOverlayDraw(); } });
/* every area on the DM's map: players' blue, the DM's violet, the ones players can't see yet dashed */
function liveAreasDraw(g) {
  if (LIVE.role !== "dm" || !currentMap) return;
  const d = currentMap, id = liveMapId(d);
  g.save(); g.translate(0, TOP);
  for (const a of LIVE_AREAS) if (a.map === id) liveAreaPaint(g, a, d.W, d.H, CS, { color: a.owner === "dm" ? "#c4a1ff" : "#7dd3fc", lw: .85, dashed: !liveAreaPublic(a), label: a.by + (a.pin ? " 📌" : "") });
  if (LIVE_DM_AREA && LIVE_DM_AREA.map === id) liveAreaPaint(g, LIVE_DM_AREA.area, d.W, d.H, CS, { color: "#f6bd62", lw: .85, dashed: true });
  g.restore();
}
/* the TV picture and the Player Display (drawn at the scale of drawDungeon's canvas): the areas players can see */
function livePublicOverlay(cv, d) {
  if (!cv || !d || d !== currentMap) return;
  const list = liveAreasPublic(), bubs = liveBubblesPublic(); if (!list.length && !bubs.length) return;
  const g = cv.getContext("2d"), k = cv.width / (d.W * CS);
  g.save(); g.setTransform(k, 0, 0, k, 0, TOP * k);
  for (const a of list) liveAreaPaint(g, a, d.W, d.H, CS, { color: "#7dd3fc", lw: 1 });
  /* dice bubbles over the tokens players can see (canvas text only) */
  for (const b of bubs) liveBubbleDraw(g, b.x * CS + CS / 2, b.y * CS + CS / 2, CS * .42, b.texts, CS / 24); /* where mapDrawTokens puts the token */
  g.restore();
}
/* "Areas on the table" in the live box: who, what, ✕ and 📌 */
function liveAreasUi() {
  const box = $("#liveAreaBox"), list = $("#liveAreaList"); if (!box || !list) return;
  const d = currentMap, id = d ? liveMapId(d) : null, rows = LIVE.role === "dm" ? LIVE_AREAS.filter(a => a.map === id) : [];
  box.hidden = !rows.length;
  list.innerHTML = rows.map(a => `<li><span><b>${esc(a.by)}</b> · ${esc(LIVE_AREA_NAMES[a.shape] || "Area")} ${esc(String(a.size))} ft${a.shape === "line" ? " × " + esc(String(a.width)) + " ft" : ""}${liveAreaPublic(a) ? "" : ' <i class="muted">(only you see it)</i>'}</span>` +
    `<button class="btn sm" type="button" data-live-area-pin="${esc(a.id)}" aria-pressed="${a.pin ? "true" : "false"}" aria-label="Pin: keep it when the turn changes" title="Keep it when the turn changes">📌</button>` +
    `<button class="btn sm" type="button" data-live-area-del="${esc(a.id)}" aria-label="Remove this area">✕</button></li>`).join("");
}
$("#liveAreaList").addEventListener("click", e => {
  const pin = e.target.closest("[data-live-area-pin]"), del = e.target.closest("[data-live-area-del]");
  if (pin) { const a = LIVE_AREAS.find(x => x.id === pin.dataset.liveAreaPin); if (a) liveAreaPin(a.id, !a.pin); }
  else if (del) liveAreaRemove(del.dataset.liveAreaDel);
});
$("#liveDmArea").addEventListener("click", () => liveToolSet(MAPUI.liveTool === "area" ? null : "area"));
liveAreaPanelWire($("#liveDmAreaPanel"), LIVE_DM_AREA_ST);
/* ---- dice on the table (stage 2, task 11): a player's shared roll pops up over their hero's token for 4 s ---- */
/* the bubbles showing now, oldest first: { id (token id), map, text, at }; at most 2 a token */
const LIVE_BUBBLES = [];
const LIVE_BUBBLE_MS = 4000, LIVE_BUBBLE_EACH = 2, LIVE_BUBBLE_ALL = 40;
let liveBubbleTimer = 0;
/* { t:"roll", cid, text } from an open player: their own character (Portal.ownerOf), with a token on this map that isn't hidden,
   within the rate limit; the text trimmed, control characters out, cut to 80. Then { t:"bubble", id, text } goes to every
   player whose last scene holds that token, and the DM's map and the TV show it */
function liveOnRoll(uid, m) {
  uid = String(uid);
  const p = LIVE.peers.get(uid);
  if (!liveHostCurrent() || !m || !p || p.state !== "open" || !liveRate(uid, "roll")) return false;
  const cid = m.cid; if (typeof cid !== "string" || !cid || cid.length > 64 || typeof m.text !== "string") return false;
  if (!window.Portal || !Portal.ownerOf || Portal.ownerOf(cid) !== uid) return false;
  const d = currentMap, c = curCampForMap(); if (!d || !c) return false;
  const t = mapCampaignTokens().find(x => !x.hidden && livePartyOf(x, c)?.pcId === cid); if (!t) return false;
  const text = liveCleanText(m.text.trim(), 80).trim(); if (!text) return false;
  const id = String(t.id), mine = LIVE_BUBBLES.filter(b => b.id === id);
  if (mine.length >= LIVE_BUBBLE_EACH) LIVE_BUBBLES.splice(LIVE_BUBBLES.indexOf(mine[0]), 1);
  if (LIVE_BUBBLES.length >= LIVE_BUBBLE_ALL) LIVE_BUBBLES.shift();
  LIVE_BUBBLES.push({ id, map: liveMapId(d), text, at: Date.now() });
  for (const [u, st] of LIVE_SENT) {
    const q = LIVE.peers.get(u); if (!q || q.state !== "open") continue;
    let has = false; try { has = JSON.parse(st.scene || "{}").tokens?.some(x => x.id === id) === true; } catch { }
    if (has) liveSend(u, { t: "bubble", id, text });
  }
  liveBubblesChanged();
  return true;
}
/* the DM's map and the TV follow; the next expiry is timed */
function liveBubblesChanged() {
  clearTimeout(liveBubbleTimer); liveBubbleTimer = 0;
  if (LIVE_BUBBLES.length) liveBubbleTimer = setTimeout(liveBubblesExpire, Math.max(20, LIVE_BUBBLES[0].at + LIVE_BUBBLE_MS - Date.now() + 10));
  if (currentMap) mapOverlayDraw();
  hostSend();
}
function liveBubblesExpire() {
  liveBubbleTimer = 0;
  const now = Date.now(), n = LIVE_BUBBLES.length;
  for (let i = n - 1; i >= 0; i--) if (now - LIVE_BUBBLES[i].at >= LIVE_BUBBLE_MS) LIVE_BUBBLES.splice(i, 1);
  if (LIVE_BUBBLES.length !== n) liveBubblesChanged();
  else if (LIVE_BUBBLES.length) liveBubbleTimer = setTimeout(liveBubblesExpire, Math.max(20, LIVE_BUBBLES[0].at + LIVE_BUBBLE_MS - now + 10));
}
/* another map: its bubbles go */
function liveBubblesSweep() {
  const id = currentMap ? liveMapId(currentMap) : null, n = LIVE_BUBBLES.length;
  for (let i = n - 1; i >= 0; i--) if (LIVE_BUBBLES[i].map !== id) LIVE_BUBBLES.splice(i, 1);
  if (LIVE_BUBBLES.length !== n) liveBubblesChanged();
}
/* Go live, End, or losing the table: none, and no timer */
function liveBubblesReset() {
  clearTimeout(liveBubbleTimer); liveBubbleTimer = 0;
  if (!LIVE_BUBBLES.length) return;
  LIVE_BUBBLES.length = 0; if (currentMap) mapOverlayDraw(); hostSend();
}
/* token id -> its bubbles' texts (oldest first), for this map's tokens players may see: never a hidden one */
function liveBubblesFor(tokens) {
  const d = currentMap, out = new Map(); if (!d || !LIVE_BUBBLES.length) return out;
  const id = liveMapId(d), now = Date.now();
  for (const b of LIVE_BUBBLES) {
    if (b.map !== id || now - b.at >= LIVE_BUBBLE_MS) continue;
    const t = tokens.find(x => String(x.id) === b.id); if (!t || t.hidden) continue;
    if (!out.has(b.id)) out.set(b.id, { t, texts: [] });
    out.get(b.id).texts.push(b.text);
  }
  return out;
}
/* the bubbles the TV and the Player Display show (and what the Player Display's redraw watches) */
function liveBubblesPublic() { return liveHostCurrent() ? [...liveBubblesFor(tokenPublic()).values()].map(v => ({ id: String(v.t.id), x: v.t.x, y: v.t.y, texts: v.texts })) : []; }
/* on the DM's map overlay (map units, the grid starting at TOP) */
function liveBubblesDraw(g) {
  if (LIVE.role !== "dm" || !currentMap) return;
  for (const { t, texts } of liveBubblesFor(mapCampaignTokens()).values()) liveBubbleDraw(g, t.x * CS + CS / 2, TOP + t.y * CS + CS / 2, CS * .42, texts, CS / 24);
}
liveOn("roll", (m, uid) => { if (LIVE.role === "dm") liveOnRoll(uid, m); });
/* another tab (or this one after a reload) started hosting: this tab stops without ending the new table */
function liveTakenOver() {
  liveDropAll();
  LIVE.role = null; LIVE.sid = null; LIVE.camp = null; LIVE.tracker = null; liveBeatStop(); LIVE_SENT.clear(); liveMoveReset(); liveResumeClear(); liveWakeSync(); liveUi();
  if (typeof toast === "function") toast("Hosting moved to another tab.");
}
/* the server says this tab's table is off (ended in another tab, or no heartbeat got through for 3 minutes) */
function liveHostClosed() {
  liveDropAll();
  LIVE.role = null; LIVE.sid = null; LIVE.camp = null; LIVE.tracker = null; liveBeatStop(); LIVE_SENT.clear(); liveMoveReset(); liveResumeClear(); liveWakeSync(); liveUi();
  if (typeof toast === "function") toast("The live table has closed. Press Go live to open it again.");
}
/* the Run mode controls */
function liveUi() {
  const box = $("#liveBox"); if (!box) return;
  const on = LIVE.role === "dm", can = !!(window.Portal && Portal.linkedTrackerId && Portal.linkedTrackerId());
  box.hidden = false; /* always shown in Run mode: Go live explains what is missing */
  if (typeof hostTools === "function") { hostTools(); if (currentMap) drawMapDM(); }
  $("#liveGo").hidden = on; $("#liveEnd").hidden = !on; $("#liveLock").hidden = !on; $("#liveBlackout").hidden = !on; $("#liveBlackout").textContent = LIVE.blackout ? "End blackout" : "Blackout"; $("#liveBlackout").setAttribute("aria-pressed", String(!!LIVE.blackout)); $("#liveEnforce").hidden = !on;
  $("#liveEnforce").setAttribute("aria-pressed", String(!!LIVE.enforce)); $("#liveEnforce").classList.toggle("primary", !!LIVE.enforce);
  const et = $("#liveEndTurnOn"), etOn = LIVE.endTurn !== false; et.hidden = !on; et.setAttribute("aria-pressed", String(etOn)); et.classList.toggle("primary", etOn);
  $("#liveLock").textContent = LIVE.locked ? "Unlock player movement" : "Lock player movement"; $("#liveLock").setAttribute("aria-pressed", String(!!LIVE.locked));
  const n = [...LIVE.peers.values()].filter(p => p.state === "open").length;
  $("#liveStatus").textContent = on ? "You're live. " + (n ? "" : "Nobody has joined yet. ") + "Players only see what you reveal." : "Signed-in players join from their own screens and move their own heroes. You keep the fog.";
  liveMoreUi(); livePlayersUi(); livePermUi(); liveToolUi();
}
/* who is at the table: one row per player who joined this session, and each removed player */
function livePlayerState(uid) {
  if (LIVE_REMOVED.has(uid)) return "removed";
  const p = LIVE.peers.get(uid);
  if (p && p.state === "open") return p.unsteady ? "reconnecting…" : "connected";
  return "left";
}
function livePlayersUi() {
  if (typeof runSetupUi === "function") runSetupUi();
  const list = $("#livePlayers"); if (!list) return;
  const rows = [...LIVE_PLAYER_NAMES].filter(([uid]) => !LIVE_REMOVED.has(uid)).concat([...LIVE_REMOVED])
    .map(([uid, name]) => [uid, String(LIVE.peers.get(uid)?.name || name || "Player")]).sort((a, b) => a[1].localeCompare(b[1]));
  list.hidden = !rows.length;
  list.innerHTML = rows.map(([uid, name]) => {
    const st = livePlayerState(uid), out = st === "removed";
    return `<li><b>${esc(name)}</b><span class="live-state" data-state="${esc(st)}">${esc(st)}</span>` +
      (out ? `<button class="btn sm" type="button" data-live-unblock="${esc(uid)}" aria-label="Let ${esc(name)} back in">Let back in</button>` : `<button class="btn sm" type="button" data-live-remove="${esc(uid)}" aria-label="Remove ${esc(name)}">Remove</button>`) + "</li>";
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
  LIVE_REMOVED.set(uid, name); LIVE_BLOCK_OK.add(uid); liveForget(uid);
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
/* Stage 5A: the server's removed list belongs to one session. A table resumed after a reload is a new session, so every
   removed player it hasn't been told about is sent again: before the first offers are read (liveHostStart), and on each
   heartbeat while one failed. Until the server knows, the DM's page itself answers no offer from them (liveAnswer). */
let liveBlockBusy = false;
async function liveBlockSync() {
  if (liveBlockBusy || LIVE.role !== "dm" || !LIVE.sid || !LIVE.camp) return;
  liveBlockBusy = true;
  try {
    const sid = LIVE.sid, cid = LIVE.camp;
    for (const uid of [...LIVE_REMOVED.keys()]) {
      if (LIVE_BLOCK_OK.has(uid)) continue;
      const r = await Portal.api(livePath("/block", cid), { method: "PUT", body: { sid, uid, on: true } });
      if (LIVE.role !== "dm" || LIVE.sid !== sid) return;
      if (!r.ok) continue; /* stays removed here; told again on the next heartbeat */
      if (LIVE_REMOVED.has(uid)) LIVE_BLOCK_OK.add(uid);
      else await Portal.api(livePath("/block", cid), { method: "PUT", body: { sid, uid, on: false } }); /* let back in meanwhile */
    }
  } catch (e) { console.error("live block", e); }
  finally { liveBlockBusy = false; }
}
/* Let back in: the server takes them off its list; they join again from their own screen */
async function liveUnblock(uid) {
  uid = String(uid || "");
  if (!liveHostCurrent() || !LIVE_REMOVED.has(uid)) return false;
  const r = await Portal.api(livePath("/block"), { method: "PUT", body: { sid: LIVE.sid, uid, on: false } });
  if (!r.ok) { toast("Couldn't let them back in. Try again."); return false; }
  const name = LIVE_REMOVED.get(uid); LIVE_REMOVED.delete(uid); LIVE_BLOCK_OK.delete(uid);
  LIVE_PLAYER_NAMES.set(uid, name); /* listed as "left" until they join again */
  liveUi(); liveResumeSave();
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
/* Go live: the button's path, and the path a reload's resume takes (restore puts the saved settings back after the reset and
   before the table opens, so no player is ever sent a scene without them). True when the table is on. */
async function liveGoLive(restore, quiet) {
  if (LIVE.role === "dm") return false;
  if (!currentMap) { toast("Open a map first."); return false; }
  const b = $("#liveGo"); b.disabled = true; let ok = false;
  try {
    const linked=Portal.linkedTrackerId();
    if (!linked) throw new Error("Link this map to a campaign before going live.");
    if (!curCampForMap()) selectMapCampaign(linked);
    if (curCampForMap()?.id !== linked) throw new Error("Switch to this map’s campaign before going live.");
    hostLoad(currentMap);
    LIVE_SENT.clear(); LIVE.locked = false; LIVE.blackout = false; liveMoveReset();
    if (restore) restore();
    await liveHostStart();
    ok = true;
    /* the screen is kept awake where the browser can (liveWakeSync); only a phone that can't is warned */
    if (quiet) { /* the caller says its own words */ }
    else if (!liveWakeCan() && window.matchMedia && matchMedia("(pointer: coarse)").matches && innerWidth < 700) toast("Hosting from a phone works, but the table stops if this screen sleeps. A laptop is steadier.");
    else toast("You're live. Players can join the table.");
  } catch (e) { if (restore) { LIVE.locked = false; LIVE.blackout = false; liveMoveReset(); } toast(e.message || "Couldn't go live."); }
  b.disabled = false; liveUi(); liveRefresh();
  return ok;
}
$("#liveGo").addEventListener("click", () => { liveGoLive(); });
$("#liveEnd").addEventListener("click", async () => { await liveHostStop(); LIVE_SENT.clear(); liveUi(); toast("The live table has ended."); });
$("#liveLock").addEventListener("click", () => { LIVE.locked = !LIVE.locked; liveUi(); liveRefresh(); });
$("#liveBlackout").addEventListener("click", () => { LIVE.blackout = !LIVE.blackout; liveUi(); liveRefresh(); });
$("#liveEnforce").addEventListener("click", () => { LIVE.enforce = !LIVE.enforce; liveUi(); liveRefresh(); });
$("#liveEndTurnOn").addEventListener("click", () => { LIVE.endTurn = LIVE.endTurn === false; liveUi(); liveRefresh(); toast(LIVE.endTurn ? "Players can end their own turn from their screens." : "Only you end turns now."); });
/* Test my connection (stage 5B): works with or without a table, and starts none */
$("#liveTest").addEventListener("click", async () => {
  const b = $("#liveTest"), out = $("#liveTestOut"); if (b.disabled) return;
  b.disabled = true; out.hidden = false; out.replaceChildren(); out.removeAttribute("data-direct"); out.removeAttribute("data-relay"); out.dataset.state = "testing";
  const wait = document.createElement("li"); wait.textContent = "Testing… this takes a few seconds."; out.appendChild(wait);
  let t = null; try { t = await liveConnTest(); } catch (e) { console.error("live test", e); }
  out.replaceChildren();
  for (const line of liveConnTestText(t)) { const li = document.createElement("li"); li.textContent = line; out.appendChild(li); }
  out.dataset.state = t && t.ok ? "done" : "failed";
  if (t && t.ok) { out.dataset.direct = t.direct; out.dataset.relay = t.relay; }
  b.disabled = false;
});
/* ---- resume after a reload (stage 5A, 2026-12-21) ----
   A reload ends the table (the connections die with the page). This tab keeps a small snapshot in sessionStorage, so the same
   tab, back within 3 minutes as the same DM of the same campaign, opens the same map in Run and goes live again by itself;
   the players' pages rejoin by themselves. The one-session settings come back with it: the movement lock, Enforce speed,
   Blackout, the End turn switch (stage 5B), movement grants, and the spell areas that are the DM's or pinned (a player's pinned area keeps its owner).
   The removed players come back too: the server's list belongs to the old session, so the new one is told again before
   any offer is answered (liveBlockSync). The DM's End, a closed table, a takeover and signing out remove the snapshot: a
   DM who pressed End never resumes. Tab-only state: never in backups. */
const LIVE_RESUME_KEY = "dmforge.liveResume.v1.", LIVE_RESUME_MS = 3 * 60 * 1000;
let liveResumeLast = "", liveResumeAt = 0, liveResumeGen = null;
function liveResumeKey() { const u = window.Portal && Portal.userId && Portal.userId(); return u ? LIVE_RESUME_KEY + u : null; }
function liveResumeSnap() {
  const d = currentMap; if (LIVE.role !== "dm" || !LIVE.sid || !LIVE.camp || !LIVE.tracker || !d) return null;
  const map = LIVE.mapId || liveMapId(d);
  /* a generated map is rebuilt from its settings, so one that was never saved can still be opened again */
  if (liveMapId(d) === map && d.kind !== "image" && d.kind !== "drawn") liveResumeGen = { map, gen: { ...d.params } };
  const s = { v: 1, camp: LIVE.camp, tracker: LIVE.tracker, map, locked: !!LIVE.locked, enforce: !!LIVE.enforce, blackout: !!LIVE.blackout, endTurn: LIVE.endTurn !== false, doors: LIVE.doors !== false, draw: LIVE.draw === true, grants: [], areas: [], removed: [] };
  for (const [u, name] of LIVE_REMOVED) if (s.removed.length < 100) s.removed.push({ uid: u, name });
  if (liveResumeGen && liveResumeGen.map === map) s.gen = liveResumeGen.gen;
  /* a drawn map with edits since it was opened lives in the editor's draft; an untouched saved one doesn't */
  if (d.kind === "drawn" && typeof medDraftOf !== "undefined" && medDraftOf === d) s.draft = true;
  /* a World place's map keeps its place, so "Save to a World place" still points at it */
  if (MAPLINK.place && typeof wp === "function" && wp(MAPLINK.place)) s.place = String(MAPLINK.place);
  for (const [tok, players] of LIVE_MOVE_GRANTS) for (const u of players) if (s.grants.length < 60) s.grants.push({ tok, uid: u, name: LIVE_PLAYER_NAMES.get(u) || "Player" });
  for (const a of LIVE_AREAS) if (a.owner === "dm" || a.pin) s.areas.push({ ...liveAreaShown(a), map: a.map, owner: a.owner, stamp: a.stamp || null, pin: !!a.pin });
  return s;
}
/* written when a setting changes (every change ends in liveRefresh), on the heartbeat and as the page goes away */
function liveResumeSave(force) {
  const k = liveResumeKey(), s = liveResumeSnap(); if (!k || !s) return;
  const body = JSON.stringify(s), now = Date.now();
  if (!force && body === liveResumeLast && now - liveResumeAt < 15000) return;
  liveResumeLast = body; liveResumeAt = now; s.at = now;
  try { sessionStorage.setItem(k, JSON.stringify(s)); } catch { /* full or blocked: only the resume is lost */ }
}
function liveResumeKeys() { const out = []; try { for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (k && k.startsWith(LIVE_RESUME_KEY)) out.push(k); } } catch { } return out; }
function liveResumeClear() { liveResumeLast = ""; liveResumeGen = null; for (const k of liveResumeKeys()) { try { sessionStorage.removeItem(k); } catch { } } }
/* the snapshot as read back: only its known fields, or null */
function liveResumeRead(k) {
  let s = null; try { s = JSON.parse(sessionStorage.getItem(k) || "null"); } catch { return null; }
  const str = (v, n) => typeof v === "string" && v.length > 0 && v.length <= n;
  if (!s || typeof s !== "object" || s.v !== 1 || !str(s.camp, 120) || !str(s.tracker, 120) || !str(s.map, 400) || !Number.isFinite(s.at)) return null;
  const age = Date.now() - s.at; if (age < 0 || age >= LIVE_RESUME_MS) return null;
  return s;
}
/* put the settings back: called inside liveGoLive, after its reset. Everything is checked again against the map that is open */
function liveResumeApply(s) {
  const d = currentMap; if (!d) return;
  LIVE.locked = s.locked === true; LIVE.enforce = s.enforce === true; LIVE.blackout = s.blackout === true;
  LIVE.endTurn = s.endTurn !== false; /* stage 5B: on unless the DM switched it off (a snapshot from before 5B has no field: on) */
  LIVE.doors = s.doors !== false; LIVE.draw = s.draw === true; /* stage 5C: players open doors (on unless switched off), players draw (off unless switched on). Drawings are never kept */
  const toks = mapCampaignTokens(), str = (v, n) => typeof v === "string" && v.length > 0 && v.length <= n;
  /* removed players stay removed: the new session is told before any offer is answered (liveHostStart, liveBlockSync) */
  /* ids of at most 64 characters, the server's own limit for /live/block: a longer one would be refused there on every heartbeat */
  for (const r of Array.isArray(s.removed) ? s.removed.slice(0, 100) : []) if (r && str(r.uid, 64)) LIVE_REMOVED.set(r.uid, liveCleanText(r.name, 40) || "Player");
  for (const g of Array.isArray(s.grants) ? s.grants.slice(0, 60) : []) {
    if (!g || !str(g.tok, 80) || !str(g.uid, 120) || LIVE_REMOVED.has(g.uid)) continue;
    const t = toks.find(t => String(t.id) === g.tok); if (!t) continue;
    let set = LIVE_MOVE_GRANTS.get(g.tok); if (!set) LIVE_MOVE_GRANTS.set(g.tok, set = new Set());
    set.add(g.uid); LIVE_MOVE_TOKEN_NAMES.set(g.tok, String(t.name)); LIVE_PLAYER_NAMES.set(g.uid, liveCleanText(g.name, 40) || "Player");
  }
  for (const a of Array.isArray(s.areas) ? s.areas.slice(0, LIVE_AREA_ALL) : []) {
    if (!a || a.map !== liveMapId(d) || !str(a.id, 40) || LIVE_AREAS.some(x => x.id === a.id)) continue;
    const owner = a.owner === "dm" ? "dm" : str(a.owner, 120) ? a.owner : null, c = liveAreaClean(a, d);
    if (!c || !owner || (owner !== "dm" && a.pin !== true)) continue;
    LIVE_AREAS.push({ id: a.id, ...c, map: a.map, by: owner === "dm" ? "DM" : liveCleanText(a.by, 40) || "Player", owner, stamp: str(a.stamp, 160) ? a.stamp : null, pin: a.pin === true });
  }
}
/* The map as it was live, not an older saved copy: a generated map from the settings in the snapshot (its look, name and
   level as they were), a drawn map from the editor's draft when that is the same map, otherwise the saved map with this
   id (the linked campaign's first). */
async function liveResumeOpenMap(s) {
  const idOf = m => { try { return fogKey(m); } catch { return null; } };
  const draft = typeof medDraft === "function" ? medDraft() : null;
  if (s.gen && typeof s.gen === "object" && idOf(s.gen) === s.map) {
    const g = s.gen, t = (v, n) => String(v == null ? "" : v).slice(0, n);
    mapShowBuild(); medStop();
    setMapForm({ style: t(g.style, 40), name: t(g.name, 60), theme: t(g.theme, 40), size: t(g.size, 20), rooms: +g.rooms || 10, level: +g.level || 1, party: +g.party || 4, seed: t(g.seed, 60) });
    HOST.key = null; renderMap();
  }
  else if (s.draft === true && draft && draft.kind === "drawn" && idOf(draft) === s.map) { medOpen(draft); medDraftOf = currentMap; }
  else {
    const own = "c:" + s.tracker, pick = mapLibAll().filter(x => idOf(x.m) === s.map).sort((a, b) => (b.from === own) - (a.from === own))[0];
    if (pick) await pick.open();
  }
  const back = !!currentMap && liveMapId(currentMap) === s.map;
  /* whichever way the map came back, a World place's map keeps its place */
  if (back && typeof s.place === "string" && s.place.length <= 80 && typeof wp === "function" && wp(s.place)) { MAPLINK.place = s.place; mapPlaceFill(); }
  return back;
}
const LIVE_RESUME_FAIL = "The live table didn't come back. Press Go live.";
/* signing out (portal.js): the table ends and nothing is left to resume when someone signs back in on this tab */
async function liveSignOut() {
  try { if (LIVE.role === "dm") { await liveHostStop(); LIVE_SENT.clear(); liveUi(); } } catch (e) { console.error("live sign-out", e); }
  liveResumeClear();
}
async function liveResumeGo(s) {
  try {
    /* A duplicated tab carries a copy of this snapshot: never take over a table that is still on. After a real reload the
       old page's goodbye has ended it; that goodbye gets a moment to land. One read, up to three times, then nothing more. */
    for (let i = 0; ; i++) {
      const g = await Portal.api(livePath("", s.camp));
      if (!g.ok || !g.data) { liveResumeClear(); toast(LIVE_RESUME_FAIL); return false; }
      if (!g.data.on) break;
      if (i >= 2) { liveResumeClear(); return false; }
      await new Promise(r => setTimeout(r, 1200));
    }
    if (LIVE.role) return false; /* the DM pressed Go live meanwhile: that table keeps its own snapshot */
    if (Portal.campId() !== s.camp || !Portal.isDM() || Portal.linkedTrackerId() !== s.tracker) { liveResumeClear(); return false; }
    if (location.hash !== "#map") { location.hash = "map"; await new Promise(r => setTimeout(r, 60)); }
    const opened = await liveResumeOpenMap(s);
    if (LIVE.role) return false;
    if (!opened) { liveResumeClear(); toast("The live table stopped when the page reloaded. Open its map and press Go live."); return false; }
    selectMapCampaign(s.tracker); mapMode("run");
    const ok = await liveGoLive(() => liveResumeApply(s), true);
    if (!ok) { liveResumeClear(); return false; }
    toast("You're live again after the reload. Players rejoin by themselves.");
    liveUi(); if (currentMap) mapOverlayDraw(); liveResumeSave(true);
    /* the party's sheets may still be loading: the scenes are worked out again once they are in (sent only if they changed) */
    for (const ms of [2000, 6000]) setTimeout(liveRefresh, ms);
    return true;
  } catch (e) { console.error("live resume", e); liveResumeClear(); toast(LIVE_RESUME_FAIL); return false; }
}
/* start-up: only when this tab holds a snapshot. Waits on this page's own state (no network) for the sign-in, the campaign and
   the DM's Tracker to load, for at most 30 s */
function liveResumeBoot() {
  if (!liveResumeKeys().length) return;
  const t0 = Date.now();
  const tick = () => {
    if (!liveResumeKeys().length || LIVE.role) return; /* ended meanwhile, or the DM was quicker */
    if (Date.now() - t0 > 30000) { liveResumeClear(); if (window.Portal && Portal.userId && Portal.userId()) toast(LIVE_RESUME_FAIL); return; } /* signed in, but the campaign or the Tracker never loaded */
    const P = window.Portal, u = P && P.userId && P.userId();
    if (!u || !P.cloud || !P.campId()) { setTimeout(tick, 250); return; }
    const s = liveResumeRead(LIVE_RESUME_KEY + u);
    if (!s || s.camp !== P.campId() || !P.isDM()) { liveResumeClear(); return; } /* too old, another account, or another campaign */
    if ((typeof Cloud !== "undefined" && !Cloud.on) || P.linkedTrackerId() !== s.tracker || !Store.get(s.tracker)) { setTimeout(tick, 250); return; }
    liveResumeGo(s);
  };
  setTimeout(tick, 0);
}
liveResumeBoot();
/* players on the table don't ask the change counter: after each of the DM page's own reads, every connected player is handed
   the counter just read (portal.js calls this; a failed read passes null and sends nothing). Hosting also counts as active. */
function liveOnDmPulse(p) { if (liveHostCurrent() && p && typeof p === "object") liveSendAll(() => ({ t: "pulse", p })); }
function liveHosting() { return LIVE.role === "dm"; }

/* ---- condition markers (stage 2, task 10): the DM's chooser, and writing a condition where it lives ---- */
/* one of the 14 conditions on or off on a character: a standard sheet through pcCondToggle; a Gestalt one just its conds.
   Doesn't save. Both sides use it: the DM's chooser on a hero, a player's Status panel on their own character */
function liveCondWrite(pc, k, on) {
  if (!pc || !CONDS.some(([x]) => x === k)) return { ok: false, msg: "That isn't a condition." };
  if (pcUsesStandardRules(pc)) return pcCondToggle(pc, k, on);
  const cs = { ...(pc.conds || {}) }; if (on) cs[k] = true; else delete cs[k]; pc.conds = cs;
  return { ok: true, msg: "" };
}
/* the DM sets a condition on a token: a hero's sheet (and on removal the fight's entries for it too, so the TV strip agrees),
   a linked foe's fight conditions, or the token's own t.conds */
function liveCondSet(t, k, on) {
  const tok = t && HOST.tokens.find(x => x.id === t.id);
  if (!tok || !CONDS.some(([x]) => x === k)) return { ok: false, msg: "" };
  const c = curCampForMap(), f = tokMarkFight(c), s = tokMarkSrc(tok, c);
  let r = { ok: true, msg: "" };
  if (s.kind === "hero") {
    r = liveCondWrite(s.pc, k, on);
    if (r.ok) {
      const w = !on && f && f.c.id === c.id ? fightWho(f.c, f.e, "pc:" + s.p.id) : null;
      if (w) { for (const cd of fightCondList(f.e, w).filter(x => x.k === k)) fightRemoveCond(f.c, f.e, w, cd.id); Store.save(f.c); rerenderEnc(f.c, f.e); }
      pcPersist();
    }
  } else if (s.kind === "foe") {
    const list = fightCondList(s.e, s.w);
    if (on) { if (!list.some(x => x.k === k) && !fightAddCond(c, s.e, s.w, { k, ends: "removed" })) r = { ok: false, msg: "" }; }
    else for (const cd of list.filter(x => x.k === k)) fightRemoveCond(c, s.e, s.w, cd.id);
    Store.save(c); rerenderEnc(c, s.e); /* redraws the fight window when it shows this fight */
  } else {
    const cs = (Array.isArray(tok.conds) ? tok.conds : []).filter(x => x !== k && CONDS.some(([y]) => y === x));
    if (on) cs.push(k);
    if (cs.length) tok.conds = cs; else delete tok.conds;
  }
  if (r.msg) toast(r.msg);
  tokChanged();
  return r;
}
/* the chooser's contents: the 14 conditions as toggles; Concentrating and Exhaustion shown but changed on the sheet or in the fight window */
function liveCondChooser(t) {
  const c = curCampForMap(), info = tokMarkInfo(t, c, tokMarkFight(c)), on = info.keys;
  const where = info.src.kind === "hero" ? "Changes the hero's character sheet." : info.src.kind === "foe" ? "Changes this creature in its fight." : "Kept on this token.";
  const ro = [on.includes("conc") ? "Concentrating" : "", on.includes("exhaustion") ? liveMarkName("exhaustion", info.exh) : ""].filter(Boolean);
  return `<h3 id="liveCondTitle">Conditions: ${esc(t.name)}</h3><p class="hint">${esc(where)} Players see the names only.</p>
    <div class="live-cond-grid" role="group" aria-label="Conditions">${CONDS.map(([k, l, d]) => `<button class="btn${on.includes(k) ? " primary" : ""}" type="button" data-live-cond="${esc(k)}" aria-pressed="${on.includes(k)}" title="${esc(d)}">${esc(l)}</button>`).join("")}</div>
    ${ro.length ? `<p class="hint">${ro.map(esc).join(" · ")}: ended on the sheet or in the fight window.</p>` : ""}`;
}
let LIVE_COND_TOK = null;
function liveCondShow() {
  const t = HOST.tokens.find(x => x.id === LIVE_COND_TOK), body = $("#liveCondBody");
  if (!t || !body) { liveCondClose(); return; }
  body.innerHTML = liveCondChooser(t);
}
function liveCondOpen(id) {
  if (!HOST.tokens.some(x => x.id === id)) return;
  LIVE_COND_TOK = id; liveCondShow();
  const m = $("#liveCondModal"); m.classList.add("open"); m.querySelector("[data-live-cond]")?.focus();
}
function liveCondClose() {
  const m = $("#liveCondModal"), id = LIVE_COND_TOK; if (!m) return;
  m.classList.remove("open"); LIVE_COND_TOK = null;
  if (id) document.querySelector(`#tokList [data-tokmarks="${CSS.escape(id)}"]`)?.focus();
}
$("#liveCondModal").addEventListener("click", e => {
  if (e.target.id === "liveCondModal" || e.target.closest("#liveCondClose")) { liveCondClose(); return; }
  const b = e.target.closest("[data-live-cond]"); if (!b) return;
  const t = HOST.tokens.find(x => x.id === LIVE_COND_TOK); if (!t) { liveCondClose(); return; }
  const k = b.dataset.liveCond;
  liveCondSet(t, k, b.getAttribute("aria-pressed") !== "true");
  liveCondShow(); $(`#liveCondBody [data-live-cond="${CSS.escape(k)}"]`)?.focus();
});
$("#liveCondModal").addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); liveCondClose(); } });

/* ---- the Run screen's setup list (2026-12-17): what is missing before players can see anything, each with a button that fixes it ---- */
function runSetupState() {
  const d = currentMap, linked = window.Portal && Portal.linkedTrackerId ? Portal.linkedTrackerId() : null, on = LIVE.role === "dm";
  let floor = 0, shown = 0;
  if (d && HOST.fog && HOST.key === fogKey(d.params)) for (let i = 0; i < d.grid.length; i++) if (d.grid[i] > 0) { floor++; if (HOST.fog[i]) shown++; }
  const ft = d && typeof liveTableFight === "function" ? liveTableFight() : null;
  return { d, linked, on, floor, shown, linkedOk: !!d && !!linked && curCampForMap()?.id === linked, players: on ? [...LIVE.peers.values()].filter(p => p.state === "open").length : 0, fight: ft };
}
function runSetupUi() {
  const box = document.getElementById("runSetup"); if (!box) return;
  const st = runSetupState(), rows = [];
  const row = (ok, text, btns) => rows.push({ ok, text, btns });
  row(!!st.d, st.d ? "Map: " + String(st.d.params.name || "open") : "Pick a map to run", st.d ? [] : [["list", "Your maps"]]);
  row(!!st.linked && st.linkedOk, !st.linked ? "Sign in as the DM of a campaign to go live (the table needs your campaign)" : st.linkedOk ? "Campaign linked" : "This map isn't using your campaign yet", st.linked && !st.linkedOk && st.d ? [["campaign", "Use my campaign"]] : []);
  const pct = st.floor ? Math.round(100 * st.shown / st.floor) : 0;
  row(st.shown > 0, !st.d ? "Reveal what players can see" : st.shown ? "Revealed: " + pct + "% of the map" : "Nothing revealed yet. Players would see only black", st.d ? [["entrance", "Reveal the entrance"], ["all", "Reveal all"]] : []);
  row(st.on && st.players > 0, st.on ? (st.players ? st.players + " player" + (st.players > 1 ? "s" : "") + " at the table" : "You're live. Waiting for players to join") : "Press Go live, then players join from their own screens", []);
  const f = st.fight;
  rows.push({ ok: !!f, text: f ? "Fight running: round " + (f.e.round || 1) + ". Players see the turn order" : "No fight yet. Start one from the Tracker and more options appear here", btns: f && st.d ? [["foes", "Add foes to the map"]] : [], fight: true });
  const sig = JSON.stringify(rows);
  if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.replaceChildren();
  for (const r of rows) {
    const li = document.createElement("li"); li.className = r.ok ? "ok" : "todo";
    const t = document.createElement("span"); t.textContent = (r.ok ? "✓ " : "○ ") + r.text; li.appendChild(t);
    for (const [k, label] of r.btns) { const b = document.createElement("button"); b.type = "button"; b.className = "btn sm"; b.dataset.runFix = k; b.textContent = label; li.appendChild(b); }
    box.appendChild(li);
  }
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-run-fix]"); if (!b) return;
  const k = b.dataset.runFix, d = currentMap;
  if (k === "list") { mapMode("list"); return; }
  if (k === "campaign") { const l = Portal.linkedTrackerId && Portal.linkedTrackerId(); if (l) { selectMapCampaign(l); hostLoad(d); runSetupUi(); } return; }
  if (!d) return;
  hostLoad(d);
  if (k === "all") { fogSnap(); HOST.fog.fill(1); fogChanged(); }
  else if (k === "entrance") { const o = d.rooms[0], tmp = new Uint8Array(d.W * d.H); if (o && fogRevealRoom(d, tmp, o.cx, o.cy)) { fogSnap(); tmp.forEach((on, i) => { if (on) HOST.fog[i] = 1; }); fogChanged(); } else toast("Use the Reveal tools on the map to uncover a room."); }
  else if (k === "foes") { const t = document.getElementById("tokFight"); if (t) t.click(); }
});

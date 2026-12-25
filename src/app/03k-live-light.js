/* The Live table's dynamic lighting, the DM's side (stage 3, 2026-12-16): the map's lighting settings, doors, lights, what each player
   can see, what they have seen before, "View as player". The rules are in 03j-live-sight.js; what is sent is built in liveSceneFor
   (03g). Settings live in HOST.light and are saved with the map's fog (fogStorePut). Nothing here is ever sent to a player except
   the finished masks: the squares they see now (lit), which of those are in dim light (dim, 2026-12-23) and the squares they may
   draw (fog). The torch the DM has selected (LIVE_LSEL) is this page's only: never saved, never sent. */
const LIVE_LIGHT_DEFAULT = () => ({ on: false, ambient: "lit", seen: true, lights: [], open: [], locked: [] });
const LIVE_FOGS = new Map(); /* uid -> the fog mask last built for them (what their picture is baked from) */
let LIVE_LC = null, LIVE_SEEN_DIRTY = 0, LIVE_VIEW_AS = "", LIVE_PLACE = { b: 20, d: 20 }, LIVE_LSEL = null, LIVE_LTYPE = null;

/* the saved shape, cleaned: a bad or old save never breaks the table */
function liveLightSettings(raw) {
  const o = LIVE_LIGHT_DEFAULT(); if (!raw || typeof raw !== "object") return o;
  o.on = raw.on === true; o.ambient = raw.ambient in LIVE_AMBIENT ? raw.ambient : "lit"; o.seen = raw.seen !== false;
  if (Array.isArray(raw.lights)) o.lights = raw.lights.slice(0, 60).map(l => { const c = liveLightCleanFt(l); return c && Number.isInteger(+l.x) && Number.isInteger(+l.y) ? { x: +l.x, y: +l.y, ...c } : null; }).filter(Boolean);
  if (Array.isArray(raw.open)) o.open = raw.open.filter(k => /^\d{1,4},\d{1,4}$/.test(String(k))).slice(0, 400).map(String);
  /* stage 5C: the doors the DM locked (players can't open them; the DM still can). The same keys as open */
  if (Array.isArray(raw.locked)) o.locked = [...new Set(raw.locked.filter(k => typeof k === "string" && /^\d{1,4},\d{1,4}$/.test(k)))].slice(0, 400);
  return o;
}
/* blinded or unconscious: from the hero's sheet, or the token's own markers */
function liveTokBlind(t) { const c = curCampForMap(), p = livePartyOf(t, c), pc = p && p.pcId ? partyPCById(p.pcId) : null, cd = (pc && pc.conds) || {}; return !!(cd.blinded || cd.unconscious) || (Array.isArray(t.conds) && t.conds.some(k => k === "blinded" || k === "unconscious")); }
function liveLightOf() { if (!HOST.light) HOST.light = LIVE_LIGHT_DEFAULT(); if (!Array.isArray(HOST.light.locked)) HOST.light.locked = []; return HOST.light; }
function liveLightHasWalls(d) { return !!d && (d.kind !== "image" || (Array.isArray(d.walls) && d.walls.length > 0)); }
function liveLightActive(d) { return !!d && liveLightOf().on && liveLightHasWalls(d); }
function liveFloorFn(d) { if (d.kind === "image") return () => true; const { W, H, grid } = d; return (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] > 0; }
/* the doors the DM can open: all of a generated or drawn map's doors, except secret ones nobody has found */
function liveDoorList(d) {
  if (!d || d.kind === "image" || !Array.isArray(d.doors)) return [];
  const found = HOST.key === fogKey(d.params) ? HOST.found : new Set();
  return d.doors.filter(dr => !dr.secret || found.has(dr.x + "," + dr.y)).map((dr, i) => ({ k: dr.x + "," + dr.y, dr, n: i + 1 }));
}
/* the map's walls, plus every closed door as a wall */
function liveLightWalls(d) {
  const walls = mapVttWalls(d).slice(), open = new Set(liveLightOf().open);
  for (const o of liveDoorList(d)) if (!open.has(o.k)) walls.push(mapDoorEdge(o.dr));
  return walls;
}
/* one pass of the maths for the whole table: walls, light levels, each token's mask on demand. Kept for a moment and while nothing moved */
function liveLightCompute(d) {
  if (!liveLightActive(d)) return null;
  const L = liveLightOf(), toks = mapCampaignTokens();
  const sig = [HOST.key, [...HOST.found].sort().join(";"), L.open.join(";"), L.ambient, JSON.stringify(L.lights), d.W, d.H, (d.walls || []).length,
    toks.map(t => [t.id, t.x, t.y, t.size || 1, t.light ? t.light.b + "/" + t.light.d : 0, t.dv === undefined ? "" : t.dv, t.hidden ? 1 : 0, liveTokBlind(t) ? 1 : 0].join(",")).join("|")].join("#");
  if (LIVE_LC && LIVE_LC.d === d && LIVE_LC.sig === sig && Date.now() - LIVE_LC.at < 1500) return LIVE_LC;
  const W = d.W, H = d.H, floor = liveFloorFn(d), idx = liveWallIndex(W, H, liveLightWalls(d)), levels = new Uint8Array(W * H).fill(LIVE_AMBIENT[L.ambient]);
  if (L.ambient !== "lit") {
    for (const l of L.lights) liveLightLevels(idx, l.x, l.y, l, floor, levels);
    for (const t of toks) { if (t.hidden) continue; /* a hidden creature's torch would show where it is */ const l = liveLightCleanFt(t.light); if (l) { const o = ((t.size || 1) - 1) / 2; liveLightLevels(idx, t.x + o, t.y + o, l, floor, levels); } }
  }
  const c = curCampForMap(), masks = new Map(), sights = new Map();
  /* sight(t): what that token sees, 0 not, 1 in dim light, 2 in bright; mask(t): the same as a yes or no */
  const cc = { d, sig, at: Date.now(), W, H, idx, floor, levels, mask(t) {
    const k = String(t.id); let m = masks.get(k);
    if (!m) { m = cc.sight(t).slice(); for (let i = 0; i < m.length; i++) if (m[i]) m[i] = 1; masks.set(k, m); }
    return m;
  }, sight(t) {
    const k = String(t.id); let m = sights.get(k);
    if (!m) { const p = livePartyOf(t, c), pc = p && p.pcId ? partyPCById(p.pcId) : null; const dv = Number.isFinite(+t.dv) && t.dv !== null && t.dv !== "" && t.dv !== undefined ? Math.max(0, +t.dv) : liveSenseFt(pc && pc.traits);
      const blind = liveTokBlind(t);
      sights.set(k, m = liveSightLevels(idx, { x: t.x, y: t.y, size: t.size || 1, dv, blind }, levels, floor)); }
    return m;
  } };
  return LIVE_LC = cc;
}
/* the tokens whose eyes a player looks through: their own or granted heroes, else the whole party's */
function liveViewersFor(uid, toks, c) {
  const mine = toks.filter(t => { const p = livePartyOf(t, c); return (p && p.pcId && window.Portal && Portal.ownerOf && Portal.ownerOf(p.pcId) === uid) || liveHasMoveGrant(t.id, uid); });
  return mine.length ? mine : toks.filter(t => t.kind === "pc" && !t.hidden);
}
/* several viewers' sight under the DM's fog: lit = the squares seen now, dim = those of them seen only in dim light. A square
   the fog covers or nobody sees has no value in either, so the pattern of light never shows more than the squares themselves */
function liveLitDim(dmFog, sights, n) {
  const lv = liveLevelsUnion(sights, n), lit = new Uint8Array(n), dim = new Uint8Array(n);
  for (let k = 0; k < n; k++) if (dmFog[k] && lv[k]) { lit[k] = 1; if (lv[k] === 1) dim[k] = 1; }
  return { lit, dim };
}
function liveSeenOf(d, uid) { if (!HOST.seen) HOST.seen = {}; const n = d.W * d.H; let s = HOST.seen[uid]; if (!s || s.length !== n) HOST.seen[uid] = s = new Uint8Array(n); return s; }
/* what one player is shown while lighting is on: { fog (the squares they may draw), lit (squares they see now), dim (the lit
   squares in dim light) } or null when it's off.
   The squares seen now are added to what they have seen before, but only where the DM's fog is open. */
function liveLightFor(uid, d, dmFog) {
  const cc = liveLightCompute(d); if (!cc) return null;
  const toks = mapCampaignTokens(), c = curCampForMap(), n = d.W * d.H;
  const { lit, dim } = liveLitDim(dmFog, liveViewersFor(uid, toks, c).map(t => cc.sight(t)), n);
  const seen = liveSeenOf(d, uid); let grew = false;
  for (let k = 0; k < n; k++) if (lit[k] && !seen[k]) { seen[k] = 1; grew = true; }
  if (grew) { LIVE_SEEN_DIRTY = Date.now(); clearTimeout(liveLightFor.t); liveLightFor.t = setTimeout(() => { if (typeof fogSaveLocal === "function") fogSaveLocal(); }, 2000); }
  return { fog: liveMaskAnd(dmFog, seen), lit, dim };
}
/* the TV: everyone's heroes together. Its own remembered squares are kept under the key "tv" */
function liveLightTv(d, dmFog) {
  const cc = liveLightCompute(d); if (!cc) return null;
  const toks = mapCampaignTokens().filter(t => t.kind === "pc" && !t.hidden), n = d.W * d.H;
  const { lit, dim } = liveLitDim(dmFog, toks.map(t => cc.sight(t)), n), seen = liveSeenOf(d, "tv");
  for (let k = 0; k < n; k++) if (lit[k]) seen[k] = 1;
  return { fog: liveMaskAnd(dmFog, seen), lit, dim };
}
/* what the DM sees while viewing as a hero: { fog, lit } for that one token, with its own seen-before kept under its own key */
function liveLightViewAs(d, tokId) {
  const cc = liveLightCompute(d), dmFog = liveFog(d), t = mapCampaignTokens().find(x => String(x.id) === String(tokId)); if (!cc || !t) return null;
  const { lit, dim } = liveLitDim(dmFog, [cc.sight(t)], d.W * d.H), seen = liveSeenOf(d, "view:" + t.id);
  for (let k = 0; k < lit.length; k++) if (lit[k]) seen[k] = 1;
  return { fog: liveMaskAnd(dmFog, seen), lit, dim };
}
function liveLightForget(d) { HOST.seen = {}; LIVE_SEEN_DIRTY = Date.now(); fogSaveLocal(); liveRefresh(); mapOverlayDraw(); }
/* saved with the map's fog: the seen-before masks, one per player (account id) */
function liveSeenEncode() { const o = {}; for (const [k, v] of Object.entries(HOST.seen || {})) if (!k.startsWith("view:") && v.some(x => x)) o[k] = fogEncode(v); return o; }
function liveSeenDecode(o, n) { const r = {}; if (o && typeof o === "object") for (const [k, v] of Object.entries(o).slice(0, 40)) if (typeof v === "string" && v.length < 400000) r[String(k).slice(0, 80)] = fogDecode(v, n); return r; }

/* Open or close one door by its key ("x,y"): the one function behind the DM's Doors tool and a player's own press (stage 5C,
   liveOnDoor in 03m). Only a door on the DM's list (never an unfound secret door). True when the door changed. */
function liveDoorSet(k, open) {
  const d = currentMap, L = liveLightOf(); if (!d || !liveDoorList(d).some(o => o.k === k)) return false;
  const i = L.open.indexOf(k); if ((i >= 0) === !!open) return false;
  if (open) L.open.push(k); else L.open.splice(i, 1);
  liveLightChanged(); return true;
}
/* ---- the DM's tools: Doors and Lights on the map, the Lighting panel, View as player ---- */
function liveLightToolDown(e, tool) {
  const d = currentMap, c = canvasCell(e); if (!d || !c || !c.inGrid) { if (tool === "light" && liveLightSel()) liveLightSelect(null); /* a click off the squares deselects */ return true; }
  const L = liveLightOf();
  if (tool === "door" || tool === "lock") {
    let best = null, bd = 2.5;
    for (const o of liveDoorList(d)) { const e2 = mapDoorEdge(o.dr), mx = (e2[0].x + e2[1].x) / 2, my = (e2[0].y + e2[1].y) / 2, dist = Math.hypot(mx - c.x - .5, my - c.y - .5); if (dist < bd) { bd = dist; best = o; } }
    if (!best) { toast("No door near there. Click on a door."); return true; }
    if (tool === "lock") { /* stage 5C: a locked door refuses players; the DM's own Doors tool still opens it */
      const j = L.locked.indexOf(best.k); if (j >= 0) L.locked.splice(j, 1); else if (L.locked.length < 400) L.locked.push(best.k);
      toast(j >= 0 ? "Door unlocked" : "Door locked: players can't open or close it");
      liveLightChanged(); return true;
    }
    const was = L.open.includes(best.k); liveDoorSet(best.k, !was);
    toast(was ? "Door closed" : "Door opened"); return true;
  } else {
    /* 2026-12-23: a click on a placed torch selects it (the menu then shows and changes it); an empty square gets a new one
       of the menu's kind, selected. Until then a click on a placed one removed it. */
    const hit = L.lights.find(l => l.x === c.x && l.y === c.y);
    if (hit) { liveLightSelect(hit); return true; }
    if (L.lights.length >= 60) { toast("That's enough lights on one map."); liveLightSelect(null); return true; }
    liveLightTypeFlush(); /* a number still waiting belongs to the torch selected until now */
    const l = liveLightPick() || liveLightCleanFt(LIVE_PLACE); if (!l) return true;
    L.lights.push(LIVE_LSEL = { x: c.x, y: c.y, ...l });
  }
  liveLightChanged(); return true;
}
/* the selected torch: one of this map's placed lights, only while Place torch is on */
function liveLightSel() { if (LIVE_LSEL && !(MAPUI.liveTool === "light" && LIVE.role === "dm" && liveLightOf().lights.includes(LIVE_LSEL))) LIVE_LSEL = null; return LIVE_LSEL; }
/* Selecting another torch (or none) first settles a number still being typed for the one selected until now, then fills
   the menu and both Custom fields from the new one whatever has the focus: the press comes before the focus moves, and a
   field left showing the old torch's number would be written into the new torch by the next edit. */
function liveLightSelect(l) {
  const was = liveLightSel(); liveLightTypeFlush();
  LIVE_LSEL = l || null;
  if (LIVE_LSEL && LIVE_LSEL !== was) liveLightShow(LIVE_LSEL);
  liveLightUi(); mapOverlayDraw();
}
/* the menu and the Custom numbers showing one light's reach */
function liveLightShow(l) {
  const kind = $("#liveLightKind"), cur = liveLightByKey(kind.value);
  if (!(cur && cur.b === l.b && cur.d === l.d)) { const m = LIVE_LIGHTS.find(k => k.b === l.b && k.d === l.d); kind.value = m ? m.key : "custom"; }
  if (kind.value === "custom") { $("#liveLightCustomB").value = l.b; $("#liveLightCustomD").value = l.d; }
  LIVE_PLACE = { b: l.b, d: l.d };
}
/* A typed Custom number waits for a 400 ms pause (2026-12-23, review): "200" on the way to "20" must not light the map, because
   what a light shows goes into the players' and the TV's seen-before memory. It belongs to the torch selected while typing
   (or to none): Enter, leaving the field or selecting something else applies it at once, and it is dropped if that torch is
   no longer the selected one. */
function liveLightTyped() { liveLightTypeDrop(); const sel = liveLightSel(); LIVE_LTYPE = { sel, t: setTimeout(liveLightTypeFlush, 400) }; }
function liveLightTypeDrop() { if (LIVE_LTYPE) clearTimeout(LIVE_LTYPE.t); LIVE_LTYPE = null; }
function liveLightTypeFlush() { const p = LIVE_LTYPE; if (!p) return; liveLightTypeDrop(); if (p.sel === liveLightSel()) liveLightPicked(); }
function liveLightRemoveSel() {
  const s = liveLightSel(); if (!s) return false;
  liveLightTypeDrop();
  const L = liveLightOf(); L.lights.splice(L.lights.indexOf(s), 1); LIVE_LSEL = null; toast("Torch removed"); liveLightChanged(); return true;
}
/* the reach the menu shows: one of the kinds, or the Custom numbers cleaned (null for 0 and 0) */
function liveLightPick() { const v = $("#liveLightKind").value; return v === "custom" ? liveLightCleanFt({ b: +$("#liveLightCustomB").value, d: +$("#liveLightCustomD").value }) : liveLightByKey(v); }
/* the menu or a Custom number changed: that is the next torch's reach and, at once, the selected torch's */
function liveLightPicked() {
  $("#liveLightCustom").hidden = $("#liveLightKind").value !== "custom";
  const l = liveLightPick(); if (!l) return;
  LIVE_PLACE = l; const s = liveLightSel();
  if (s && (s.b !== l.b || s.d !== l.d)) { s.b = l.b; s.d = l.d; liveLightChanged(); }
}
function liveLightChanged() { LIVE_LC = null; fogSaveLocal(); liveLightUi(); drawMapDM(); liveRefresh(); if (HOST.on) hostSend(); }
function liveLightDraw(g) {
  const d = currentMap; if (!d || LIVE.role !== "dm") return;
  const L = liveLightOf(), view = LIVE_VIEW_AS && liveLightActive(d) ? liveLightViewAs(d, LIVE_VIEW_AS) : null;
  g.save(); g.translate(0, TOP);
  if (view) { /* View as player: what that hero sees, the rest covered */
    for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) { const k = y * d.W + x; if (!view.fog[k]) { g.fillStyle = "rgba(0,0,0,.93)"; g.fillRect(x * CS, y * CS, CS, CS); } else if (!view.lit[k]) { g.fillStyle = L.seen ? "rgba(0,0,0,.5)" : "rgba(0,0,0,.93)"; g.fillRect(x * CS, y * CS, CS, CS); } else if (view.dim[k]) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x * CS, y * CS, CS, CS); } /* seen in dim light */ }
  }
  if (L.on && (MAPUI.liveTool === "door" || MAPUI.liveTool === "lock" || MAPUI.liveTool === "light" || LIVE_VIEW_AS)) {
    const open = new Set(L.open), locked = new Set(L.locked);
    g.font = "600 " + Math.round(CS * .7) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    for (const o of liveDoorList(d)) { const e = mapDoorEdge(o.dr), isOpen = open.has(o.k); g.strokeStyle = isOpen ? "#6fd18c" : "#e0524a"; g.lineWidth = 4; g.beginPath(); g.moveTo(e[0].x * CS, e[0].y * CS); g.lineTo(e[1].x * CS, e[1].y * CS); g.stroke();
      if (locked.has(o.k)) { g.fillStyle = "#fff"; g.fillText("🔒", (e[0].x + e[1].x) / 2 * CS, (e[0].y + e[1].y) / 2 * CS); } }
    for (const l of L.lights) { g.fillStyle = "rgba(255,200,80,.18)"; g.beginPath(); g.arc((l.x + .5) * CS, (l.y + .5) * CS, (l.b + l.d) / 5 * CS, 0, 7); g.fill(); } /* how far each placed light reaches */
  }
  /* every placed light is a small flame on its square, whatever its kind (a saved light is only its square and its
     reach). Smaller and in the corner when a token stands there. This is the DM's overlay: never sent, never exported. */
  if (L.on && L.lights.length) {
    const toks = mapCampaignTokens();
    for (const l of L.lights) { const busy = toks.some(t => t.x === l.x && t.y === l.y); if (busy) liveFlameDraw(g, (l.x + .8) * CS, (l.y + .24) * CS, CS * .42); else liveFlameDraw(g, (l.x + .5) * CS, (l.y + .5) * CS, CS * .8); }
    /* the selected torch: a ring round its square */
    const s = liveLightSel();
    if (s) { g.beginPath(); g.arc((s.x + .5) * CS, (s.y + .5) * CS, CS * .78, 0, 7); g.lineWidth = 4.5; g.strokeStyle = "rgba(30,16,4,.9)"; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = "#fff"; g.stroke(); }
  }
  g.restore();
}
/* a torch flame s tall, centred on (cx, cy): an orange drop with a dark edge and a yellow heart, drawn as shapes so it
   looks the same on every device and stays readable when the map is zoomed out */
function liveFlameDraw(g, cx, cy, s) {
  const drop = (h, w, base) => { const top = base - h; g.beginPath(); g.moveTo(cx, top); g.bezierCurveTo(cx + w * 1.5, base - h * .45, cx + w, base, cx, base); g.bezierCurveTo(cx - w, base, cx - w * 1.5, base - h * .45, cx, top); g.closePath(); };
  g.save(); g.lineJoin = "round";
  drop(s, s * .36, cy + s / 2); g.lineWidth = s * .14; g.strokeStyle = "rgba(45,16,2,.9)"; g.stroke(); g.fillStyle = "#f97316"; g.fill();
  drop(s * .52, s * .19, cy + s / 2 - s * .06); g.fillStyle = "#fde047"; g.fill();
  g.restore();
}
function liveLightUi() {
  const box = $("#liveLightPanel"); if (!box) return;
  const dm = LIVE.role === "dm" && liveHostCurrent(), d = currentMap; box.hidden = !dm; if (!dm || !d) return;
  const L = liveLightOf(), walls = liveLightHasWalls(d);
  $("#liveLightOn").checked = L.on; $("#liveLightOn").disabled = !walls;
  $("#liveLightWarn").hidden = walls;
  $("#liveLightBody").hidden = !(L.on && walls);
  $("#liveLightAmbient").value = L.ambient; $("#liveLightSeen").checked = L.seen;
  const doors = liveDoorList(d), open = new Set(L.open);
  const nLocked = doors.filter(o => L.locked.includes(o.k)).length;
  $("#liveLightDoorInfo").textContent = d.kind === "image" ? "" : doors.length ? `${doors.filter(o => open.has(o.k)).length} of ${doors.length} doors open` + (nLocked ? `, ${nLocked} locked` : "") : "No doors on this map";
  for (const t of ["door", "lock", "light"]) { const b = $("#liveDm" + t[0].toUpperCase() + t.slice(1)); if (b) { b.setAttribute("aria-pressed", String(MAPUI.liveTool === t)); b.classList.toggle("primary", MAPUI.liveTool === t); } }
  $("#liveLightBrightHint").hidden = L.ambient !== "lit";
  /* the kind menu: the next torch's reach, or the selected torch's, which it then shows and changes */
  const placing = MAPUI.liveTool === "light", sel = liveLightSel(), kind = $("#liveLightKind"), cb = $("#liveLightCustomB"), cd = $("#liveLightCustomD");
  /* a refresh while the same torch stays selected: a field the DM is typing in is left alone (liveLightSelect fills them all) */
  if (sel && !LIVE_LTYPE) { const pick = liveLightPick();
    if (!(pick && pick.b === sel.b && pick.d === sel.d)) { const m = LIVE_LIGHTS.find(l => l.b === sel.b && l.d === sel.d); kind.value = m ? m.key : "custom";
      if (!m) { if (document.activeElement !== cb) cb.value = sel.b; if (document.activeElement !== cd) cd.value = sel.d; } }
    LIVE_PLACE = { b: sel.b, d: sel.d }; }
  kind.hidden = !placing; $("#liveLightCustom").hidden = !placing || kind.value !== "custom"; $("#liveLightRemove").hidden = !sel;
  /* the heroes and other tokens: a light each, and who to view as */
  const toks = mapCampaignTokens(), pick = $("#liveLightViewAs");
  const opts = ['<option value="">Off</option>'].concat(toks.filter(t => t.kind === "pc").map(t => `<option value="${esc(String(t.id))}">${esc(t.name)}</option>`));
  if (pick.dataset.sig !== opts.join("")) { pick.innerHTML = opts.join(""); pick.dataset.sig = opts.join(""); }
  if (!toks.some(t => String(t.id) === LIVE_VIEW_AS)) LIVE_VIEW_AS = ""; pick.value = LIVE_VIEW_AS;
  const rows = toks.filter(t => t.kind !== "foe" || t.light).slice(0, 40).map(t => { const cur = t.light ? (LIVE_LIGHTS.find(l => l.b === t.light.b && l.d === t.light.d) || { key: "custom" }).key : "";
    return `<label class="live-light-row"><span>${esc(t.name)}</span><select data-livelighttok="${esc(String(t.id))}" aria-label="Light carried by ${esc(t.name)}"><option value="">No light</option>${LIVE_LIGHTS.map(l => `<option value="${l.key}"${cur === l.key ? " selected" : ""}>${esc(l.name)} (${l.b}/${l.d})</option>`).join("")}<option value="custom"${cur === "custom" ? " selected" : ""}>Custom radius…</option></select>${cur === "custom" ? `<span class="live-light-custom"><input type="number" min="0" max="300" step="5" value="${+t.light.b || 0}" data-livelightb="${esc(String(t.id))}" aria-label="Bright light feet for ${esc(t.name)}"> / <input type="number" min="0" max="300" step="5" value="${+t.light.d || 0}" data-livelightd="${esc(String(t.id))}" aria-label="Dim light feet for ${esc(t.name)}"> ft</span>` : ""}</label>`; });
  $("#liveLightTokens").innerHTML = rows.join("");
}
function liveLightWire() {
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  on("liveLightOn", "change", e => { liveLightOf().on = e.target.checked; if (e.target.checked) toast("Lighting on. Walls and doors now block what players see."); liveLightChanged(); });
  on("liveLightAmbient", "change", e => { liveLightOf().ambient = e.target.value in LIVE_AMBIENT ? e.target.value : "lit"; liveLightChanged(); });
  on("liveLightSeen", "change", e => { liveLightOf().seen = e.target.checked; liveLightChanged(); });
  on("liveDmDoor", "click", () => liveToolSet(MAPUI.liveTool === "door" ? null : "door"));
  on("liveDmLight", "click", () => liveToolSet(MAPUI.liveTool === "light" ? null : "light"));
  on("liveDmLock", "click", () => liveToolSet(MAPUI.liveTool === "lock" ? null : "lock"));
  on("liveLightDoorsOpen", "click", () => { const d = currentMap; if (!d) return; liveLightOf().open = liveDoorList(d).map(o => o.k); liveLightChanged(); });
  on("liveLightDoorsShut", "click", () => { liveLightOf().open = []; liveLightChanged(); });
  on("liveLightForget", "click", () => { if (currentMap) liveLightForget(currentMap); toast("Players' seen-before areas cleared."); });
  on("liveLightViewAs", "change", e => { LIVE_VIEW_AS = e.target.value; mapOverlayDraw(); });
  /* Custom counts as soon as it is picked, with the numbers shown; a typed number after a short pause, or at once on Enter
     or on leaving the field (2026-12-23) */
  on("liveLightKind", "change", () => { liveLightTypeDrop(); liveLightPicked(); });
  for (const id of ["liveLightCustomB", "liveLightCustomD"]) {
    on(id, "input", liveLightTyped);
    on(id, "change", liveLightTypeFlush);
    on(id, "keydown", e => { if (e.key === "Enter") liveLightTypeFlush(); });
  }
  /* the press on Remove torch comes before the number field loses the focus: a number still waiting is dropped here, or
     leaving the field would apply it (say 200 ft) to the torch a moment before it is removed, and what it lit would stay in
     the seen-before memory. A number the DM tabbed away from was applied when the field was left, as on any blur. */
  on("liveLightRemove", "pointerdown", liveLightTypeDrop);
  on("liveLightRemove", "click", () => { liveLightRemoveSel(); });
  /* Delete or Backspace takes the selected torch off, with the focus in the map area and never while typing */
  document.addEventListener("keydown", e => {
    if ((e.key !== "Delete" && e.key !== "Backspace") || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target; if (!t || !t.closest || !t.closest("#mapWrap") || t.closest("input, textarea, select, [contenteditable]")) return;
    if (liveLightRemoveSel()) e.preventDefault();
  });
  const tk = document.getElementById("liveLightTokens");
  if (tk) tk.addEventListener("change", e => {
    const s = e.target.closest("select[data-livelighttok]"); if (!s) return;
    const t = HOST.tokens.find(x => String(x.id) === s.dataset.livelighttok); if (!t) return;
    const k = liveLightByKey(s.value); if (k) t.light = k; else if (s.value === "custom") { if (!t.light || LIVE_LIGHTS.some(l => l.b === t.light.b && l.d === t.light.d)) t.light = { b: 15, d: 15 }; } else if (!s.value) delete t.light;
    LIVE_LC = null; tokChanged(); liveLightUi();
  });
  /* a token's own bright and dim radius, in feet (QA 2026-12-19) */
  if (tk) tk.addEventListener("change", e => {
    const i = e.target.closest("input[data-livelightb],input[data-livelightd]"); if (!i) return;
    const id = i.dataset.livelightb ?? i.dataset.livelightd, t = HOST.tokens.find(x => String(x.id) === id); if (!t || !t.light) return;
    const l = liveLightCleanFt({ b: i.dataset.livelightb !== undefined ? +i.value : t.light.b, d: i.dataset.livelightd !== undefined ? +i.value : t.light.d }); if (!l) { delete t.light; LIVE_LC = null; tokChanged(); liveLightUi(); return; } /* 0 and 0 means no light */
    t.light = l; LIVE_LC = null; tokChanged();
  });
}
/* the TV's fog: the DM's, or with lighting on, the part of it the party's heroes have seen */
function liveTvFog(d) { if (!HOST.fog || !liveLightActive(d)) return HOST.fog; const r = liveLightTv(d, HOST.fog); return r ? r.fog : HOST.fog; }
/* the TV's dim light (2026-12-23): onto the finished picture, a shade over the squares the party sees only in dim light and,
   a darker one over the squares it saw before and doesn't see now, so a square never gets brighter when the party leaves
   it: bright, dim, remembered, unseen. The TV's fog (liveLightTv) keeps the squares the party has seen whether or not
   "Keep areas players have seen" is ticked (that switch only tells players' pages how to draw them), so the shade is
   drawn either way. Each shade is one path filled once. Nothing is
   drawn with lighting off, and the picture's size and kind don't change. */
const LIVE_TV_SEEN_SHADE = "rgba(5,6,12,.5)";
function liveTvDimPaint(cv, d) {
  if (!cv || !d || d !== currentMap || !HOST.fog || !liveLightActive(d)) return;
  const r = liveLightTv(d, HOST.fog); if (!r) return;
  const g = cv.getContext("2d"), k = cv.width / (d.W * CS), W = d.W;
  const shade = (is, style) => { g.beginPath(); let any = false;
    for (let y = 0; y < d.H; y++) { let x = 0; while (x < W) { if (!is(y * W + x)) { x++; continue; } let e = x; while (e < W && is(y * W + e)) e++; g.rect(x * CS, y * CS, (e - x) * CS, CS); any = true; x = e; } }
    if (any) { g.fillStyle = style; g.fill(); } };
  g.save(); g.setTransform(k, 0, 0, k, 0, TOP * k);
  shade(i => r.dim[i] === 1, LIVE_DIM_SHADE);
  shade(i => r.fog[i] === 1 && r.lit[i] !== 1, LIVE_TV_SEEN_SHADE);
  g.restore();
}
liveLightWire();

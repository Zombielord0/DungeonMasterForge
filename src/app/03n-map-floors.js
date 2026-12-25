/* 03n-map-floors.js: several floors (Live table stage 5C, 2026-12-22).
   A staircase on one of a campaign's saved maps can be linked to a staircase on another of its saved maps. The link is saved
   on both map entries of the campaign (so it is in the campaign's own data, its account copy and backups):
     c.maps[i].links = [{ x, y, to, tx, ty }]   the stairs at x,y lead to the stairs at tx,ty on the saved map with id "to"
   Build has a Floors box to make the links (mapFloorsUi). Run has "Take the party down / up" (liveFloorUi, mapFloorTake): it
   moves the hero tokens to the linked stairs on the other map and opens that map in Run; a live table follows by the usual
   map change. Nothing about links is ever sent to a player or the TV: they only see the new map once the DM uses one.
   Links are always read through mapLinksOf, which ignores anything malformed, a missing map and missing stairs, and
   mapLinksPrune removes those for good when a map is deleted or a link is set. Check: npm run test:live5c.

   Exits (2026-12-22, docs/superpowers/specs/2026-12-22-map-exits-design.md): a place the DM marks on a saved map so maps
   can be linked where there are no stairs (a dungeon too big for one map, an imported picture).
     c.maps[i].exits = [{ id, x, y, name }]     at most MAP_EXIT_MAX, always read through mapExitsOf
   A link's end is a "place": a staircase or an exit on that square (mapPlacesOfEntry). The Build box is "Linked maps":
   Add an exit, then click a square (MAPEXIT, mapExitPick); rename, Move, Delete; the same picker stairs have. The DM sees
   a numbered marker on their own map only (mapExitsDraw, on the overlay canvas). Exits belong to the saved entry, are
   never part of the open map, and are never sent to a player, the TV or a file. Check: npm run test:exits. */
const MAP_STAIR_CACHE = new Map(); /* a generated map's key -> its stairs (the dungeon is rebuilt from its settings once) */
const MAP_ROOM_CAP = { small: 10, medium: 16, large: 24 };
/* a saved map's key as the open map has it (fogKey of what opening it makes: the seed in capitals, the rooms that fit) */
function mapEntryKey(m) {
  if (!m || typeof m !== "object") return "";
  try {
    if (m.kind === "drawn" || m.kind === "image") return fogKey(m);
    const rooms = Math.min(clamp(parseInt(m.rooms) || 10, 4, 24), MAP_ROOM_CAP[m.size] || 24);
    return "gen|" + [String(m.seed == null ? "" : m.seed).trim().toUpperCase(), m.theme, m.size, rooms].join("|");
  } catch { return ""; }
}
/* the stairs on a saved map: [{ x, y, dir: "up" | "down", room }] (room: the numbered room they are in, or 0). Imported
   pictures have none. */
function mapStairsOfEntry(m) {
  if (!m || typeof m !== "object" || m.kind === "image") return [];
  const out = [], seen = new Set(), add = (ic, room, W, H) => {
    if (!ic || (ic.m !== "up" && ic.m !== "down") || !Number.isInteger(ic.x) || !Number.isInteger(ic.y) || ic.x < 0 || ic.y < 0 || ic.x >= W || ic.y >= H || seen.has(ic.x + "," + ic.y) || out.length >= 60) return;
    seen.add(ic.x + "," + ic.y); out.push({ x: ic.x, y: ic.y, dir: ic.m, room });
  };
  try {
    if (m.kind === "drawn") {
      const W = +m.W || 0, H = +m.H || 0;
      for (const o of Array.isArray(m.rooms) ? m.rooms.slice(0, 200) : []) for (const ic of o && Array.isArray(o.icons) ? o.icons.slice(0, 8) : []) add(ic, +o.num || 0, W, H);
      for (const ic of Array.isArray(m.icons) ? m.icons.slice(0, 500) : []) add(ic, 0, W, H);
      return out;
    }
    /* everything generateDungeon reads: the seed, theme, size and rooms (the key), and the party's level and size, which
       decide the encounters rolled before the stairs are placed */
    const level = clamp(parseInt(m.level) || 1, 1, 20), party = clamp(parseInt(m.party) || 4, 1, 8);
    const key = mapEntryKey(m) + "|" + level + "|" + party; if (MAP_STAIR_CACHE.has(key)) return MAP_STAIR_CACHE.get(key);
    const d = generateDungeon({ ...m, level, party, seed: String(m.seed == null ? "" : m.seed).trim().toUpperCase(), rooms: Math.min(clamp(parseInt(m.rooms) || 10, 4, 24), MAP_ROOM_CAP[m.size] || 24) });
    for (const o of d.rooms) for (const ic of o.icons || []) add(ic, o.num || 0, d.W, d.H);
    if (MAP_STAIR_CACHE.size > 60) MAP_STAIR_CACHE.clear();
    MAP_STAIR_CACHE.set(key, out);
  } catch { /* a saved map that can't be rebuilt has no stairs to link */ }
  return out;
}
/* ---- exits ---- */
const MAP_EXIT_MAX = 24, MAP_EXIT_NAME_MAX = 40, MAP_LINK_MAX = 60 + MAP_EXIT_MAX; /* a link a place: up to 60 stairs and 24 exits */
function mapExitName(v) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, MAP_EXIT_NAME_MAX).trim() : ""; }
/* how many squares a saved map has: [W, H], or null when its entry doesn't say */
function mapEntryDims(m) {
  if (!m || typeof m !== "object") return null;
  if (m.kind === "drawn" || m.kind === "image") return Number.isInteger(m.W) && Number.isInteger(m.H) && m.W > 0 && m.H > 0 && m.W <= 1000 && m.H <= 1000 ? [m.W, m.H] : null;
  const s = typeof m.size === "string" && Object.prototype.hasOwnProperty.call(MAP_SIZES, m.size) ? MAP_SIZES[m.size] : null;
  return s ? [s[0], s[1]] : null;
}
/* a saved map's exits, cleaned: [{ id, x, y, name }]. Anything else in the save is ignored: a wrong shape, a square off the
   map, an id or a square used twice, more than MAP_EXIT_MAX. Names are cut to MAP_EXIT_NAME_MAX. */
function mapExitsOf(m) {
  const dims = mapEntryDims(m); if (!dims || !Array.isArray(m.exits)) return [];
  const out = [], ids = new Set(), at = new Set();
  for (const e of m.exits.slice(0, 200)) {
    if (out.length >= MAP_EXIT_MAX) break;
    if (!e || typeof e !== "object" || typeof e.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/.test(e.id) || !Number.isInteger(e.x) || !Number.isInteger(e.y) || e.x < 0 || e.y < 0 || e.x >= dims[0] || e.y >= dims[1]) continue;
    const k = e.x + "," + e.y; if (ids.has(e.id) || at.has(k)) continue;
    ids.add(e.id); at.add(k); out.push({ id: e.id, x: e.x, y: e.y, name: mapExitName(e.name) || "Exit" });
  }
  return out;
}
/* everything on a saved map a link can end at: its stairs, then its exits. { x, y, kind: "stairs" | "exit", dir, room, id, name } */
function mapPlacesOfEntry(m) {
  const ex = mapExitsOf(m), at = new Set(ex.map(e => e.x + "," + e.y));
  return [...mapStairsOfEntry(m).filter(s => !at.has(s.x + "," + s.y)).map(s => ({ x: s.x, y: s.y, kind: "stairs", dir: s.dir, room: s.room, id: "", name: "" })), ...ex.map(e => ({ x: e.x, y: e.y, kind: "exit", dir: "", room: 0, id: e.id, name: e.name }))];
}
function mapPlaceText(p) { return p.kind === "exit" ? "Exit “" + p.name + "”" : mapStairText(p); }
/* a copy of a map's exits for another saved entry: the same squares and names, ids of their own (two entries never share
   an exit id), only those that are on the other map */
function mapExitsCopy(from, to) { return mapExitsOf({ ...to, exits: from && from.exits }).map(e => ({ ...e, id: uid("x") })); }
/* An imported picture was saved with another grid (Squares across or an offset changed), which makes a new saved entry:
   its exits for the new entry, each on the square that covers the same spot of the picture, with ids of their own. */
function mapExitsRegrid(from, to) {
  const dims = mapEntryDims(to), num = v => typeof v === "number" && isFinite(v);
  if (!dims || !from || !to || !num(from.px) || !num(to.px) || !(from.px > 0) || !(to.px > 0)) return [];
  const off = (m, k) => num(m[k]) ? m[k] : 0, out = [], at = new Set();
  for (const e of mapExitsOf(from)) {
    const x = Math.floor((off(from, "ox") + (e.x + .5) * from.px - off(to, "ox")) / to.px), y = Math.floor((off(from, "oy") + (e.y + .5) * from.px - off(to, "oy")) / to.px), k = x + "," + y;
    if (x < 0 || y < 0 || x >= dims[0] || y >= dims[1] || at.has(k)) continue;
    at.add(k); out.push({ id: uid("x"), x, y, name: e.name });
  }
  return out;
}
/* add an exit to a saved map at a square: the exit, or null (off the map, stairs or an exit already there, the map is full) */
function mapExitAdd(c, m, x, y, name) {
  const dims = mapEntryDims(m), ex = mapExitsOf(m);
  if (!c || !dims || ex.length >= MAP_EXIT_MAX || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= dims[0] || y >= dims[1]) return null;
  if (ex.some(e => e.x === x && e.y === y) || mapStairsOfEntry(m).some(s => s.x === x && s.y === y)) return null;
  let n = ex.length + 1; while (ex.some(e => e.name === "Exit " + n)) n++;
  const e = { id: uid("x"), x, y, name: mapExitName(name) || "Exit " + n };
  m.exits = [...ex, e]; Store.save(c); return e;
}
function mapExitRename(c, m, id, name) {
  const ex = mapExitsOf(m), e = ex.find(q => q.id === id), nm = mapExitName(name); if (!c || !e || !nm) return false;
  e.name = nm; m.exits = ex; Store.save(c); return true;
}
/* move an exit to another square; a link it has goes with it, at both ends */
function mapExitMove(c, m, id, x, y) {
  const dims = mapEntryDims(m), ex = mapExitsOf(m), e = ex.find(q => q.id === id);
  if (!c || !e || !dims || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= dims[0] || y >= dims[1]) return false;
  if (ex.some(q => q !== e && q.x === x && q.y === y) || mapStairsOfEntry(m).some(s => s.x === x && s.y === y)) return false;
  const ox = e.x, oy = e.y; mapLinksPrune(c); /* only links that hold are moved */
  for (const l of Array.isArray(m.links) ? m.links : []) {
    if (l.x !== ox || l.y !== oy) continue;
    const o = c.maps.find(q => q && q.id === l.to);
    for (const b of o && Array.isArray(o.links) ? o.links : []) if (b.to === m.id && b.tx === ox && b.ty === oy) { b.tx = x; b.ty = y; }
    l.x = x; l.y = y;
  }
  e.x = x; e.y = y; m.exits = ex; Store.save(c); return true;
}
/* delete an exit; its link goes at both ends */
function mapExitDelete(c, m, id) {
  const ex = mapExitsOf(m), e = ex.find(q => q.id === id); if (!c || !e) return false;
  mapLinkSet(c, m, e.x, e.y, null);
  const rest = ex.filter(q => q !== e); if (rest.length) m.exits = rest; else delete m.exits;
  mapLinksPrune(c); Store.save(c); return true;
}
/* why the square the DM clicked can't hold an exit ("" when it can). d: the map on screen, for its floor */
function mapExitNo(m, d, x, y, skipId) {
  const dims = mapEntryDims(m), ex = mapExitsOf(m);
  if (!dims || x < 0 || y < 0 || x >= dims[0] || y >= dims[1] || x >= d.W || y >= d.H) return "Click a square on the map.";
  if (d.kind !== "image" && !(d.grid[y * d.W + x] > 0)) return "An exit has to be on a floor square.";
  if (mapStairsOfEntry(m).some(s => s.x === x && s.y === y) || (d.rooms || []).some(o => (o.icons || []).some(i => (i.m === "up" || i.m === "down") && i.x === x && i.y === y))) return "There are stairs on that square. Link the stairs themselves.";
  if (ex.some(e => e.id !== skipId && e.x === x && e.y === y)) return "There is already an exit on that square.";
  if (!skipId && ex.length >= MAP_EXIT_MAX) return "A map can have " + MAP_EXIT_MAX + " exits.";
  return "";
}

/* the campaign's saved entry for the map that is open. Several entries can be the same map (a duplicate, the same dungeon
   at another level): the one the DM opened or saved last, then the one with the open map's name, then one that has links */
function mapEntryFor(c, d) {
  if (!c || !d || !Array.isArray(c.maps)) return null;
  const key = fogKey(d.params), name = String(d.params.name || "");
  const same = c.maps.filter(m => m && typeof m === "object" && typeof m.id === "string" && mapEntryKey(m) === key);
  const linked = m => Array.isArray(m.links) && m.links.length > 0, named = same.filter(m => mapNameKey(m.name) === mapNameKey(name)); /* names as #mapSave compares them */
  return (MAPSAVED.key === key && same.find(m => m.id === MAPSAVED.id)) || named.find(linked) || named[0] || same.find(linked) || same[0] || null;
}
/* A linked map is saved again (old: its entry, next: what replaces it). Each link stays on its staircase: where the stairs
   are where they were it is kept; where they moved (a generated map at another level, a drawn map redrawn) it goes to the
   staircase of the same direction in the same room (the nearest, when the room has several), or, for any other move, to
   the one free place when exactly one staircase of that direction left its place on the whole map, and the
   way back on the other map is moved with it. A link whose staircase is gone is removed at both ends.
   Returns { links: next's links, lost: the names of the maps whose link was removed because its staircase is gone,
   lostExits: the same for links whose exit is gone } for the caller to tell the DM. */
function mapLinksCarry(c, old, next) {
  const out = { links: [], lost: [], lostExits: [] }; if (!c || !old || !Array.isArray(old.links)) return out;
  /* a square that holds an exit on the new entry is the exit's place: stairs now on it are no staircase to carry a link to
     (two links on one square would leave one of them one-way) */
  const exits = mapExitsOf(next), onExit = s => exits.some(e => e.x === s.x && e.y === s.y);
  const before = mapStairsOfEntry(old), after = mapStairsOfEntry(next).filter(s => !onExit(s)), used = new Set(), at = s => s.x + "," + s.y, all = mapLinksOf(c, old), place = new Map();
  /* an exit never moves by itself: its link stays on its square while the exit is still there, and is never given to a
     staircase. Only links at stairs follow stairs. */
  const good = all.filter(l => l.kind !== "exit");
  for (const l of all) if (l.kind === "exit") { const e = exits.find(t => t.x === l.x && t.y === l.y); if (e) place.set(l, e); }
  for (const l of good) { const s = after.find(t => t.x === l.x && t.y === l.y && t.dir === l.dir); if (s) { place.set(l, s); used.add(at(s)); } }
  const was = t => before.some(b => b.x === t.x && b.y === t.y && b.dir === t.dir); /* a staircase that was there already is not a moved one */
  /* moved inside its room: the staircases of that direction in that room, the nearest pairs first */
  const pairs = [];
  for (const l of good) if (!place.has(l) && l.room) for (const t of after) if (t.dir === l.dir && t.room === l.room && !used.has(at(t)) && !was(t)) pairs.push([Math.hypot(t.x - l.x, t.y - l.y), l, t]);
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, l, t] of pairs) if (!place.has(l) && !used.has(at(t))) { place.set(l, t); used.add(at(t)); }
  /* any other move (along a corridor, into or out of a room, to another room): only when, on the whole map, exactly one
     staircase of that direction left its place (linked or not) and exactly one new place of that direction is free.
     Anything else is unclear, and the link is removed rather than guessed. */
  const moved = new Set([...place.keys()].filter(l => l.kind !== "exit").map(l => l.x + "," + l.y));
  for (const l of good) {
    if (place.has(l)) continue;
    const free = after.filter(t => t.dir === l.dir && !used.has(at(t)) && !was(t)), left = before.filter(b => b.dir === l.dir && !moved.has(at(b)) && !after.some(t => t.x === b.x && t.y === b.y && t.dir === b.dir));
    if (free.length === 1 && left.length === 1 && left[0].x === l.x && left[0].y === l.y) { place.set(l, free[0]); used.add(at(free[0])); moved.add(at(l)); }
  }
  for (const l of all) {
    const s = place.get(l);
    const back = (Array.isArray(l.target.links) ? l.target.links : []).find(q => q && q.to === old.id && q.x === l.tx && q.y === l.ty);
    if (s) { out.links.push({ x: s.x, y: s.y, to: l.to, tx: l.tx, ty: l.ty }); if (back) { back.tx = s.x; back.ty = s.y; } }
    else { (l.kind === "exit" ? out.lostExits : out.lost).push(l.target.name || "Untitled map"); if (back) l.target.links = l.target.links.filter(q => q !== back); }
  }
  return out;
}
/* a saved map's links that still hold: well-formed, the other map is still in this campaign (and is another map), and a
   staircase or an exit still exists at both ends. One link a place. Each comes with the other map's entry, what this end
   is (kind "stairs" with its direction, or "exit" with its name) and what the other end is. */
function mapLinksOf(c, m) {
  if (!c || !m || typeof m !== "object" || !Array.isArray(m.links) || !Array.isArray(c.maps)) return [];
  const out = [], seen = new Set(), mine = mapPlacesOfEntry(m), int = v => Number.isInteger(v) && v >= 0 && v < 1000;
  for (const l of m.links.slice(0, MAP_LINK_MAX)) {
    if (!l || typeof l !== "object" || !int(l.x) || !int(l.y) || !int(l.tx) || !int(l.ty) || typeof l.to !== "string" || !l.to || l.to.length > 80 || l.to === m.id || seen.has(l.x + "," + l.y)) continue;
    const target = c.maps.find(o => o && typeof o === "object" && o.id === l.to && o !== m), here = mine.find(s => s.x === l.x && s.y === l.y); if (!target || !here) continue;
    const there = mapPlacesOfEntry(target).find(s => s.x === l.tx && s.y === l.ty); if (!there) continue;
    seen.add(l.x + "," + l.y); out.push({ x: l.x, y: l.y, to: l.to, tx: l.tx, ty: l.ty, target, dir: here.dir, room: here.room, toRoom: there.room, kind: here.kind, name: here.name, toKind: there.kind, toName: there.name });
  }
  return out;
}
/* drop every link that no longer holds (a deleted map, stairs drawn away, a damaged save). True when something changed; the
   caller saves the campaign. */
function mapLinksPrune(c) {
  let changed = false; if (!c || !Array.isArray(c.maps)) return false;
  for (const m of c.maps) {
    if (!m || typeof m !== "object" || m.links === undefined) continue;
    const good = mapLinksOf(c, m).map(l => ({ x: l.x, y: l.y, to: l.to, tx: l.tx, ty: l.ty }));
    if (!Array.isArray(m.links) || JSON.stringify(good) !== JSON.stringify(m.links)) { changed = true; if (good.length) m.links = good; else delete m.links; }
    else if (!good.length) { delete m.links; changed = true; }
  }
  return changed;
}
/* link the place (stairs or an exit) at (x,y) on map a to the place at (tx,ty) on map b, both ways; b null takes the link
   away. A place leads to one place, so older links at either end go first, with their way back. */
function mapLinkSet(c, a, x, y, b, tx, ty) {
  if (!c || !a) return false;
  const cut = (m, sx, sy) => {
    const old = (Array.isArray(m.links) ? m.links : []).find(l => l && l.x === sx && l.y === sy); if (!old) return;
    m.links = m.links.filter(l => l !== old);
    const o = c.maps.find(q => q && q.id === old.to); if (o && Array.isArray(o.links)) o.links = o.links.filter(l => !(l && l.to === m.id && l.x === old.tx && l.y === old.ty));
  };
  cut(a, x, y);
  if (b && b !== a && mapPlacesOfEntry(a).some(s => s.x === x && s.y === y) && mapPlacesOfEntry(b).some(s => s.x === tx && s.y === ty)) {
    cut(b, tx, ty);
    a.links = [...(Array.isArray(a.links) ? a.links : []), { x, y, to: b.id, tx, ty }];
    b.links = [...(Array.isArray(b.links) ? b.links : []), { x: tx, y: ty, to: a.id, tx: x, ty: y }];
  }
  mapLinksPrune(c); Store.save(c);
  return true;
}
function mapStairText(s) { return "Stairs " + s.dir + (s.room ? " in room " + s.room : " at " + s.x + ", " + s.y); }

/* ---- Build: the Linked maps box under Save to campaign ---- */
let mapFloorsTimer = 0;
/* picking a square on the map, Build only: { kind: "add" | "move", id (the exit being moved), key, cid, entry (the map, the
   campaign and the saved entry it was started on), cur (the keyboard's cursor square, once an arrow key was pressed) } */
const MAPEXIT = { mode: null, down: null };
function mapFloorsSoon() { if (typeof MAPMODE === "undefined" || MAPMODE.m !== "build") return; clearTimeout(mapFloorsTimer); mapFloorsTimer = setTimeout(mapFloorsUi, 200); }
function mapExitMode(mode) {
  const d = currentMap, c = curCampForMap(), entry = mode && d && c ? mapEntryFor(c, d) : null;
  MAPEXIT.mode = mode && entry ? { kind: mode.kind === "move" ? "move" : "add", id: mode.id || "", key: fogKey(d.params), cid: c.id, entry: entry.id, cur: null } : null; MAPEXIT.down = null;
  $("#mapWrap").classList.toggle("exit-pick", !!MAPEXIT.mode);
  mapFloorsUi(); mapOverlayDraw();
}

/* a pending pick belongs to the map, the saved entry, the campaign and the mode it was started in (and to the Map tab).
   True while it still holds; otherwise it is dropped, so a later click can't put an exit on another map. */
function mapExitCheck() {
  const mode = MAPEXIT.mode; if (!mode) return false;
  const d = currentMap, c = d ? curCampForMap() : null, entry = c && !Store.readOnly ? mapEntryFor(c, d) : null, view = document.querySelector("section.view.active");
  if (entry && typeof MAPMODE !== "undefined" && MAPMODE.m === "build" && c.id === mode.cid && entry.id === mode.entry && fogKey(d.params) === mode.key && (!view || view.id === "view-map")) return true;
  mapExitDrop(); return false;
}
/* drop a pending pick without redrawing right now (this can be called while the map is being drawn) */
function mapExitDrop() {
  if (!MAPEXIT.mode && !MAPEXIT.down) return;
  MAPEXIT.mode = null; MAPEXIT.down = null; $("#mapWrap").classList.remove("exit-pick");
  setTimeout(() => { mapFloorsUi(); if (currentMap && typeof MAPMODE !== "undefined" && MAPMODE.m !== "list") mapOverlayDraw(); }, 0);
}

function mapExitPickerLabel(n, name) { return "Exit " + n + ", “" + name + "”, leads to"; }
/* what the status line says while a square is being picked */
function mapExitPickText(mode, entry, d) {
  let t = `Click a square on the map ${mode.kind === "move" ? "to move the exit there" : "for the new exit"}, or move a square with the arrow keys and press Enter.`;
  if (mode.cur && entry && d) t += ` Square ${mode.cur.x}, ${mode.cur.y}. ${mapExitNo(entry, d, mode.cur.x, mode.cur.y, mode.kind === "move" ? mode.id : "") || "An exit can go here."}`;
  return t;
}
/* the box's HTML ("" when there is nothing to show) */
function mapFloorsHtml() {
  const d = currentMap, c = curCampForMap();
  if (!d || !c || Store.readOnly) return "";
  const entry = mapEntryFor(c, d), head = `<div class="lbl">Linked maps</div>`;
  if (!entry) return head + `<p class="hint" style="margin:0">Save this map to “${esc(c.name)}” first. Then you can add exits to it here, and link its exits and stairs to another of the campaign's saved maps.</p>`;
  const places = mapPlacesOfEntry(entry), exits = places.filter(p => p.kind === "exit"), pick = MAPEXIT.mode;
  const others = c.maps.filter(m => m && typeof m === "object" && typeof m.id === "string" && m !== entry && mapEntryKey(m) !== mapEntryKey(entry)).map(m => ({ m, st: mapPlacesOfEntry(m) })).filter(o => o.st.length).slice(0, 40);
  const links = mapLinksOf(c, entry);
  const picker = (s, i, label) => {
    if (!others.length) return "";
    const l = links.find(q => q.x === s.x && q.y === s.y), cur = l ? `${l.to}|${l.tx}|${l.ty}` : "";
    const opts = others.map(o => o.st.map(t => { const v = `${o.m.id}|${t.x}|${t.y}`; return `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(o.m.name || "Untitled map")}: ${esc(t.kind === "exit" ? "exit “" + t.name + "”" : mapStairText(t).toLowerCase())}</option>`; }).join("")).join("");
    return `<select id="mapFloor${i}" data-floor="${s.x},${s.y}" aria-label="${esc(label)}" autocomplete="off"><option value="">Not linked</option>${opts}</select>`;
  };
  const rows = places.map((s, i) => {
    if (s.kind !== "exit") { const sel = picker(s, i, mapStairText(s) + " lead to"); return sel ? `<div class="map-floor-row"><label for="mapFloor${i}">${esc(mapStairText(s))} lead to</label>${sel}</div>` : ""; }
    const n = exits.indexOf(s) + 1, sel = picker(s, i, mapExitPickerLabel(n, s.name));
    return `<div class="map-floor-row map-exit-row" data-exit-n="${n}"><label for="mapExitName${n}"><span class="map-exit-num" aria-hidden="true">${n}</span> Exit ${n}: its name</label><input type="text" id="mapExitName${n}" data-exit-name="${esc(s.id)}" value="${esc(s.name)}" maxlength="${MAP_EXIT_NAME_MAX}" autocomplete="off">${sel ? `<label for="mapFloor${i}">Leads to</label>${sel}` : ""}<div class="map-exit-acts"><button class="btn sm" type="button" id="mapExitMove${n}" data-exit-move="${esc(s.id)}" aria-pressed="${pick && pick.kind === "move" && pick.id === s.id ? "true" : "false"}" title="Then click the square on the map it should be on, or use the arrow keys and Enter. A link it has is kept.">Move</button><button class="btn sm" type="button" id="mapExitDel${n}" data-exit-del="${esc(s.id)}" title="Removes this exit, and its link at both ends">Delete</button></div></div>`;
  }).join("");
  const foot = pick
    ? `<p class="hint map-exit-pick" role="status" style="margin:0 0 6px">${esc(mapExitPickText(pick, entry, d))}</p><button class="btn" type="button" id="mapExitCancel">Cancel</button>`
    : `<button class="btn" type="button" id="mapExitAdd"${exits.length >= MAP_EXIT_MAX ? " disabled" : ""} title="For a way on to another map where there are no stairs: a corridor that runs off the map, a cave mouth. Press this, then click its square on the map.">＋ Add an exit</button>`;
  /* a generated map's stairs move with the party's level and size: the box shows the saved entry's, so say when the map on screen differs */
  const moved = d.kind !== "drawn" && d.kind !== "image" && mapStairsOfEntry(entry).length > 0 && (+entry.level !== +d.params.level || +entry.party !== +d.params.party);
  const none = places.length && !others.length ? `Save another map to “${esc(c.name)}” to link this map's ${exits.length ? "exits" : "stairs"}${exits.length && exits.length < places.length ? " and stairs" : ""} to its exits or stairs. ` : "";
  return head + rows + foot + `<p class="hint" style="margin:6px 0 0">${moved ? "These are the stairs as this map was last saved. Save it again to link the stairs as they are now. " : ""}${none}A linked exit or staircase gives you a “Take the party” button in Run. Only you see exits and links: players and the TV never do.</p>`;
}
/* Draw the box. It is only rebuilt when what it shows changed, and then the control that had the focus (by its id) has it
   again, so the keyboard never drops to the page. Renaming an exit doesn't rebuild it at all (mapExitNameCommit): a rebuild
   while a press on another control is under way would swallow that press. */
function mapFloorsUi() {
  const box = $("#mapFloors"); if (!box) return;
  if (MAPEXIT.mode) mapExitCheck();
  const html = mapFloorsHtml(); box.hidden = !html;
  if (box.dataset.sig === html && (html || !box.firstChild)) return; /* an empty box holds nothing, hidden or not */
  const fid = box.contains(document.activeElement) ? document.activeElement.id : "";
  box.dataset.sig = html; box.innerHTML = html;
  if (fid && html) { const el = document.getElementById(fid), to = el && box.contains(el) ? el : $("#mapExitAdd") || $("#mapExitCancel"); if (to && !to.disabled) to.focus(); }
}
/* the focus goes (back) to an exit's Move button: after its move was placed or cancelled */
function mapExitMoveFocus(id, quiet) { const b = [...$("#mapFloors").querySelectorAll("[data-exit-move]")].find(el => el.dataset.exitMove === id); if (b) b.focus({ preventScroll: !!quiet }); }
/* put an exit on (or move one to) a square, by a tap on the map or the keyboard's cursor.
   byKey: true for the keyboard, false for a mouse, "touch" for a finger or a pen */
/* A press on the map keeps the map where it is on the screen: the Linked maps box above it gains or loses a row, and when
   part of the box is in view that would push the map out from under the finger (the keyboard's placement scrolls to the box
   on purpose). Measured again after the box's own late redraw and the deferred focus. */
function mapExitPlace(x, y, byKey) {
  if (byKey === true) return mapExitPlace0(x, y, byKey);
  const cv = $("#mapCanvas"), top0 = cv.getBoundingClientRect().top;
  const hold = () => { const r = cv.getBoundingClientRect(), dy = r.top - top0; if (r.height && Math.abs(dy) >= 1 && MAPMODE.m === "build") scrollBy(0, dy); }; /* no height: the tab was left */
  mapExitPlace0(x, y, byKey); hold();
  /* the two late looks stop at the DM's next wheel, touch or press, so a scroll of their own is never undone */
  const evs = ["wheel", "touchstart", "pointerdown"], ts = [60, 250].map(ms => setTimeout(hold, ms));
  const stop = () => { ts.forEach(clearTimeout); evs.forEach(ev => window.removeEventListener(ev, stop, true)); };
  evs.forEach(ev => window.addEventListener(ev, stop, { capture: true, passive: true })); setTimeout(stop, 300);
}
function mapExitPlace0(x, y, byKey) {
  const mode = MAPEXIT.mode; if (!mode || !mapExitCheck()) return;
  const d = currentMap, c = curCampForMap(), entry = mapEntryFor(c, d);
  const no = !Number.isInteger(x) || !Number.isInteger(y) ? "Click a square on the map." : mapExitNo(entry, d, x, y, mode.kind === "move" ? mode.id : "");
  if (no) { toast(no); return; }
  if (mode.kind === "move") {
    const ok = mapExitMove(c, entry, mode.id, x, y); mapExitMode(null); liveFloorUi();
    toast(ok ? "Exit moved." + (mapLinksOf(c, entry).some(l => l.x === x && l.y === y) ? " Its link is kept." : "") : "Couldn't move that exit.");
    if (byKey === true) mapExitMoveFocus(mode.id, false); else setTimeout(() => mapExitMoveFocus(mode.id, true), 30); /* a tap: after the press has finished (see below), and without scrolling off the map */
    return;
  }
  const ex = mapExitAdd(c, entry, x, y, ""); mapExitMode(null);
  if (!ex) { toast("Couldn't add an exit there."); return; }
  /* The keyboard: the name box takes the focus and is scrolled into view. A press on the map: the page stays on the map.
     A mouse still gets the name box, ready to type over, but without scrolling to it; a finger gets no text box (it
     would bring up the on-screen keyboard), so the focus waits on the new exit's Move button. The message (the toast
     is the page's role="status") says where to name it. */
  toast(byKey === true ? "Exit added. Give it a short name, such as “East corridor”." : `${ex.name} added. Name it in Linked maps.`);
  /* after the press has finished, so the click itself doesn't take the focus away again */
  setTimeout(() => {
    if (byKey === "touch") { mapExitMoveFocus(ex.id, true); return; }
    const inp = [...$("#mapFloors").querySelectorAll("[data-exit-name]")].find(el => el.dataset.exitName === ex.id); if (inp) { inp.focus({ preventScroll: byKey !== true }); inp.select(); }
  }, 30);
}
/* The map on screen is pressed while a square is being picked. The square is taken on a tap: the pointer goes down and
   comes up in the same place. A press that moves (a drag, a swipe that scrolls the page on a phone) places nothing.
   True when the event was used, so the map's other handlers (fog, pan, the editor) leave it alone. */
function mapExitPick(e) {
  if (e.type === "pointerdown") {
    MAPEXIT.down = null;
    if (!MAPEXIT.mode || !mapExitCheck() || e.button !== 0) return false;
    MAPEXIT.down = { id: e.pointerId, x: e.clientX, y: e.clientY }; return true;
  }
  const dn = MAPEXIT.down; if (!dn || dn.id !== e.pointerId) return false;
  if (e.type === "pointercancel") { MAPEXIT.down = null; return true; }
  if (e.type !== "pointerup") return true; /* moves while it is down belong to the pick */
  MAPEXIT.down = null;
  if (!MAPEXIT.mode || !mapExitCheck()) return true;
  if (Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8) return true;
  const cell = canvasCell(e);
  /* On a phone Cancel still has the focus here (a touch's mouse events come after its pointer-up). Let it go first, or the
     box's redraw would hand the focus on inside the box and scroll the page off the map, and the rest of this tap would
     land on whatever is under the finger then. */
  const box = $("#mapFloors"), act = document.activeElement; if (act && box.contains(act)) act.blur();
  if (!cell || !cell.inGrid) toast("Click a square on the map."); else mapExitPlace(cell.x, cell.y, e.pointerType === "touch" || e.pointerType === "pen" ? "touch" : false);
  return true;
}
/* the DM's own markers for this map's exits, and the keyboard's cursor square while one is being picked, on the overlay
   canvas over the map (never on a picture that is sent or saved) */
function mapExitsDraw(g) {
  const d = currentMap; if (!d || typeof MAPMODE === "undefined" || MAPMODE.m === "list") return;
  const c = curCampForMap(), entry = c ? mapEntryFor(c, d) : null, ex = entry ? mapExitsOf(entry) : [], mode = MAPEXIT.mode && mapExitCheck() ? MAPEXIT.mode : null;
  if (!ex.length && !(mode && mode.cur)) return;
  g.save(); g.font = "bold 11px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 3;
  ex.forEach((e, i) => {
    if (e.x >= d.W || e.y >= d.H) return;
    const cx = e.x * CS + CS / 2, cy = TOP + e.y * CS + CS / 2, moving = mode && mode.kind === "move" && mode.id === e.id;
    g.beginPath(); g.arc(cx, cy, CS * .42, 0, 7); g.fillStyle = moving ? "#e8a33d" : "#12324a"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = moving ? "#12324a" : "#fff"; g.fillText(String(i + 1), cx, cy + .5);
  });
  if (mode && mode.cur) { const X = mode.cur.x * CS, Y = TOP + mode.cur.y * CS; g.shadowBlur = 0; g.fillStyle = "rgba(232,163,61,.4)"; g.fillRect(X, Y, CS, CS); g.setLineDash([4, 3]); g.lineWidth = 2; g.strokeStyle = "#fff"; g.strokeRect(X + 1, Y + 1, CS - 2, CS - 2); }
  g.restore();
}
/* an exit's name box was left or Enter was pressed in it: the name is saved and the box is NOT rebuilt (see mapFloorsUi) */
function mapExitNameCommit(inp) {
  const box = $("#mapFloors"), c = curCampForMap(), entry = c && currentMap ? mapEntryFor(c, currentMap) : null; if (!entry) { mapFloorsUi(); return; }
  const id = inp.dataset.exitName, ok = mapExitRename(c, entry, id, inp.value), e = mapExitsOf(entry).find(q => q.id === id);
  if (!e) { mapFloorsUi(); return; }
  if (!ok) toast("An exit needs a name.");
  if (inp.value !== e.name) inp.value = e.name;
  const row = inp.closest(".map-exit-row"), sel = row && row.querySelector("select[data-floor]");
  if (sel) sel.setAttribute("aria-label", mapExitPickerLabel(+row.dataset.exitN || 0, e.name));
  box.dataset.sig = mapFloorsHtml(); /* what is on screen is what a redraw would make, so the next one leaves it alone */
  liveFloorUi();
}
$("#mapFloors").addEventListener("change", e => {
  const inp = e.target.closest("input[data-exit-name]"); if (inp) { mapExitNameCommit(inp); return; }
  const c = curCampForMap(), entry = c && currentMap ? mapEntryFor(c, currentMap) : null;
  const s = e.target.closest("select[data-floor]"); if (!s) return;
  if (!entry) { mapFloorsUi(); return; }
  const [x, y] = s.dataset.floor.split(",").map(Number), v = s.value.split("|"), ty = +v.pop(), tx = +v.pop(), to = v.join("|");
  const target = s.value ? c.maps.find(m => m && m.id === to) : null;
  mapLinkSet(c, entry, x, y, target || null, tx, ty);
  mapFloorsUi(); liveFloorUi(); /* rebuilt only if a link changed another row; the picker keeps the focus */
  toast(target && mapLinksOf(c, entry).some(l => l.x === x && l.y === y) ? `Linked to “${target.name || "Untitled map"}”, both ways.` : "Not linked now.");
  if (typeof activeId !== "undefined" && activeId === c.id && typeof renderTracker === "function" && ($("section.view.active") || {}).id === "view-tracker") renderTracker();
});
$("#mapFloors").addEventListener("keydown", e => { const inp = e.key === "Enter" && e.target.closest("input[data-exit-name]"); if (inp) { e.preventDefault(); mapExitNameCommit(inp); } });
$("#mapFloors").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "mapExitAdd") { mapExitMode({ kind: "add" }); const k = $("#mapExitCancel"); if (k) k.focus(); return; }
  if (b.id === "mapExitCancel") { const id = MAPEXIT.mode && MAPEXIT.mode.kind === "move" ? MAPEXIT.mode.id : ""; mapExitMode(null); if (id) mapExitMoveFocus(id, e.detail > 0); else { const a = $("#mapExitAdd"); if (a) a.focus(); } return; }
  const c = curCampForMap(), entry = c && currentMap ? mapEntryFor(c, currentMap) : null; if (!entry) { mapFloorsUi(); return; }
  if (b.dataset.exitMove) { const on = MAPEXIT.mode && MAPEXIT.mode.kind === "move" && MAPEXIT.mode.id === b.dataset.exitMove; mapExitMode(on ? null : { kind: "move", id: b.dataset.exitMove });
    /* during a pick the focus waits on Cancel, for Add and for Move alike: there Enter places the keyboard's cursor square
       (on Move itself Enter would press Move again and turn the move off) */
    const k = MAPEXIT.mode && $("#mapExitCancel"); if (k) k.focus({ preventScroll: e.detail > 0 }); return; }
  if (b.dataset.exitDel) {
    const was = mapLinksOf(c, entry).length; MAPEXIT.mode = null;
    if (mapExitDelete(c, entry, b.dataset.exitDel)) toast("Exit deleted." + (mapLinksOf(c, entry).length < was ? " Its link was removed at both ends." : ""));
    mapExitMode(null); liveFloorUi();
    /* never on another exit's Delete (there is no confirm): a second Enter must not delete the next one */
    /* a mouse Delete near the top of a long list mustn't scroll the DM down to it (e.detail: 0 for the keyboard) */
    const a = $("#mapExitAdd"); if (a) a.focus({ preventScroll: e.detail > 0 });
  }
});
/* a key held down presses a button once: a held Enter on Delete deletes one exit, and doesn't go on to press Add an exit */
$("#mapFloors").addEventListener("keydown", e => { if (e.repeat && (e.key === "Enter" || e.key === " ") && e.target.closest("button")) e.preventDefault(); });
/* the keyboard while a square is being picked: Escape cancels; the arrow keys move a cursor square (from the middle of the
   map, or from the exit being moved) and Enter puts the exit there. Before any arrow key, Enter is the focused button's. */
document.addEventListener("keydown", e => {
  if (!MAPEXIT.mode) return;
  if (e.key === "Escape") { const id = MAPEXIT.mode.kind === "move" ? MAPEXIT.mode.id : "", had = $("#mapFloors").contains(document.activeElement); mapExitMode(null); if (had) { if (id) mapExitMoveFocus(id, false); else { const b = $("#mapExitAdd"); if (b) b.focus(); } } return; }
  if (e.target && e.target.closest && e.target.closest("input,select,textarea,[contenteditable]")) return;
  const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0, dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
  if (!dx && !dy && !(e.key === "Enter" && MAPEXIT.mode.cur)) return;
  /* Enter on any other button or link is that control's own (Save, a tab in the side menu); on Cancel, where the focus
     waits during a pick, it places */
  if (e.key === "Enter") { const ctl = e.target && e.target.closest && e.target.closest("button,a[href],summary,[role=button],[role=link]"); if (ctl && ctl.id !== "mapExitCancel") return; }
  if (!mapExitCheck()) return;
  e.preventDefault(); e.stopPropagation();
  const mode = MAPEXIT.mode, d = currentMap, c = curCampForMap(), entry = mapEntryFor(c, d);
  if (e.key === "Enter") { mapExitPlace(mode.cur.x, mode.cur.y, true); return; }
  const at = mode.kind === "move" ? mapExitsOf(entry).find(q => q.id === mode.id) : null, from = mode.cur || (at ? { x: at.x, y: at.y } : { x: Math.floor(d.W / 2), y: Math.floor(d.H / 2) });
  mode.cur = { x: clamp(from.x + dx, 0, d.W - 1), y: clamp(from.y + dy, 0, d.H - 1) };
  const say = $("#mapFloors").querySelector(".map-exit-pick"); if (say) { say.textContent = mapExitPickText(mode, entry, d); $("#mapFloors").dataset.sig = mapFloorsHtml(); } else mapFloorsUi();
  mapOverlayDraw();
}, true);
$("#mapCampaign").addEventListener("change", () => { mapExitDrop(); mapFloorsUi(); liveFloorUi(); });
$("#mapSave").addEventListener("click", () => { mapFloorsUi(); liveFloorUi(); mapOverlayDraw(); }); /* after the save itself (registered later) */

/* ---- Run: Take the party down / up, or through an exit ---- */
let mapFloorBusy = false;
function liveFloorUi() {
  const box = $("#liveFloorBox"); if (!box) return;
  const d = currentMap, c = curCampForMap(), run = typeof MAPMODE !== "undefined" && MAPMODE.m === "run";
  if (MAPEXIT.mode) mapExitCheck(); /* picking a square is Build's */
  const entry = run && d && c ? mapEntryFor(c, d) : null, links = entry ? mapLinksOf(c, entry) : []; /* every place a map can have (MAP_LINK_MAX at most); the box scrolls */
  const html = links.map((l, i) => `<button class="btn" type="button" data-live-floor="${i}" title="Moves the heroes' tokens to the linked place and opens that map here. Players at a live table follow.">${l.kind === "exit"
    ? `🚪 Take the party to “${esc(l.target.name || "Untitled map")}” (${esc(l.name)})`
    : `🪜 Take the party ${l.dir === "up" ? "up" : "down"} to “${esc(l.target.name || "Untitled map")}”${links.length > 1 ? esc(" (" + mapStairText(l).toLowerCase() + ")") : ""}`}</button>`).join("");
  box.hidden = !html; if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
}
/* The heroes leave this map and stand by the linked stairs or exit on the other one, which opens in Run. Their tokens keep
   their ids (so movement permissions and this turn's movement stay theirs), lights, markers and facing. They arrive
   together at the place, not in formation. */
async function mapFloorTake(i) {
  const d = currentMap, c = curCampForMap(); if (mapFloorBusy || !d || !c || MAPMODE.m !== "run") return false;
  const entry = mapEntryFor(c, d), l = entry ? mapLinksOf(c, entry)[i] : null; if (!l) { liveFloorUi(); return false; }
  mapFloorBusy = true;
  try {
    hostLoad(d);
    const key0 = HOST.key, all = HOST.tokens.slice(), heroes = mapCampaignTokens().filter(t => t.kind === "pc");
    HOST.tokens = HOST.tokens.filter(t => !heroes.includes(t)); fogSaveLocal();
    const want = mapEntryKey(l.target);
    try { await mapOpenSaved(l.target, c.id); } catch (e) { console.error("floors", e); }
    if (!currentMap || fogKey(currentMap.params) !== want || (curCampForMap() || {}).id !== c.id) {
      /* the other map didn't open: the heroes go back where they were */
      if (currentMap && HOST.key === key0) { HOST.tokens = all; tokChanged(); }
      else { const st = fogStoreRead(), e0 = st[key0]; if (e0) fogStorePut(key0, e0.f, e0.s || [], all, e0.l, e0.v); }
      toast("Couldn't open the linked map. The party stays here."); liveFloorUi(); return false;
    }
    mapMode("run"); hostLoad(currentMap);
    const nd = currentMap, same = (a, b) => a.id === b.id || (a.partyId !== undefined && a.partyId === b.partyId) || (a.partyId === undefined && b.partyId === undefined && a.name === b.name);
    const tx = Math.min(l.tx, nd.W - 1), ty = Math.min(l.ty, nd.H - 1);
    HOST.tokens = HOST.tokens.filter(t => !(t.kind === "pc" && heroes.some(h => same(h, t)))); /* an older copy of a hero left on that map */
    let first = null;
    for (const h of heroes) { const [x, y] = tokFree(tx, ty); first = first || [x, y]; HOST.tokens.push({ ...h, x, y, campaignId: c.id }); }
    /* the place they arrive is shown, as a new map's entrance is: the room or stretch of corridor it is in; on an imported
       picture the area its walls enclose, or a small circle. An exit on a square that is no longer floor shows where the
       heroes ended up instead. */
    if (HOST.fog && HOST.fog[ty * nd.W + tx] !== 1) {
      fogSnap();
      if (!fogRevealRoom(nd, HOST.fog, tx, ty) && first) fogRevealRoom(nd, HOST.fog, first[0], first[1]);
      HOST.fog[ty * nd.W + tx] = 1;
    }
    LIVE_LC = null; tokChanged(); liveUi();
    toast(`The party is on “${l.target.name || "Untitled map"}” now.` + (LIVE.role === "dm" ? " The players' screens follow." : ""));
    return true;
  } finally { mapFloorBusy = false; }
}
$("#liveFloorBox").addEventListener("click", e => { const b = e.target.closest("[data-live-floor]"); if (b) mapFloorTake(+b.dataset.liveFloor); });

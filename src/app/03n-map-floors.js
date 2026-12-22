/* 03n-map-floors.js: several floors (Live table stage 5C, 2026-12-22).
   A staircase on one of a campaign's saved maps can be linked to a staircase on another of its saved maps. The link is saved
   on both map entries of the campaign (so it is in the campaign's own data, its account copy and backups):
     c.maps[i].links = [{ x, y, to, tx, ty }]   the stairs at x,y lead to the stairs at tx,ty on the saved map with id "to"
   Build has a Floors box to make the links (mapFloorsUi). Run has "Take the party down / up" (liveFloorUi, mapFloorTake): it
   moves the hero tokens to the linked stairs on the other map and opens that map in Run; a live table follows by the usual
   map change. Nothing about links is ever sent to a player or the TV: they only see the new map once the DM uses one.
   Links are always read through mapLinksOf, which ignores anything malformed, a missing map and missing stairs, and
   mapLinksPrune removes those for good when a map is deleted or a link is set. Check: npm run test:live5c. */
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
   Returns { links: next's links, lost: the names of the maps whose link was removed } for the caller to tell the DM. */
function mapLinksCarry(c, old, next) {
  const out = { links: [], lost: [] }; if (!c || !old || !Array.isArray(old.links)) return out;
  const before = mapStairsOfEntry(old), after = mapStairsOfEntry(next), used = new Set(), at = s => s.x + "," + s.y, good = mapLinksOf(c, old), place = new Map();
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
  const moved = new Set([...place.keys()].map(l => l.x + "," + l.y));
  for (const l of good) {
    if (place.has(l)) continue;
    const free = after.filter(t => t.dir === l.dir && !used.has(at(t)) && !was(t)), left = before.filter(b => b.dir === l.dir && !moved.has(at(b)) && !after.some(t => t.x === b.x && t.y === b.y && t.dir === b.dir));
    if (free.length === 1 && left.length === 1 && left[0].x === l.x && left[0].y === l.y) { place.set(l, free[0]); used.add(at(free[0])); moved.add(at(l)); }
  }
  for (const l of good) {
    const s = place.get(l);
    const back = (Array.isArray(l.target.links) ? l.target.links : []).find(q => q && q.to === old.id && q.x === l.tx && q.y === l.ty);
    if (s) { out.links.push({ x: s.x, y: s.y, to: l.to, tx: l.tx, ty: l.ty }); if (back) { back.tx = s.x; back.ty = s.y; } }
    else { out.lost.push(l.target.name || "Untitled map"); if (back) l.target.links = l.target.links.filter(q => q !== back); }
  }
  return out;
}
/* a saved map's links that still hold: well-formed, the other map is still in this campaign (and is another map), and both
   staircases still exist. One link a staircase. Each comes with the other map's entry and this staircase's direction. */
function mapLinksOf(c, m) {
  if (!c || !m || typeof m !== "object" || !Array.isArray(m.links) || !Array.isArray(c.maps)) return [];
  const out = [], seen = new Set(), mine = mapStairsOfEntry(m), int = v => Number.isInteger(v) && v >= 0 && v < 1000;
  for (const l of m.links.slice(0, 60)) {
    if (!l || typeof l !== "object" || !int(l.x) || !int(l.y) || !int(l.tx) || !int(l.ty) || typeof l.to !== "string" || !l.to || l.to.length > 80 || l.to === m.id || seen.has(l.x + "," + l.y)) continue;
    const target = c.maps.find(o => o && typeof o === "object" && o.id === l.to && o !== m), here = mine.find(s => s.x === l.x && s.y === l.y); if (!target || !here) continue;
    const there = mapStairsOfEntry(target).find(s => s.x === l.tx && s.y === l.ty); if (!there) continue;
    seen.add(l.x + "," + l.y); out.push({ x: l.x, y: l.y, to: l.to, tx: l.tx, ty: l.ty, target, dir: here.dir, room: here.room, toRoom: there.room });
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
/* link the stairs at (x,y) on map a to the stairs at (tx,ty) on map b, both ways; b null takes the link away. A staircase
   leads to one place, so older links at either staircase go first, with their way back. */
function mapLinkSet(c, a, x, y, b, tx, ty) {
  if (!c || !a) return false;
  const cut = (m, sx, sy) => {
    const old = (Array.isArray(m.links) ? m.links : []).find(l => l && l.x === sx && l.y === sy); if (!old) return;
    m.links = m.links.filter(l => l !== old);
    const o = c.maps.find(q => q && q.id === old.to); if (o && Array.isArray(o.links)) o.links = o.links.filter(l => !(l && l.to === m.id && l.x === old.tx && l.y === old.ty));
  };
  cut(a, x, y);
  if (b && b !== a && mapStairsOfEntry(a).some(s => s.x === x && s.y === y) && mapStairsOfEntry(b).some(s => s.x === tx && s.y === ty)) {
    cut(b, tx, ty);
    a.links = [...(Array.isArray(a.links) ? a.links : []), { x, y, to: b.id, tx, ty }];
    b.links = [...(Array.isArray(b.links) ? b.links : []), { x: tx, y: ty, to: a.id, tx: x, ty: y }];
  }
  mapLinksPrune(c); Store.save(c);
  return true;
}
function mapStairText(s) { return "Stairs " + s.dir + (s.room ? " in room " + s.room : " at " + s.x + ", " + s.y); }

/* ---- Build: the Floors box under Save to campaign ---- */
let mapFloorsTimer = 0;
function mapFloorsSoon() { if (typeof MAPMODE === "undefined" || MAPMODE.m !== "build") return; clearTimeout(mapFloorsTimer); mapFloorsTimer = setTimeout(mapFloorsUi, 200); }
function mapFloorsUi() {
  const box = $("#mapFloors"); if (!box) return;
  const d = currentMap, c = curCampForMap();
  const set = html => { box.hidden = !html; if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; } };
  if (!d || !c || d.kind === "image" || Store.readOnly) return set("");
  const entry = mapEntryFor(c, d), head = `<div class="lbl">Floors</div>`;
  if (!entry) { /* only worth a line when this map has stairs at all */
    const has = d.kind === "drawn" ? (d.rec.icons || []).length || d.rooms.some(o => (o.icons || []).some(i => i.m === "up" || i.m === "down")) : d.rooms.some(o => (o.icons || []).some(i => i.m === "up" || i.m === "down"));
    return set(has ? head + `<p class="hint" style="margin:0">Save this map to the campaign, and you can link its stairs to the stairs on another of the campaign's saved maps.</p>` : "");
  }
  const stairs = mapStairsOfEntry(entry); if (!stairs.length) return set("");
  const others = c.maps.filter(m => m && typeof m === "object" && typeof m.id === "string" && m !== entry && mapEntryKey(m) !== mapEntryKey(entry)).map(m => ({ m, st: mapStairsOfEntry(m) })).filter(o => o.st.length).slice(0, 40);
  if (!others.length) return set(head + `<p class="hint" style="margin:0">Save another map with stairs to “${esc(c.name)}” to link this map's stairs to it.</p>`);
  const links = mapLinksOf(c, entry);
  const rows = stairs.map((s, i) => {
    const l = links.find(q => q.x === s.x && q.y === s.y), cur = l ? `${l.to}|${l.tx}|${l.ty}` : "";
    const opts = others.map(o => o.st.map(t => { const v = `${o.m.id}|${t.x}|${t.y}`; return `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(o.m.name || "Untitled map")}: ${esc(mapStairText(t).toLowerCase())}</option>`; }).join("")).join("");
    return `<div class="map-floor-row"><label for="mapFloor${i}">${esc(mapStairText(s))} lead to</label><select id="mapFloor${i}" data-floor="${s.x},${s.y}" aria-label="${esc(mapStairText(s))} lead to" autocomplete="off"><option value="">Not linked</option>${opts}</select></div>`;
  }).join("");
  /* a generated map's stairs move with the party's level and size: the box shows the saved entry's, so say when the map on screen differs */
  const moved = d.kind !== "drawn" && (+entry.level !== +d.params.level || +entry.party !== +d.params.party);
  set(head + rows + `<p class="hint" style="margin:0">${moved ? "These are the stairs as this map was last saved. Save it again to link the stairs as they are now. " : ""}Linked stairs give you a “Take the party” button in Run. Players never see the links.</p>`);
}
$("#mapFloors").addEventListener("change", e => {
  const s = e.target.closest("select[data-floor]"); if (!s) return;
  const c = curCampForMap(), entry = c && currentMap ? mapEntryFor(c, currentMap) : null; if (!entry) { mapFloorsUi(); return; }
  const [x, y] = s.dataset.floor.split(",").map(Number), v = s.value.split("|"), ty = +v.pop(), tx = +v.pop(), to = v.join("|");
  const target = s.value ? c.maps.find(m => m && m.id === to) : null;
  mapLinkSet(c, entry, x, y, target || null, tx, ty);
  $("#mapFloors").dataset.sig = ""; mapFloorsUi(); liveFloorUi();
  toast(target && mapLinksOf(c, entry).some(l => l.x === x && l.y === y) ? `Linked to “${target.name || "Untitled map"}”, both ways.` : "Stairs not linked.");
  if (typeof activeId !== "undefined" && activeId === c.id && typeof renderTracker === "function" && ($("section.view.active") || {}).id === "view-tracker") renderTracker();
});
$("#mapCampaign").addEventListener("change", () => { mapFloorsUi(); liveFloorUi(); });
$("#mapSave").addEventListener("click", () => { mapFloorsUi(); liveFloorUi(); }); /* after the save itself (registered later) */

/* ---- Run: Take the party down / up ---- */
let mapFloorBusy = false;
function liveFloorUi() {
  const box = $("#liveFloorBox"); if (!box) return;
  const d = currentMap, c = curCampForMap(), run = typeof MAPMODE !== "undefined" && MAPMODE.m === "run";
  const entry = run && d && c && d.kind !== "image" ? mapEntryFor(c, d) : null, links = entry ? mapLinksOf(c, entry).slice(0, 12) : [];
  const html = links.map((l, i) => `<button class="btn" type="button" data-live-floor="${i}" title="Moves the heroes' tokens to the linked stairs and opens that map here. Players at a live table follow.">🪜 Take the party ${l.dir === "up" ? "up" : "down"} to “${esc(l.target.name || "Untitled map")}”${links.length > 1 ? esc(" (" + mapStairText(l).toLowerCase() + ")") : ""}</button>`).join("");
  box.hidden = !html; if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
}
/* The heroes leave this map and stand by the linked stairs on the other one, which opens in Run. Their tokens keep their
   ids (so movement permissions and this turn's movement stay theirs), lights, markers and facing. */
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
    HOST.tokens = HOST.tokens.filter(t => !(t.kind === "pc" && heroes.some(h => same(h, t)))); /* an older copy of a hero left on that map */
    for (const h of heroes) { const [x, y] = tokFree(l.tx, l.ty); HOST.tokens.push({ ...h, x, y, campaignId: c.id }); }
    /* the place they arrive is shown, as a new map's entrance is */
    if (HOST.fog && HOST.fog[l.ty * nd.W + l.tx] !== 1) { fogSnap(); fogRevealRoom(nd, HOST.fog, l.tx, l.ty); HOST.fog[l.ty * nd.W + l.tx] = 1; }
    LIVE_LC = null; tokChanged(); liveUi();
    toast(`The party is on “${l.target.name || "Untitled map"}” now.` + (LIVE.role === "dm" ? " The players' screens follow." : ""));
    return true;
  } finally { mapFloorBusy = false; }
}
$("#liveFloorBox").addEventListener("click", e => { const b = e.target.closest("[data-live-floor]"); if (b) mapFloorTake(+b.dataset.liveFloor); });

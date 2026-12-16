/* ======================= Worlds (2026-12-16) =======================
   A DM can keep several worlds, each with its own world map and places, and link each Tracker campaign to one.
   - The first world has the id "world". Its map stays W.atlas (the world doc's top-level `atlas`), so saves made before
     worlds keep their map, and every existing place and campaign belongs to it without being changed.
   - Other worlds are records { id: "wd-…", type: "world", name, atlas? } kept in the world doc's `places` list, so account
     sync merges them one by one like places; worldLoad holds them apart in W.worlds. A record with the id "world" only names
     the first world.
   - A place belongs to the world of its top-level place (`world` on the place; missing or unknown means "world").
   - A campaign's world is c.worldId (missing or unknown means "world").
   - W.cur is the world the World tab shows. W.mode = "newworld" shows the new-world maker (W.nw). */
const WD_MAIN = "world";
const wdPlural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const WD_END = ["ia", "heim", "dor", "mar", "oth", "ara", "enn", "os", "aria", "un"];
const wdIs = x => !!x && x.type === "world";
const wdRec = id => W.worlds.find(w => w.id === id) || null;
function wdId(id) { if (!W.loaded) worldLoad(); return id && id !== WD_MAIN && wdRec(id) ? id : WD_MAIN; }
function wdList() { if (!W.loaded) worldLoad(); return [WD_MAIN, ...W.worlds.filter(w => w.id !== WD_MAIN).map(w => w.id)]; }
const atlasIsWorld = id => id === WD_MAIN || (!!id && id !== WD_MAIN && !!wdRec(id));
function wdName(id) { const r = wdRec(wdId(id)); return (r && r.name) || "The World"; }
const wdCur = () => (W.cur = wdId(W.cur));
const campWorld = c => wdId(c && c.worldId);
const wdCamps = id => Store.list().filter(c => campWorld(c) === wdId(id));
function wpWorld(p) { const path = p ? wpPath(p) : []; return wdId(path.length ? path[0].world : null); }
/* the ids of every place in a world */
function wdPlaces(id) { const w = wdId(id), out = new Set(); W.places.forEach(p => { if (wpWorld(p) === w) out.add(p.id); }); return out; }
const wdOptionsHTML = cur => wdList().map(id => `<option value="${esc(id)}" ${id === wdId(cur) ? "selected" : ""}>${esc(wdName(id))}</option>`).join("");

/* show a world on the World tab, and let go of whatever belongs to another one */
function wdSetCur(id) {
  W.cur = wdId(id);
  const other = pid => { const p = pid && wp(pid); return !!p && wpWorld(p) !== W.cur; };
  if (W.camp) { const c = Store.get(W.camp); if (!c || campWorld(c) !== W.cur) W.camp = ""; }
  if (other(W.sel)) W.sel = null;
  if (W.mode === "atlas" && (atlasIsWorld(W.atlasId) ? W.atlasId !== W.cur : other(W.atlasId))) W.atlasId = W.cur;
  if (W.build && other(W.build.parent)) W.build.parent = null;
  if (W.build && W.build.camp) { const c = Store.get(W.build.camp); if (!c || campWorld(c) !== W.cur) W.build.camp = ""; }
  return W.cur;
}

/* rename a world; the first world gets a naming record the first time */
function wdRename(id, name) {
  const w = wdId(id), clean = String(name || "").trim().slice(0, 80); if (!clean) return false;
  let r = wdRec(w), made = false;
  if (!r) { r = { id: WD_MAIN, type: "world", name: clean }; W.worlds.push(r); made = true; }
  const was = r.name; r.name = clean;
  if (!worldSave()) { if (made) W.worlds = W.worlds.filter(x => x !== r); else r.name = was; return false; }
  return true;
}

/* delete a world (never the first one): its places and campaigns move to the first world, its map goes */
async function wdDelete(id) {
  const r = wdRec(id); if (!r || id === WD_MAIN) return;
  const roots = wpRoots(id), camps = wdCamps(id), to = wdName(WD_MAIN);
  const msg = [`Delete “${r.name}” and its map?`, roots.length ? `Its ${wdPlural(wdPlaces(id).size, "place")} move to ${to}.` : "", camps.length ? `${camps.map(c => c.name).join(", ")} will use ${to}.` : ""].filter(Boolean).join(" ");
  if (!(await confirmBox("Delete world?", msg, "Delete"))) return;
  const moved = W.places.filter(p => wdPlaces(id).has(p.id)).map(p => [p, p.world]), worlds = W.worlds.slice();
  moved.forEach(([p]) => { p.world = WD_MAIN; });
  W.worlds = W.worlds.filter(x => x !== r);
  if (!worldSave()) { W.worlds = worlds; moved.forEach(([p, w]) => { if (w === undefined) delete p.world; else p.world = w; }); renderWorld(); return; }
  camps.forEach(c => { delete c.worldId; Store.save(c); });
  if (r.atlas && r.atlas.img) MAPIMG.del(r.atlas.img).catch(() => { });
  if (HOST.show === "atlas" && HOST.atlas && HOST.atlas.id === id) { HOST.show = "map"; HOST.atlas = null; handoutUI(); hostSend(); } /* its map was on the TV */
  if (typeof ruDisplayIs === "function" && ruDisplayIs("world", "id", id)) ruDisplayClose("world");
  wdSetCur(WD_MAIN); W.mode = "atlas"; W.atlasId = WD_MAIN; renderWorld(); toast(`${r.name} deleted`);
}

/* the world tools above a world's map: its name, and delete */
function wdToolsHTML(id) {
  const n = wdCamps(id).length;
  return `<span class="muted" style="font-size:14px;flex:0 1 auto">${n ? `Used by ${wdPlural(n, "campaign")}` : "No campaign uses it yet"}</span>
    <button class="btn sm" type="button" data-wd="rename" style="flex:0 0 auto">Rename world</button>${id === WD_MAIN ? "" : `<button class="btn sm danger" type="button" data-wd="del" style="flex:0 0 auto">Delete world</button>`}`;
}

/* ---------- making a new world: its map, and kingdoms and towns on it ---------- */
function wdNewStart() { W.nw = { seed: newSeed(), name: "", shape: "twin", land: "balanced", climate: "temperate", realms: "3", towns: "few", camp: W.camp || "" }; }
function wdDraft() {
  const o = W.nw, r = makeRng("wd-name", o.seed);
  const atlas = { v: 2, seed: "at-" + o.seed, shape: ATLAS_SHAPES[o.shape] ? o.shape : "coast", land: ATLAS_LANDS[o.land] ? o.land : "balanced", climate: ATLAS_CLIMATES[o.climate] ? o.climate : "temperate", pins: {}, names: [] };
  atlas.names = atlasNames(atlas);
  const name = String(o.name || "").trim().slice(0, 80) || r.pick(ATLAS_NB) + r.pick(WD_END);
  const kids = wbRegionPlaces(atlas, { towns: ["none", "few", "many"].includes(o.towns) ? o.towns : "few", realms: o.realms, within: name }, o.seed);
  return { name, atlas, kids };
}
function wdDraftCount(d) { let n = 0; const walk = x => { n++; x.kids.forEach(walk); }; d.kids.forEach(walk); return n; }
function wdNewHTML() {
  if (!W.nw) wdNewStart();
  const o = W.nw, d = wdDraft(), n = wdDraftCount(d);
  const sel = (k, opts) => `<select data-nw="${k}" id="nw-${k}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(o[k]) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const f = (k, l, h) => `<div class="field" style="flex:1 1 160px"><label for="nw-${k}">${l}</label>${h}</div>`;
  const camps = Store.list();
  return `<div class="card wbuild">
    <div class="sec-h"><h3>🌍 New world</h3></div>
    <p class="hint" style="margin-top:0">A world of its own: its own map, kingdoms and towns, separate from your other worlds. Link a campaign to it to play there.</p>
    <div class="row" style="gap:10px;flex-wrap:wrap">${f("name", "Name", `<input type="text" data-nw="name" id="nw-name" value="${esc(o.name)}" placeholder="${esc(d.name)}" maxlength="80">`)}
      ${f("shape", "Shape", sel("shape", Object.entries(ATLAS_SHAPES)))}${f("land", "Land", sel("land", Object.entries(ATLAS_LANDS)))}${f("climate", "Climate", sel("climate", Object.entries(ATLAS_CLIMATES)))}</div>
    <div class="row" style="gap:10px;flex-wrap:wrap">${f("realms", "Kingdoms", sel("realms", [["0", "None"], ["2", "Two"], ["3", "Three"], ["4", "Four"]]))}${f("towns", "Towns", sel("towns", [["none", "None"], ["few", "A few"], ["many", "Many"]]))}
      ${f("camp", "Use it for this campaign", `<select data-nw="camp" id="nw-camp"><option value="">No campaign yet</option>${camps.map(c => `<option value="${esc(c.id)}" ${c.id === o.camp ? "selected" : ""}>${esc(c.name)} (now ${esc(wdName(campWorld(c)))})</option>`).join("")}</select>`)}</div>
    <div class="wb-out">
      <h2 class="gen-title">🌍 ${esc(d.name)}</h2>
      <div class="wb-map"><canvas id="wdMapCv" aria-label="Map of ${esc(d.name)}"></canvas></div>
      ${d.kids.length ? `<h4>Places on it</h4><ul class="wb-list">${d.kids.map(function tree(x) { return `<li>${wpIcon({ type: x.type })} <b>${esc(x.name)}</b> <span class="muted">${esc((WP_TYPES[x.type] || WP_TYPES.other)[1])}</span>${x.kids.length ? `<ul>${x.kids.map(tree).join("")}</ul>` : ""}</li>`; }).join("")}</ul>` : `<p class="muted">No places yet: add them later with the World builder.</p>`}
    </div>
    <div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px"><span class="muted" style="font-size:14px;align-self:center;flex:1 1 200px">Makes the world${n ? ` with ${wdPlural(n, "place")}` : ""}.</span>
      <button class="btn" type="button" data-wd="cancel" style="flex:0 0 auto">Cancel</button><button class="btn" type="button" data-wd="roll" style="flex:0 0 auto">🎲 Roll again</button><button class="btn primary" type="button" data-wd="create" style="flex:0 0 auto">✓ Make this world</button></div>
  </div>`;
}
function wdNewDraw() { const cv = $("#wdMapCv"); if (!cv || !W.nw) return; const d = wdDraft(); atlasDraw(cv, d.atlas, { picture: null, pins: wbRegionPins(d), names: d.atlas.names.filter(f => f.name), title: d.name }); }
function wdNewSet(k, v) {
  if (!W.nw || !["name", "shape", "land", "climate", "realms", "towns", "camp"].includes(k)) return;
  W.nw[k] = k === "name" ? String(v).slice(0, 80) : String(v);
  if (k === "name") { const h = $("#worldMain .wb-out .gen-title"); if (h) h.textContent = "🌍 " + wdDraft().name; wdNewDraw(); return; } /* typing keeps its place: no redraw of the form */
  renderWorld(); const f = $(`#worldMain [data-nw="${k}"]`); if (f) f.focus();
}
/* make the world from the draft: its record with the map, then its places, pinned where the preview showed them */
function wdCreate() {
  if (!W.nw) return null;
  const d = wdDraft(), rec = { id: uid("wd"), type: "world", name: d.name, atlas: JSON.parse(JSON.stringify(d.atlas)) }, pinIds = {};
  const count = W.places.length, dirty = W.dirty;
  W.worlds.push(rec);
  const make = (x, parent) => { const p = wpNew({ name: x.name.slice(0, 120), type: x.type, parent: parent || null, desc: x.desc, sections: x.sections.map(s2 => ({ ...s2 })), world: rec.id }); if (x._pin) pinIds[x._pin] = p.id; x.kids.forEach(k => make(k, p.id)); };
  d.kids.forEach(x => make(x, null));
  const pins = {}; Object.entries(rec.atlas.pins || {}).forEach(([k, q]) => { if (pinIds[k]) pins[pinIds[k]] = q; }); rec.atlas.pins = pins;
  if (!worldSave()) { W.worlds = W.worlds.filter(x => x !== rec); W.places.length = count; W.dirty = dirty; return null; }
  const c = W.nw.camp && Store.get(W.nw.camp);
  if (c) { c.worldId = rec.id; Store.save(c); }
  W.nw = null; wdSetCur(rec.id); if (c) W.camp = "";
  return { rec, camp: c || null };
}
(function initWorlds() {
  const view = $("#view-world"); if (!view) return;
  view.addEventListener("click", async e => {
    const b = e.target.closest('[data-wd],[data-w="wdnew"]'); if (!b) return;
    const a = b.dataset.wd || "new";
    if (a === "new") { wdNewStart(); W.mode = "newworld"; renderWorld(); if ($("#worldMain h3")) $("#worldMain").scrollIntoView({ block: "nearest" }); }
    else if (a === "roll" && W.nw) { W.nw.seed = newSeed(); renderWorld(); }
    else if (a === "cancel") { W.nw = null; W.mode = "place"; renderWorld(); }
    else if (a === "create") { const r = wdCreate(); if (!r) return; atlasOpen(r.rec.id); toast(r.camp ? `${r.rec.name} is made, and ${r.camp.name} uses it` : `${r.rec.name} is made`); }
    else if (a === "rename") {
      const id = W.atlasId, v = prompt("World name", wdName(id)); if (v === null) return;
      if (wdRename(id, v)) { renderWorld(); toast(`Renamed to ${wdName(id)}`); }
    }
    else if (a === "del") wdDelete(W.atlasId);
  });
  view.addEventListener("input", e => { const t = e.target; if (t.dataset.nw === "name" && W.nw) { W.nw.name = t.value.slice(0, 80); } });
})();

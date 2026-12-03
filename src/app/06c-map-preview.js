/* The 3D dialog uses the current map or draft as a snapshot. It never sends a TV frame. */
const MAP_PREVIEW = {
  dialog: $("#mapPreview"), stage: $("#mapPreviewStage"), status: $("#mapPreviewStatus"), controls: $("#mapPreviewControls"),
  motion: matchMedia("(prefers-reduced-motion: reduce)"), view: null, request: null,
};

function mapPreviewPlayback(on) {
  const p = MAP_PREVIEW;
  if (!p.view) return;
  p.view.play(on);
  const button = $("[data-preview-action=play]", p.controls);
  button.setAttribute("aria-pressed", String(on));
}

async function mapPreviewOpen(title, makeScene) {
  const p = MAP_PREVIEW;
  if (p.dialog.open) return;
  p.view?.dispose();
  p.view = null;
  const request = p.request = {};
  $("#mapPreviewTitle").textContent = title;
  p.controls.hidden = true;
  p.status.hidden = false;
  p.status.textContent = "Loading 3D preview…";
  p.dialog.showModal();

  const unavailable = () => {
    if (!p.dialog.open || p.request !== request) return;
    p.view?.dispose();
    p.view = null;
    p.controls.hidden = true;
    p.status.hidden = false;
    p.status.textContent = "3D preview is unavailable in this browser. Close it to return to your map.";
  };
  try {
    const { mountMapPreview } = await import($('meta[name="forge-map-preview"]').content);
    if (!p.dialog.open || p.request !== request) return;
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D map");
    canvas.setAttribute("aria-describedby", "mapPreviewHelp");
    p.stage.prepend(canvas);
    try { p.view = mountMapPreview(canvas, makeScene, unavailable); }
    catch (error) { canvas.remove(); throw error; }
    p.status.hidden = true;
    p.controls.hidden = false;
    mapPreviewPlayback(!p.motion.matches);
  } catch {
    unavailable();
  }
}

MAP_PREVIEW.dialog.addEventListener("close", () => {
  const p = MAP_PREVIEW;
  if (p.dialog.open) return;
  p.request = null;
  p.view?.dispose();
  p.view = null;
});
window.addEventListener("hashchange", () => {
  if (MAP_PREVIEW.dialog.open) MAP_PREVIEW.dialog.close();
});
MAP_PREVIEW.motion.addEventListener("change", e => { if (e.matches) mapPreviewPlayback(false); });
MAP_PREVIEW.controls.addEventListener("click", e => {
  const button = e.target.closest("[data-preview-action]");
  const view = MAP_PREVIEW.view;
  if (!button || !view) return;
  const action = button.dataset.previewAction;
  if (action === "play") mapPreviewPlayback(!view.playing);
  else if (action === "reset") view.reset();
  else view.zoom(action === "in");
});

function dungeonPreview3D(d, showGrid) {
  if (!d || (d.kind === "image" && !d.walls.length)) return;
  mapPreviewOpen(d.params.name || "Dungeon map", () => {
    const floor = (x, y) => x >= 0 && y >= 0 && x < d.W && y < d.H && d.grid[y * d.W + x] > 0;
    const image = d.kind === "image";
    const walls = image ? d.walls : d.kind !== "drawn" ? mapWallRuns(d, floor) : drawnContours(d)
      .flatMap(line => line.slice(1).map(([x, y], i) => [...line[i], x, y]));
    const doors = d.doors.map(door => mapDoorEdge(door).flatMap(({ x, y }) => [x, y]));
    const imageScale = Math.min(24, 1600 / Math.max(d.W, d.H));
    return {
      kind: "dungeon", width: d.W, depth: d.H, walls, doors,
      texture: image ? mapVttPicture(d, imageScale) : mapBase(d, showGrid, false, null, 1),
      lights: image ? [] : mapLights(d, floor).map(l => [l.x / CS, l.y / CS]),
      stone: d.kind === "drawn" ? d.rec.look?.wall : null,
    };
  });
}

function atlasPreview3D(title, m, pins) {
  if (!m || m.img) return;
  mapPreviewOpen(title, () => {
    const terrain = atlasTerrain(m);
    return { kind: "atlas", texture: atlasTerrainCanvas(m), terrain, pins, width: 42, depth: 42 * terrain.H / terrain.W };
  });
}

$("#mapPreviewDungeon").addEventListener("click", () => dungeonPreview3D(currentMap, $("#mapGrid").checked));

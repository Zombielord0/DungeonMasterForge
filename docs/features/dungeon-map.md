# Dungeon Map and the TV

Code: `src/app/03-dungeon-map.js` (and `public/player.html` for the TV window).

Moved here from `CLAUDE.md` on 2026-11-17, unchanged except that `public/index.html` now means the files in `src/app/` (see "How the page is built" in `CLAUDE.md`).

## Dungeon Map: player screen and fog (PR #6, 2026-11-15)

- **Design and plan.** The design for the whole map upgrade is in `docs/superpowers/specs/2026-11-15-dungeon-map-upgrade-design.md`. Phase 3, the player screen, was built first, following `docs/superpowers/plans/2026-11-15-player-screen-fog.md`. Phase 1 (visuals) and Phase 2 (import/export) are done; see the sections below.
- **Fog.** A `Uint8Array` with one byte per map square (1 means players can see it).
  - Helpers: `fogKey`, `fogNew` (reveals the entrance), `fogEncode`/`fogDecode` (run-length encoded), `fogRevealRoom`, `fogPaint`, `fogBox`.
  - `fogRevealRoom` adds a 1-square ring around a room, so its walls show. A corridor reveal only uncovers the rock beside the corridor, not the rooms it leads to.
- **Drawing.** `drawDungeon(cv, d, showGrid, o)`:
  - With `o.player`: no traps, no "down" stairs, no seed or party level, the boss number in the normal colour, and unfound secret doors drawn as wall.
  - `o.fog` draws solid fog for players and a 50% tint for the DM.
  - `o.found` is a Set of `"x,y"` for secret doors the players have found. `o.numbers` turns room numbers on or off. `o.scale` overrides the pixel ratio.
  - With no `o`, it draws exactly as before.
- **The TV window.** `public/player.html` has no map data. It receives finished PNG pictures only.
  - Messages from the DM on `BroadcastChannel("dmforge.map")`: `{t:"frame",blob}`, `{t:"ping",x,y}` (fractions from 0 to 1) and `{t:"bye"}`.
  - Messages from the TV on `"dmforge.map.tv"`: `{t:"hello"}` and `{t:"bye"}`.
  - **Never send the TV map data or room key text.**
- **DM side.**
  - State is in `HOST`; the functions are `hostStart`/`hostStop`/`hostSend` (debounced)/`hostPing`/`hostLoad`, and `drawMapDM()` redraws the DM canvas.
  - Fog tools live in `#fogTools`, which is disabled until hosting starts.
  - While hosting, `fogKeyButtons()` adds a "Reveal on TV" / "Hide on TV" button (`data-fogroom`) to each Room Key entry. This is the keyboard-friendly Room tool.
  - Undo snapshots are `{f: fog copy, s: found Set}`, so Undo also reverses secret-door clicks.
  - On the DM canvas, a found secret door's "S" turns green.
- **Saving fog.**
  - Fog autosaves to localStorage `dmforge.fog.v1`, keyed by `fogKey`, keeping the 40 most recent maps.
  - `#mapSave` adds `fog` and `found` to the campaign's map entry. `mapOpenSaved(m)` restores them.
  - Nothing touches Netlify during play.
- **Turn order and handouts on the TV.**
  - `hostFrameCanvas()` builds each TV picture:
    - With `HOST.show === "handout"`, it's the handout canvas.
    - Otherwise it's the player map with a turn-order bar (`tvDrawInitStrip`) when `HOST.enc = {cid, eid}` is set.
    - With a fight but no map, it's a large list (`tvInitBoard`). With nothing at all, it's a dark screen.
  - `tvInitRows(c, e)` is all the TV may know about a fight: `{name, foe, cur, state}`, where state is "", "Bloodied" or "Down". **Never add HP numbers.**
  - The encounter card's `data-ea="tv"` button toggles `HOST.enc` and starts hosting if needed. `rerenderEnc` re-sends the picture while that fight is on the TV.
  - Handouts: `handoutPicture(file)` scales a picture to at most 2560px; `handoutWriting(title, text)` draws parchment sized to the text. Both go through `handoutShow`, and `#handoutBack` returns to the map. Pings are ignored while a handout is showing. Handouts aren't saved.
  - Tests: `npm run test:tv` (`test/e2e/tv.cjs`).
- **Tests.** Run `npm run test:map` (`test/e2e/map-fog.cjs`). It starts its own static server and needs no database. It waits on `window.tvFrames`, because encoding the PNG is slow in the headless browser.

## Dungeon Map looks (Stage 1, 2026-11-15)

- **Layouts don't change.** `generateDungeon` is untouched. All the new drawing uses its own seeded streams (`makeRng("dress"|"tex"|"ink"|"noise"|"grain", seed, …)`). `npm run test:mapvis` compares the layouts of 18 seed and theme pairs against fingerprints taken before this work.
- **Styles.** `d.params.style` is `parchment`, `blue` or `dark` (`MAP_STYLES`), set from `#mapStyle` and saved with campaign maps. A missing style means parchment.
  - Theme colours are in `MAP_BG` and `MAP_FLOOR[theme][parchment, dark]`.
- **Drawing order.**
  - `mapBase(d, showGrid, player, found, scale)` draws the grid area and caches it on `d._base`, keeping at most 7 versions. It draws, in order:
    1. Rock and hatching.
    2. The floor layer (`mapTexture` for each theme), masked to the dungeon's shape.
    3. Walls.
    4. Doors (`mapDrawDoors`).
    5. Furniture.
    6. Paper grain and the edge shading.
    7. Icons (`mapDrawIcons`).
  - `drawDungeon` then adds room numbers, fog, the header and the legend on top.
- **Caves.** The floor squares are blurred (`ctx.filter`), and the alpha is thresholded with `mapNoise` into an inner mask (the floor) and an outer mask (the wall ink). When this runs, `d._caveSmooth` is set. Browsers without `ctx.filter` get square walls.
- **Furniture.** `mapDress(d)` is deterministic and cached on `d._dress`. It picks pieces by room name (`DRESS_BY_NAME`), falling back to the theme (`DRESS_BY_THEME`). `drawProp` draws each piece.
  - Furniture never covers the 3×3 around the room number, icons, or doorway squares. In caves it only goes on squares surrounded by floor.
- **Reading the map.**
  - `MAPUI = {zoom, hover, pan}`, with zoom steps `ZOOM_STOPS`.
  - **Zoom (2026-12-22; design in `docs/superpowers/specs/2026-12-22-map-zoom-design.md`; check `test:mapzoom`).** `MAPUI.zoom` is the map's width as a share of the map area's width (1 = 100%). It runs from the whole map fitting (`mapZoomFit()`, never under 25%, `MAP_ZOOM_FLOOR`; when another map opens or the window changes size, `drawMapDM` lifts a zoom under 100% to the current fit (`MAPUI.fitMap`, `MAPUI.fitWin`), so the map is never left smaller than whole, and a `resize` listener redraws) to 300% (`MAP_ZOOM_MAX`; the drawing is capped at 4 canvas pixels per map pixel, so 400% would blur on dense screens).
    - **`mapZoomTo(z, at, quick)` is the one way it changes** (`mapZoom(z)` calls it). It clamps, sets the stage's width at once, keeps the spot of the map under `at` (`{x, y}` on screen; the middle of the area without it) where it was, and redraws: at once for a button, 140 ms after the last tick for a gesture (`quick`), so a wheel or pinch doesn't redraw the map on every event. In Build the map box grows with the map, so what the box can't scroll is scrolled on the page (in Run on a phone, on the column); after a button `mapZoomShow` brings a shrunken map back under the zoom row.
    - **Fit** (`#mapFit`) is `mapZoomFit()`: the whole map. The area is `#mapWrap` in Run (its `max-height` on a phone) and the screen under the header and the zoom row in Build.
    - **The readout means the same on the DM's map and the players' table (owner, 2026-12-23): 100% = the whole map fits (what Fit gives).** `#mapZoomVal` (`aria-live="polite"`) shows `MAPUI.zoom ÷ mapZoomFit()`; `MAPUI.zoom` itself and the 300%-of-the-area maximum are unchanged, so the top of the readout depends on the map (345% on a map whose fit is 87% of the area). `mapZoomUi` (called by `drawMapDM`, and by a `ResizeObserver` on the header and the zoom row, whose heights move Build's fit) writes it and switches the buttons off at the ends, moving the focus to the other one.
    - **The area is measured without its scrollbars** (`mapArea()`: the box inside border and padding; `clientWidth`/`clientHeight` shrink by 10 px while a scrollbar shows, as on Windows). `mapZoomFit()` and the stage use it, and the stage is sized in pixels (`mapStageSize()`: zoom × the area's width; a `ResizeObserver` on `#mapWrap` keeps it in step when the layout changes), so Fit on a zoomed-in map reads exactly 100% and leaves no scrollbars. Up to the area's own width the stage is `min(zoom × width, 100%)`: a map taller than the area brings a scrollbar down the side, and the stage then stays inside the box that is really showing, so no sideways scrollbar follows it (the opening view in Run). A gesture on its way up from the fit is not snapped back to it, so a slow pinch gets away. Anything that reads 100% has `−` off, and a zoom within half a percent of the fit is the fit. Check: the "scrollbars" lines in `test:mapzoom`, in a browser launched with `ignoreDefaultArgs: ["--hide-scrollbars"]`.
    - **Buttons** `−`/`+` step through `ZOOM_STOPS` (100, 125, 150, 200, 300, 400, 600, 800% of the fit; the players' buttons use the same list), up to the maximum, which is the last stop (`mapZoomStep`). `−` is off at 100%.
    - **Ctrl or Cmd + wheel** on `#mapWrap` zooms toward the pointer (the listener isn't passive; only that wheel is `preventDefault`ed). **Keys** `+`, `−`, `0` work with the focus in `#mapWrap` (focusable since this change) or the zoom row, never in a field or with Ctrl, Alt or Cmd.
    - **Two fingers** zoom toward the point between them and pan with it (`touchstart`/`touchmove` on `#mapCanvas`, not passive). Capture listeners registered before every other press on the map count the fingers (`MAPUI.touches`); when the second lands, `mapPinchDrop` takes back what the first started (a pan, the fog stroke or room reveal and a token's move from the undo snapshot they made, a moved room number on an imported picture, an editor drag or one-tap change, an exit tap, the live table's ruler, area and drawing) and no touch reaches the other handlers until every finger is up. The editor's undo is counted in edits (`MED.edits`: its undo list is capped at 80), and its Undo and Redo lists and a Shape's corners go back as they were before the touch (`MAPUI.touchMed`). **Tools that act at once wait for a finger to lift** (2026-12-23): with the fog's Room, Secret door or Brush, or the live table's Bring everyone here, Doors, Lock doors or Place torch, a touch press is kept in `MAPUI.tap` (`mapPressWaits`) and `mapHostPress` runs it when the finger lifts within 8 px (`MAP_TAP_PX`); the Brush also starts from the pressed square once the finger has moved that far. A pinch forgets the waiting press, so it opens no door, places no torch, moves no player's view and sends nothing to the TV or players. A mouse or pen acts on the press as before.
    - The zoom row is sticky: under the header in Build (`--hdr-live`; under the brand strip when the phone header is away), at the top of Run's column on a phone. On screens up to 760 px the hint text (`#mapToolsHint`) is left out of it, so it stays one line of buttons. (With the shorter row the Linked maps box's last lines can show above a centred map on a phone; a press that places or moves an exit therefore holds the map where it is on the screen while the box gains its row: `mapExitPlace` measures the canvas before and after and scrolls the page by the difference.) Zoomed out, the map is centred (`.map-stage{margin:auto}`; `#mapWrap` is a flex box in Run so it centres both ways).
    - **Nothing made for players or the TV reads the zoom or `#mapCanvas`**: `hostSend` and the live scenes draw from the map's data on their own canvases. The zoom isn't saved.
  - `drawMapDM` draws at the shown size, so zooming stays sharp.
  - `#mapOverlay` holds the hover outline (`mapOverlayDraw`); `mapSetHover` keeps the map and the key in sync.
  - When not hosting, clicking a room scrolls to its key entry and dragging pans. While hosting, the mouse paints fog instead.
- **Downloads.** Download PNG and Download player map render fresh at 2× (`mapFileName()`); the player map uses `{player:true, numbers:true}`.

## The hand-drawn looks (2026-11-24)

- **Three more Styles:** `inked` (Inked sketch), `atlas` (Old atlas) and `torch` (Stone and torchlight). Their `MAP_STYLES` entries carry `look`, and `mapBase` hands them to `mapLook` in `src/app/03b-map-looks.js`. Parchment, Blue and Dark still draw exactly as before.
- **Rough.js 4.6.6** (MIT, unchanged bundled build) is `src/app/03a-rough.js`, a global `rough`. Every line is drawn with a fixed `seed`, so a map looks the same on every redraw, and the TV matches the DM's window.
- `mapLook` draws the same layers as `mapBase`: paper or rock, hatching (`mapLookHatch`), the floor layer, the walls (`mapWallRuns`: long straight runs, drawn by Rough.js; the torch look uses a thick band with a lit edge), then the shared doors, furniture and icons (`mapDrawDoors`, `drawProp`, `mapDrawIcons`), so the player rules (traps, unfound secret doors) are the same in every look. Then:
  - Old atlas: stains and burnt edges (`mapLookLayer`: soft noise drawn small and stretched), red room numbers (`st.numBg`) and a compass rose (`mapCompassRose`) in place of the N arrow.
  - Stone and torchlight: darkness cut by torches in room corners and braziers (`mapLights`), with a warm glow.
- Style colours used by the shared drawings: `propA`/`propB` (furniture), `door` and `numBg`.
- Caves: the soft outline code moved into `mapCaveMasks(d, s, mk, ink)`, used by `mapBase` and `mapLook`.
- Checks: `npm run test:mapvis` (every look and theme draws, the same every time, floor colours, no traps in the players' picture, the Style list).

## The map editor (2026-11-24)

Design: `docs/superpowers/specs/2026-11-24-map-editor-design.md`. Code: `src/app/03c-map-editor.js` (data and drawing) and `src/app/03d-map-editor-ui.js` (the tools).
- **Drawn maps** are `kind: "drawn"`. ✏️ Edit map turns a generated dungeon into one (`drawnFromGen`: its floor and room ids as `base`, its doors, its furniture from `mapDress` as `props`, its rooms and key); New blank map starts an empty one of the chosen size (`drawnBlank`). The record (`d.rec`) is what campaigns, World places, map files and the draft keep; the fields are listed at the top of `03c-map-editor.js`.
- **`drawnRefresh(d)`** works out what the rest of the map code needs: `grid` (a square is floor when at least half of it is), `rid` (room ids: from `base`, then each drawn room shape; painted corridors are -1), `rooms` (with their sizes for the key), `doors` (`secret` from `kind`) and `params` (`seed` is the map's id). So fog, Reveal room, tokens, hovering, the TV and Run this fight work as on generated maps. `fogKey` is `drawn|<id>`.
- **Drawing** (`drawnBase`, called by `mapBase`): the floor is a mask (`drawnMask`: `base` squares, smoothed for caves with `mapCaveMasks`, then each shape filled or cut), and the walls are its outline traced at quarter squares (`drawnContours`, marching squares), so round rooms and slanted walls are smooth. Walls are Rough.js lines (seeded) when the look's roughness is on. The rest reuses the six looks: hatching, textures, paper, torchlight, doors (`mapDrawDoors`, now with `locked` and `bars`), furniture (`drawProp`, plus `drawPropMore` for the new pieces and uploaded pictures), stairs, and labels (a DM-only label is left off the players' picture).
- **Style** (`rec.look`, read by `drawnStyle`): wall colour, thickness and roughness, floor colour, grid (lines, dots, none) and hatching.
- **The tools** (`MED`): Select, Room, Round room, Shape, Paint, Erase, Erase brush, Door, Stairs, Room number, Text, Furniture (`MAP_PROPS`), Picture (kept in the `dmforge-maps` IndexedDB as `prop-<id>`, like map pictures: in backups, not in account saves). Every change goes through `medChange`, which keeps an undo copy (Ctrl+Z, Ctrl+Y). While editing, the editor's pointer handlers run first and stop the map's own (pan, hover). The editor is off while hosting for the TV.
- On a drawn map, the map form's Theme, Style, Name, Party level and Party size change the drawing (`medFormChange`); Size and Rooms don't. Generate Dungeon makes a new dungeon.
- The drawing in progress is kept in `dmforge.mapdraft.v1` (in `BACKUP_KEYS`), and "Continue my last drawing" brings it back after a refresh.
- Checks: `npm run test:mapedit` (`test/e2e/map-editor.cjs`).

## Dungeon Map import and export (Stage 2, 2026-11-15)

- **Imported maps** are `{kind:"image", id, img (canvas), px, ox, oy, W, H, rooms, walls, params}`. Here `px` is the image's pixels per square and `walls` are segments in squares. `drawDungeon` hands them to `drawImageMap`.
  - The rooms are numbered markers (`imgRoom`): `cx`/`cy`, `name`, `notes`, `content`, `enc`.
  - `imgRegrid` recomputes `W`/`H` from `px` and the offsets, and drops markers that fall off the grid.
- **Pictures** are kept on this computer in IndexedDB (`MAPIMG`, database "dmforge-maps", store "images"), capped at 4096 px (`loadImageCanvas`).
  - Campaigns store only `imgRecord(d)`, with no picture.
  - `imgOpenSaved` says so if the picture isn't on this device.
  - Backups don't include pictures; map files do.
- **Fog** on imported maps is keyed `img|id|WxH`, so changing the grid starts fresh fog.
  - `fogNew` starts fully hidden.
  - `fogRevealRoom` hands off to `fogRevealArea`: a flood fill blocked by walls (from VTT files, with doors counting as walls), capped at 900 squares; with no walls, a circle of radius about 3.
- **The panel** is `#impPanel`: name, theme for rolled rooms, Squares across (`#impAcross`), the nudge sliders (`#impOffX`/`#impOffY`), and Place rooms (`#impPlace`).
  - Placing uses `imgDown`/`imgMove`/`imgUp` through `MAPUI.drag`.
  - The key comes from `imageKeyHTML`, with `data-imf` fields and `data-ima` roll/delete buttons. `rollRoomContents` copies the generator's rules for ordinary rooms.
- **Files.**
  - **Map files:** `{app:"dmforge-map", v:1, map, image?}`. For a generated map, `map` holds its params plus fog. For an imported one, it's `imgRecord`, fog and the picture as a data URL.
  - **Universal VTT import** (`#mapImportVtt`) reads `resolution`, `line_of_sight`, `objects_line_of_sight`, `portals` and `image`.
  - **VTT export** (`#mapExportVtt`) writes `.dd2vtt`:
    - The picture comes from `mapVttPicture` at 100 px per square; it's the players' version.
    - Walls come from `mapVttWalls`, with runs merged and unfound secret doors written as walls.
    - Doors become portals (`mapDoorEdge`).
  - **Roll20** (`#mapExportRoll20`) is a 70 px per square PNG.
- **Tests:** `npm run test:mapio` (`test/e2e/map-import.cjs`).

## Map rooms to encounters (2026-11-15)

- **The button.** `roomKeyHTML` and `imageKeyHTML` add `mapRunBtn(i)` under any room with an `enc`.
- **What it does.** `mapRunEncounter(i)` parses `o.enc.text` with `parseEncText` and adds a `kind:"map"` encounter to the campaign picked in `#mapCampaign` (`curCampForMap()`).
  - While hosting, it also reveals the room (with an undo snapshot) and sets `HOST.enc` so the turn order shows on the TV.
- **Tests:** `npm run test:mapenc` (`test/e2e/map-enc.cjs`).

## Tokens on the TV map (2026-11-15)

- **Data.** `HOST.tokens` holds `[{id, name, kind: "pc"|"foe"|"npc", x, y}]`.
  - Locally they're saved in the fog store (the `k` field, through `fogStorePut(key, fog, found, tokens)`). Campaign map entries carry `tokens` too.
  - `hostLoad` restores them for the map.
- **Drawing.** `drawDungeon` and `drawImageMap` call `mapDrawTokens(g, o.tokens)` before the fog, so tokens in fogged squares are hidden from players.
  - `tokenView()` adds `state` ("Bloodied"/"Down") for monsters, taken from the fight on the TV (`hostEnc`) or the live table's fight; a token added from a fight (`encounterId`, `foeId`) follows its own fight even when it isn't on the TV (2026-12-19). **No HP numbers.**
- **Adding and moving.** `tokAdd(name, kind, room)` places a token on the nearest free floor square (`tokFree`).
  - `#tokParty` takes the party from the campaign picked in `#mapCampaign`, or from My Characters.
  - `#tokFight` ("+ Fight") takes the monsters of a fight, placed in its map room (`e.room`, set by `mapRunEncounter`). Which fight (`tokFightPick`, 2026-12-19): the fight on the TV (`hostEnc`, if it is the map campaign's), else the map campaign's running fight (latest started), else its one unfinished encounter with monsters; with several the DM picks in a small dialog (`dialog.tok-fight-pick`). It no longer needs the TV.
  - The Tokens fog tool (`value="token"`) drags them through `HOST.tokDrag`. `#tokList` lists them with remove buttons.
- **Tests:** `npm run test:tokens` (`test/e2e/tokens.cjs`).

## Your maps, Build and Run (2026-11-25)

The owner found the tab too busy and picked, from three mockups, "your maps first" with a full-screen table view. Design: `docs/superpowers/specs/2026-11-25-dungeon-map-layout-design.md`. Code: `src/app/03e-map-modes.js`. Check: `npm run test:maplayout`.
- **The modes** are classes on `#view-map`: `map-list`, `map-build` and `map-run`. The same elements are shown, hidden or placed by CSS, so fog, tokens, the TV and the editor work as before.
- **Your maps** (`mapLibRender`): every campaign's `maps` and every World place's `map`, as cards drawn by `mapThumbInto`. A picker narrows them to one campaign or World places. **✏ Edit** opens Build and **▶ Run** opens Run, through `mapOpenSaved` and `wpMapOpen`.
- **Build:** the generator form, the editor and import panels, the map and the Room key. There's no Player Screen. **← Your maps** and **▶ Run for players** sit in a bar above the map.
- **Run:**
  - a fixed full-screen grid over the header and side menu, with a bar showing the map's name, the TV state and **✕ Done**;
  - the map on the left;
  - the Player Screen card on the right, filtered by tabs (`data-rtab` on `#view-map`: TV & fog, Tokens `#tokField`, Handout `#handoutField`);
  - the Room key always under it.

  On phones it's one column. Esc or Done returns to where Run was opened from (`MAPMODE.from`). Leaving the tab leaves Run (`mapLeave` in `route()`).
- **Which mode the tab opens in** (`mapEnter`): Your maps if anything is saved, otherwise Build. Within a visit it stays where you left it. Anything that opens a particular map (`mapOpenSaved`, `imgUse`, `medOpen`, the Adventure tab's and the World's Generate a map, loading a map file) calls `mapShowBuild()` first.

## Several floors (Live table stage 5C, 2026-12-22)

Since 2026-12-22 this is **linked maps: stairs and exits**. The box in Build is called Linked maps, and a link's end can be a staircase or an exit the DM placed. The stairs rules below still hold; exits are in "Exits" at the end of this section.

Code: `src/app/03n-map-floors.js`. Checks: `npm run test:live5c` (the "floors" lines) and `npm run test:exits`. The Run side and the player rules are in `docs/features/live-table.md`, "Several floors".

- **What is saved:** `links: [{ x, y, to, tx, ty }]` on a campaign's saved map entry (`c.maps[i]`): the stairs at `x,y` on this map lead to the stairs at `tx,ty` on the saved map whose id is `to`. `mapLinkSet` writes both ends and saves the campaign. No new storage key: the campaign's data, its account copy and backups carry it.
- **The Linked maps box** (`#mapFloors`, `mapFloorsUi`; called Floors until exits) sits under Save to campaign in Build. It shows whenever a map is open and a campaign is chosen; its rows are for the saved entry of the map on screen (`mapEntryFor`: the same `fogKey`).
  - One row per staircase (`mapStairsOfEntry`: "Stairs down in room 3"), with a picker of every staircase on the campaign's other saved maps, and "Not linked".
  - A map that isn't saved yet gets a line saying to save it first; with no other map to link to, a line saying so. Imported pictures have no stairs, only exits.
  - A staircase leads to one place: picking a new one takes the old link away at both ends.
- **Stairs** are the up and down icons: a generated map's `rooms[].icons` (the dungeon is rebuilt from its saved settings once and remembered), a drawn map's `icons` and its rooms' icons.
  - **A generated map's stairs depend on the party's level and size**, not only on the seed: the encounters are rolled from the same random numbers before the stairs are placed, and the stairs down in the last room are a coin toss after them. So what is remembered (`MAP_STAIR_CACHE`) is keyed by seed, theme, size, rooms, **level and party**: everything `generateDungeon` reads.
- **Which entry is the open map** (`mapEntryFor`): several saved entries can be the same map (a Duplicate, the same dungeon at another level). The order is: the entry the DM opened or saved last (`MAPSAVED`, set by `mapOpenSaved` and `#mapSave`), then the entry with the open map's name, then one that has links. So a copy of a linked map shows and edits its own links.
  - When the map on screen has another level or party size than its saved entry, the box says its stairs are the saved ones and to save again.
- **Kept tidy:** `mapLinksOf` reads links and ignores bad shapes, a missing map, the map itself and missing stairs; `mapLinksPrune` deletes those when a map is deleted (the card's Delete, the Tracker's Maps list), a link is set or a map is saved again. Rename keeps links (they go by id). Duplicate's copy has none.
- **Save again keeps links, and they follow the stairs** (`mapLinksCarry`, called by `#mapSave` when it updates an entry):
  - stairs that are where they were keep their link;
  - stairs that moved (a generated map saved at another level or party size, a drawn map redrawn) take the link to the staircase of the same direction in the same room, and the way back on the other map is moved too. When the room has several, the nearest pairs are matched first, so of two that moved each keeps its own link, and when one was erased the link stays with the nearer one;
  - any other move (along a corridor, from a corridor into a room, out of a room, to another room) is followed only when, **on the whole map, exactly one staircase of that direction left its place and exactly one new place of that direction is free**. Staircases without a link count too. Anything else is unclear (two moved at once, one moved and a new one was drawn), and the link is removed rather than guessed;
  - a staircase that was already there before the save is never taken for a moved one, and stairs of the other direction in the same place are another staircase;
  - a staircase that is gone loses its link at both ends, and the DM is told in the save's toast: "The stairs moved, so the link to “Lower crypt” was removed." It is never dropped silently.
- **Drawn maps and their id:** a drawn map's saved entry has the drawn map's own id, so the map on screen is that entry.
  - Saved again **under the same name**, it updates that entry (links kept).
  - Saved **under a new name**, it is added as a new map with a new id (as generated maps do), and the entry it came from is left exactly as it was: its drawing, fog, tokens and links. The map on screen becomes the new copy (`mapDrawnReId`: the record's id, `params.id`, the editor's draft and undo steps, and a copy of the fog, tokens and lighting kept on this computer under the new key). The copy starts with no links, like Duplicate's.
    - What this computer keeps for the map it came from (the fog store's old key) is put back to that map's saved fog, found doors and tokens, so opening it again shows its saved state and nothing done since. Its lighting settings stay as they are: a saved entry never held them, so they exist only there.
    - On a live table the map's id changes, so `liveMapRekey` moves the table's state for the map to the new id (see `docs/features/live-table.md`, "Several floors").
- **One name limit** (`MAP_NAME_MAX`, 60): the name box, a drawn map's record and Rename on a map's card all use it, and `#mapSave` compares names as maps keep them (`mapNameKey`: trimmed, cut to the limit, trimmed again, so cutting a name twice changes nothing and no name ends in a space; `mapEntryFor` compares names the same way). An older saved name of 61 to 80 characters (the card's Rename allowed 80) still counts as the same map: saving updates that entry, and a generated map keeps its longer name.
- **Rename on the card of the map that is open** (`mapOpenRenamed`) renames the open map too: a drawn map's record, `params.name`, the name box and the editor's draft; a generated map's name box and settings. So the next Save updates that entry. A name typed in the box and not saved yet is left alone, and imported pictures keep their own Name box. The editor's undo and redo steps take the new name too, so an undo doesn't bring the old one back.
- **Duplicate** cuts the name to fit before adding " copy" (55 characters, then " copy"), so the copy's name stays its own when it is opened and saved.
- **Several saved copies with one name:** Save updates the one that was opened or saved last (`MAPSAVED`), not the first in the list.
  - A drawn map saved to a campaign that doesn't have it yet is added with its own id.
- **Run:** "Take the party down / up" (`liveFloorUi`, `mapFloorTake`) moves the heroes' tokens to the linked stairs and opens the other map. Players are never sent anything about links.

### Exits: linking maps without stairs (2026-12-22)

The owner: "We should be able to link maps without stair cases as well in case rooms dont all fit on one map." Design: `docs/superpowers/specs/2026-12-22-map-exits-design.md`; plan: `docs/superpowers/plans/2026-12-22-map-exits.md`. Check: `npm run test:exits` (`test/e2e/map-exits.cjs`, port 8875).

- **What an exit is:** a named square the DM marks on a saved map: a corridor that runs off the map, a cave mouth, the edge of an imported picture. It works on generated maps, drawn maps and imported pictures.
- **What is saved:** `exits: [{ id, x, y, name }]` on the campaign's saved map entry (`c.maps[i]`), next to `links`. No new storage key: the campaign's data, its account copy and backups carry it. Exits belong to the saved entry, not to the open map: a drawn map's record, a map file and a World place's map never hold them.
  - Always read through `mapExitsOf(m)`: at most 24 (`MAP_EXIT_MAX`), an id of letters, digits and dashes that is unique on the map, whole squares inside the map (`mapEntryDims`), one exit a square, a name of at most 40 characters (`MAP_EXIT_NAME_MAX`; anything that isn't text becomes "Exit"). Everything else in a save is ignored.
- **Links** keep their shape, `{ x, y, to, tx, ty }`. An end is valid when a staircase **or** an exit is on that square (`mapPlacesOfEntry`: the stairs, then the exits). So an exit links to an exit or to a staircase; `mapLinksOf` says what each end is (`kind`, `name`, `toKind`, `toName`). One place leads to one place.
- **The Linked maps box** (`#mapFloors`, `mapFloorsUi`) now shows for every map of the chosen campaign, imported pictures and maps with no stairs included.
  - A map that isn't saved yet gets one line: save it first. Exits can only be added to a saved map, so nothing waits in memory that could be lost.
  - **Add an exit** (`#mapExitAdd`), then a tap on the map (`MAPEXIT`, `mapExitPick`: listeners on the map registered before every other, so the press paints, pans and draws nothing). Cancel or Escape stops it. The new exit is called "Exit N". **Where the focus goes depends on how it was placed** (`mapExitPlace`'s `byKey`), and a press on the map never scrolls the page off the map: the keyboard (arrows, Enter) focuses the name box and scrolls it into view; a mouse click focuses the name box with the name selected but without scrolling (`preventScroll`); a finger or pen (`pointerType`) focuses no text box, which would bring up the on-screen keyboard, and the focus waits on the new exit's Move button instead. After a press the toast (the page's `role="status"`) says "Exit N added. Name it in Linked maps."
    - **A tap, not a press:** the square is taken when the pointer comes up within 8 px of where it went down. A drag, or a swipe that scrolls the page on a phone, places nothing and the pick stays on.
    - **By keyboard:** while a pick is pending the arrow keys move a cursor square (drawn on the DM's overlay; it starts in the middle of the map, or on the exit being moved) and Enter places. The box's status line (`role="status"`) says the square and whether an exit can go there (`mapExitPickText`). Before any arrow key, Enter still belongs to the focused button. After one, Enter places only while the focus is on Cancel (where it waits during a pick) or on nothing: on any other button or link (Save, zoom, a tab in the side menu) Enter presses that control as usual.
    - **A pending pick belongs to one map:** it remembers the map's key, the campaign and the saved entry it was started on (`mapExitCheck`), and is dropped when any of them changes: another map opened or generated, a copy of the same dungeon opened, another campaign chosen, Your maps or Run, leaving the Map tab, a click in the editor's panel (`mapExitDrop`).
  - **The box is not rebuilt for a rename** (`mapExitNameCommit`). The name box's `change` fires while the press on the next control is under way, and replacing the box then would swallow that press. The cleaned name is put back in the box, the picker's `aria-label` is updated, and `dataset.sig` is set to what a redraw would make. When the box is rebuilt (a link picked, Move), the control that had the focus gets it back by its id (`mapFloorsUi`), so the keyboard never drops to the page. A tap on the map lets go of the focus in the box before it places (`mapExitPick`): on a phone Cancel still has the focus then, and the rebuild's focus restore would scroll the page off the map to the box (seen in `test:exits`, "phone": the page jumped and the rest of the tap landed on the box). After a tapped move the focus goes to the exit's Move button a moment later, without scrolling. Keyboard placing, keyboard Delete and Escape are unchanged: their focused control is scrolled into view. **During a pick the focus waits on Cancel**, for Add an exit and for Move alike (on Move itself, Enter would press Move again and turn the move off); when a move is placed or cancelled the focus returns to that exit's Move button. **After Delete the focus goes to Add an exit** (without scrolling the page to it when the Delete was a mouse click), never to the next exit's Delete button (Delete has no confirm), and a held key presses a button in the box only once (`e.repeat` is ignored), so a held Enter deletes one exit.
  - Where it may go (`mapExitNo`): on a generated or drawn map only on a floor square; on an imported picture any square of its grid; never on stairs (link the stairs) or on another exit.
  - Each exit's row has its name box, the same picker stairs have, **Move** (then a click on the map; its link goes with it, at both ends: `mapExitMove`) and **Delete** (its link is removed at both ends: `mapExitDelete`).
- **The marker:** a small numbered circle on the DM's map in Build and Run (`mapExitsDraw`, called by `mapOverlayDraw`). It is drawn on the overlay canvas over the map only, never by `drawDungeon`, so it can't be in a picture for players, the TV, a handout, an exported picture or a VTT file.
- **Saving again:** the entry keeps its exits (`#mapSave`). An exit that is no longer on the map (a drawn map made smaller) is removed, with its link at both ends, and the save's toast says so in words about exits: "2 exits are no longer on the map and were removed, with the link to “Upper halls”." (`mapLinksCarry` returns `lostExits` apart from `lost`.) Stairs that moved onto an exit's square are not a place to carry a link to: that link is reported lost instead of leaving two links on one square. `mapLinksCarry` never moves an exit's link and never gives it to a staircase: it stays on its square while the exit is there. So a generated map saved at another level keeps its exits and their links even when its stairs move.
- **Copies:** a Duplicate, and a map saved under a new name, start with the exits and no links (as with stairs). The copy's exits get ids of their own (`mapExitsCopy`), so two entries never share an exit id.
- **An imported picture saved with another grid** (Squares across or an offset changed, so its width or height in squares changed) has always been a new saved map: the squares are others. Decision (2026-12-22): the new entry gets the exits of the save with the same picture and name, each on the square that covers the same spot of the picture (`mapExitsRegrid`), with ids of their own and **no links**, like any copy; the earlier save keeps its exits and links. The toast says so: "Map saved to “Velmor” as a new map, because its grid changed. Its 1 exit was copied to the same place on the picture. The link stays with the earlier save: link the new map in Linked maps."
- **Deleting a map** removes every link to its exits (`mapLinksPrune`); the other maps keep their exits.
- **Run:** an exit's button reads "Take the party to “map” (exit name)"; stairs keep "down / up". Every link a map has gets a button (`MAP_LINK_MAX`: 60 stairs and 24 exits; it was the first 12), and the box scrolls inside itself (at most 40% of the screen's height). The heroes arrive together at the exit and the free squares round it (not in formation: the accepted limit), and the room or stretch of corridor it is in is revealed; on an imported picture the area its walls enclose, or a small circle when it has no walls.
- **Players and the TV never see an exit** or learn that a link exists before the DM uses it: `liveSceneFor`, the pictures and patches for players, the TV's picture and the exported files hold nothing about them (`test:exits` compares the pictures with and without exits and reads everything the DM's page sends).
- **Not done:** exits on a World place's map, exits in map files, formation on arrival.

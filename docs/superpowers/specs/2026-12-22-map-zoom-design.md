# Better zoom on the DM's Dungeon Map (2026-12-22)

Owner: "There should be a zoom in and out option for the dungeon maps", on the DM's map (Build and Run). The players' view and the TV are not part of this.

## Before

`−`, `+` and `Fit` stepped through 100, 150, 200 and 300%. 100% is "as wide as the map area", so a tall map never fitted whole. No wheel, no pinch, small buttons, no readout.

## What it does now

- **`MAPUI.zoom`** still means "the map's width as a share of the map area's width" (1 = 100%). It can now go **below 1**, down to the zoom at which the whole map fits (`mapZoomFit()`), never under 25%, and up to **300%** (unchanged: the map is drawn at up to 4 canvas pixels per map pixel, which stays sharp at 300% and would not at 400% on a high-density screen).
- **Fit** shows the whole map (width and height). In Run the area is `#mapWrap`; in Build, where the map box grows with the map, it is the screen under the header and the zoom row.
- **Buttons** step through multiples of the fit (`ZOOM_STOPS`, `mapZoomStep`; see "One meaning for both readouts" below; at first they were fit, 25, 50, 75, 100, 150, 200, 300% of the area's width), are at least 36 px (44 on phones), are disabled at the ends, and have a readout between them (`#mapZoomVal`, `aria-live="polite"`).
- **Ctrl + wheel** (Cmd on a Mac; a trackpad pinch arrives the same way) over the map zooms toward the pointer. A plain wheel scrolls as before. Only the zooming wheel is `preventDefault`ed.
- **Two fingers** on the map zoom toward the point between them and pan with it. Whatever the first finger started is dropped (`mapPinchDrop`): a pan, a fog stroke or room reveal (undone from the snapshot it took), a token drag, an editor drag, an exit tap, the live table's ruler, spell area and drawing. Until every finger is up, no touch reaches the map's other handlers.
- **Keys** `+`, `−` and `0` (Fit) when the focus is in the map area (`#mapWrap`, now focusable) or the zoom row; never while typing in a field or with Ctrl/Alt/Cmd held.
- Zoomed out smaller than the area, the map is centred.
- The zoom row stays in view: sticky under the header in Build, at the top of Run's scrolling column on a phone.

## How it stays fast and sharp

`mapZoomTo(z, anchor, quick)` is the one way the zoom changes. It sets the stage's width at once (the canvases are `width:100%`, so the browser scales the last drawing), keeps the anchored point of the map under the pointer, and redraws the map at the new size: straight away for a button, 140 ms after the last wheel tick or finger move for a gesture (`quick`).

## What must not change

- `canvasCell` measures the canvas on screen, so hit-testing is right at any zoom; the overlay canvas stays the same box as the map.
- **Nothing new is sent anywhere.** The TV picture (`hostSend`) and the live table's scenes are made from the map's data on their own canvases, never from `#mapCanvas` or `MAPUI.zoom`. The check confirms a zoom posts nothing to the TV and that a frame is byte-for-byte the same size at 100% and 300%.
- The zoom is a choice for this visit: it is not saved (no storage key).

## The players' view (added the same day: "add zoom buttons to the players' view too")

The players' live table (`#live`, `03h-live-player.js`) already had pinch and the wheel (`LIVEV.zoom`, `liveClamp`). It gains **−**, a readout, **+** and **Fit** (`#liveZoom`), a short row in the bottom right corner of the map's box, where it clears the table tools under the map on a 360 px wide phone. On a phone held upright a whole map leaves an empty band there, so the row covers none of the map (a column was tried first and lay over the map's corner, where it took a token's touch in `test:live2`). All 44 px.

- `liveZoomStep(dir)` steps about the middle of the view through 100, 125, 150, 200, 300, 400, 600, 800% **of the whole-map fit** (`ZOOM_STOPS`; at first 60, 75, 100, 150 and up), inside `liveClamp`'s range; `liveZoomFit()` is the view a map opens with; `liveZoomUi()` (from `liveDraw` and `liveOverlay`) writes the readout (`#liveZoomVal`, `aria-live="polite"`), switches the buttons off at the ends and hides the row while there is no scene or the cover is up.
- The readout is against the fit, so 100% is "the whole map". At first the DM's readout differed (100% was "as wide as the map area"); see the next section.
- Purely local: no message, nothing in a scene. Bring everyone here still keeps the player's zoom (`liveLookApply` is unchanged). Checks: in `test:live5b` (it has the players' table and the Bring everyone here checks on one server).

## One meaning for both readouts (owner, 2026-12-23: "make both zoom readouts mean the same thing")

**100% = the whole map fits on the screen, what Fit gives, on both screens.**

- The DM's readout is `MAPUI.zoom ÷ mapZoomFit()`. `MAPUI.zoom` (a share of the area's width) and its maximum of 3 are unchanged, so the highest number shown depends on the map.
- Both screens' `−` / `+` step through one list, `ZOOM_STOPS`: 100, 125, 150, 200, 300, 400, 600, 800% of the fit, cut at each screen's maximum, which is the last stop. `−` is off at 100% on both.
- The players' range is unchanged: a pinch or the wheel still reaches 60%. The number means the same there; only the buttons' floor moved from 60% to 100%, so the two rows of buttons behave alike.
- The DM's readout also follows the fit when the zoom itself does not change: another map and a window resize redraw; in Build the fit moves with the header's height (it shrinks when the page scrolls), so a `ResizeObserver` on the header and the zoom row rewrites the readout. A map fitted at the top of the page can therefore read a little under 100% once the header has shrunk.

- **Scrollbars that take room (review, 2026-12-23; the owner is on Windows).** The fit was worked out from `clientWidth`/`clientHeight`, which shrink while `#mapWrap` shows scrollbars, and the stage was a percentage of that same shrunken box: Fit on a zoomed-in map came out about 1% small and read 99%. Now `mapArea()` gives the area without its scrollbars and the stage is sized in pixels from it (`mapStageSize()`). The first version of that made the opening view in Run scroll sideways (a tall map's side scrollbar took 10 px that the pixel width did not give back), so up to the area's own width the stage is `min(zoom × width, 100%)`.

## Left alone

- **Nothing here any more (review, 2026-12-23).** Tools that act on the press were first left alone; a pinch could then open a door, place a torch, move every player's view or flash a room onto the TV. Now:
  - **A finger's press waits** (`mapPressWaits`, `MAPUI.tap`, `mapHostPress`): with the fog's Room, Secret door or Brush, or the live table's Bring everyone here, Doors, Lock doors or Place torch, a touch does nothing on the press. It acts when the finger lifts within 8 px (`MAP_TAP_PX`) of where it landed; the Brush also starts, from the pressed square, once the finger has moved that far, and paints as it moves. `mapPinchDrop` forgets a waiting press, so a pinch does none of these and nothing is sent to the TV or players. A mouse or pen still acts on the press. What is left: a finger that has already dragged the Brush more than 8 px before the second lands has painted and sent that stroke; the pinch then takes it back from its snapshot, as before.
  - **The editor** acts on the press and the pinch takes it back, exactly: the first finger's change is undone by a count of edits (`MED.edits`; the undo list is capped at 80, so its length says nothing once it is full), and the Undo list, the Redo list and a Shape's placed corners are put back as they were before the touch (`MAPUI.touchMed`).
- **The zoom follows the fit** (same review): when another map opens or the window changes size, `drawMapDM` lifts a zoom under 100% to the current `mapZoomFit()`, and a `resize` listener redraws. Not on every draw: the fit also moves with the zoom row's height, and lifting the zoom then resized the map under a finger placing an exit (`test:exits` caught it). On screens up to 760 px the hint text is left out of the zoom row (`#mapToolsHint`), so the sticky row is one line of buttons.

# Live table stage 5C: doing more on the map (plan)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md`, items 7, 8 and 9. Stages A and B are done. The guest link is not part of this.

Built in the order 7, 8, 9, each with its checks written first in `test/e2e/live-table5c.cjs` (`npm run test:live5c`, port 8876).

## What gets built

### 7. Players open doors
- Only with dynamic lighting on. New code in `03m-live-more.js`; the DM's toggle becomes one function, `liveDoorSet(k, open)` (03k), that both the Doors tool and a player's request use.
- **The DM:** a switch "Players open doors" (`#liveDoorsOn`, `LIVE.doors`, on by default, in the reload snapshot as `doors`), and a 🔒 Lock doors tool (`#liveDmLock`, `MAPUI.liveTool === "lock"`): click a door to lock or unlock it. Locks are `HOST.light.locked` (door keys), saved with the map's lighting settings in the fog store (`l.locked`), cleaned by `liveLightSettings`.
- **The scene:** `doors: [{ id, x, y, open }]` only for the doors that player can use now: a known door (never an unfound secret one), with a side square their heroes see now, next to their own unhidden hero. Locked doors are listed like any other. No list when the switch is off, lighting is off or movement is locked.
- **The message:** `{ t: "door", map, id, open }`. `liveOnDoor` checks: open connection, rate limit (`door: [2, 1000]`), the table showing this map, no Blackout, the switch, no movement lock, lighting on, the door is in that player's usable list, not locked. Every refusal is the one answer `{ t: "nope", id: "", why: "blocked", what: "door" }`.
- **The player's page:** a gold mark on each usable door (tap it), and a 🚪 button on the bar for the picked door.

### 8. Drawing on the map
- A stroke is a colour from a fixed palette of 6 and at most 64 points in whole tenths of a square, no segment longer than 2 squares (pure rules in `03i-live-marks.js`: `liveDrawClean`, `liveDrawSegOk`, `liveDrawClip`).
- **The DM:** ✏ Draw tool (`#liveDmDraw`), a colour row, Clear drawings (`#liveDrawClear`), and the switch "Players can draw" (`#liveDrawOn`, `LIVE.draw`, off by default, in the snapshot as `draw`).
- **Players:** a Draw mode on the bar (shown only while the switch is on), like Measure and Area, so one finger draws and two still pinch. Message `{ t: "draw", map, c, p }`; refused with the one `blocked` answer (`what: "draw"`).
- **Fog rules:** a player's stroke is refused whole unless every part of it lies on squares its author can see. Each recipient is sent only the runs of a stroke that lie on squares they can see at that moment (`{ t: "marks", add: [{ id, k, c, p, age }] }`), nothing otherwise; the DM's strokes follow the same rule. `k` is the author's random per-session key (the rulers' one), never an account id.
- **Limits:** 8 strokes a player, 20 for the DM, 60 on the table (oldest goes); `draw: [6, 700]`. Strokes last 30 s on both sides; nothing is saved anywhere (not the map, backups, the snapshot or the TV).

### 9. Several floors
- Code in `03n-map-floors.js`.
- **Saved:** `links: [{ x, y, to, tx, ty }]` on a campaign's saved map entry (`c.maps[i]`), both ways. So it is in the campaign doc, backups and the account.
- **Build:** a "Floors" box under Save to campaign lists the saved map's stairs, each with a picker of the stairs on the campaign's other saved maps.
- **Care:** links are read through `mapLinksOf` (bad shapes, missing maps and missing stairs are ignored); `mapLinksPrune` removes dead ones when a map is deleted (map card and Tracker) or a link is set; Duplicate drops the copy's links; saving the same map again keeps its links.
- **Run:** a "Floors" box in the Live table box: "Take the party down / up to …". It moves the hero tokens to the linked stairs on the other map, opens that map in Run, and the live table follows by the existing map-change path. Nothing about links is ever in a scene.

## Order of work
1. The check file, each part failing first.
2. Doors, then drawing, then floors.
3. What's new, `docs/features/live-table.md`, `docs/features/dungeon-map.md`, `CLAUDE.md`.
4. The other live and map checks, `npm test`.

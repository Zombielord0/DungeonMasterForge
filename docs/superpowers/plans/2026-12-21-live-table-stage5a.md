# Live table stage 5A: staying connected (plan)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md`, Stage A only (items 1, 2 and 3).
Check: `npm run test:live5a` (`test/e2e/live-table5a.cjs`, port 8878).

## Tasks, in order

1. **The check first** (`test/e2e/live-table5a.cjs`, `package.json` → `test:live5a`). A DM (Kit) hosts Velmor; Pia and Rex join.
   It fails until the tasks below are done. It covers:
   - (a) a fog reveal sends a patch, not a whole picture, and the player's picture shows the new squares;
   - (b) a small reveal's bytes are much smaller than the whole picture's;
   - (c) the safety rule: the patch as received is decoded, and a still-hidden square inside its rectangle is black;
   - (d) a big reveal and a map change send a whole picture;
   - (e) with lighting on, each player gets their own patches;
   - (f) the DM's page reloads mid-table: it goes live again on the same map by itself, the player reconnects without a click,
     and the lock, Enforce speed, a movement grant and a DM spell area come back;
   - (g) after End and a reload nothing resumes;
   - (h) the wake lock is asked for while hosting and released on End (`navigator.wakeLock` stubbed in an init script).

2. **Wake lock** (`src/app/03f-live-net.js`): `liveWakeSync()` asks for `navigator.wakeLock.request("screen")` while
   `LIVE.role === "dm"`, asks again on `visibilitychange` when visible, and releases otherwise. Called from `liveHostStart`,
   `liveHostStop`, `liveTakenOver` and `liveHostClosed`. Failures are silent. The phone warning in Go live stays only where
   the browser has no wake lock.

3. **Resume after a reload** (`03g-live-scene.js`; `03f-live-net.js` only calls the save from the heartbeat and `pagehide`):
   - `liveGoLive(restore)`: the body of the `#liveGo` click, so the button and the resume share one path. `restore` puts the
     saved settings back after the reset and before the table opens, so no player ever gets a scene without them.
   - `liveResumeSave()` writes `sessionStorage["dmforge.liveResume.v1.<user id>"]`:
     `{ v, camp, tracker, map, gen, at, locked, enforce, blackout, grants, areas }`. Called from `liveRun` (every setting
     change ends in `liveRefresh`), from pinning an area, from the heartbeat, and from `pagehide` (so `at` is the reload time).
   - `liveResumeClear()` in `liveHostStop` (End, campaign switch), `liveHostClosed` and `liveTakenOver`.
   - `liveResumeBoot()` at start-up: only when a snapshot key exists. It waits (local state only, no network) for the portal
     to sign in as the DM of that campaign with the linked Tracker campaign loaded, checks the 3 minutes, asks the server once
     whether a table is on (a duplicated tab must not take over a running table), opens the map (`mapLibAll` entry whose
     `fogKey` matches, else the generated map's settings from the snapshot), `mapMode("run")`, then `liveGoLive(restore)`.
   - Notes: `CLAUDE.md` "Saved data" sessionStorage list. Not in `BACKUP_KEYS`.

4. **Patches** (`03g-live-scene.js`, `03h-live-player.js`):
   - `liveSafeCanvas(d, fog, ppg)`: the blacked-out canvas `liveMapPicture` already made, split out.
     `livePatchPicture` crops a whole-square rectangle from that canvas (never from the raw map) and encodes it.
   - `LIVE_SENT` entries gain `picBase` (map, size, look, found doors), `picFog` (the squares in the player's picture),
     `picPpg`, `rev` and `n`. `liveSyncPeer` picks: nothing (no new squares), a patch, or a whole picture (no picture yet,
     base changed, or the rectangle is over half the map).
   - Messages: `{ t:"map", id, ppg, px, rev }` + blob `map:<id>`; `{ t:"patch", map, rev, n, x, y, w, h, ppg }` + blob
     `patch:<rev>:<n>`.
   - The player keeps its picture on a canvas (`LIVEV.mapImg`), handles pictures one at a time in arrival order, validates
     every patch (map, rev, next n, whole numbers inside the map, picture size = w × h × ppg) and asks for a fresh whole
     picture (`hello`) when one doesn't fit.

5. **Older checks** that waited for a new picture object after a reveal (`test/e2e/live-qa.cjs`, `test/e2e/live.cjs`) follow
   the new behaviour (`LIVEV.mapVer`, patches counted with pictures).

6. **Notes and news**: `docs/features/live-table.md` ("Stage 5A"), `CLAUDE.md` (code table rows, checks list, saved data),
   a What's-new entry on top of `NEWS`.

7. **Run**: `test:live5a`, `test:live`, `test:live2`, `test:live3`, `test:live4`, `test:live-qa`, `test:live-integration`,
   `test:tv`, `test:map`, `test:maplayout`, `test:assets`, `npm test`.

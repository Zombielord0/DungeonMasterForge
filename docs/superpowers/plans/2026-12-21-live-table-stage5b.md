# Live table stage 5B: table tools (plan)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md`, items 4, 5 and 6. Stage A is done; stage C comes later.

## What gets built

### 4. Bring everyone here
- A **🎯 Bring everyone here** button in the live tools row (`#liveDmBring`, `MAPUI.liveTool === "bring"`). The next click on the map picks a square, then the tool turns itself off.
- `liveBring(x, y)` (03g): for each connected player, only when that player's own fog (`LIVE_FOGS`, the lighting one included) shows the square, send `{ t: "look", map, x, y }`. Nothing is sent during Blackout or while the table is paused on another map. A toast says how many views moved.
- `look` joins `LIVE_DM_ONLY`. The player's page (03h) checks it: from the DM, this map, whole numbers on the map, a square its own scene shows; then it centres the view there (zoom kept) and draws a short ring. The player can pan away at once.

### 5. End turn
- `LIVE.endTurn` (on by default, reset by Go live and End), a switch `#liveEndTurnOn` in the live box, kept in the resume snapshot (`endTurn`).
- The scene carries `endTurn: true` only for the player who owns the hero whose turn it is, while the switch is on and a fight is running.
- The player's bar shows **End turn** (`#liveEndTurn`) then. It sends `{ t: "endTurn" }`.
- The DM's page (`liveOnEndTurn`): open peer, hosting this map, not blacked out, switch on, a running fight, the turn is a party entry whose character belongs to the sender, rate limit (`endTurn: [1, 1500]`). Any refusal answers `{ t: "nope", id: "", why: "blocked", what: "turn" }` (at most one a second when over the rate limit).
- It advances the turn with the same code as the DM's Next turn: the `next` branch of `encClick` moves into `encNextCore(c, e)`, and `encNextTurn(c, e)` wraps it with the undo record, the save and the redraw. Save reminders (`fightOnTurn`) fire as usual; a lair action stops it as it stops the DM.

### 6. Connection help and Test my connection
- `liveJoin` sets a more exact `LIVE.why`: `notin` (403), `noanswer` (no answer in 30 s), `failed` (answered, never opened: a blocked network; the text says whether the site has a relay), `nortc` (no WebRTC, or no connection candidates at all). After 8 s of joining the cover says what it is waiting for.
- **Test my connection** (`#liveTest`, result in `#liveTestOut`) in the live box, usable without a table: `liveConnTest()` reads `GET /api/live/ice`, gathers candidates on a throwaway `RTCPeerConnection`, and reports direct (yes / same network only / no) and relay (working / set up but unreachable / not set up). Only yes-or-no facts are shown; no server address or credential.

## Order of work
1. `test/e2e/live-table5b.cjs` (port 8877) and `test:live5b`.
2. 03f (types, limits, join reasons, the test), 05-tracker (`encNextCore`, `encNextTurn`), 03g (bring, end turn, switch, snapshot, UI), 03h (look, End turn button, cover texts), `index.html`, `app.css`.
3. What's new, `docs/features/live-table.md`, `CLAUDE.md`.
4. The live, fight, share, tv and layout checks, and `npm test`.

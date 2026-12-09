# Live table, stage 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The DM presses Go live; signed-in players of the campaign open the Live table on their own device, see the DM's current map with picture tokens and names, move their own tokens and ping, all over direct browser-to-browser connections.

**Architecture:** The DM's browser is the host. Introductions (WebRTC offer and answer, no trickle) go through new `/api/campaigns/:id/live…` routes stored in a Netlify Blobs store `forge-live`; the change counter gets a `live` topic so nobody polls. After that, one WebRTC data channel per player carries JSON messages and chunked pictures. The DM's browser builds a separate scene for each player and checks every request.

**Tech Stack:** Vanilla JS in `src/app/*.js` (global functions, one shared scope), `src/portal.js` (esbuild), Netlify Functions + Blobs, `RTCPeerConnection`, Playwright checks, `node:test` API tests.

**Spec:** `docs/superpowers/specs/2026-12-08-live-table-design.md` (read it first, including "Calls made after the builder check").

## Global Constraints

- Branch `ccr-7dce7d7f-xkq4on` (the live table's own branch). Push only when the whole stage is done, tested and reviewed; then open its own **draft** PR into `main`. Never merge or push to `main`.
- Never send to a player's browser: room key text, HP numbers, AC, notes, foes/NPCs on squares the DM's fog hides, unfound secret doors, traps.
- Every template uses `esc()`; no inline event handlers, `javascript:` links or iframes (the page guard strips them).
- Names on the table are drawn as canvas text, never inserted as HTML.
- Pictures: at most 256 px for portraits and monster pictures, re-encoded through a canvas to WebP (PNG if WebP isn't supported). Accept only `data:image/(webp|png|jpeg);base64,` data URLs. Map pictures: at most 4096 px on the long side, WebP (JPEG fallback), quality 0.85.
- Introductions: during a join only, the player checks for its answer once a second for at most 30 seconds, then stops. Nothing polls during play.
- The relay key lives only in Netlify environment variables `FORGE_TURN_KEY_ID` and `FORGE_TURN_API_TOKEN`; without them the ICE route returns a public STUN server only.
- `src/app/` files are joined in name order; new files: `03f-live-net.js`, `03g-live-scene.js`, `03h-live-player.js` (after the map files, before storage).
- New saved fields: `c.portrait` (characters; add to the `pcLevelTo` copy list), `m.pic` (My monsters entries), `t.facing` and `t.alias` (tokens: the name players see; empty string hides it as "???"). No new localStorage keys.
- **The TV stays the picture TV in stage 1** (plan call): without lighting, the party's combined view is the DM's fog, which the TV already shows; it gets picture tokens and players' moves through `tokChanged()` → `hostSend()`. The TV becomes a live viewer in stage 3, when combined sight differs from the fog.
- Plain-words NEWS entry at the top of `NEWS` in `src/app/18-news.js` when the stage ships.

## Review Focus

1. **The DM reloads or closes the page mid-session** → players see "The DM's table is paused" and rejoin by themselves when the DM is back (Task 5 test "player rejoins after the DM reloads").
2. **The same player opens the table on two devices** → the newer connection replaces the older one; one token owner, no duplicate peers (Task 2 test "a second join from the same account replaces the first").
3. **A very large imported picture map (8000 × 6000)** → sent downscaled to 4096 px long side, the player sees it with tokens on the right squares (Task 4 test "big picture map is shrunk and stays aligned").
4. **Token names with HTML or emoji** (`<img src=x onerror=…>`, "🐉 Drake") → shown as plain text on the player's canvas, nothing injected (Task 6 test "names stay text").
5. **The DM changes map while a player is dragging** → the stale move is refused (it carries the old map id) and the player's view switches to the new map (Task 5 test "move for an old map is refused").

---

### Task 1: Introductions API and the `live` topic

**Files:**
- Create: `netlify/lib/live.mjs`
- Modify: `netlify/lib/api.mjs` (`handle` gains a fifth argument `live`; routes before `route()`; `live` added to the pulse bump)
- Modify: `netlify/functions/api.mjs` (a `forge-live` store through `pulseFrom(getStore({ name: "forge-live", consistency: "strong" }))`)
- Modify: `test/e2e/server.mjs` (pass `pulseFrom(memoryStore())` as `live`)
- Test: `test/api.test.mjs`

**Interfaces:**
- Produces (HTTP, all need sign-in and campaign membership; JSON):
  - `POST /api/campaigns/:cid/live` (DM only) → `201 { sid }`. Replaces any session (a new `sid` means takeover). Bumps pulse topic `live`.
  - `DELETE /api/campaigns/:cid/live` (DM only) → `{ ok: true }`. Bumps `live`.
  - `GET /api/campaigns/:cid/live` (member) → `{ on: boolean, sid: string|null }`. `on` is false after 12 hours.
  - `PUT /api/campaigns/:cid/live/offer` (player) body `{ sid, sdp }` → `{ ok: true }`. Stores `offers[uid] = { sdp, name, at }` (name from `members.display_name`), clears `answers[uid]`. Bumps `live`. 409 if `sid` isn't the current one.
  - `GET /api/campaigns/:cid/live/offers` (DM) → `{ offers: [{ uid, name, sdp }] }`: offers under 2 minutes old with no answer.
  - `PUT /api/campaigns/:cid/live/answer` (DM) body `{ uid, sdp }` → `{ ok: true }`. Stores `answers[uid]`, removes `offers[uid]`.
  - `GET /api/campaigns/:cid/live/answer` (player) → `{ sdp: string|null }` for the caller's own uid only.
  - `GET /api/live/ice` (signed in) → `{ iceServers: [...] }`.
- Produces (JS): `netlify/lib/live.mjs` exports `liveSdpOk(s): boolean` (string, starts with `v=0`, ≤ 20 000 chars), `livePrune(rec, now): rec` (drops offers/answers older than 2 minutes), `liveIce(env, fetchFn): Promise<{ iceServers }>`.

- [ ] **Step 1: Write the failing API tests** in `test/api.test.mjs` (pass a `pulseFrom(memoryStore())` as both `pulse` and `live` in a local `callL(user, method, path, body)` helper):
  - `test("live: only the DM opens a session, members see it, outsiders don't")`: DM `POST` → 201 with `sid`; AVA (player) `POST` → 403; AVA `GET` → `{ on: true, sid }`; an outsider `{ id: "u-out" }` `GET` → 403 or 404.
  - `test("live: a player's offer reaches only the DM, the answer only that player")`: AVA `PUT offer { sid, sdp: "v=0\r\n…" }` → 200; BEN `GET offers` → 403; DM `GET offers` → one entry `{ uid: "u-ava", name: <AVA's display name> }`; DM `PUT answer { uid: "u-ava", sdp }`; BEN `GET answer` → `{ sdp: null }`; AVA `GET answer` → that sdp; DM `GET offers` → empty.
  - `test("live: bad offers are refused")`: wrong `sid` → 409; `sdp: "<script>"` → 400; 30 000-char sdp → 400.
  - `test("live: an offer bumps the live topic")`: pulse `t.live` changes after AVA's offer.
  - `test("live: ice servers without a relay key are STUN only")`: `liveIce({}, fetchStub)` → `iceServers` length 1, url starts `stun:`; with both env vars set, `fetchStub` is called once and its servers are returned.

- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL (404 routes / missing export).

- [ ] **Step 3: Implement** `netlify/lib/live.mjs` and the routes. The session record per campaign (key: lowercase cid) is `{ sid, dm, at, offers: {}, answers: {} }`, written with the existing `pulseFrom(...).update` (ETag retry). Membership and role through the existing `roleIn(db, cid, uid)`. `liveIce`: with both env vars, `POST https://rtc.live.cloudflare.com/v1/turn/keys/${FORGE_TURN_KEY_ID}/credentials/generate-ice-servers` with `Authorization: Bearer ${FORGE_TURN_API_TOKEN}` and body `{ ttl: 86400 }` (check the URL and response shape against Cloudflare's TURN docs before writing; keep the provider call in this one function so Metered can replace it); on any failure fall back to STUN `stun:stun.cloudflare.com:3478`. Add `live: "live"` to `PULSE_TOPIC` only for the offer and session routes (the answer and GET routes must not bump).

- [ ] **Step 4: Run** `npm test`. Expected: all PASS.

- [ ] **Step 5: Commit** `git add netlify/ test/api.test.mjs test/e2e/server.mjs && git commit -m "Live table: introductions API"`

### Task 2: The connection layer

**Files:**
- Create: `src/app/03f-live-net.js`
- Modify: `src/portal.js` (`PULSE_LOAD.live`, Portal additions below)
- Create: `test/e2e/live.cjs`; Modify: `package.json` (`"test:live": "node tools/build.mjs --quiet && node test/e2e/live.cjs"`)

**Interfaces:**
- Consumes: Task 1 routes.
- Produces (portal.js): `Portal.userId(): string|null`, `Portal.campId(): string|null`, `Portal.ownerOf(charId): string|null` (from `S.owners`), and `PULSE_LOAD.live = async () => { if (typeof liveOnPulse === "function") await liveOnPulse(); return true; }`.
- Produces (03f): global `LIVE = { role: null|"dm"|"player", sid, peers: Map<uid, { pc, dc, name, state }>, handlers: {} }` and
  - `liveHostStart(): Promise<void>` / `liveHostStop(): Promise<void>` (DM; POST/DELETE the session),
  - `liveJoin(): Promise<boolean>` / `liveLeave(): void` (player),
  - `liveOnPulse(): Promise<void>` (DM: fetch offers and answer each; player: notice `on`/`sid` changes and show or hide the "The DM is live" banner),
  - `liveSend(uid, msg: object): void`, `liveSendAll(fn: (uid) => object|null): void`, `liveSendBlob(uid, picId: string, blob: Blob): Promise<void>` (16 KB chunks: `{ t: "pic", id, n, i, last }` headers then binary),
  - `liveOn(type: string, handler: (msg, uid) => void): void`; built-in types `"peer"` (DM: a player connected, `{ uid, name }`) and `"leave"`.
- Behaviour: one ordered, reliable data channel `"table"`. Each side waits for ICE gathering to finish (cap 3 s) before sending its description. A new offer from a uid that already has a peer closes the old one. Player: after its offer, `GET …/live/answer` once a second for at most 30 s.

- [ ] **Step 1: Write the failing check** `test/e2e/live.cjs` on **port 8889**, copying the start-up of `test/e2e/pulse.cjs` (portal built with the fake identity, `server.mjs`, DM "Kit" makes campaign "Velmor", players "Pia" and "Rex" join by code). Checks:
  - `"a player connects to the DM's table"`: DM `await liveHostStart()`; Pia `await liveJoin()` resolves true within 15 s; DM `LIVE.peers.has(<pia uid>)` and peer `state === "open"`.
  - `"a message goes both ways"`: `liveOn("echo")` on both; DM `liveSend(pia, { t: "echo", x: 1 })` arrives; Pia's reply arrives at the DM with Pia's uid.
  - `"a second join from the same account replaces the first"`: Pia in a second tab joins; DM has exactly one peer for Pia's uid and it's open.
  - `"a 300 KB picture arrives whole"`: `liveSendBlob` of a 300 KB blob; Pia's received blob has the same size and first/last bytes.
  - `"joining stops checking after it connects"`: the server's `/__apilog` shows no `live/answer` calls from Pia in the 5 s after connecting.

- [ ] **Step 2: Run** `npm run test:live`. Expected: FAIL (`liveHostStart` not defined).

- [ ] **Step 3: Implement** `03f-live-net.js` and the portal additions. ICE servers from `GET /api/live/ice` once per session.

- [ ] **Step 4: Run** `npm run test:live`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: browser-to-browser connection"`

### Task 3: Pictures for characters, monsters and tokens

**Files:**
- Modify: `src/app/01-core.js` (`picShrink`, `picOk`)
- Modify: `src/app/13e-sheet.js` (a portrait box on the sheet: picture, Upload, Remove), `src/app/07e-generator.js` or wherever `pcLevelTo`'s copy list is (add `portrait`)
- Modify: `src/app/10-monsters.js` (picture on My monsters entries, `m.pic`)
- Modify: `src/app/03-dungeon-map.js` (`tokenDraw` used wherever tokens are drawn on the DM map and the TV; `tokPic`)
- Test: `test/e2e/live.cjs` (offline page part) and `npm run test:sheet` / `test:tokens` must stay green

**Interfaces:**
- Produces:
  - `picShrink(file: Blob, max = 256): Promise<string>`: a `data:image/webp;base64,…` (or png) data URL, long side ≤ `max`, re-encoded through a canvas.
  - `picOk(s): boolean`: true only for `data:image/(webp|png|jpeg);base64,` strings under 100 000 chars.
  - `tokPic(t): string|null`: the token's picture data URL: `pc` → the party member's character (`pcId`) `portrait`; `npc` → the Tracker NPC's `img` from `MAPIMG` (already a data URL in memory) or null; `foe` → the encounter foe's My monsters entry `pic`, or `t.pic`. Only values passing `picOk`.
  - `tokenDraw(g: CanvasRenderingContext2D, t, cx: number, cy: number, r: number, img: CanvasImageSource|null): void`: a round picture clipped to a circle with a 3 px ring in `TOKEN_COLORS[t.kind]`; without a picture, a filled circle with the creature-type icon (the existing type emoji map if there is one, else none) and the first letter of the name.
- The sheet shows the portrait as `<img src="${esc(c.portrait)}">` only when `picOk(c.portrait)`.

- [ ] **Step 1: Write failing checks** in `test/e2e/live.cjs` (an offline page, `dmforge.offline=1`):
  - `"picShrink makes a small WebP or PNG"`: a 1200×800 canvas blob → result `picOk`, decoded width 256.
  - `"picOk refuses SVG and scripts"`: `picOk("data:image/svg+xml;base64,…") === false`, `picOk("javascript:…") === false`.
  - `"a portrait survives level up"`: set `c.portrait`, `pcLevelTo(c, 3)` → same portrait.
  - `"a token with a portrait draws the picture"`: a party token whose character has a red portrait; the DM map canvas pixel at the token centre is red.

- [ ] **Step 2: Run** `npm run test:live`. Expected: these FAIL.

- [ ] **Step 3: Implement** the functions, the sheet portrait box (laptop and the phone table view), and the My monsters picture field (Upload/Remove beside the monster's name in the builder).

- [ ] **Step 4: Run** `npm run test:live && npm run test:sheet && npm run test:tokens`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: portraits and picture tokens"`

### Task 4: Each player's scene

**Files:**
- Create: `src/app/03g-live-scene.js`
- Test: `test/e2e/live.cjs`

**Interfaces:**
- Consumes: `HOST.tokens`, `HOST.fog`, `currentMap`, `mapVttPicture(d, ppg)`, `fogKey`, `fogEncode`, `tokenView()`, `tokPic`, `Portal.ownerOf`.
- Produces:
  - `liveMapId(d): string`: `fogKey(d.params)`.
  - `liveMapPicture(d): Promise<{ blob: Blob, ppg: number }>`: `ppg = Math.min(70, Math.floor(4096 / Math.max(d.W, d.H)))`, WebP 0.85 (JPEG fallback).
  - `liveSceneFor(uid): object`, exactly `{ t: "scene", map: { id, name, W, H, ppg }, fog: string, tokens: [{ id, name, kind, x, y, size, facing, pic: picId|null, state: ""|"Bloodied"|"Down", mine: boolean }], locked: boolean }`. `name` is `t.alias` when set (`"???"` when it's the empty string), else `t.name`. `fog` is `fogEncode` of the DM's fog (all revealed when hosting fog is off). Party tokens always included; other tokens only if their square is revealed. `mine` is true when `t.kind === "pc"` and `Portal.ownerOf(<party entry's pcId>) === uid`. `state` from `tokenView()`. No other fields.
  - `livePicId(dataUrl): string`: a short hash of the data URL (same picture, same id).

- [ ] **Step 1: Write failing checks** (DM page with a generated map, a party token owned by Pia, a foe on a revealed square and a foe on a hidden one, a foe with HP and notes):
  - `"the scene holds only the allowed fields"`: `Object.keys` of every token equals the list above; JSON of the scene contains none of: the hidden foe's name, `"hp"`, `"notes"`, any room key text from `d.rooms`.
  - `"party tokens are sent even under fog"`.
  - `"an alias replaces the name"`: a foe with `alias: "Hooded figure"` is sent as "Hooded figure"; with `alias: ""` as "???"; the real name appears nowhere in the scene.
  - `"only the owner's token is mine"`: `mine` true for Pia, false for Rex.
  - `"big picture map is shrunk and stays aligned"`: an imported 8000×6000 picture map, `liveMapPicture` long side ≤ 4096 and `width === W * ppg`.

- [ ] **Step 2: Run** `npm run test:live`. Expected: these FAIL.

- [ ] **Step 3: Implement** `03g-live-scene.js`.

- [ ] **Step 4: Run** `npm run test:live`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: what each player is sent"`

### Task 5: The DM hosts: Go live, sending scenes, checking moves

**Files:**
- Modify: `src/index.html` (Run mode, beside Host for players: `#liveGo` "▶ Go live", a status line `#liveStatus` listing connected players, `#liveLock` "Lock player movement", `#liveEnd`)
- Modify: `src/app/03g-live-scene.js` (host logic) and `src/app/03-dungeon-map.js` (`tokChanged`, `fogChanged` and map changes call `liveRefresh()`; `hostPing` also calls `liveSendAll`)
- Modify: `src/app.css`
- Test: `test/e2e/live.cjs`

**Interfaces:**
- Produces:
  - `liveRefresh(): void`: debounced 50 ms; sends each peer its `liveSceneFor(uid)` only if it changed since the last one sent; sends the map picture (`{ t: "map", id }` + `liveSendBlob`) once per peer per map, and each token picture once per peer per session.
  - `liveOnMove(uid, { map, id, x, y }): boolean`: refuses unless `map === liveMapId(currentMap)`, not `locked`, the token is `mine` for `uid`, `(x, y)` is in bounds, floor (`d.grid[y*W+x] > 0`), has no other token, and the straight segment between the two square centres crosses no segment from `mapVttWalls(currentMap)`. On success sets `t.x, t.y`, `t.facing` (radians, `Math.atan2(dy, dx)`) and calls `tokChanged()`. On refusal sends `{ t: "nope", id, why }` back.
  - `liveOnPing(uid, { x, y })`: `hostPing` plus `liveSendAll` `{ t: "ping", x, y, by: name }`.
  - Player → DM message types: `{ t: "move", map, id, x, y }`, `{ t: "ping", x, y }`, `{ t: "hello" }` (asks for a full resend).
- Takeover: if `GET …/live` shows a `sid` other than `LIVE.sid`, stop hosting and toast "Hosting moved to another tab." Phones: when `matchMedia("(pointer: coarse)")` and width < 700, Go live shows a warning toast but still works.
- The token chips under the map (`tokListRender`) gain a ✎ button: "Name players see" prompt sets `t.alias` (blank = "???", Cancel leaves it; a "Show real name" choice deletes it).
- Go live needs a signed-in DM with the linked Tracker campaign (`Portal.linkedTrackerId()`); otherwise the button is hidden.

- [ ] **Step 1: Write failing checks**:
  - `"a player's own move is accepted"`: Pia sends a move of her token to a free floor square → DM's `HOST.tokens` shows the new square; Rex's scene shows it within 2 s.
  - `"moving someone else's token is refused"`: Pia moves Rex's token → unchanged, Pia gets `nope`.
  - `"a move through a wall is refused"` and `"a move onto a wall square is refused"`.
  - `"move for an old map is refused"`: DM switches map; Pia's move with the old map id → refused; Pia receives the new `map`.
  - `"locked movement refuses moves"`.
  - `"a ping reaches everyone and the TV"`.
  - `"player rejoins after the DM reloads"`: DM reloads and presses Go live again; Pia is connected again within 20 s without touching her page.
  - `"nothing polls during play"`: over 20 s with everyone connected and idle, `/__apilog` holds only `/pulse` calls.

- [ ] **Step 2: Run** `npm run test:live`. Expected: these FAIL.

- [ ] **Step 3: Implement** the host side and the Run-mode controls (follow the existing Host for players controls' look and wording style).

- [ ] **Step 4: Run** `npm run test:live && npm run test:map && npm run test:tv && npm run test:maplayout`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: the DM hosts and checks moves"`

### Task 6: The player's table view

**Files:**
- Create: `src/app/03h-live-player.js`
- Modify: `src/index.html` (`<section class="view" id="view-live">` with `<canvas id="liveCanvas">`, a top bar `#liveTop`, bottom bar `#liveBar` with Move and Ping; a banner `#liveBanner` "The DM is live · Join the table")
- Modify: `src/portal.js` (`PLAYER_VIEWS` and `ALL_VIEWS` gain `"live"`), `src/app/21-sidebar.js` (`["Players", ["party", "journal", "whispers", "live"]]` with label "Live table", icon 🎲; hidden for offline use), `src/app/14-boot.js` (`route()` opens `#live` full screen and calls `liveJoin()`)
- Modify: `src/app.css` (full-screen view, bars, banner)
- Test: `test/e2e/live.cjs`

**Interfaces:**
- Consumes: messages `scene`, `map` + picture, `pic` pictures, `ping`, `nope`; sends `move`, `ping`, `hello`.
- Produces: `liveDraw(): void` (map picture, the DM's fog as black, tokens via `tokenDraw`, names), `LIVEV = { scene, mapImg, pics: Map, zoom, panX, panY, drag, mode: "move"|"ping", showNames: false }`.
- Behaviour: pinch-zoom and drag-to-pan; dragging your own token shows the distance in feet (5 ft a square, D&D 5e diagonals count 5 ft) and sends `move` on release; tapping in Ping mode sends `ping`; hovering a token (or a tap-and-hold on phones) shows its name; a "Names" switch shows all names. Tokens draw at least 44 CSS px across on phones. "The DM's table is paused" overlay when the connection drops; it calls `liveJoin()` again when the pulse shows the session live.

- [ ] **Step 1: Write failing checks** (Pia's page on `devices["iPhone 13"]`):
  - `"the banner appears when the DM goes live and opens the table"`.
  - `"the player sees the map and their token picture"`: canvas pixel at Pia's token centre is her portrait's colour.
  - `"a hidden foe is never received"`: Pia's page records every received message (`window.__liveLog`); none contains the hidden foe's name.
  - `"dragging your token moves it"` (touch drag on the canvas) and the distance label reads "10 ft" for two squares.
  - `"names stay text"`: a foe named `<img src=x onerror="window.__x=1">` on a revealed square; after hovering it, `window.__x` is undefined and no `<img>` was added under `#view-live`.
  - `"the table pauses and recovers"`: close the DM page; Pia sees the paused overlay; DM opens and goes live; Pia's overlay goes away.
  - `"the side menu shows Live table to players only when signed in"`.

- [ ] **Step 2: Run** `npm run test:live`. Expected: these FAIL.

- [ ] **Step 3: Implement** the view.

- [ ] **Step 4: Run** `npm run test:live && npm run test:sidebar && npm run test:layout`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: the players' table view"`

### Task 6b: Players on the table stop asking the change counter

Owner's choice (2026-12-09): while a player is connected to the live table, their page stops checking `/pulse` every 4 seconds; the DM's browser tells them over the connection when a topic changed. A live session then costs about one page's checks (the DM's) instead of thirteen.

**Files:**
- Modify: `src/portal.js` (`pulseTick` skips the network read while `Portal.liveRelay` is on; a new `Portal.pulseFromLive(t)` runs the same topic comparison and loaders as `pulseTick` with a counter value handed in)
- Modify: `src/app/03g-live-scene.js` (DM: after each of its own pulse reads, `liveSendAll(() => ({ t: "pulse", p }))` with the counter it just read) and `src/app/03h-live-player.js` (player: on `pulse`, call `Portal.pulseFromLive(p)`; set `Portal.liveRelay = true` while connected, false on leave or drop)
- Test: `test/e2e/live.cjs`

**Interfaces:**
- Produces: `Portal.liveRelay: boolean`, `Portal.pulseFromLive(p: { v, t }): Promise<void>`; message `{ t: "pulse", p }` (DM → player).
- The DM's page keeps checking every 4 s as now, even when idle while hosting (hosting counts as active).
- When the connection drops, the player's page goes back to checking `/pulse` straight away.

- [ ] **Step 1: Write failing checks**:
  - `"connected players stop asking the counter"`: over 20 s with Pia connected, `/__apilog` holds no `/pulse` calls from Pia's uid and 3 to 7 from the DM.
  - `"changes still reach a connected player"`: Rex sends a party chat message; Pia's chat shows it within 10 s.
  - `"a dropped player goes back to asking"`: close the DM page; within 10 s Pia's page calls `/pulse` again.

- [ ] **Step 2: Run** `npm run test:live` (and `npm run test:pulse`). Expected: the new checks FAIL; `test:pulse` still passes.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npm run test:live && npm run test:pulse && npm run test:chat`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: players on the table ride the DM's change counter"`

### Task 7: Notes, news and finishing

**Files:**
- Create: `docs/features/live-table.md` (how it works, message types, the scene's fields, the relay setup steps for the owner in plain words)
- Modify: `CLAUDE.md` (code-file table rows for `03f`/`03g`/`03h`, the `test:live` line, the notes table, the TV rule: the live table sends player-safe scenes, see the design), `README.md` (a short Live table section), `src/app/18-news.js` (top entry, new `id`)

- [ ] **Step 1: Write the notes and NEWS entry.**
- [ ] **Step 2: Run** `npm test && npm run test:all`. Expected: everything passes (name any check that passed only on retry).
- [ ] **Step 3: Reviews:** `code-reviewer` (Sonnet) and `security-reviewer` side by side, given only this stage's commits. Both must say PASS; fix each finding with a test that fails first, re-run tests and reviewers on the fix commit.
- [ ] **Step 4: Commit, push** `git push -u origin ccr-7dce7d7f-xkq4on`, open a **draft** PR into `main` titled "Live table (stage 1)", and give the owner the preview link and the relay setup steps.

# Live table, stage 2: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- The DM sees who is at the table and can remove someone.
- The DM can hide single tokens.
- Players ride out Wi-Fi blips and see "The DM left, waiting…" instead of a frozen map.
- Everyone can measure, place spell areas, see condition markers that follow the sheets and the fight window, and see shared dice rolls over the roller's token.
- Moves warn past a hero's speed, and the DM can enforce it.

**Architecture:**
- Everything new travels over the DM's existing data channel. The DM's browser stays the single judge: it validates every player message (type, sizes, rate limit) and decides what each player's scene holds.
- The only server change is a per-session block list on the live record, plus one DM route to set it.
- The pure rules (feet, area squares, area checks, marker names) live in one new file that both sides load.

**Tech Stack:**
- Vanilla JS in `src/app/*.js` (one shared global scope, joined in name order);
- `src/portal.js` (esbuild);
- Netlify Functions and Blobs (`netlify/lib/api.mjs`, `netlify/lib/live.mjs`);
- `RTCPeerConnection`;
- Playwright checks and `node:test` API tests.

**Spec:** `docs/superpowers/specs/2026-12-14-live-table-stage2-design.md`. Read all of it first, including "Builder's calls". Also read `docs/features/live-table.md` and the stage-1 plan `docs/superpowers/plans/2026-12-08-live-table-stage1.md`.

## Global Constraints

- **Start from the QA fix pass.** The branch must already hold the six fixes of 2026-12-14 (`live-qa-fix-brief.md`):
  1. the fresh-canvas fog mask;
  2. QA-4's `pagehide` DELETE with sid, the 60 s heartbeat, the 3-minute expiry and the quick "The DM's table has closed";
  3. the neutral kind for aliases;
  4. labels that don't collide;
  5. phone tokens of at most about 90% of a square;
  6. the main-button Join.

  Before Task 1, run `git log --oneline -12` and `npm run test:live`, and read the fix pass's diff to `03f`/`03g`/`03h`/`netlify/lib/live.mjs`. This plan calls the heartbeat field `beat` and the label placer "the fix pass's label placer". Use the real names.
- **Branch and PRs:**
  - Work on the live table's own branch (CLAUDE.md, the 2026-12-08 exception). Push only when the whole stage is done, tested and reviewed, to the live table's existing draft PR.
  - Never merge or push to `main`.
- **Never send to a player's browser:**
  - room key text, HP, AC or notes;
  - **hidden tokens (`t.hidden`)**, and foes or NPCs on fogged squares;
  - unfound secret doors or traps;
  - a foe's real name behind an alias, or any marker other than `LIVE_ALIAS_MARKS` on an aliased token;
  - any marker detail beyond a condition's name;
  - a player's account id inside relayed rulers.
- **No new polling during play.** New features use the data channel only. The bounded rejoin (Task 5) runs only after a drop and stops after 4 tries.
- **Every message from a player is checked on the DM's page:**
  - its type (DM-only types refused);
  - each field's type and range;
  - text length;
  - the per-type rate limit (`liveRate`).

  Text from players is cut and has control characters removed before it's relayed.
- **Text:** every template uses `esc()`, with no inline handlers, `javascript:` links or iframes. Names, ruler labels, area owners' names, markers and dice text are canvas text only, never HTML on the player's table.
- **Phones:** every new control is at least 44 × 44 px on touch screens, and every canvas gesture works with one finger (press-drag-release), plus stage 1's two-finger pinch.
- `src/app/` files are joined in name order. There's one new file, `src/app/03i-live-marks.js` (pure rules, after `03h`).
- **New saved fields:** `t.hidden` (boolean) and `t.conds` (condition keys) on tokens, saved where tokens already are (`dmforge.fog.v1`, map entries, backups). No new localStorage keys.
- **Server:** the live record gains `blocked: string[]`, and there's a new route `PUT /api/campaigns/:cid/live/block`.
- **New check:** `npm run test:live2` → `test/e2e/live-table2.cjs` on **port 8885** (check `grep -rn 8885 test/ tools/` is empty first). `test:live` keeps stage 1's checks. Where a stage-1 check's expectation changes (the scene's allowed token fields), update it in the task that changes it.
- When the stage ships: a plain-words NEWS entry at the top of `NEWS` in `src/app/18-news.js`, plus notes in `docs/features/live-table.md` and `CLAUDE.md` (Task 12).
- **Each task ends** with `npm test` and the checks it names passing. Its own check must fail before the code is written. Run the new check against the old code and keep the FAIL lines for the review.

## Review Focus

1. **A removed player reloads and tries again**, by hand and by auto-rejoin. The server refuses the offer (403 `removed`), the banner stays away, and Rex is untouched (Task 4: "a removed player can't come back until the next Go live").
2. **A hidden foe stands on a revealed square while a player drags onto its square, measures past it and drops an area over it.** The move is accepted, and nothing in the player's received messages names the foe or gives its place (Task 2: "a hidden token is never received and doesn't block moves"; Task 8: "areas carry no token information").
3. **A Wi-Fi blip on the player's side:** the connection goes `disconnected` for 3 s, then `connected`. No drop, no DM toast, no overlay, only "reconnecting…" (Task 5: "a short blip is ridden out").
4. **The DM enforces speed while a hero's turn passes and comes back:** the count resets exactly when that hero's turn begins, not at every Next turn (Task 9: "the turn count resets when the hero's turn begins").
5. **An aliased foe is Poisoned and concentrating:** the players' scene shows neither, but shows Prone when it's prone (Task 10: "an aliased foe shows only plainly visible markers").
6. **A player sends a roll for someone else's character, or a 5 KB roll text:** nothing is relayed (Task 11: "forged and oversized rolls are dropped").

---

### Task 1: Guard the channel: rate limits, sizes and DM-only types

**Files:**
- Modify: `src/app/03f-live-net.js` (`liveWire`: size cap and DM-only types before `liveFire`; `liveRate`)
- Modify: `src/app/03g-live-scene.js` (`hello`, `move`, `ping` handlers use `liveRate`; `LIVE_PINGAT` removed)
- Modify: `src/app/03h-live-player.js` (every handler returns early unless `LIVE.role === "player"`)
- Create: `test/e2e/live-table2.cjs`; Modify: `package.json` (`"test:live2": "node tools/build.mjs --quiet && node test/e2e/live-table2.cjs"`)

**Interfaces:**
- Produces:
  - `LIVE_IN_MAX = 2048`. On a DM page (`LIVE.role === "dm"`), a string message longer than this is dropped before `JSON.parse`.
  - `LIVE_DM_ONLY = ["scene", "map", "nope", "pulse", "replaced", "removed", "bubble", "rulers"]`, dropped on a DM page.
  - `LIVE_LIMITS = { hello: [2, 2000], move: [8, 125], ping: [1, 400], ruler: [15, 67], area: [3, 2000], areaDel: [5, 500], roll: [3, 1000], dash: [2, 1000], any: [60, 17] }`, each `[burst, ms per token]`.
  - `liveRate(uid, type): boolean`: true if allowed. It spends one token of `type` and one of `any`. Buckets live in `LIVE_RATE: Map<uid, Map<type, { n, at }>>` and are cleared by `liveDrop` for that uid.
  - In `liveWire` on a DM page: `if (!liveRate(uid, "any")) return;` before firing. Handlers call `liveRate(uid, m.t)` themselves, so a dropped `move` can answer `nope` `blocked` (at most once a second per uid, `LIVE_NOPE_AT`).
- Consumes: stage 1's `liveOn`, `liveFire`, `liveOnMove`, `liveOnPing`.

- [ ] **Step 1: Write the failing check** `test/e2e/live-table2.cjs`, port 8885.
  - **Set-up:** copy the start-up of `test/e2e/live.cjs` (portal built with the fake identity into `.dev/portal-live2.js`; DM Kit makes campaign Velmor; Pia and Rex join by code). Then do the "DM hosts" set-up from `live.cjs` (the `setup(seed, fresh)` helper: party `pa`/`pr`, `Portal.ownerOf` stub, `tokAdd` for Pia and Rex, `HOST.fog.fill(1)`, `#liveGo`, `hook(page)` recording `scene`/`nope`/`ping`, both join).
  - Keep the helpers (`check`, `mv`, `hook`, `settle`) at the top so later tasks append blocks.
  - **Checks:**
    - `"a burst of 40 moves is cut to the move limit"`: Pia sends 40 `move` messages for her token to alternating free squares in one `evaluate`. Within 2 s the DM's move handler accepted at most 9 (count with a wrapper that `liveOn("move")` registers on the DM before the burst), and Pia got at most 2 `nope` for the dropped ones.
    - `"hello is rate-limited"`: Pia sends 10 `hello` at once. The DM's `liveSyncPeer` ran for Pia at most 3 times in 1 s (spy on `LIVE_SENT.delete` calls for her uid).
    - `"a player's oversized message is dropped"`: Pia sends `{ t: "echo", pad: "x".repeat(3000) }`. The DM's `echo` handler never fires; a small echo afterwards does.
    - `"a player can't send the DM's own message types"`: Pia sends `scene`, `nope`, `pulse`, `removed`, `bubble` and `rulers`. The DM page's `LIVEV.scene` stays `null`, and no handler for those types ran on the DM (spy).
    - `"player-side handlers ignore DM pages"`: on the DM page, `liveFire("scene", {...fake}, "x")` leaves `LIVEV.scene === null`.
    - `"pings still reach everyone"`: one Pia ping still reaches Rex (stage 1's behaviour through the new bucket).

- [ ] **Step 2: Run** `npm run test:live2`. Expected: the first five checks FAIL (no limits, no size cap); the ping check passes.

- [ ] **Step 3: Implement** `liveRate`, the size and type gates in `liveWire`, the handler gates, and the `nope` throttle. Remove `LIVE_PINGAT`, so pings use `liveRate(uid, "ping")`.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live`. Expected: all PASS.

- [ ] **Step 5: Commit** `git add src/app/03f-live-net.js src/app/03g-live-scene.js src/app/03h-live-player.js test/e2e/live-table2.cjs package.json && git commit -m "Live table: rate limits, size cap and DM-only types on the channel"`

### Task 2: Hidden tokens

**Files:**
- Modify: `src/app/03-dungeon-map.js`:
  - `tokListRender`: an eye button `data-tokhide`;
  - its click handler;
  - `tokenPublic()`;
  - `hostFrameCanvas` uses `tokenPublic()`;
  - `tokenDraw` draws `t.hidden` faded with a dashed ring when it isn't the player picture.
- Modify: `src/app/24-presentation-windows.js` (the Player Display's dungeon `signature` and `drawDungeon` call use `tokenPublic()`; the DM's own view at about line 243 keeps `tokenView()`)
- Modify: `src/app/03g-live-scene.js`:
  - `liveSceneFor` skips hidden tokens;
  - `liveOnMove`'s occupancy check skips hidden tokens;
  - the grants list keeps showing them to the DM.
- Modify: `src/app.css` (`.tok-chip [data-tokhide]` 44 px on `(pointer: coarse)`)
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Produces:
  - Token field `hidden: true` (absent = shown). The chip button: `<button type="button" data-tokhide="${esc(t.id)}" aria-pressed="${!!t.hidden}" title="Hidden from players" aria-label="Hidden from players: ${esc(t.name)}">${t.hidden ? "🚫" : "👁"}</button>`.
  - `tokenPublic(): token[]`, which is `tokenView().filter(t => !t.hidden).map(({ marks, ...t }) => t)` (`marks` arrives in Task 10; the destructure is harmless now). Every player-facing picture uses it.
  - `tokenDraw(g, t, cx, cy, r, img, o = {})`: when `t.hidden && !o.player`, draw at `globalAlpha .45` with a dashed ring. `drawDungeon`/`mapDrawTokens` pass `{ player }` through.

- [ ] **Step 1: Write failing checks** (DM page with a revealed room holding foe "Lurker" next to Pia's token; Pia's page records `window.__liveLog` as in `live.cjs`):
  - `"the token list has a Hidden from players switch"`: `#tokList [data-tokhide]` exists for every chip. Clicking Lurker's sets `HOST.tokens` Lurker `.hidden === true` and `aria-pressed="true"`.
  - `"a hidden token is never received and doesn't block moves"`:
    - after hiding, Pia's next `scene` has no Lurker;
    - `__liveLog` entries after the hide never contain "Lurker" or its id;
    - Pia's move onto Lurker's square is accepted (DM `HOST.tokens` shows Pia there).
  - `"a hidden hero isn't sent, even to its owner"`: hide Pia's token. Pia's and Rex's scenes lack it.
  - `"the TV picture leaves hidden tokens out"`: on the DM page, read the pixel at Lurker's centre in `hostFrameCanvas()` (scale 2, `TOP` offset). With Lurker shown it's within 40 of `TOKEN_COLORS.foe`; with Lurker hidden it isn't.
  - `"the Player Display leaves hidden tokens out"`: open the Player Display as `test:live-integration` does (or call its draw function directly). The same pixel test applies.
  - `"the DM still sees a hidden token, faded"`: the `#mapCanvas` pixel at Lurker's centre is neither the floor colour nor full foe red (alpha blend).
  - `"hidden is saved with the map and in backups"`:
    - after `tokChanged()` and 700 ms, `fogStoreRead()[HOST.key].k` has Lurker with `hidden: true`;
    - `backupData()["dmforge.fog.v1"]` (the text a backup carries) contains `"hidden":true`;
    - re-opening the map (`hostLoad` after clearing `HOST.key`) keeps it hidden.
  - `"revealing it sends it again"`: unhide. Pia's scene has Lurker again.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.** Hidden comes first in `liveSceneFor`'s loop (`if (t.hidden) continue;`) before the `seen` test.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:tv && npm run test:tokens && npm run test:live-integration`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: hide single tokens from players and the TV"`

### Task 3: Remove a player: the server's block list

**Files:**
- Modify: `netlify/lib/live.mjs` (`liveBlank()` gains `blocked: []`; export `LIVE_MAX_BLOCKED = 100`)
- Modify: `netlify/lib/api.mjs`:
  - `liveRoute`: the `block` sub-route; `blocked` checks in `PUT offer`, `GET answer` and `GET live`;
  - `POST` and `DELETE` reset `blocked`;
  - the `handle()` allowlist `["offer", "offers", "answer", "block"]`.
- Test: `test/api.test.mjs`

**Interfaces:**
- Produces (HTTP, JSON):
  - `PUT /api/campaigns/:cid/live/block` (DM only), body `{ sid, uid, on }`:
    - 403 for players; 400 unless `typeof uid === "string" && uid.length >= 1 && uid.length <= 64 && typeof on === "boolean" && typeof sid === "string"`; 409 if `!isOn(cur) || cur.sid !== sid` (and again inside `write`, as the offer route does);
    - `on: true`: adds `uid` to `blocked` (no duplicates; refuse past 100 with 400) and deletes `offers[uid]` and `answers[uid]`;
    - `on: false`: removes it;
    - returns `{ ok: true }`. It doesn't ring the `live` topic.
  - `PUT …/live/offer` from a blocked caller: 403 `{ error: "The DM has removed you from this table", removed: true }`. That check comes after the sid check and is done again inside `write`.
  - `GET …/live`: `{ on, sid, removed }`, where `removed` is true only when the caller is in `blocked` and the session is on.
  - `GET …/live/answer` for a blocked caller: `{ sdp: null }`.
  - `POST` (new sid) and `DELETE` write `blocked: []`.
- Keeps whatever heartbeat field and stale-sid DELETE the fix pass added; `blocked` travels in the same record.

- [ ] **Step 1: Write the failing API tests** in `test/api.test.mjs`, beside the existing `live:` tests and with their `callL` helper:
  - `test("live: only the DM blocks, with the current sid")`: AVA `PUT block` → 403; DM with a wrong sid → 409; DM with a bad body (`uid: 5`, `on: "yes"`, a 65-character uid) → 400 each; DM with good values → 200.
  - `test("live: a blocked player's offer is refused and GET says removed")`: block AVA. AVA `PUT offer` → 403 with `removed: true`; AVA `GET live` → `{ on: true, removed: true }`; BEN `GET live` → `removed` false; BEN `PUT offer` → 200.
  - `test("live: blocking clears a waiting offer and answer")`: AVA offers, the DM answers, then the DM blocks AVA. AVA `GET answer` → `{ sdp: null }`, and DM `GET offers` has no AVA.
  - `test("live: on:false lets a player back in")`: block, unblock, then AVA `PUT offer` → 200.
  - `test("live: a new Go live clears the block list")`: block AVA, DM `POST` (new sid). AVA `GET live` → `removed` false, and AVA's offer with the new sid → 200.

- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL (404 `block`, no `removed`).

- [ ] **Step 3: Implement** the route and checks. Keep every write through `write()` so the ETag retry covers it.

- [ ] **Step 4: Run** `npm test`. Expected: all PASS.

- [ ] **Step 5: Commit** `git add netlify/ test/api.test.mjs && git commit -m "Live table: a per-session block list for removed players"`

### Task 4: Who's connected: the DM's list, Remove, and notices

**Files:**
- Modify: `src/index.html` (inside `#liveBox`: `<ul class="live-players" id="livePlayers" aria-live="polite"></ul>` under `#liveStatus`)
- Modify: `src/app/03g-live-scene.js`:
  - `livePlayersUi()` is called from `liveUi`;
  - the `[data-live-remove]` / `[data-live-unblock]` click handler, `liveRemove(uid)`;
  - toasts in the `peer` and `leave` handlers;
  - `LIVE_REMOVED: Set<uid>`, cleared on Go live and End.
- Modify: `src/app/03f-live-net.js` (players: a `removed` handler sets `LIVE.auto = false`, `LIVE.why = "removed"`, and calls `liveLeave()` with `LIVE.quiet`; `liveJoin` stops early when `GET live` returns `removed` or the offer returns 403 `removed`, setting `LIVE.why = "removed"`; `liveOnPulse` shows no banner and doesn't auto-join while `removed`)
- Modify: `src/app/03h-live-player.js` (`liveOverlay` text for `removed`, with no Retry)
- Modify: `src/app.css` (`.live-players` rows; buttons 44 px on coarse pointers)
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Produces:
  - `liveRemove(uid): Promise<boolean>`:
    - after `confirmBox("Remove " + name + " from the table?", "They can't rejoin until you end the table and go live again.", "Remove")`, calls `Portal.api(livePath("/block"), { method: "PUT", body: { sid: LIVE.sid, uid, on: true } })`;
    - on failure, toasts "Couldn't remove them. Try again." and returns false;
    - on success: `liveSend(uid, { t: "removed" })`, `liveDrop`, `LIVE_REMOVED.add(uid)`, removes that uid's grants (`LIVE_MOVE_GRANTS`), and later its rulers and areas (Tasks 7–8 add to `liveForget(uid)`, created here as the one clean-up point).
  - `liveUnblock(uid)`: PUT with `on: false`, then `LIVE_REMOVED.delete(uid)`.
  - `livePlayersUi()` renders, for each `[uid, name]` of `LIVE_PLAYER_NAMES` plus removed players, an `<li>` with:
    - `<b>${esc(name)}</b>`;
    - a state span (`connected` / `reconnecting…` / `left` / `removed`; `peer.unsteady` arrives in Task 5);
    - `<button class="btn sm" type="button" data-live-remove="${esc(uid)}">Remove</button>`, or `data-live-unblock` "Let back in" for a removed player.
  - The `#liveStatus` line no longer lists names (the list does). Update stage 1's check "the status line lists who is connected" in `test/e2e/live.cjs` to read `#livePlayers`.
  - Toasts (only while `liveHostCurrent()`, never during `liveHostStop`, never for removed uids): "Pia left the table" on `leave`, and "Pia is back at the table" on `peer` for a uid already in `LIVE_PLAYER_NAMES`.
- Consumes: Task 3's route, `confirmBox` (`01-core.js`).

- [ ] **Step 1: Write failing checks:**
  - `"the live box lists each player and their state"`: `#livePlayers li` has two rows naming Pia and Rex with "connected". A row with a name `<img src=x onerror=window.__x=1>` (rename Rex's peer name on the DM page, then `liveUi()`) shows as text, and `window.__x` is undefined.
  - `"Remove drops the player and the server refuses them"`:
    - stub `confirmBox` to resolve true and click Pia's Remove;
    - within 3 s Pia's `#livePausedText` reads "The DM removed you from this table." and `#liveRetry` is hidden;
    - the DM's `LIVE.peers` has no Pia;
    - Pia's `await liveJoin()` returns false, and the server log shows her `PUT …/live/offer` got 403, or she made no offer because `GET live` said `removed`;
    - Rex is still connected.
  - `"a removed player gets no banner and no auto-join"`: on Pia's page, `liveOnPulse()` leaves `#liveBanner` absent and `LIVE.joining` false.
  - `"a removed player can't come back until the next Go live"`: DM End, then Go live. Pia's banner appears; clicking it joins.
  - `"Let back in works within the session"`: remove Rex, click "Let back in", then Rex's `liveJoin()` → true.
  - `"the DM is told when a player leaves and comes back"`: Rex's page calls `liveLeave()` (with its auto rejoin off). The DM's `#toast` shows "Rex left the table" within 3 s. Rex joins again, and the toast shows "Rex is back at the table".
  - `"Remove buttons are big enough on a phone"`: a DM context with `hasTouch` at 390 × 844 shows `#livePlayers button` bounding boxes of at least 44 × 44.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: the DM sees who is connected and can remove a player"`

### Task 5: Steadier connections and "The DM left, waiting…"

**Files:**
- Modify: `src/app/03f-live-net.js`:
  - `livePeerState(uid, peer, state)` is used by both `onconnectionstatechange` handlers, with `LIVE_GRACE_MS = 8000`;
  - `LIVE.quiet`, set by `liveLeave`;
  - `LIVE.why` (`joining`, `dropped`, `off`, `removed`, `replaced`, or blank);
  - `liveRejoin()` with `LIVE_REJOIN_MS = [2000, 6000, 20000, 60000]`;
  - `liveJoin` sets `LIVE.why = "off"` when `GET live` says off (merge with the fix pass's quick-close path; don't duplicate it).
- Modify: `src/app/03h-live-player.js` (`liveOverlay` draws from `LIVE.why`; the top bar shows "reconnecting…" while `peer.unsteady`; the `leave` handler starts `liveRejoin()` unless `LIVE.quiet` or `!LIVE.auto`)
- Modify: `src/app/03g-live-scene.js` (`livePlayersUi` shows "reconnecting…" for unsteady peers)
- Modify: `src/app.css` (pulsing dots on the waiting text; reduced motion shows them still)
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Produces:
  - `livePeerState(uid, peer, state)`:
    - `"disconnected"`: `peer.unsteady = true`, `liveFire("unsteady", { t: "unsteady", uid }, uid)`, `peer.grace = setTimeout(() => liveDrop(uid, peer), LIVE_GRACE_MS)`;
    - `"connected"`: `clearTimeout(peer.grace)`; if it was unsteady, `peer.unsteady = false` and fire `"steady"`;
    - `"failed"` / `"closed"`: `liveDrop` at once.

    `"unsteady"` and `"steady"` join `LIVE_RESERVED`.
  - `liveDrop` clears `peer.grace`.
  - `liveRejoin()`: one schedule at a time (`LIVE.rejoin`).
    - Each step waits its delay, skips if connected or joining, runs `liveJoin()`, and stops on success or when `LIVE.why` is `off`, `removed` or `replaced`.
    - After the 4th try it stops. Stage 1's `liveOnPulse` rejoins when the `live` topic rings.
    - It's cancelled by `liveLeave` (the player's own Leave), `removed` and `replaced`.
  - `LIVE.why = "dropped"` on an unplanned drop of the DM peer while `LIVE.auto`.
  - Overlay texts as in the design's table, section 4. The overlay is shown for every state except connected, so a stale map is never shown uncovered.

- [ ] **Step 1: Write failing checks:**
  - `"a short blip is ridden out"`:
    - on the DM page, call `livePeerState(piaUid, LIVE.peers.get(piaUid), "disconnected")`. After 3 s Pia's peer is still in `LIVE.peers`, and `#livePlayers` shows "reconnecting…" for Pia;
    - call `livePeerState(..., "connected")`. After 9 s more, Pia is still there with "connected", and no "left the table" toast appeared (record `#toast` text changes with a `MutationObserver` set up before the blip);
    - the same on Pia's page for the `"dm"` peer: no overlay (`#livePaused` hidden), and the top bar showed "reconnecting…".
  - `"a lasting disconnect drops after the grace period"`: `"disconnected"` with no recovery. Pia is still there at 6 s and gone by 10 s, and the DM's toast reads "Pia left the table".
  - `"the player sees The DM left, waiting… and rejoins by itself"`:
    - Pia's peer is open. The DM page runs `liveDrop(piaUid, LIVE.peers.get(piaUid))`; the session stays on.
    - Within 2 s Pia's `#livePausedText` reads "The DM left, waiting…" and `#livePaused` is visible.
    - Pia is connected again within 15 s with no click, and the overlay is hidden.
    - The server log between the drop and the reconnect shows at most 4 `GET …/live` calls from Pia's uid, and none in the 10 s after.
  - `"a closed table stops the retries"`: the DM presses End. Pia's overlay text starts with "The DM's table has closed" within 6 s. Over the next 30 s the server log holds at most 2 `GET …/live` calls from Pia (her retries stopped; counter checks to `/pulse` are allowed).
  - `"leaving on purpose doesn't rejoin"`: Pia presses `#liveLeave`, and `LIVE.rejoin` stays empty for 5 s.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL (stage 1 drops on `disconnected` at once, and there's no rejoin).

- [ ] **Step 3: Implement.** Keep stage 1's `replaced` and the fix pass's quick close working. Their checks in `test:live` must stay green.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:pulse`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: ride out short drops, show The DM left, waiting…, and rejoin by itself"`

### Task 6: The shared rules: feet, spell-area squares, marker names

**Files:**
- Create: `src/app/03i-live-marks.js` (pure functions, no page access)
- Modify: `src/app/03h-live-player.js` (`liveFeet` uses `liveFeetSq`)
- Test: `test/e2e/live-table2.cjs` (an offline page block: `localStorage.setItem("dmforge.offline", "1")` in an init script)

**Interfaces:**
- Produces:
  - `liveFeetSq(x0, y0, x1, y1): number`, which is `5 * Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))`.
  - `LIVE_AREA_SHAPES = ["cone", "sphere", "line", "cube"]`.
  - `LIVE_AREA_MAX = { cone: 120, sphere: 120, cube: 120, line: 300 }`.
  - `liveAreaOk(a, W, H): boolean`:
    - `shape` is in the list;
    - `size` is an integer multiple of 5, from 5 to the maximum;
    - `width` is undefined or a multiple of 5 from 5 to 30 (lines only);
    - `dir` is finite with `Math.abs(dir) <= 7`;
    - `x` and `y` are finite multiples of 0.5 within `0..W` and `0..H`;
    - sphere and cube origins are integers.
  - `liveAreaSnap(shape, wx, wy): { x, y }`: the nearest grid corner for sphere and cube; the nearest corner or edge middle for cone and line. Inputs are in squares (floats).
  - `liveAreaCells(a, W, H): number[]`: indices `y * W + x`, sorted. **Rule: a square is inside when its centre `(i + .5, j + .5)` is inside the shape**, with `E = 1e-9`:
    - **sphere:** `hypot(cx, cy) <= s + E`;
    - **cube:** with `sx = cos(dir) >= -E ? 1 : -1` and `sy = sin(dir) >= -E ? 1 : -1`, `0 - E <= cx·sx <= s + E` and the same for `cy·sy`;
    - **cone:** `t = cx·cos + cy·sin > E`, `hypot <= s + E`, and `|−cx·sin + cy·cos| <= t / 2 + E`;
    - **line:** `t > E`, `t <= s + E`, and with `q = −cx·sin + cy·cos`, `|q| < w/2 − E || (abs(|q| − w/2) <= E && q > 0)`;

    where `cx, cy` is the centre minus the origin, `s = size / 5` and `w = (width || 5) / 5`.
  - `LIVE_MARK_CODES = { blinded: "Bl", charmed: "Ch", deafened: "De", frightened: "Fr", grappled: "Gr", incapacitated: "In", invisible: "Iv", paralyzed: "Pa", petrified: "Pe", poisoned: "Po", prone: "Pr", restrained: "Re", stunned: "St", unconscious: "Un", conc: "Co", exhaustion: "Ex" }`.
  - `LIVE_ALIAS_MARKS = ["prone", "grappled", "restrained", "unconscious", "petrified"]`.
  - `liveMarkName(k, n): string`: the `CONDS` label, "Concentrating" for `conc`, or "Exhaustion n".

- [ ] **Step 1: Write failing checks** (offline page; each calls the function in the page):
  - `"feet use 5 ft a square, diagonals 5 ft"`: `liveFeetSq(0,0,3,0) === 15`, `liveFeetSq(0,0,3,3) === 15`, `liveFeetSq(2,5,0,1) === 20`.
  - `"area squares follow the centre rule"`: on a 40 × 40 map, each of these lengths matches:
    - `{ shape: "sphere", x: 10, y: 10, size: 20 }` → 52;
    - sphere 10 → 12;
    - `{ shape: "cube", x: 10, y: 10, size: 15, dir: Math.PI/4 }` → 9, starting at index `10*40+10`;
    - cube 15 at `dir: -3*Math.PI/4` → 9, all with `x <= 9` and `y <= 9`;
    - `{ shape: "cone", x: 10, y: 10, size: 15, dir: 0 }` → 4, equal to `[9*40+11, 9*40+12, 10*40+11, 10*40+12]`;
    - cone from `x: 10, y: 10.5` → 5;
    - cone at `dir: Math.PI/4` → 6;
    - `{ shape: "line", x: 10, y: 10, size: 60, dir: 0 }` → 12, all in row 10;
    - the same line at `dir: Math.PI/2` → 12, all in column 9;
    - line 60 with `width: 10` → 24;
    - line 30 at `dir: Math.PI/4` → 4.
  - `"areas stay on the map"`: a sphere 120 at corner `0,0` on a 10 × 10 map returns only indices `< 100`.
  - `"bad areas are refused"`: `liveAreaOk` is false for shape "hex", size 7, size 0, cone 125, line 305, width 35, `dir: NaN`, `x: 10.3`, a sphere at `x: 10.5`, `x: -1`, and `x: W + 1`. It's true for each good example above.
  - `"origins snap"`: `liveAreaSnap("sphere", 10.4, 9.7)` → `{ x: 10, y: 10 }`; `liveAreaSnap("cone", 10.1, 10.45)` → `{ x: 10, y: 10.5 }`.
  - `"marker names"`: `liveMarkName("prone") === "Prone"`, `liveMarkName("conc") === "Concentrating"`, `liveMarkName("exhaustion", 2) === "Exhaustion 2"`.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL (functions not defined).

- [ ] **Step 3: Implement** `03i-live-marks.js`, and switch `liveFeet` in `03h` to `liveFeetSq`.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live`. Expected: all PASS.

- [ ] **Step 5: Commit** `git add src/app/03i-live-marks.js src/app/03h-live-player.js test/e2e/live-table2.cjs && git commit -m "Live table: shared rules for distances, spell-area squares and marker names"`

### Task 7: Measuring, with shared rulers

**Files:**
- Modify: `src/index.html`:
  - `#liveBar` gains `<button class="btn" type="button" id="liveMeasure" aria-pressed="false">📏 Measure</button>`;
  - a Share switch `#liveRulerShare` (a checkbox in a 44 px label) shown in Measure mode;
  - `#liveBox` gains `#liveDmMeasure` (aria-pressed) and `#liveDmRulerShare`.
- Modify: `src/app/03h-live-player.js` (`LIVEV.mode = "measure"`; press-drag-release draws the ruler; while Share is on, it sends `ruler` at most every 100 ms and `{ t: "ruler", off: true }` on release or cancel; a `rulers` handler keeps others' rulers in `LIVEV.rulers: Map<key, …>`, each dropped 5 s after its last update; rulers drawn as a dashed line with a "25 ft · Pia" canvas label)
- Modify: `src/app/03g-live-scene.js`:
  - the `ruler` handler (`liveRate`, checks, relay as `rulers` to everyone except the sender, `key` from `LIVE_RULER_KEYS: Map<uid, short random id>`);
  - the DM's ruler tool on `#mapCanvas` (a branch at the top of the hosting `pointerdown` in `03-dungeon-map.js` calls `liveToolDown(e)` when `MAPUI.liveTool` is set);
  - the DM's shared ruler is sent only when both end squares are revealed;
  - `liveForget(uid)` clears a player's ruler and tells the others `off`.
- Modify: `src/app/03-dungeon-map.js` (the one-line hook above, and drawing the DM's and players' rulers in `mapOverlayDraw` while live)
- Modify: `src/app.css`
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Consumes: `liveFeetSq` (Task 6), `liveRate` (Task 1).
- Produces:
  - **Player → DM:** `{ t: "ruler", map, x0, y0, x1, y1 }` (integers in bounds) or `{ t: "ruler", off: true }`. The DM drops it if `map !== liveMapId(currentMap)`, any value isn't an in-bounds integer, or the rate limit is hit.
  - **DM → player:** `{ t: "rulers", key, by, x0, y0, x1, y1 }` or `{ t: "rulers", key, off: true }`. `by` is the sender's name (40 characters at most) or "DM".
  - `liveRulerLabel(r): string`, such as `"25 ft · Pia"`.
  - `MAPUI.liveTool`: `null`, `"measure"` or `"area"` (Task 8). While set, DM map presses measure instead of painting fog or dragging tokens.

- [ ] **Step 1: Write failing checks** (Pia on `devices["iPhone 13"]` with `hasTouch`, joined through `#live` as in `live.cjs`'s table-view block):
  - `"the Measure button is on the bar and big enough"`: `#liveMeasure` is visible with a box of at least 44 × 44.
  - `"measuring shows the distance live to the measurer"`: in Measure mode, a touch press on Pia's token and a drag 3 squares right (`liveCellPx`). During the drag, `LIVEV.ruler` is `{ x0, y0, x1: x0 + 3, y1: y0 }` and `liveRulerLabel(LIVEV.ruler).startsWith("15 ft")`. After release, `LIVEV.ruler` is null.
  - `"an unshared ruler sends nothing"`: Rex's `__liveLog` has no `rulers` during that drag.
  - `"a shared ruler reaches the others while held, then goes"`: turn on `#liveRulerShare` and drag. Rex receives `rulers` with `by === "Pia"` and integer ends, with no field equal to Pia's account id, and Rex's `LIVEV.rulers.size === 1`. On release, Rex gets `off` and the map size goes back to 0. Pia receives no `rulers` for her own ruler.
  - `"a stuck ruler expires"`: Pia sends one shared `ruler` and never `off`. Rex's `LIVEV.rulers.size` is 0 after 6 s.
  - `"rulers are rate-limited"`: 100 `ruler` messages from Pia in one `evaluate`. Rex receives at most 20 within 1.5 s.
  - `"bad rulers are dropped"`: `x1: 1.5`, `x1: 9999`, a wrong map id, and `x0: "3"`. Rex receives nothing.
  - `"the DM can measure and share"`: the DM turns on `#liveDmMeasure` and Share, then drags on `#mapCanvas` between two revealed squares. Rex receives `by: "DM"`. Starting on a fogged square, Rex receives nothing.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.** Keep one-finger panning in Move mode. In Measure mode, a one-finger drag measures and two fingers still pinch.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:map`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: measuring, with rulers shared while held"`

### Task 8: Spell areas

**Files:**
- Modify: `src/index.html`:
  - `#liveBar` gains `#liveArea` "◎ Area";
  - a panel `#liveAreaPanel` (hidden unless in Area mode) with four shape buttons (`data-live-shape`), a size box `#liveAreaSize` with − and + (step 5), a width box `#liveAreaWidth` (lines only) and "Your areas" `#liveAreaMine`;
  - `#liveBox` gains `#liveDmArea` with the same panel (`#liveDmAreaPanel`) and "Areas on the table" `#liveAreaList` (✕ and 📌 per area).
- Modify: `src/app/03h-live-player.js` (Area mode: press sets the origin with `liveAreaSnap`, drag aims, release sends `area`; preview and scene areas drawn as shaded squares from `liveAreaCells` plus the outline; the owner's name is canvas text at the origin; ✕ in "Your areas" sends `areaDel`)
- Modify: `src/app/03g-live-scene.js`:
  - `LIVE_AREAS`, `liveOnArea(uid, m)`, `liveOnAreaDel(uid, m)`, `liveAreaPublic(a)` (an origin touching a revealed square);
  - `liveSweepAreas()` at the start of `liveRun` (the turn stamp changed and not pinned → removed; map changed → removed);
  - `liveSceneFor` adds `areas`;
  - the DM's area tool (`MAPUI.liveTool = "area"`), list, ✕ and 📌;
  - `liveForget(uid)` removes a player's areas;
  - `liveHostStop` and Go live clear them.
- Modify: `src/app/05-tracker.js` (at the end of `encClick`, `if (typeof liveRefresh === "function") liveRefresh();` so Next turn clears areas)
- Modify: `src/app/03-dungeon-map.js` (`hostFrameCanvas` calls `livePublicOverlay(cv, currentMap)` after `drawDungeon` while live; the DM map draws every area, with DM-only ones in a dashed outline)
- Modify: `src/app/24-presentation-windows.js` (the Player Display's dungeon drawing calls `livePublicOverlay` too, and its `signature` includes `JSON.stringify(liveAreasPublic())`)
- Modify: `src/app.css`
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Consumes: `liveAreaOk`, `liveAreaCells`, `liveAreaSnap` (Task 6); `liveFight()` (written here and used again by Task 9), which returns the linked campaign's `{ c, e }` (`HOST.enc`'s encounter if `e.status === "Active"`, otherwise the Active encounter with the greatest `startedAt`) or null.
- Produces:
  - **Player → DM:** `{ t: "area", map, shape, x, y, dir, size, width }` and `{ t: "areaDel", id }`.
    - The DM drops an `area` that's rate-limited, has a wrong map, or fails `liveAreaOk`. If `!liveAreaPublic(a)`, it answers `{ t: "nope", id: "", why: "blocked" }`.
    - Otherwise it stores `{ id: uid("la"), map, shape, x, y, dir, size, width, by: name, owner: uid, stamp: liveTurnNow(), pin: false }` (`liveTurnNow()` is `${e.id}:${e.round}:${e.turn}` or null).
    - A 4th area from one player removes their oldest, and past 30 the oldest overall goes.
    - `areaDel` is honoured only when `a.owner === uid`.
  - **Scene:** `areas: [{ id, shape, x, y, dir, size, width, by, mine }]` holds only public areas (`liveAreaPublic`). `mine` means `a.owner === uid`.
  - `liveAreasPublic(): area[]` and `livePublicOverlay(cv, d)` draw the public areas into a TV-style canvas, using the same square size and top margin as `drawDungeon` at scale 2 (and the image-map geometry for `kind: "image"`).
  - **DM controls:** `liveAreaRemove(id)` and `liveAreaPin(id, on)`. DM areas carry `owner: "dm"` and `by: "DM"`.

- [ ] **Step 1: Write failing checks:**
  - `"a player places a sphere and everyone sees the same squares"`: Pia in Area mode picks Sphere and 20 ft, then presses at a revealed room's corner and releases. Within 2 s Rex's scene has one area with `by === "Pia"`, `mine === false`, and `liveAreaCells(area, W, H).length === 52` (on a map large enough that it isn't clipped; pick a corner at least 4 squares from each edge). Pia's copy has `mine === true`.
  - `"a cone follows the drag"`: Pia picks Cone 15 and drags east from an edge middle. The stored `dir` is within 0.2 of 0 and the cells number 5.
  - `"only the placer or the DM removes an area"`: Rex sends `areaDel` for Pia's id and the area stays. Pia's ✕ in `#liveAreaMine` removes it. The DM's ✕ in `#liveAreaList` removes another of Pia's.
  - `"a fourth area replaces the oldest"`: Pia places 4. The scene holds 3, without her first.
  - `"bad areas are dropped"`: size 7, shape "hex", `x: 10.3` and a wrong map id give no new area.
  - `"an area can't start in the dark"`: Pia's sphere at a corner whose four squares are all fogged gets `nope` `blocked` and adds no area.
  - `"areas clear on the next turn in a fight, unless pinned"`:
    - start an encounter in the linked campaign (Pia and a foe in the order, status Active, `startedAt` set), then Pia places an area;
    - the DM places one and pins it (📌);
    - the DM clicks Next turn (`data-ea="next"`). Within 2 s Pia's scene has only the pinned area.
  - `"areas outside a fight stay until removed"`: with no Active encounter, an area survives two `liveRefresh()` runs and 3 s.
  - `"a DM area in the dark stays on the DM's screen"`: the DM places a sphere in a fogged room. Rex's scene has no area. The DM reveals the room, and Rex's scene now has it.
  - `"areas carry no token information"`: with a hidden foe inside Pia's sphere, Rex's received messages since the area was placed contain neither the foe's name nor its id.
  - `"the TV shows the areas players see"`: a pixel inside Pia's sphere in `hostFrameCanvas()` differs from the same pixel with no area.
  - `"a new map clears the areas"`: the DM opens another map. The scene's `areas` is empty.
  - `"area controls are big enough on a phone"`: every button in `#liveAreaPanel` is at least 44 × 44.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:tv && npm run test:fight && npm run test:live-integration`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: spell areas for players and the DM"`

### Task 9: Movement limit: the warning, Enforce speed, the turn count, Dash

**Files:**
- Modify: `src/index.html` (`#liveBox` gains `<button class="btn sm" type="button" id="liveEnforce" aria-pressed="false">Enforce speed</button>`; `#liveBar` gains `#liveDash` "Dash", hidden unless `move.fight`)
- Modify: `src/app/03g-live-scene.js`:
  - `LIVE.enforce`, reset on Go live;
  - `liveSpeedOf(pc)`, `liveTurnStamp(c, e, partyId)`, `liveAllowance(t)`;
  - `LIVE_MOVED: Map<tokenId, { stamp, ft, dash }>`;
  - in `liveOnMove`, the speed step after the bounds check and before the fog check, and on acceptance it adds the feet;
  - `liveOnDash(uid, m)`;
  - `liveSceneFor` adds `enforce` and, on party tokens with `canMove`, `move: { speed, used, dash, fight }`.
- Modify: `src/app/03h-live-player.js` (the drag label and line from `liveDragLabel(d, t)`; red when over; the Dash button; the hint "The DM enforces speed"; `nope` `speed` → toast "That's farther than your speed.")
- Modify: `test/e2e/live.cjs` (the allowed-fields check: `move` is now allowed on party tokens that can move)
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Consumes: `liveFight()` (Task 8), `liveFeetSq` (Task 6), `pcSpeed` (`13a`), `partyPCById`, `encOrder` (`05-tracker.js`).
- Produces:
  - `liveSpeedOf(pc)`: `pc.speedManual && Number.isFinite(+pc.speed) ? +pc.speed : pcSpeed(pc).speed`, or null without a character.
  - `liveTurnStamp(c, e, pid)`: with `order = encOrder(c, e).map(o => o.key)`, `i = order.indexOf(pid)` and `ti = order.indexOf(e.turn)`, it's null when `i < 0`, otherwise `` `${e.id}:${ti >= 0 && i > ti ? (e.round || 1) - 1 : (e.round || 1)}` ``.
  - `liveAllowance(t): null | { speed, used, dash, fight, stamp }`: null for non-party tokens and party tokens with no character. `used` is `LIVE_MOVED.get(t.id).ft` when its stamp equals the current one, else 0. The limit is `speed * (1 + dash)`.
  - **Move check:** `ft = liveFeetSq(t.x, t.y, x, y)`.
    - With an allowance in a fight (stamp not null), `over = used + ft > limit`. Out of a fight or without a stamp, `over = ft > speed`.
    - If `LIVE.enforce && over`, answer `no("speed")`.
    - On acceptance with a stamp, store `{ stamp, ft: used + ft, dash }`.
    - The DM's own drags don't touch `LIVE_MOVED`.
  - **Dash:** `{ t: "dash", id }` (player → DM). Accepted for a token the player can move, with an allowance in a fight and `dash < 2`. It bumps `dash` for the current stamp and toasts the DM "Pia dashes (Ilsa)".
  - `liveDragLabel(d, t): { text, over }`:
    - `"15 ft"`;
    - in a fight, `"15 ft · 25 / 30 ft this turn"`;
    - when over, `"35 ft · over your 30 ft speed"`, plus `" this turn"` in a fight.

- [ ] **Step 1: Write failing checks.**
  - **Set-up:** real characters. Pia and Rex each forge a character and save it to the campaign party (copy the steps from `test/e2e/players-share.cjs`). The DM links the party, and party tokens come from `#tokParty`. Set Pia's character to speed 30 (a 30 ft species) and Rex's to 25 (a 25 ft species, or `speedManual` with `speed: 25` saved from Rex's sheet).
  - **Checks:**
    - `"the drag warns past your speed but the move goes through"`: Enforce is off. Pia drags her token 7 squares in Move mode. Mid-drag, `liveDragLabel` gives `over: true` and text containing "over your 30 ft speed", and the canvas label's pixel is red-ish (R > 180, G < 90). After release, the DM shows the token 7 squares on.
    - `"Enforce speed refuses a move past it, and says why"`: the DM clicks `#liveEnforce` (`aria-pressed="true"`). A 7-square move gets `nope` `speed`, Pia's toast reads "That's farther than your speed.", and the token stays put. A 6-square move is accepted.
    - `"the speed check never reveals hidden squares"`: Enforce is on. An over-speed move onto a fogged square gets `speed`. An in-speed move onto a fogged square gets `blocked`.
    - `"in a fight, moves add up over the turn"`: start an encounter (Pia, Rex and a goblin, Active, with Pia's turn current). 4 squares are accepted, then 3 squares get `speed`, then 2 squares are accepted. The scene's `move.used` reads 30.
    - `"the turn count resets when the hero's turn begins"`: Next turn to Rex. Pia's out-of-turn 1-square move gets `speed` (still her turn's count). Next turn around to Pia in the next round: a 6-square move is accepted.
    - `"Dash adds the speed once more, at most twice"`: on Pia's turn after 30 ft, `#liveDash` is visible. One click, then a 6-square move is accepted and the DM's toast names Pia. A third Dash message changes nothing.
    - `"a granted hero uses its own character's speed"`: the DM grants Rex's token to Pia, with no fight. A 6-square move gets `speed` (25 ft) and 5 squares are accepted.
    - `"monsters and NPCs have no limit"`: the DM grants a goblin token to Pia. A 10-square move is accepted with Enforce on.
    - `"the DM's own moves don't count"`: the DM drags Pia's token 6 squares during her turn. Her `move.used` is unchanged.
    - `"scene fields stay minimal"`: `move` appears only on party tokens with `canMove` for that player, and Rex's scene has no `move` on Pia's token.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.** The speed check uses only `t.x`, `t.y`, `x`, `y` and the allowance.

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:fight`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: warn past a hero's speed, and let the DM enforce it"`

### Task 10: Status markers synced with sheets and the fight window

**Files:**
- Modify: `src/app/13c-dice-conditions-casting.js` (new `pcCondToggle(c, k, on, cause = "other") → { ok, msg }`, holding the body of the sheet's `apply`: species protection, the `COND_INCAP` concentration end, `pcRecompute`)
- Modify: `src/app/13e-sheet.js` (the `[data-cond]` handler calls `pcCondToggle`, keeps its `choiceBox` for the unconscious cause, then `pcPersist()` and `renderRosterMain()` as now)
- Modify: `src/app/03i-live-marks.js` (`tokMarks(t, c, f): string[]` returns keys: hero → sheet conds, `exhaustion` when `exhOf(pc) > 0`, `conc` when `pc.conc`, plus the active fight's `e.pcConds[partyId]` keys; linked foe → `m.conds` keys and `conc` when `m.conc`; other → `t.conds` filtered to `CONDS` keys)
- Modify: `src/app/03-dungeon-map.js`:
  - `tokenView()` adds `marks` (names, for DM views);
  - `tokenDraw` draws up to 3 badges and "+n" from `t.marks` (`tokenPublic` strips `marks`, so the TV draws none);
  - the chip's ◉ button `data-tokmarks` opens the DM chooser.
- Modify: `src/app/03g-live-scene.js`:
  - `liveSceneFor` adds `marks` (names; aliased tokens filtered to `LIVE_ALIAS_MARKS`; at most 8) and `cid` (on `mine` tokens only: the party entry's `pcId`);
  - `liveCondSet(t, k, on)` for the DM chooser (hero → `pcCondToggle` + `pcPersist`, plus `fightRemoveCond` for matching `e.pcConds` entries on removal; linked foe → `fightAddCond(c, e, w, { k, ends: "removed" })` or `fightRemoveCond` for each entry with `k`, then `Store.save(c)` and `fightRender()` if `FIGHT.eid === e.id`; other → `t.conds`), then `tokChanged()`.
- Modify: `src/app/03h-live-player.js` (badges on tokens; the hold or hover label adds the names; the **Status** button `#liveStatusBtn` opens `#liveStatusPanel` with the 14 toggles for the selected `mine` token; a toggle runs `pcCondToggle` on the player's own character from `PCS.roster` by `cid`, saves it the way the sheet does, and draws the marker at once through `LIVEV.markHint` until the next scene or 15 s)
- Modify: `src/portal.js`:
  - `PULSE_LOAD.chars` also loads the party when `typeof liveHosting === "function" && liveHosting()`;
  - after `loadParty()` on a DM page, `if (typeof liveRefresh === "function") liveRefresh();`.
- Modify: `src/index.html` (`#liveStatusBtn` and `#liveStatusPanel`; the DM chooser reuses the app's modal pattern), `src/app.css`
- Modify: `test/e2e/live.cjs` (the allowed-fields check now includes `marks`, and `cid` on `mine` tokens)
- Test: `test/e2e/live-table2.cjs`

**Interfaces:**
- Produces:
  - `pcCondToggle(c, k, on, cause)`:
    - returns `{ ok: false, msg }` when a species or item protection refuses, or `k` isn't a `CONDS` key;
    - otherwise updates `c.conds` (removing `condAuto` for unconscious), ends concentration for `COND_INCAP`, runs `pcRecompute(c)` and returns `{ ok: true }`;
    - it doesn't save; callers do.
  - **Scene token fields:** `marks: string[]` (names) on every token; `cid: string` only when `mine`.
  - **Chooser:** `liveCondChooser(t)` builds HTML with `esc()`, 14 `data-live-cond` toggles (`aria-pressed`, 44 px), and read-only Concentrating and Exhaustion lines.
  - **Players don't send condition messages.** The Status panel writes their own sheet only.
- **Check first** that saving a roster character that isn't `currentPC` works the way the fight window relies on: `fightAddCond` changes `w.pc` and calls `pcPersist()`, so `Portal.changed()` must pick it up. If it doesn't, use the same helper the fight window uses, and name it in the commit.

- [ ] **Step 1: Write failing checks** (the real-character set-up from Task 9):
  - `"the sheet and the table toggle conditions the same way"` (offline page): `pcCondToggle(c, "prone", true)` sets `c.conds.prone`. For a character concentrating, `pcCondToggle(c, "stunned", true)` ends `c.conc`. `pcCondToggle(c, "nope", true).ok === false`. Clicking `[data-cond="prone"]` on a sheet still works (`npm run test:sheet` and `test:fight` stay green in Step 4).
  - `"a hero's sheet conditions show as markers"`: Pia sets Prone on her own sheet (`#roster`, `[data-cond="prone"]`). Within 12 s Rex's scene shows Pia's token with `marks` including "Prone".
  - `"concentration and exhaustion show by name only"`: Pia's sheet concentrates on "Bless" and has exhaustion 2. Rex's marks for Pia include "Concentrating" and "Exhaustion 2", and no received message contains "Bless".
  - `"a foe's fight conditions show as markers"`: in an Active fight, the DM adds Poisoned to the goblin in the fight window (`fightAddCond`). Pia's scene shows the goblin's marks with "Poisoned". Neither the condition entry's own note nor the encounter's notes (`e.notes = "weak to fire"`) ever appear in her received messages.
  - `"an aliased foe shows only plainly visible markers"`: alias the goblin, set it to Poisoned, Prone and `m.conc`. Pia's marks for it equal `["Prone"]`.
  - `"the DM sets markers on any token"`:
    - the DM's ◉ chooser on an NPC token toggles Restrained → `t.conds` has `"restrained"`, it's saved in `fogStoreRead()`, and it's in Pia's scene;
    - on the goblin, Stunned → the encounter's `m.conds` has an entry with `k: "stunned"`;
    - on Rex's hero, Grappled → after sync, Rex's own sheet on his page has `conds.grappled`;
    - removing Grappled again also removes it from the fight's `e.pcConds`, and `tvInitRows(c, e, { conds: true })` no longer lists it.
  - `"players set markers on their own hero, which updates their sheet"`: Pia's Status panel lists only her hero. Toggling Poisoned sets `c.conds.poisoned` on her own character at once and draws the "Po" badge at once. Within 12 s Rex's scene shows "Poisoned" on Pia.
  - `"players can't set markers on others"`: Pia's Status panel has no entry for Rex's token or the goblin. Over the test, her page sends no message of a type other than `hello`, `move`, `ping`, `ruler`, `area`, `areaDel`, `roll`, `dash` (read from a wrapper on `liveSend`).
  - `"the TV draws no token markers"`: a `hostFrameCanvas()` pixel where a badge sits on the DM map equals the same pixel with no marks.
  - `"marker controls are big enough on a phone"`: `#liveStatusPanel` buttons are at least 44 × 44.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:sheet && npm run test:fight && npm run test:tv && npm run test:pulse && npm run test:gestalt-fight`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: condition markers that follow the sheets and the fight window"`

### Task 11: Dice on the table

**Files:**
- Modify: `src/portal.js`:
  - `rolled: (c, e, o) => shareRoll(c, e, o)`;
  - `shareRoll` shares when `o && o.share` even without the tick (the other checks stay: signed in, not the DM, a party character);
  - after posting, `if (typeof liveRollOut === "function") liveRollOut(c.id, text)`.
- Modify: `src/app/13c-dice-conditions-casting.js` (the tick label "Share my rolls with the DM and the live table"; `rollLog(c, e, o)` passes `o` to `Portal.rolled`)
- Modify: `src/app/03f-live-net.js` or `03h-live-player.js` (`liveRollOut(cid, text)`: when `LIVE.role === "player"` and the DM peer is open, `liveSend("dm", { t: "roll", cid, text })`)
- Modify: `src/app/03g-live-scene.js` (`liveOnRoll(uid, m)`: `liveRate`; `cid` a string of at most 64 characters with `Portal.ownerOf(cid) === uid`; a party token for that character on the current map, not hidden; `text` trimmed, control characters removed, cut to 80; then `LIVE_BUBBLES.push({ id: tokenId, text, at })`, sending `{ t: "bubble", id, text }` to every open peer whose last scene holds the token, redrawing the DM map, and `hostSend()` so the TV shows it; bubbles older than 4 s are dropped, with one more `hostSend()` when the last goes)
- Modify: `src/app/03h-live-player.js` (a `bubble` handler keeps at most 2 per token for 4 s and draws them as canvas text in a rounded box above the token; the 🎲 button `#liveDice` opens `#liveDicePanel`: die buttons d4–d100, count 1–10 and modifier −20…+20 with − and +, Normal/Adv/Dis for d20, and Roll; the roll uses `rollDice`, rolling twice for Adv/Dis, then `rollLog(myChar, { label: "Table: " + expr, total, d, mode }, { share: true })`; the hero is the selected `mine` token's character, with the button disabled when the player has none)
- Modify: `src/app/03-dungeon-map.js` (the DM map and `livePublicOverlay` draw `LIVE_BUBBLES` over tokens; hidden tokens never get one)
- Modify: `src/index.html`, `src/app.css`
- Test: `test/e2e/live-table2.cjs`; `npm run test:share` must stay green (update its tick-label text check if it reads the label)

**Interfaces:**
- Produces:
  - **Player → DM:** `{ t: "roll", cid, text }`.
  - **DM → player:** `{ t: "bubble", id, text }`.
  - `Portal.rolled(c, e, o)` with `o.share`.
  - `liveRollOut(cid, text)`, `liveOnRoll(uid, m)`, `LIVE_BUBBLES`.
- The activity feed line stays exactly what `shareRoll` writes now (`"🎲 " + text` on the server).

- [ ] **Step 1: Write failing checks** (the real-character set-up):
  - `"a shared roll from the sheet pops up over the roller's token"`: Pia ticks the share box and rolls a saving throw from her sheet. Within 3 s Rex receives `bubble` with Pia's token id and text containing the total. The DM's `LIVE_BUBBLES` has it. As the DM, `GET /api/campaigns/:cid/activity` has a "🎲" line for it.
  - `"a private roll stays private"`: with the tick off, a sheet roll gives Rex no `bubble` and adds no activity line.
  - `"the table's dice button rolls and shares"`: with the tick off, Pia's `#liveDice` → d20, +3, Roll. Her roll log (`c.rollLog[0].label`) starts "Table: 1d20+3", Rex gets a bubble, and the activity feed has the line.
  - `"advantage rolls two d20s"`: Adv selected. The logged `d` has two values and `total` equals the higher plus 3.
  - `"forged and oversized rolls are dropped"`: Pia sends `{ t: "roll", cid: <Rex's character id>, text: "nat 20" }`, then a roll for her own `cid` with 5,000 characters (dropped by the size cap), then one with 200 characters. Rex gets no bubble for the first two, and one cut to 80 for the third.
  - `"bubbles are text, not HTML"`: a roll text `<img src=x onerror=window.__x=1>` reaches Rex's canvas, `window.__x` is undefined, and no `<img>` is added under `#view-live`.
  - `"rolls are rate-limited"`: 10 `roll` messages from Pia in one `evaluate` give Rex at most 4 bubbles.
  - `"a hidden hero's roll makes no bubble"`: hide Pia's token. Her shared roll gives Rex no bubble.
  - `"the TV shows the bubble for a moment"`: right after Pia's table roll, a `hostFrameCanvas()` pixel above her token differs from the same pixel 5 s later.
  - `"the dice panel is big enough on a phone"`: `#liveDicePanel` buttons are at least 44 × 44.

- [ ] **Step 2: Run** `npm run test:live2`. Expected: these FAIL.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npm run test:live2 && npm run test:live && npm run test:share && npm run test:tv && npm test`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -m "Live table: dice rolls over the roller's token, and a dice button at the table"`

### Task 12: Notes, NEWS and finishing

**Files:**
- Modify: `docs/features/live-table.md`:
  - retitle it "(stages 1 and 2)";
  - new sections: "Who's connected and Remove", "Hidden tokens", "Dropped connections" (grace, overlay states, bounded rejoin), "Measuring", "Spell areas" (shapes, **the centre rule with the expected counts table**, snapping, limits, clearing), "Movement limit" (speed source, the turn count, Dash, Enforce speed, check order), "Status markers" (sources, the alias rule, who sets what, the sync delay), "Dice on the table";
  - update the Messages table (new types, `nope` `speed`), the Scene section (`marks`, `move`, `cid`, `areas`, `enforce`; hidden tokens never sent), API routes (`PUT …/live/block`, `removed` on `GET live`), Saved fields (`t.hidden`, `t.conds`), and the cost notes (no new polling; the rejoin's worst case).
- Modify: `CLAUDE.md`:
  - a code-file table row for `03i-live-marks.js`;
  - the `03g`/`03h` rows mention Remove, areas, markers and dice;
  - the `test:live2` line (port 8885);
  - "Saved data": `t.hidden`, `t.conds`;
  - the "live table sends each player a player-safe scene" rule adds hidden tokens never sent, markers as names only with the alias rule, and no account ids in relayed rulers.
- Move the design and this plan into `docs/superpowers/specs/` and `docs/superpowers/plans/` if they're not there yet.
- Modify: `src/app/18-news.js`, a top entry such as:
  `{ id:"2026-12-14-live-table-stage2", date:"2026-12-14", title:"Live table: measure, spell areas, markers and dice", go:"map", items:["Players can measure distances and place spell areas on the live table, and see conditions like Prone or Poisoned on the tokens. Shared dice rolls pop up over the roller's token, and there's a dice button at the table.", "The DM sees who is connected and can remove a player, can hide single tokens from players and the TV, and can make the table refuse moves past a hero's speed.", "If the connection drops for a moment, players see \"The DM left, waiting…\" and rejoin by themselves."] }`

- [ ] **Step 1: Write the notes and the NEWS entry.**
- [ ] **Step 2: Run** `npm test && npm run test:all`. Expected: everything passes. Name any check that passed only on its retry.
- [ ] **Step 3: Reviews:** `code-reviewer` (Sonnet) and `security-reviewer` side by side, each given only this stage's commits (Tasks 1–12), and told the tests have just passed. Security review is required: the stage touches `netlify/`, `src/portal.js`, rolls and other people's text, and what players receive. Both must say PASS. Fix each finding with a check that fails first, then re-run the tests and the reviewers on the fix commit only.
- [ ] **Step 4: Commit and push** with `git commit -m "Live table stage 2: notes and news"`, then push the live table's branch (its existing draft PR). Tell the owner:
  - the preview link;
  - what the reviewers found and what was fixed;
  - the three questions in the design's "Questions for the owner": a hidden hero hidden from its owner too, round or square spheres, and keeping the Dash button.

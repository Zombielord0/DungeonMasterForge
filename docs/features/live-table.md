# The Live table (stages 1 and 2)

Stage 1 shipped 2026-12-09, stage 2 on 2026-12-16. Designs: `docs/superpowers/specs/2026-12-08-live-table-design.md` (stage 1) and `docs/superpowers/specs/2026-12-14-live-table-stage2-design.md` (stage 2, with its plan in `docs/superpowers/plans/`). Checks: `npm run test:live` (port 8889, stage 1), `npm run test:live-qa` (port 8879) for the fixes from the 2026-12-14 QA pass, and `npm run test:live2` (port 8885, stage 2).

Signed-in players see the DM's map on their own phone or laptop and move their own heroes. During a live session, the DM can also grant a selected player permission to move a specific extra token, then revoke that grant. Grants end when the session ends. The DM's browser is the host. Each player connects straight to it over one WebRTC data channel (`table`, in order, reliable). The server only passes the first hello messages and says whether a table is open. Nothing is stored about play.

## The DM's side (Dungeon Map, Run mode)

- The **Live table** box (`#liveBox`, `liveUi`) shows when the DM has a linked Tracker campaign, or is already live.
- **▶ Go live** (`#liveGo`): needs a map open. It loads that map's fog (`hostLoad`), calls `liveHostStart` (POST `/live`, which makes a session id), then collects offers. It warns on a phone that the table stops if the screen sleeps.
- **Lock / Unlock player movement** (`#liveLock`, `LIVE.locked`): while locked, every move is refused with `locked`, and players see "movement locked".
- **Grant token movement** (`#livePerms`): choose a joined player and a token, then grant or revoke that pair. Players can move their own heroes automatically; extra grants apply only to that token and player for the current session. Fog visibility, floor, occupancy, wall and movement-lock checks still apply.
- **End** (`#liveEnd`, `liveHostStop`): drops every player and calls DELETE `/live?sid=…`.
- **Leaving without End** (QA-4, 2026-12-14): when the hosting tab closes, reloads or navigates away, its `pagehide` sends DELETE `/live?sid=<its session>` with `fetch(…, { keepalive: true })` (the sign-in is the cookie, so no header is needed). The server ignores an end for a session id that isn't current, so a tab that was taken over can't end the newer table. A reload therefore ends the table; the DM presses Go live again and players rejoin by themselves.
- **Heartbeat** (`liveBeat`, every 60 s while hosting): PUT `/live/beat` stamps `beat` on the session record. A table with no heartbeat for 3 minutes (`LIVE_BEAT_MS`) counts as off, for a crashed tab or a lost connection where `pagehide` never ran. If the heartbeat is refused (409), the tab checks `GET /live`: another tab's session means `liveTakenOver`, otherwise `liveHostClosed` stops hosting and tells the DM "The live table has closed". The DM's change-counter tick does the same when `GET /live` says off.
- **Second tab:** if another tab of the same DM goes live, this tab sees a different session id on its next change-counter tick and calls `liveTakenOver`. It stops quietly without ending the new table and shows "Hosting moved to another tab."

## Joining (by account)

Only signed-in campaign members join; the server uses the sign-in and the members table, never names or ids from a request.

1. `liveJoin` asks `GET /live` whether a table is on. It creates an offer (all candidates gathered, at most 3 s) and sends it with `PUT /live/offer`.
2. It then checks `GET /live/answer` **once a second for at most 30 s** (`LIVE_ANSWER_MS`), only during the join. Nothing polls during play.
3. The DM's page sees the new offer on its next change-counter tick (the offer rings the `live` topic) and `liveFetchOffers` makes an answer with `liveAnswer`, sent with `PUT /live/answer`.
4. The channel opens (15 s limit). `LIVE.auto` is then set, so if the DM goes away and comes back (or starts again), the player rejoins without a click (`liveOnPulse`).
5. A player who isn't on the table sees a "The DM is live" banner with **Join the table** (`liveBanner`), styled as the app's main button (`btn primary`) since 2026-12-14; it had looked greyed out. Sitting on the `#live` view joins by itself.

## API routes (`netlify/lib/api.mjs` `liveRoute`, `netlify/lib/live.mjs`)

One record per campaign in the `live` blob store: `{ sid, dm, at, beat, offers, answers, blocked }`. `blocked` (stage 2) holds the account ids the DM removed this session, at most 100 (`LIVE_MAX_BLOCKED`); a new session (POST) or a real DELETE empties it. Offers and answers older than 2 minutes are dropped (`livePrune`); a table older than 12 hours, or with no heartbeat for 3 minutes, counts as off (`liveIsOn`). An offer is at most 20,000 characters and must start `v=0` (`liveSdpOk`).

| Route | Who | What |
| --- | --- | --- |
| `GET /api/campaigns/:id/live` | members | `{ on, sid, removed }`; `removed` is true when the caller is on this session's block list |
| `POST /api/campaigns/:id/live` | DM | start: new `sid` (rings the `live` topic) |
| `DELETE /api/campaigns/:id/live` | DM | end (rings the topic). With `?sid=`, only if that is the current session: `{ ok, ended }` |
| `PUT .../live/beat` | DM | `{ sid }`: the hosting tab's heartbeat; 409 when that session is no longer on. Doesn't ring the topic |
| `PUT .../live/offer` | players | `{ sid, sdp }`; the name comes from the members table. A removed player gets 403 `{ error, removed: true }` |
| `GET .../live/offers` | DM | offers not yet answered |
| `PUT .../live/answer` | DM | `{ uid, sdp }` |
| `GET .../live/answer` | players | their own answer, or `null` (always `null` for a removed player); `closed: true` when the table is off, so a joining player stops waiting |
| `PUT .../live/block` | DM | `{ sid, uid, on }` (stage 2): `on: true` adds the player to the block list and deletes their waiting offer and answer; `on: false` lets them back in. 400 for a bad body or a full list, 409 for a stale `sid`. Doesn't ring the topic |
| `GET /api/live/ice` | signed in | ICE servers: Cloudflare TURN when both keys are set, else public STUN (`liveIce`) |

## Messages (JSON strings on the channel; `liveOn`, `liveSend`)

| Type | From | What |
| --- | --- | --- |
| `scene` | DM | the player-safe scene (below) |
| `map` | DM | a whole map picture is coming: `{ id, ppg, px, rev }`. Stage 5A: `px` is the pixels a square has in that picture, `rev` a short random name for it (its patches carry the same) |
| `patch` | DM | stage 5A: newly revealed squares for the picture the player holds: `{ map, rev, n, x, y, w, h, px }`, then the picture `patch:<rev>:<n>` (below) |
| `pic` + binary | both | a picture sent in 16 KB chunks: a `{ t:"pic", id, n, i, last, type }` header, then the bytes. The receiver rebuilds it and fires a `blob` event. Only webp, png and jpeg, 8 MB at most. The map's id is `map:<map id>`; a token's is its picture id |
| `move` | player | `{ map, id, x, y }` in squares; the DM's browser checks token ownership or an explicit session grant |
| `nope` | DM | a move was refused: `why` is `locked`, `map`, `notmine`, `blocked` or (stage 2) `speed`. A refused area gets `blocked` with `id: ""` |
| `ping` | both | a point on the map as fractions 0 to 1. The DM rate-limits to one per 400 ms and shows it on the DM's map and TV (`hostPing`) |
| `hello` | player | "send me the scene"; sent 2.5 s after connecting if nothing arrived |
| `pulse` | DM | the change counter (below) |
| `removed` | DM | stage 2: you were removed; don't rejoin |
| `ruler` | player | `{ map, x0, y0, x1, y1 }` in squares while a shared ruler is held, or `{ off: true }` on release. The player's page re-sends a held ruler every 2 s even when it doesn't move, and every copy expires 5 s after its last update, so a lost release can't leave a ruler stuck |
| `rulers` | DM | someone else's shared ruler: `{ key, by, x0, y0, x1, y1 }` or `{ key, off: true }`. `key` is a random 6-character id per person per session (`LIVE_RULER_KEYS`, "dm" included), never an account id. Never sent back to its sender |
| `area` | player | a new spell area: `{ map, shape, x, y, dir, size, width }` (below) |
| `areaDel` | player | `{ id }`: remove one of your own areas |
| `dash` | player | `{ id }`: Dash for a hero you can move, in a fight |
| `roll` | player | `{ cid, text }`: a shared roll, for a bubble over that character's token |
| `bubble` | DM | `{ id, text }`: a roll bubble over token `id` |
| `look` | DM | stage 5B: Bring everyone here, `{ map, x, y }` (a square). Sent only to players who can see that square; the player's view centres on it |
| `endTurn` | player | stage 5B: `{ k }`: "my hero's turn is over", with the value the scene gave for this turn (`turnKey`). Refused with `nope` `{ id: "", why: "blocked", what: "turn" }` unless it is that player's own hero's turn, the DM's switch is on and a fight is running |

`peer` and `leave` are built-in events for a channel opening or closing, and `unsteady`/`steady` for a shaky connection (stage 2); a sender can't pose as them or as `blob`.

**The DM's page checks every message from a player** (stage 2, `liveWire` in `03f-live-net.js`):
- a text message over 2,048 characters (`LIVE_IN_MAX`) is dropped unread;
- the DM's own types (`LIVE_DM_ONLY`: `scene`, `map`, `patch`, `nope`, `pulse`, `replaced`, `removed`, `bubble`, `rulers`, since stage 5B `look` and `dark`, and since stage 5C `marks`) and picture headers or chunks from players are dropped;
- handlers are looked up as the table's own keys only, so a type such as `constructor` or `__proto__` finds nothing (2026-12-16);
- rate limits, one bucket per player and type (`liveRate`, `LIVE_LIMITS`): `hello` 2 then 1 every 2 s, `move` 8 a second, `ping` 1 every 400 ms, `ruler` 15 a second, `area` 3 then 1 every 2 s, `areaDel` 5 then 2 a second, `roll` 3 then 1 a second, `dash` 2 then 1 a second, `endTurn` 1 every 1.5 s (stage 5B), `door` 2 then 1 a second and `draw` 6 then 1 every 700 ms (stage 5C), and 60 a second for all types together. A dropped `move` gets one `nope` `blocked` at most once a second;
- each handler checks its own fields (whole numbers on the map, known shapes, lengths), and text from players has control characters removed and is cut short before it's relayed (`liveCleanText`).


## The scene (`liveSceneFor`, `03g-live-scene.js`)

Each player is sent their own scene, again only when it changed (`liveRefresh` waits 50 ms; `LIVE_SENT` remembers what each player has):

- `map`: id, name, W, H, `ppg` (pixels per square, at most 4096 px on the long side);
- `fog`: the DM's fog, encoded (`fogEncode`);
- `tokens`: `id`, `name`, `kind`, `x`, `y`, `size`, `facing`, `pic` (a picture id), `state` ("Bloodied" or "Down", else blank), `mine` (true when the token is a hero owned by that player), and `canMove` (true for an owned hero or token the DM has granted to that player). Stage 2 adds:
  - `marks`: condition names, always there, maybe empty (see "Status markers");
  - `move: { speed, used, dash, fight }` on party tokens the player can move (see "Movement limit");
  - `cid`: the player's own character id, only on `mine` tokens;
- `locked`;
- `enforce` (stage 2): the DM refuses moves past a hero's speed;
- `areas` (stage 2): `[{ id, shape, x, y, dir, size, width, by, mine }]`, the spell areas players can see.

The player-safe picture is drawn from the map and covered squares are blacked out before encoding. `liveMapPicture` copies `mapVttPicture`'s canvas onto a fresh one first and blacks out the copy, because for a generated or drawn map that canvas is the shared cached base (`mapBase`), still scaled, which the DM's map, the TV and the Roll20 export reuse (QA-1 to QA-3, 2026-12-14). When fog or revealed doors change, the picture key changes. If the fog is missing or belongs to a different map, every square counts as hidden. Live scenes and player movement stay tied to the campaign linked when the DM went live.

**Never sent to players:** room key text, HP, AC, notes, **hidden tokens (`t.hidden`) except a hero's own, which goes only to its own player (owner, 2026-12-16)**, foes or NPCs on hidden squares, unfound secret doors, traps, the boss marker, a foe's real name behind an alias, any marker on an aliased token other than the plainly visible ones, any marker detail beyond a condition's name, or a player's account id inside relayed rulers. Names are drawn as canvas text only, never put into HTML.

## Picture tokens and aliases

- Pictures: a hero's `c.portrait` (a sheet upload; the account's synced copy through `ruRosterPortraitURL` when loaded), an NPC's picture, a monster's `m.pic` (My monsters), **else the monster's Compendium picture** (2026-12-18, `tokMonsterArt` → `monsterArtFor` in `13g1`: the account's copy when signed in, else this browser's; which monster: the fight foe's `statRef`, else a My monsters entry by name, else the campaign rules' monster by name; kept in `TOK_MONART`, cleared by `tokArtChanged()` when a monster's picture is changed). A hero token with no linked sheet uses the one roster character with its name. Compendium pictures may be up to 190 KB (`compendiumArtValid`); the others pass `picOk`. Each is shrunk to at most 256 px and kept only as a `data:image/(webp|png|jpeg);base64,` URL. `tokPic` picks the picture, `livePicId` gives it a short hash id, and `liveSyncPeer` sends each picture once per player.
- Tokens also have `t.facing` (turns toward the last move) and `t.alias`.
- **✎** beside a token in the Run list sets the name players see (`t.alias`). A blank alias shows "???". **↺ Real name** removes the alias. An aliased token has no picture on the table, since the picture would give it away, and goes to players as kind `unknown`, drawn grey (`TOKEN_COLORS.unknown`), since red for foes or blue for NPCs would give it away too (2026-12-14). The DM still sees its real kind.

## The player's view (`#live`, `03h-live-player.js`)

- The map fills the screen, with the DM's fog as black. Phones: one finger drags a token you can move or pans the map, two fingers pinch, hold a token to see its name, and token touch targets are at least 22 px, except that this minimum never takes more than 45% of the way to another token's centre (`liveTokR`), so tokens side by side stay apart, each with its own edge, when the whole map is fitted on a phone (2026-12-14). Laptops: drag, mouse wheel zoom, hover for names.
- **Zoom buttons (2026-12-22).** `#liveZoom`, a short row in the bottom right corner of the map's box (on a phone held upright a whole map leaves an empty band there, so the row covers none of it): **−**, a readout (`#liveZoomVal`, `aria-live="polite"`), **+** and **Fit**, each 44 px, clear of the table tools on a 360 px wide phone. `liveZoomStep(dir)` steps about the middle of the view through 100, 125, 150, 200, 300, 400, 600 and 800% of the whole-map fit (`ZOOM_STOPS`, the same list as the DM's map; the top is `liveClamp`'s). `−` stops at 100% as on the DM's map (2026-12-23); a pinch or the wheel still goes down to 60%, where the readout says so, `−` stays off and `+` comes back to 100%, `liveZoomFit()` is the view a map opens with, and `liveZoomUi()` (called by `liveDraw` and `liveOverlay`) writes the readout (100% is the whole map), switches the buttons off at the ends and hides the row with no scene or while the cover is up. Pinch and the wheel are unchanged. **Purely local:** no message is sent and no scene changes; Bring everyone here still keeps the player's zoom. Checks: the "zoom:" lines in `test:live5b`.
- Buttons: **Move**, **Ping**, **Names**, Leave ("← Back", which only goes back; it doesn't disconnect). Stage 2 adds **Measure**, **Area**, **Status**, **Dash** (in a fight) and **🎲** (see below). With Names on, each name goes below its token, else above, else a line further out, so names of tokens side by side don't overlap; a name with no free place is left out, and hover (or tap and hold) still shows it (2026-12-14). Dragging shows the distance in feet (5 ft a square, diagonals count 5 ft).
- Your own heroes have a gold ring; extra tokens the DM lets you move have a blue ring. Moves are checked on the DM's browser (`liveOnMove`): only owned or granted tokens, this map, not locked, onto an empty floor square the DM has revealed, with no wall in the way. Every kind of "no" gets the same answer (`blocked`), so a player can't probe for hidden squares or walls.
- A "paused" cover shows while not connected (`liveOverlay`) with a Retry button. Once the page has seen the table on and the server then says off (`LIVE.sawOn`, `LIVE.why = "off"` since stage 2), it reads "The DM's table has closed. You'll rejoin when the DM goes live again." A join attempt on a closed table stops at once (the first `GET /live`, or `closed` on the answer check) instead of waiting 30 s.

## Who's connected and Remove (stage 2)

- The live box lists every player who joined this session (`#livePlayers`, `livePlayersUi`, from `LIVE_PLAYER_NAMES` and `LIVE_REMOVED`), each with a state: "connected", "reconnecting…" (inside the 8 s grace, below), "left" or "removed". Names are escaped.
- **Remove** (`data-live-remove`, 44 px on touch, `liveRemove`) asks "Remove Pia from the table?", then:
  1. `PUT /live/block { on: true }` first, so a quick rejoin can't slip in. If that fails, the DM is told and nothing else happens;
  2. sends `removed`, marks the peer "removing" (nothing more is sent to it, and its messages are ignored), waits about 1.15 s so the message arrives, then drops it;
  3. `liveForget(uid)` takes away the player's grants, rulers and areas.
- `LIVE_REMOVED` is a Map (account id → name), so the removed row keeps its name. **Let back in** (`data-live-unblock`, `liveUnblock`) undoes it within the session. A new Go live clears the list.
- The removed player sees "The DM removed you from this table." with no Retry; their banner and auto-join stay quiet while `GET /live` says `removed`. After the DM's next Go live they can join again.
- **Toasts:** "Pia left the table" when a drop lasts past the grace period, and "Pia is back at the table" when she returns. None during the DM's own End, none for removed players, and none for a blip that recovers or for a player's reconnect that replaces their own old connection.

## Hidden tokens (stage 2)

- Each Run-mode token chip has a 👁 / 🚫 button (`data-tokhide`, "Hidden from players") that sets or deletes `t.hidden`, then `tokChanged()`.
- A hidden token is **never sent to any other player**, whatever the fog. **A hidden hero is still sent to its own player** (owner, 2026-12-16; stage 2 first hid it from them too), so they keep seeing and moving it. The TV and the Player Display never show it. It gets no markers, bubbles or ruler start for anyone else.
- The TV and the Player Display use `tokenPublic()`, so they don't draw it either. The DM's own views draw it faded with a dashed ring.
- A hidden token **doesn't block players' moves**, so it can't be found by trying squares. Two tokens can then share a square until the DM sorts it out.
- A grant on a hidden token stays, and works again once it's revealed.

## Dropped connections (stage 2)

- **Grace period** (`livePeerState`, `LIVE_GRACE_MS` = 8 s), on both sides: when a connection goes `disconnected`, the peer is marked unsteady and dropped only if it hasn't recovered after 8 s. `failed`, `closed` or a closed data channel drop it at once. While unsteady, the DM's row says "reconnecting…" and the player's top bar says "reconnecting…" (`#liveConn`); nothing else changes.
- **The player's cover** (`liveOverlay`) follows one state, `LIVE.why`:

  | `LIVE.why` | Text | Retry |
  | --- | --- | --- |
  | `joining` | "Joining the table…" | no |
  | `dropped` (an unplanned drop) | "The DM left, waiting…" (pulsing dots) | yes |
  | `off` (the DM pressed End, the tab closed, or the heartbeat ran out) | "The DM's table has closed. You'll rejoin when the DM goes live again." | yes |
  | `removed` | "The DM removed you from this table." | no |
  | `replaced` | "The table is open on your other screen." | no |
  | none | stage 1's "paused" or "isn't live yet" | yes |

  `LIVE.closed` from the QA pass is gone: use `LIVE.why === "off"`.
- **Bounded rejoin** (`liveRejoin`, `LIVE_REJOIN_MS`): after an unplanned drop, with `LIVE.auto` on, the player tries `liveJoin` 2, 6, 20 and 60 s after the drop, one try at a time. Each try starts with one `GET /live` and stops the schedule when the table is off or the player was removed. After the last try the page waits for the change counter (stage 1's `liveOnPulse`). A planned drop starts no rejoin: the player's own leave, a join replacing its own old connection, `replaced` or `removed`. `LIVE.quiet` silences toasts on those.
- A player reconnecting from another screen replaces the old connection quietly (`swap`), with no left or back toasts. The old screen shows `replaced` and doesn't rejoin by itself.

## Measuring (stage 2)

- Feet are counted from square centres: 5 × max(|dx|, |dy|) (`liveFeetSq`), the same rule as moves, so a diagonal square is 5 ft.
- **Players:** **Measure** (`#liveMeasure`) on the bar, then press on a token or square and drag. A dashed line with a label such as "25 ft" shows while held and goes on release. It may end anywhere, fogged squares included, since it shows only a number.
- **Share** (`#liveRulerShare`, off by default, for this session only) sends the ruler while held, at most 10 a second, and `off` on release. The DM's page checks the map and that every end is a whole square on the map, then relays it to the others as `rulers` with the sender's name (`liveRulerLabel`: "25 ft · Pia") and a random key. A held ruler is re-sent every 2 s, and every copy disappears 5 s after its last update.
- **The DM:** 📏 Measure (`#liveDmMeasure`) makes a drag on the DM's map measure instead of moving tokens or painting fog, with its own Share switch (`#liveDmRulerShare`). A shared DM ruler goes to players only if both ends are on revealed squares.
- A player who leaves or is removed takes their ruler away (`liveRulerGone`). Rulers clear on Go live and End (`liveRulersReset`); on a map change players drop theirs at once and the DM's expire. The TV doesn't draw rulers.

## Spell areas (stage 2)

**Shapes** (in squares; `x`, `y` is the point of origin; `dir` in radians, 0 = east, π/2 = south):
- **Sphere** (also a cylinder from above, and Circle): radius `size`, a true circle. Origin on a grid corner.
- **Cube:** side `size`, with its corner on the origin, growing into the quarter `dir` points at. Origin on a grid corner.
- **Cone:** length `size`; its width at any distance equals that distance (half-angle atan ½ ≈ 26.57°). Origin on a grid corner or the middle of a square's edge, never a square's centre (`liveAreaSnap`).
- **Line:** length `size`, width `width` (5 to 30 ft, lines only). Origin as for cones.

**The centre rule** (`liveAreaCells(a, W, H)`, `03i-live-marks.js`, the same on every browser):
- a square is inside when its centre is inside the shape, edges included (with a 1e-9 allowance);
- the origin itself isn't inside a cone or line (a centre must be ahead of it);
- a centre exactly on a line's side edge counts only on the line's left, seen along `dir`, so a 5 ft line along a grid line is one square wide;
- walls don't stop areas yet (stage 3 can clip them);
- areas are true shapes while the ruler counts 5 ft a diagonal square, so a diagonal 30 ft line covers fewer squares than a diagonal 30 ft ruler reaches.

| Area | Squares |
| --- | --- |
| Sphere 20 ft at a corner | 52 |
| Sphere 10 ft at a corner | 12 |
| Cube 15 ft | 9 |
| Cone 15 ft east from a corner | 4 |
| Cone 15 ft east from an edge middle | 5 |
| Cone 15 ft south-east from a corner | 6 |
| Line 60 ft east from a corner | 12 |
| Line 60 ft × 10 ft | 24 |
| Line 30 ft south-east from a corner | 4 |

**Placing:**
- Players: **Area** (`#liveArea`) opens a panel (`#liveAreaPanel`): four shapes, the size in 5 ft steps with − and +, a width for lines, and "Your areas" with ✕. Press to set the origin (snapped), drag to aim (cones and lines turn, a cube picks its quarter, a sphere ignores the drag), release to place.
- The DM's page checks every `area` (`liveAreaOk`, `liveAreaClean`): a known shape; `x`, `y` multiples of 0.5 on the map, whole numbers for spheres and cubes; a finite `dir` for every shape (spheres too); `size` a multiple of 5, 5–120 ft (line 5–300); `width` only on lines; the map id; and at least one square touching the origin revealed. Otherwise `nope` `blocked` with `id: ""`, so areas can't probe the fog.
- Stored on the DM's page in `LIVE_AREAS` with `id`, `by` (the player's name), `owner`, `stamp` and `pin`. Players see them through `liveAreaShown` (a whitelist) with `mine` on their own. Areas carry no token information.
- The DM: ◎ Area (`#liveDmArea`, same panel) on the DM's map. A DM area whose origin touches no revealed square stays on the DM's screen until one is revealed.

**Limits:** 3 per player (a fourth replaces that player's oldest) and 30 on the table (the oldest unpinned goes).

**Removing and clearing:**
- `areaDel` removes the sender's own areas only. The DM removes any from "Areas on the table" (`#liveAreaList`, ✕).
- An area placed during the active fight records its turn (`liveTurnNow()`: `encounter id:round:turn`). **Unpinned fight areas clear when the turn changes, and also when the fight ends**, ✔ Complete combat included (2026-12-16): `liveSweepAreas` runs on every scene build, and every encounter change calls `liveRefresh()` through `rerenderEnc`, the fight bar's Next turn and Complete combat. The DM's 📌 (`data-live-area-pin`) keeps one for lasting spells. Players can't pin.
- Areas placed outside a fight stay until removed. A map change, Go live or End clears them all, and a player who leaves for good or is removed takes theirs away (`liveAreasGone`).
- The TV and the Player Display draw the areas players can see, as shaded squares and an outline in one colour, with no names (`livePublicOverlay`).

## Movement limit (stage 2)

- **Speed** (`liveSpeedOf(pc)`): the walking speed on the sheet. A typed speed (`pc.speedManual`) wins when it's a real number; a blank one falls back to `pcSpeed(pc).speed` (2026-12-16; it used to count as 0 ft). `pcSpeed` already applies speed-0 conditions and exhaustion. Flying, swimming and climbing aren't used yet.
- Party tokens use their party entry's character (`livePartyOf`, `partyPCById`), so a granted hero uses its own character's speed, not the mover's. Monsters, NPCs and heroes whose character isn't loaded have no limit.
- **The fight** (`liveTableFight()`, not the fight bar's `liveFight`): the linked campaign's encounter on the TV if it's Active, otherwise its most recently started Active encounter.
- **The turn count** (`LIVE_MOVED`, `liveAllowance`): in a fight, for a hero in the turn order, every accepted player move adds its feet under the stamp `liveTurnStamp` (encounter id and the round of that hero's latest turn start). It's worked out from the round and whose turn it is, so it resets exactly when the hero's turn begins. Moves out of turn count toward the hero's latest turn. Outside a fight, each move is judged on its own. The DM's own drags never count.
- **Dash** (`#liveDash`, in a fight, `liveOnDash`): at most twice a turn, each adding the speed once more. The DM gets a toast, "Pia dashes (Ilsa)". It goes to the player's own hero first; a granted hero gets it only when the player has none in the fight.
- **The warning** (always): the drag label reads "15 ft", or in a fight "15 ft · 25 / 30 ft this turn". Past the allowance the line and label turn red: "35 ft · over your 30 ft speed" (in a fight "… this turn", naming the turn's full allowance after a Dash). The move still goes through.
- **Enforce speed** (`#liveEnforce`, `LIVE.enforce`, off by default, reset on each Go live): the DM's page refuses a move past the allowance with `nope` `speed` ("That's farther than your speed."), and the scene's `enforce` tells players.
- **Order of checks** in `liveOnMove`: map, lock, ownership, a whole square on the map, **speed**, then fog, floor, other (unhidden) tokens and walls, all `blocked`. The speed answer uses only the token's square, the target and the speed, so it reveals nothing hidden.

## Status markers (stage 2)

- A marker is a condition name: the 14 conditions in `CONDS`, plus "Concentrating" and "Exhaustion n". Never a source, DC, rounds, save, spell name or note.
- **Where they come from** (`tokMarks`, `tokMarkNames` in `03i-live-marks.js`, on the DM's page):

  | Token | Source |
  | --- | --- |
  | a hero (party token with a character) | the sheet (`pc.conds`, `pc.exh`, `pc.conc`), plus the active fight's `e.pcConds` for that hero |
  | a foe linked to an encounter (`t.foeId`, `t.encounterId`) | that foe's `m.conds`, and `m.conc` as Concentrating |
  | any other token | `t.conds` on the token |

- Scene tokens carry at most 8 names of at most 24 characters, whitelisted against `LIVE_MARK_CODES`. **An aliased token shows only Prone, Grappled, Restrained, Unconscious and Petrified** (`LIVE_ALIAS_MARKS`): anything else could hint at what it is. Hidden tokens aren't sent at all. Bloodied and Down are unchanged.
- Drawn as small round badges with a short code (Pr, Po, Co…) along the top of the token, at most 3 plus "+n"; hover or hold shows the full names under the name label. The DM's map shows them too; the TV doesn't (its turn-order strip already lists conditions).
- **The DM sets them** with ◉ on a token chip (`data-tokmarks`, `liveCondChooser`): 14 toggles, 44 px. `liveCondSet` writes to the source: a hero's sheet through `pcCondToggle` (removing one also removes the fight's matching `e.pcConds`), a linked foe's fight conditions, or the token's `t.conds`. Concentrating and Exhaustion are changed only on the sheet or in the fight window.
- **Players set them on their own heroes** with **Status** (`#liveStatusBtn`, `#liveStatusPanel`, `liveStatusToggle`). The toggle writes the player's own sheet on their own page (found by the token's `cid`) and saves it the usual way. The new state comes from the sheet (`condOn`), not from the badges shown (2026-12-16), and the badge changes at once (`LIVEV.markHint`, display only, until the next scene). Nothing about it goes over the channel, so the server's ownership check on character saves stays the only gate.
- **Sync delay:** others see a player's change after the normal character sync: the DM's page reloads the party while hosting (`PULSE_LOAD.chars`) and `loadParty` calls `liveRefresh()`. That takes a few seconds. The DM's own sheet changes, fight-window changes and chooser toggles go out at once (`pcPersist` calls `liveRefresh()` since 2026-12-16).
- `pcCondToggle(c, k, on, cause, { items })` is shared by the sheet, the table and the DM's chooser. The sheet passes `{ items: false }`, keeping its old behaviour of not checking item immunities; the table's paths check them. Gestalt sheets (`liveCondWrite`) just set `conds`.

## Dice on the table (stage 2)

- A roll shared from a sheet (`shareRoll` in `src/portal.js`) also goes to the table as `{ t: "roll", cid, text }` (`liveRollOut`), but only once the activity post has succeeded (2026-12-16), so a refused roll makes no bubble.
- The DM's page (`liveOnRoll`) checks the rate limit, that `cid` is the sender's own character (`Portal.ownerOf`), and that it has an unhidden party token on the current map; it cleans the text and cuts it to 80 characters. Then it sends `bubble` to every player whose scene holds the token, shows it on the DM's map, and adds it to the TV for 4 s (`LIVE_BUBBLES`).
- Bubbles are canvas text in a rounded box above the token, at most 2 a token, gone after 4 s.
- **Only shared rolls bubble.** The roll dock's tick reads "Share my rolls with the DM and the live table". Every shared roll-log entry bubbles, casts and damage included. The DM's own rolls don't.
- **🎲** (`#liveDice`, `#liveDicePanel`) on the player's bar: d4 to d100, a count of 1 to 10, a modifier of −20 to +20 with − and +, Normal / Advantage / Disadvantage for d20, and Roll (`#liveDiceRoll`). It logs on the player's selected hero as "Table: 1d20+3" and **always shares**, tick or not. The button is off when the player has no visible hero.

## Known limits (stage 2)

Small things a DM or player might notice, left as they are for now:
- A hidden foe still appears in the TV's and phones' turn order, which comes from the encounter, not the tokens.
- **"← Back" on the player's view only goes back**; it doesn't leave the table, and a later change-counter tick can rejoin.
- After End, a player may see "The DM left, waiting…" for up to 2 s before "The DM's table has closed".
- A Leave pressed while a join is just starting can still connect that one time.
- **Areas:** the DM can't remove an area with a long press on the map (use ✕ in "Areas on the table"). Areas may reach over fogged squares, shading black. A sphere's or cube's `dir` is stored but unused.
- **The DM's ruler** from an old map stays on the DM's screen until it expires (5 s). A player who navigates away while holding a shared ruler leaves it to expire.
- **Dash** is accepted out of turn (still at most twice a turn), and goes to the player's own hero when they can move several.
- **Markers:** a player's change can blink off for a moment if an unrelated scene arrives before the sync lands. Gestalt sheets skip species and item protection and the concentration end. A foe token matched only by name uses `t.conds`, not the fight.
- **Dice:** bubbles vanish after 4 s rather than fading. Casts and damage rolls that are shared bubble too.

## Riding the DM's change counter

Pages normally check the change counter every few seconds (`docs/features/accounts.md`, "Live updates"). While a player is connected, `Portal.liveRelay` is true and the DM's browser passes on each counter it reads (`liveOnDmPulse`, `pulse` messages; `Portal.pulseFromLive` checks the shape), so the player's page doesn't ask. **Fallback:** if no counter arrives for 15 s (`PULSE_RELAY_MS`), the player asks for itself again, and as soon as the channel closes it asks straight away. A hosting DM counts as active, so a hidden-tab idle rule doesn't stop it.

## Cost during play

The design aims for near-zero Netlify credit use during play: nothing polls once players are connected, and players ride the DM's change counter. The one standing cost is the hosting tab's heartbeat (2026-12-14): one small `PUT /live/beat` a minute from one tab (one function call, one blob read and one write), for as long as the DM is live. It doesn't ring the change counter, so it wakes nobody else. **Stage 2 adds no polling.** Rulers, areas, markers, Dash and dice all travel over the data channel. The only new server calls are the DM's Remove and Let back in (one `PUT /live/block` each) and the bounded rejoin after a drop. A rejoin's worst case per drop is 4 `GET /live`, 4 offers, and each offer's answer checks (at most 30 per try, as in stage 1); usually the first try connects within a few seconds. Players' own condition changes reach the DM through the normal character sync.

A session record with no `beat` (started by a tab still running older code) counts from its start time `at`, so right after a deploy such a table goes off 3 minutes after it began; pressing Go live again fixes it.

## The TV

**In stage 1 the TV stays the picture TV.** The party's combined sight is the DM's fog, which the TV already shows. The TV gets picture tokens and players' moves through `tokChanged()` and `hostSend()`. It becomes a live viewer in stage 3, when combined sight differs from the fog.

**Stage 2:** the TV picture and the Player Display draw from `tokenPublic()` (`tokenView()` without hidden tokens or markers), so hidden tokens never show there. They draw the spell areas players can see and roll bubbles for 4 s (`livePublicOverlay`), but not rulers (re-encoding a frame for every ruler move is too much) and not token markers (the TV's turn-order strip already lists conditions in a fight).

## Saved fields

`c.portrait` (characters; in the `pcLevelTo` copy list), `m.pic` (My monsters), `t.facing` and `t.alias` (tokens). Stage 2: `t.hidden` (boolean) and `t.conds` (condition keys, for tokens with no sheet or fight), saved where tokens already are (`dmforge.fog.v1`, map entries, backups, the DM's account). No new localStorage keys. Everything else in stage 2 (areas, rulers, turn counts, the removed list on the page, Enforce speed) lasts one live session only; the server keeps only `blocked`.

## Setting up the relay (Cloudflare TURN)

Most players connect through the free public STUN server and need nothing. Some networks (phone data, strict routers) block that, and need a relay. This is the owner's one-time setup:

1. In the Cloudflare dashboard, open **Realtime → TURN** and create a TURN key.
2. Copy its **Key ID** and its **API token**.
3. In Netlify, open **Site configuration → Environment variables** and add `FORGE_TURN_KEY_ID` (the Key ID) and `FORGE_TURN_API_TOKEN` (the API token).
4. In Cloudflare, set a spending cap or an alert, since relayed data is billed.
5. Redeploy the site so the new variables are picked up.

Without these, players on most home networks still connect through public STUN, but some won't. If Cloudflare can't be reached, the route quietly falls back to STUN.


## Dynamic lighting (stage 3, 2026-12-16)

Design: `docs/superpowers/specs/2026-12-16-live-table-stage3-design.md`. Check: `npm run test:live3` (port 8884). Code: `03j-live-sight.js` (pure rules), `03k-live-light.js` (the DM's side), plus `liveSceneFor` (03g) and `liveDraw` (03h).

- **Off by default.** The DM turns it on in the Live table's Lighting box (💡). It needs walls: generated and drawn maps have them; picture maps only when walls were traced in the map editor. Without walls the box says plainly that **lighting only works if the DM maps out the walls themself**, and stays off (the DM's fog still works).
- **Both apply.** A player may see a square only if the DM's fog is open there and their heroes see it, or saw it before.
- **Sight** (`liveSightLevels`, and `liveSightMask` for the yes or no): a straight line from the hero's middle to a square's middle that crosses no wall. Wall squares show beside a seen floor square. Dark squares need light or darkvision (read from the character's traits by `liveDarkvisionFt`; the DM can override per token with `t.dv`). Your own square is always seen.
- **Bright and dim (2026-12-23).** `liveSightLevels` gives each seen square 2 (bright light) or 1 (dim): dim light, and darkness inside the viewer's darkvision, are dim; a wall square takes the best of the seen floor beside it; the viewer's own square is at least dim. Dim light inside darkvision stays dim (5e would call it bright; not done). Who sees what did not change: `liveSightMask` is the same levels as a yes or no.
- **Light:** map light Bright/Dim/Dark (`HOST.light.ambient`); lights placed on the map (`HOST.light.lights`, the 🔥 Place torch tool `#liveDmLight`, called Place light until 2026-12-22; each shows as a small flame on the DM's overlay while Lighting is on, `liveFlameDraw` from `liveLightDraw`, smaller and in the square's corner when a token stands there, the same flame for every kind because a saved light is only its square and reach; the overlay is never sent or exported, and a scene still carries no light positions: the "torch:" lines in `test:live3`) and carried by tokens (`t.light = {b,d}`, set per token in the Lighting box). List: Candle 5/5, Torch 20/20, Light spell 20/20, Lantern 30/30, Daylight 60/60, or a custom radius (`LIVE_LIGHTS`). On Map light Bright every square is bright and lights are skipped (the box says "Torches only show when Map light is Dim or Dark.", `#liveLightBrightHint`); on Dim everything is dim except where a light makes it bright.
- **Changing a placed torch (2026-12-23).** With Place torch on, a click on a placed torch selects it (`LIVE_LSEL`, `liveLightSel`, `liveLightSelect`; a ring on the DM's overlay); until then a click removed it. The kind menu and the Custom numbers then show that torch's reach and change it at once (`liveLightPick`, `liveLightPicked`; cleaned by `liveLightCleanFt`, 0 and 0 ignored). The menu applies at once. A typed number waits for a 400 ms pause (`liveLightTyped`, `LIVE_LTYPE`), or applies at once on Enter or on leaving the field (`liveLightTypeFlush`): "200" on the way to "20" must never light the map, because what a light shows goes into the seen-before memory. A waiting number belongs to the torch selected while it was typed: selecting another torch applies it to the first one before the switch, and Remove drops it (`liveLightTypeDrop`; the button drops it on `pointerdown`, before the field's blur would apply it; a number the DM tabbed away from was applied when the field was left). Selecting a torch fills the menu and both number fields from it whatever has the focus (`liveLightShow`), since the press comes before the focus moves; only a refresh of the same torch leaves a focused field alone. Remove torch (`#liveLightRemove`) or Delete / Backspace with the focus in the map area takes it off (`liveLightRemoveSel`). A click on an empty square places the menu's kind and selects it (still 60 a map); a click off the squares, turning the tool off or another map deselects. The selection is this page's only: not saved, not in the resume snapshot, never sent. A finger uses the tool's deferred tap.
- **Doors** start closed and block sight (`liveLightWalls`); the DM opens them with the 🚪 Doors tool or Open all / Close all (`HOST.light.open`). Doors don't block movement.
- **What a player is sent** (`liveLightFor`): `fog` becomes the squares the DM has revealed that this player has ever seen (so the baked picture only grows), `lit` the squares seen now, `dim` (2026-12-23) which of the `lit` squares are in dim light, `seen` whether the rest stay drawn grey. `dim` is the same run-length text as `fog` and `lit` (0 and 1 only), left out when nothing is dim, and only ever holds squares that are in `lit` (`liveLitDim`), so there is no value for a square the player doesn't see now or the DM's fog covers. No light positions, reaches, kinds, walls or levels are sent. The player's page keeps `dim` only as a string within the 400,000 character cap and beside a `lit`, and shades only squares its own `fog` and `lit` both hold (`liveDimMask`); anything else draws the picture without dim light. The shade is `LIVE_DIM_SHADE` (`rgba(5,6,12,.36)`), under the tokens; remembered squares stay at `.62`. Each shade is one path filled once, so the rows' small overlap isn't painted twice. Token visibility, doors, patches and the player-safe picture don't read `dim`. Foes, NPCs and objects are sent only when a square they stand on is lit; party tokens always. Each player's picture is their own (`LIVE_FOGS`, `livePicKey(d, fog)`, up to 12 cached).
- **Seen-before** is kept per player (`HOST.seen[uid]`), saved with the map's fog (`v`), with "Forget seen areas".
- **View as** (DM): pick a hero; the DM's map covers what that hero doesn't see. **TV** (`liveTvFog`): with lighting on, the TV's fog is the party's combined sight, and `liveTvDimPaint` (called from `hostFrameCanvas`) draws the same dim shade over the squares the party sees only in dim light and, whenever lighting is active (with "Keep areas players have seen" ticked or not), a darker one (`LIVE_TV_SEEN_SHADE`, `rgba(5,6,12,.5)`) over the squares the party saw before and doesn't see now, so on the TV a square never gets brighter when the party leaves it (bright, dim, remembered, unseen). With lighting off nothing is drawn and the picture is exactly as before; its size never changes. View as shades that hero's dim squares on the DM's overlay.
- **Saved:** in the fog store entry: `l` = settings, `v` = seen masks. No new key.
- **Limits:** lighting is worked out for one wall layout at a time, so a map edited while live may take a second to catch up (1.5 s cache); light colour isn't drawn (bright and dim are, since 2026-12-23); with "Keep areas players have seen" off the TV still draws the squares the party has left, with the remembered shade, while players' pages draw them black (`liveLightTv` keeps them whatever the switch says; the switch only goes to players as `seen`); very thin diagonal gaps count as closed; a foe's own light lights the room but its token stays hidden unless seen.

## Fights on the table (stage 4, 2026-12-17)

- **Turn order** (`03l-live-fight.js`, `liveFightFor`): while a Tracker fight is Active (the TV's fight, else the newest Active one), each player's scene carries `fight: { round, rows }` built from the same rows as the TV (`tvInitRows`, now with `key` and `ally`). Heroes show name and condition names. A foe or ally shows its token's name (its alias when it has one) and Bloodied or Down only while a token of it is in *that player's* scene (so lighting, fog and hidden tokens apply); otherwise the row is left out of that player's turn order (owner, 2026-12-17; it used to be "Unseen creature"). If it's an unseen foe's turn, no row is highlighted. Never sent: foe HP, AC, notes, real names behind an alias, conditions of foes. A hidden hero's row goes only to its own player.
- **Whose turn:** the current creature's token carries `turn: true` and gets a gold dashed ring on the player's table; the current row is highlighted in the strip (`#liveTurns`, text only).
- **Handouts:** when the DM shows a handout (`HOST.show === "handout"`), the scene carries `handout: { id, w, h }` and the picture follows as a blob `handout:<id>` (scaled to at most 2000 px, encoded once, `liveHandoutBlob`). Players get a pop-up over the table (`#liveHandout`) with Close; it stays closed until a new handout. Back to map removes it.
- **Player side checks:** `liveFightClean` and `liveHandoutClean` (names at most 60 characters, at most 40 rows, 6 conditions of 24 characters, handout id at most 24 characters and sizes 1 to 4000).
- Check: `npm run test:live4`.

## Stage 5A: staying connected (2026-12-21)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md` (Stage A). Plan: `docs/superpowers/plans/2026-12-21-live-table-stage5a.md`. Check: `npm run test:live5a` (port 8878).

### The screen stays awake (`liveWakeSync`, `03f-live-net.js`)

- While this tab hosts and is visible it holds a screen wake lock (`navigator.wakeLock.request("screen")`, kept in `LIVE_WAKE`).
- The browser drops the lock when the tab is hidden, so `visibilitychange` asks again when the tab shows.
- `liveHostStop` (End), `liveHostClosed` and `liveTakenOver` release it. A refusal is silent: the table still works.
- Browsers without wake locks (`liveWakeCan()` false) do nothing here, and Go live keeps its phone warning for them only.

### Resume after a reload (`liveResume…`, `03g-live-scene.js`)

A reload still ends the table on the server (the connections die with the page; the `pagehide` goodbye is what tells players the DM left). The same tab can go live again by itself:

- **The snapshot:** `sessionStorage["dmforge.liveResume.v1.<user id>"]` = `{ v: 1, camp, tracker, map, gen, at, locked, enforce, blackout, endTurn, grants, areas, removed }` (`endTurn` since stage 5B).
  - `map` is the live map's id (`liveMapId`); `gen` is a generated map's own settings, so one that was never saved can be opened again.
  - `grants` are `{ tok, uid, name }`; `areas` are the DM's areas and pinned ones (a player's pinned area keeps its owner). A player's unpinned areas are not kept.
  - Blackout is kept as well, so a paused table doesn't show the map for a moment after a reload.
  - `removed` are the removed players, `{ uid, name }`, at most 100 (owner, 2026-12-21: **a removed player stays removed after the DM's reload**).
    - The server's list belongs to one session and a resume starts a new one, so `liveResumeApply` puts them back in `LIVE_REMOVED` and `liveHostStart` runs `liveBlockSync` (`PUT /live/block { sid, uid, on: true }` for each) **before it reads the first offers**.
    - A second guard on the DM's page: `liveFetchOffers` and `liveAnswer` never answer an offer from a uid in `LIVE_REMOVED`, whatever the server's list says.
    - A block request that fails leaves the player in `LIVE_REMOVED` (the guard still refuses them) and is sent again on each heartbeat (`LIVE_BLOCK_OK` holds the ones the current session knows).
    - Let back in works as before (`liveUnblock`), and the snapshot is rewritten without them.
    - Read back as untrusted: ids are strings of at most 64 characters (the server's limit for `/live/block`), names go through `liveCleanText`.
- **Written** (`liveResumeSave`) at the end of each round of sending (`liveRun`; every setting change ends in `liveRefresh`), when an area is pinned, on the heartbeat, and in `pagehide`, so `at` is the time of the reload.
- **Removed** (`liveResumeClear`) by `liveHostStop` (the DM's End, or a campaign switch), `liveHostClosed` ("The live table has closed"), `liveTakenOver`, and signing out (`liveSignOut`, called by `signOut` and `dropSession` in `portal.js`, which also ends a hosted table). A DM who pressed End never resumes.
- **At start-up** (`liveResumeBoot`), only when the tab holds a snapshot:
  1. it waits, on this page's own state only, for the sign-in, the campaign, `Cloud.on` and the linked Tracker campaign, for at most 30 s;
  2. `liveResumeRead` refuses a snapshot that is 3 minutes old or more, from the future, or malformed; another account, another campaign or a player's role clears it;
  3. `liveResumeGo` reads `GET /live` once (up to three times, 1.2 s apart, while the old page's goodbye lands). **If a table is still on it does nothing**: a duplicated tab carries a copy of the snapshot and must not take over a running table;
  4. it opens the map as it was live, not an older saved copy (`liveResumeOpenMap`): a generated map from `gen` (its look, name and level as they were), a drawn map from the editor's draft (`medDraft`) when that is the same map, otherwise the saved map with that id from `mapLibAll` (the linked campaign's first). Then it selects the campaign and `mapMode("run")`;
  5. it goes live through `liveGoLive(restore, quiet)`, the same path as the Go live button. `liveResumeApply` puts the settings back after Go live's reset and before the table opens, so no player is sent a scene without them. Grants are kept only for tokens still on the map; areas go through `liveAreaClean` again.
- The players' pages rejoin by themselves as before (`LIVE.auto`, the change counter).
- **When it can't come back** (a request failed, or the campaign didn't load within 30 s of signing in) the DM gets a toast: "The live table didn't come back. Press Go live." A table that is still on (the duplicated-tab case) and a snapshot for another account or campaign are dropped without a word.
- **Not in backups, not in `BACKUP_KEYS`:** it is this tab's state for a few minutes.

### Only newly revealed squares are sent (patches)

- **First picture:** the whole player-safe picture, as before: `{ t:"map", id, ppg, px, rev }`, the scene, then the picture `map:<map id>`.
- **After that** (`liveSyncPeer`): `LIVE_SENT` remembers for each player `picBase` (`livePicBase`), `picFog` (the squares in their picture), `picPpg`, `rev` and `n`.
  - No square is newly visible (squares were hidden, or revealed again after having been sent): **no picture is sent**. Squares are never "un-sent"; the fog in the scene covers them.
  - Some are: once the fog has settled (500 ms, `livePicSettled`), `livePatchRect` takes the smallest rectangle of whole squares holding them. The DM sends `{ t:"patch", map, rev, n, x, y, w, h, px }` (squares; `px` pixels a square; `n` counts up from 1 for that picture) and then the picture `patch:<rev>:<n>`.
  - **A whole picture instead** when: the player has no picture yet (joined, rejoined, said `hello`); the map changed; `livePicBase` changed (the map's size, its look, the found secret doors, an imported picture's grid alignment `px`/`ox`/`oy`, the map object or its picture cache, which an edit to a drawn map throws away); or the rectangle covers more than half the map.
- **The safety rule:** `livePatchPicture` cuts the rectangle out of `liveSafeCanvas`, the same blacked-out canvas whole pictures are encoded from, on whole-pixel square edges. **A patch is never cut from the raw map**, so a square inside the rectangle that this player may not see is solid black before anything is encoded. With lighting on, each player's canvas is made from their own fog (`LIVE_FOGS`), so patches are per player.
- **The player's page** keeps its picture on a canvas (`LIVEV.mapImg`) and handles pictures one at a time in arrival order (`LIVEV.picQ`, `livePicIn`).
  - A `patch` header is checked when it arrives: text ids, whole numbers, `px` 1 to 128, nothing over 4,096 px or squares. At most 8 headers wait for their pictures.
  - `liveMapPatch` draws it only when it is for the map and `rev` the page holds, `n` is the next one, the rectangle is inside the picture, and the decoded picture is exactly `w × px` by `h × px`.
  - Anything else is dropped and the page asks for a whole picture (`hello`, at most once every 3 s).
  - **Bounds:** at most 96 pictures wait to be decoded (`LIVE_PIC_QUEUE` = `LIVE_PIC_MAXN` + 16, `LIVEV.picWait`), which is above a join's largest honest burst (the map, the handout and up to 80 token pictures), so only a flood is cut; one more is dropped, and a dropped map picture or patch asks for a whole picture again. A decoded picture over its kind's size is not kept: 4,096 px a side for maps, patches and token pictures, 4,000 for handouts (they are made at 2,000 at most). Map and patch bitmaps are closed once drawn.
  - **The map that comes back:** a drawn map reopens from the editor's draft only when the draft is what was live (`medDraftOf`, the snapshot's `draft`); otherwise the saved copy. A World place's generated map keeps its place (`place`), so "Save to a World place" still points at it.
  - `LIVEV.mapVer` counts every picture or patch drawn (the checks wait on it).
- **Limits:** a reveal on both sides of the map makes one wide rectangle (a whole picture when it is over half the map); patches are lossy WebP like the pictures, so a faint seam can show at a patch's edge; the player-safe canvas (up to 4,096 px a side) is rebuilt for each round of sending and dropped after it.

## Stage 5B: table tools (2026-12-22)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md` (Stage B). Plan: `docs/superpowers/plans/2026-12-21-live-table-stage5b.md`. Check: `npm run test:live5b` (port 8877).

### Bring everyone here (`liveBring`, `03g-live-scene.js`)

- **The DM's tool:** 🎯 Bring everyone here (`#liveDmBring`, `MAPUI.liveTool === "bring"`) in the live tools row. The next click on the map picks the square (`liveToolDown`), then the tool puts itself away. A ring shows on the DM's own map for 2.2 s (`LIVE_BRING`, `liveBringDraw`). The TV doesn't change.
- **The message:** `{ t: "look", map, x, y }` (the map's id and a square, whole numbers). `look` is in `LIVE_DM_ONLY`, so the DM's page drops one sent by a player before any handler sees it.
- **Who is sent it:** for each connected player `liveBring` works out that player's fog as it is now (`liveSceneFor`, then `LIVE_FOGS`, so lighting counts) and sends the message **only when that player can see the square**. A player who can't is sent nothing, so the tool tells nobody about a square they couldn't already see. It only moves the camera; the fog stays as it is.
- **Not sent** during Blackout, or while the table is paused on another map (`liveHostCurrent`). A toast tells the DM how many views moved.
- **The player's page** (`liveLookApply`, `03h-live-player.js`) checks it again: from the DM, this map, whole numbers on the map, and a square its own scene shows. Then the view centres there, **the zoom is kept**, and a ring with "The DM points here" shows for 2.6 s (`LIVEV.look`). The player can pan away at once.
  - A look for a square the page doesn't show yet (the scene that reveals it is a moment behind), or one that arrives while the table isn't on screen, waits in `LIVEV.lookWait` for 15 s at most.

### End turn (`liveOnEndTurn`, `03g-live-scene.js`)

- **The DM's switch:** "Players end their turn" (`#liveEndTurnOn`, `LIVE.endTurn`), **on by default**; Go live and End set it on again (`liveMoveReset`). It is in the reload snapshot as `endTurn` (a snapshot without the field means on).
- **The scene** carries `endTurn: true` only for the player who owns the hero whose turn it is (`liveTurnOwner`: the turn is a party entry, its character's owner through `Portal.ownerOf`), while the switch is on, a fight is running and no lair action is waiting for the DM (`liveLairWaits`). Everyone else's scene has no such field. The player's page takes only a real `true` as yes.
- **Which turn a press means** (`turnKey`, `liveTurnKey`): the same scene carries `turnKey`, 12 random letters and digits, made again whenever the fight, the round or whose turn it is changes (and by Go live and End). It is random on purpose, so it says nothing about the round or the order, and only the player who may end this turn gets it. The player's page takes `endTurn` only together with a well-formed `turnKey`.
- **The player's button:** **End turn** (`#liveEndTurn`) in the table's bar, shown only then. It sends `{ t: "endTurn", k: <the scene's turnKey> }` and waits 1.5 s before it can be pressed again.
- **The DM's page checks** every request: the player's connection is open; the rate limit (`endTurn: [1, 1500]`, one every 1.5 s); the table is showing this map and isn't blacked out; the switch is on; a fight is running (`liveTableFight`); the turn belongs to that player's own hero; no lair action is waiting; `k` is a string equal to this turn's `turnKey`, so a press that arrives late (or one with no value) can't end the next turn, for example when one player owns two heroes in a row.
- **Every refusal is the same answer:** `{ t: "nope", id: "", why: "blocked", what: "turn" }` (over the rate limit, at most one a second). The player's page says "You can't end the turn right now."
- **Advancing:** `encNextTurn(c, e)` (`05-tracker.js`), which runs `encNextCore`, the same code the DM's Next turn button runs (the `next` branch of `encClick` calls it too). So `fightOnTurn` raises the save reminders, conditions end as usual, the undo record gets "Advanced turn", the campaign is saved, and the fight window, the TV's turn order and the players' scenes follow. 
- **A lair action** stops it as it stops the DM: the DM's fight window opens to resolve it and the DM gets a toast. The player gets the ordinary `blocked` answer, the same as any other refusal, and while the lair action waits no scene carries `endTurn`, so the button goes away. A player can't tell "a lair action is waiting" from any other refusal.
- **The DM's typing is kept** (`encNextTurn(c, e, { remote: true })`, `rerenderEnc(c, e, true)`, `fieldKeep`/`fieldRestore`, `fightBusy`): a player's End turn redraws the fight window with `keepAmounts` (typed damage and healing, damage-type picks), leaves the window on the creature the DM has in hand when a field there is focused or an amount is typed (`FIGHT.sel` isn't reset), and puts the focus and caret back. On the Tracker tab the encounter card is redrawn the same way: amounts typed there and the focused field come back. The DM's own Next turn redraws as before.
- **The fight bar's Next turn** (the card off screen) calls `encNextTurn(c, e)` too, so it can no longer disagree with the card's button (a creature that just dropped, the round, the lair stop).
- The DM gets a toast: "Pia ended Aria's turn."

### Connection help

- **Why a join failed** (`LIVE.why`, set in `liveJoin`; the cover's text in `liveOverlay`, `#livePaused` also carries `data-why`):
  - `notin`: `GET /live` answered 403. "You're not in this campaign…" (no Try again).
  - no table: "The DM isn't live yet." / `off`: "The DM's table has closed…" (also when the offer is refused with 409).
  - `removed`: "The DM removed you from this table." (as before).
  - `nosite`: a request to the site failed or threw before the DM's answer arrived (offline, the site down). "Couldn't reach the site. Check your internet and try again." No cause is guessed.
  - `nortc`: this browser has no `RTCPeerConnection`, or its gathering **finished** (`iceGatheringState === "complete"`) with no way in at all (no `a=candidate` line in its offer). An offer whose gathering is still going is sent as before. "This browser can't make the connection the table needs…"
  - `noanswer`: no answer from the DM's page within 30 s. "The DM's browser didn't answer…"
  - `failed`: the DM's page answered, but the link never opened (15 s): a blocked network. Only a failure while linking to the DM's browser (`LIVE.joinStep === "link"`) is `failed`. The text depends on whether the site handed out a relay (`liveHasRelay(LIVE.ice)`, a yes or no only), and a relay is mentioned only when `live/ice` really answered (`LIVE.iceKnown`); otherwise it only says a network may be blocking the connection. With none it says the site has no relay set up and to try Wi-Fi or another network; with one, that even the relay couldn't get through.
- **A join that takes long:** after 8 s (`LIVE_SLOW_MS`) the cover says what it is waiting for (`LIVE.joinStep`: `answer` "waiting for the DM's browser to answer…", `link` "connecting to the DM's browser…").
- **Test my connection** (`#liveTest`, `liveConnTest`, `03f-live-net.js`), in the Live table box with or without a table; it starts none and adds no server route.
  1. It reads `GET /api/live/ice` (the same servers a table would use).
  2. A throwaway `RTCPeerConnection` gathers its own candidates for at most 5 s, then is closed.
  3. The result (`#liveTestOut`, `data-direct`, `data-relay`; wording in `liveConnTestText`):
     - **Direct:** `yes` (a `srflx` candidate: reachable from outside), `lan` (only `host` candidates: the same network only), `no` (none).
     - **Relay:** `ok` (a `relay` candidate), `unreachable` (the site has one, this network couldn't reach it), `none` (the site has no relay: players on phone data or strict networks may fail, ask them to use Wi-Fi; the site's owner can add one, see "Setting up the relay").
  - Only those yes-or-no facts are shown. **No server address, user name or credential is ever put on the page**, on the DM's side or the player's.

### Choices made where the design left them open

- Bring: one click per press of the tool; a click, not the current view centre (the DM's Run map has no single view centre the players share).
- End turn is refused during Blackout and while a lair action waits for the DM.
- End turn works for a hero with no token on the map: it goes by the turn order and who owns the sheet.
- The connection test is the DM's only; players get the reasons on their cover.

## Stage 5C: doing more on the map (2026-12-22)

Design: `docs/superpowers/specs/2026-12-21-live-table-stage5-design.md` (Stage C). Plan: `docs/superpowers/plans/2026-12-22-live-table-stage5c.md`. Check: `npm run test:live5c` (port 8876). Code: `03m-live-more.js` (doors and drawing, both sides), `03n-map-floors.js` (floors), the stroke rules in `03i-live-marks.js`, the lock and `liveDoorSet` in `03k-live-light.js`.

### Players open doors (`liveDoorsFor`, `liveOnDoor`, `03m-live-more.js`)

Only with dynamic lighting on.

- **The DM's switch:** "Players open doors" (`#liveDoorsOn`, `LIVE.doors`), **on by default**; Go live and End set it on again (`liveMoveReset`). It is in the reload snapshot as `doors` (a snapshot without the field means on).
- **Locking a door:** 🔒 Lock doors in the Lighting box (`#liveDmLock`, `MAPUI.liveTool === "lock"`). A click on a door locks or unlocks it. Locks are `HOST.light.locked` (door keys `"x,y"`, the same as `open`), saved with the map's lighting settings in the fog store (`l.locked`) and cleaned by `liveLightSettings`. A locked door refuses players; the DM's own Doors tool, Open all and Close all still work on it. The DM's map shows 🔒 on it while a lighting tool is on.
- **One function changes a door:** `liveDoorSet(k, open)` (`03k`). The DM's Doors tool and a player's request both go through it, so sight changes the same way for everyone (`liveLightChanged`: the players' scenes and patches, the TV).
- **The scene** carries `doors: [{ id, x, y, open }]` (at most 12, nearest first; `x`, `y` are the middle of the door, in squares) only for the doors that player **can use right now**:
  - the switch is on, lighting is on and movement isn't locked;
  - the door is on the DM's own list (`liveDoorList`): never a secret door nobody has found;
  - one of the door's two side squares is seen right now by that player's heroes (their `lit` mask) and is within one square of their **own** hero (`Portal.ownerOf`; a hero the DM has hidden doesn't count, and a granted token doesn't either).
  - A locked door is listed exactly like any other. With no usable door the scene has no `doors` field at all.
- **The message:** `{ t: "door", map, id, open }` (`open`: the state asked for, a real true or false).
- **The DM's page checks** every request (`liveOnDoor`): the player's connection is open; the rate limit (`door: [2, 1000]`); the table is showing this map and isn't blacked out; the switch; no movement lock; lighting on; the message's shapes and map; the door is in that player's own list (built again at that moment); the door isn't locked. A request for the state the door already has is allowed and changes nothing.
- **Every refusal is the same answer:** `{ t: "nope", id: "", why: "blocked", what: "door" }` (over the rate limit, at most one a second: `liveMoreNope`). Locked, secret, unseen, too far, someone else's hero, no such door, the switch, lighting off and Blackout can't be told apart. The player's page says "You can't open or close that door right now."
- **The player's page:** a round mark on each usable door (green when open; a tap in Move mode presses it, `liveDoorTap`, unless a token's middle is nearer), and a 🚪 Open door / Close door button on the bar for the nearest one (`#liveDoor`). The page keeps only well-formed doors and their four fields (`liveSceneMore`), and waits a second between presses.
- The DM gets a toast: "Pia opened a door."

### Drawing on the map (`LIVE_DRAWS`, `liveDrawAdd`, `liveMarksSync`)

- **A stroke** is a colour (its number in the fixed palette `LIVE_DRAW_COLORS`, 0 to 5) and a list of points `p`, x then y, in **whole tenths of a square**. `liveDrawClean` (`03i`) checks it on both sides: 2 to 64 points (`LIVE_DRAW_PTS`), every number a whole one on the map, and no step longer than 2 squares (`LIVE_DRAW_STEP`), so a stroke is at most 126 squares long.
- **The DM** always can draw while live: ✏ Draw in the live tools row (`#liveDmDraw`, `MAPUI.liveTool === "draw"`), a colour row (`#liveDmDrawPanel`), and **Clear drawings** (`#liveDrawClear`, `liveDrawClear`). A long drag becomes several strokes.
- **Players** only while the DM's switch "Players can draw" is on (`#liveDrawOn`, `LIVE.draw`, **off by default**, in the reload snapshot as `draw`). The scene then carries `draw: true` and their bar shows ✏ Draw (`#liveDraw`), a mode like Measure and Area: one finger draws, two still pinch.
- **A player's message:** `{ t: "draw", map, c, p, n }` (`n`: the short id the player's page gave this stroke, 1 to 8 of `a-z0-9`; anything else counts as no id: `liveStrokeN`). `liveOnDraw` checks: connection open; the rate limit (`draw: [6, 700]`); the table showing this map, no Blackout; the switch; the stroke is sound; the player's hero isn't hidden by the DM; and **every part of the stroke lies on squares its author can see** (their own fog, lighting included: `liveDrawSegOk` looks at every square a step passes through). Anything else is refused whole with `{ t: "nope", id: "", why: "blocked", what: "draw" }`, the same answer for every reason.
  - **The stroke's own id comes back with the answer:** a refusal of a stroke that carried `n` is `{ t: "nope", id: "", why: "blocked", what: "draw", n }`, sent to its author only, and an accepted stroke is acknowledged to its author only with `{ t: "marks", ok: [n] }`. `n` is the player's own value, so it tells them nothing; with the same `n`, refusals for different reasons are the same bytes. Whether a stroke was accepted or refused was already visible to its author.
  - A stroke over the rate limit usually gets no answer at all (at most one refusal a second).
- **Limits:** 8 strokes a player (`LIVE_DRAW_EACH`), 20 for the DM, 60 on the table; the oldest goes. A removed player's strokes go with them.
- **What each player is sent** (`liveMarksSync`, called from `liveSyncPeer` after their scene): `{ t: "marks", add: [{ id, k, c, p, age }] }`.
  - Each stroke once, never to its own author, never during Blackout.
  - **Only the runs of whole steps that lie on squares in that player's own picture** (`liveDrawClip`); a stroke that shows them nothing isn't sent. The DM's own strokes follow the same rule. A stroke is not sent again when the fog opens later.
  - `k` is the author's random per-session key (`liveRulerKey`, the rulers' one), never an account id or a name. `age` is how old the stroke already is.
  - `{ t: "marks", del: [ids] }` when strokes go early, `{ t: "marks", clear: true }` for Clear drawings. `marks` is in `LIVE_DM_ONLY`.
- **The player's page** checks each mark again (`liveDrawClean`, the id's shape, only from the DM), keeps at most 80, and draws them **under the fog**, so no mark shows on a covered square. Its own strokes show at once (`own: true`) and wait (`pend`) for the DM's page:
  - acknowledged (`ok`): it stays for its 30 seconds;
  - refused: only that stroke is taken away (by its `n`: `liveMoreRefused`), never the player's other strokes;
  - no answer within 2.5 seconds (`LIVE_DRAW_WAIT`, a stroke dropped by the rate limit): it goes by itself, so nothing stays on the author's screen that nobody else can see.
- **30 seconds** (`LIVE_DRAW_MS`): each side counts it itself and fades a stroke over its last 5 seconds.
- **Nothing is saved:** not in the map, the campaign, the fog store, backups or the reload snapshot. Go live, End and a map change empty the list. The TV never shows drawings.

### Several floors (`03n-map-floors.js`)

- **Saved:** `links: [{ x, y, to, tx, ty }]` on a campaign's saved map entry (`c.maps[i]`): the stairs at `x,y` lead to the stairs at `tx,ty` on the saved map with id `to`. Both ends are written (`mapLinkSet`), so it is in the campaign's own data: backups and the account copy carry it with no new key.
- **Build:** the Linked maps box under Save to campaign (`#mapFloors`, `mapFloorsUi`; called Floors before exits) lists the saved map's stairs (`mapStairsOfEntry`: up and down stairs of a generated or drawn map; imported pictures have none) and its exits, each with a picker of the stairs and exits on the campaign's other saved maps. A place leads to one place. See `docs/features/dungeon-map.md`, "Several floors".
- **Reading links:** always through `mapLinksOf(c, entry)`, which ignores anything malformed, a link to a missing map or to the map itself, and stairs that no longer exist. `mapLinksPrune(c)` removes those for good when a map is deleted (its card in Your maps, the Tracker's Maps list), a link is set or a map is saved again. Duplicate gives the copy no links.
- **Saving a linked map again** moves each link with its staircase (`mapLinksCarry`: a generated map's stairs move with the party's level and size) and tells the DM when a staircase is gone and its link was removed. Run's buttons are for the saved entry the DM opened (`mapEntryFor`, `MAPSAVED`), so a duplicate of a linked map has its own. See `docs/features/dungeon-map.md`, "Several floors".
- **A drawn map saved under a new name while it is the table's map** gets a new map id (`mapDrawnReId`). `liveMapRekey(old, new)` moves what the DM's page keeps for the map to the new id: `LIVE.mapId`, spell areas (pinned ones and the one being placed), dice bubbles, rulers, the Bring everyone here mark and drawings. The reload snapshot is written again with the new map. Movement grants go by token id and each player's own squares by player, so they need nothing.
  - Players get the ordinary map change (a new map header, picture and scene). Their pages drop the drawings they hold on a map change, so each player's `marks` are sent again after the new scene, clipped for that player as always. A player's own strokes are not sent back to them, so those are gone from their own screen only.
  - Nothing else changes in what a player is sent.
- **Run:** "🪜 Take the party down / up to …" in the Live table box (`#liveFloorBox`, `liveFloorUi`), one button per linked staircase of the map on screen. `mapFloorTake`:
  1. takes the hero tokens off this map (the foes stay) and saves its fog and tokens;
  2. opens the linked saved map (`mapOpenSaved`) in Run; if it doesn't open, the heroes are put back;
  3. puts the heroes by the linked stairs (`tokFree`), with their token ids, lights and markers, and reveals that room if it was hidden;
  4. a live table follows by the usual map change (`liveSyncPeer`: a new map header, picture and scene). No new message.
- **Players never learn a link exists:** no scene, picture or message carries `links`, the other map's id or its name before the DM uses the stairs. It also works with no table live.
- **Exits (2026-12-22):** a link's end can also be an exit the DM placed on a saved map (`exits: [{ id, x, y, name }]` on the entry, read through `mapExitsOf`), for maps with no stairs and imported pictures. Run's button reads "Take the party to “map” (exit name)" and uses the same `mapFloorTake`. Run offers every link a map has (`MAP_LINK_MAX`, 84) in a box that scrolls. **Nothing about exits is ever sent:** not their squares, names or ids, in no scene, picture, patch, handout or TV picture. The DM's numbered marker is drawn on the DM's own overlay canvas only (`mapExitsDraw`). Check: `npm run test:exits` (port 8875). See `docs/features/dungeon-map.md`, "Exits".

### Choices made where the design left them open

- Doors: a player must own the hero (a granted token doesn't count); the hero must be within one square of a side of the door that they see right now; a player can close doors as well as open them; no door requests while movement is locked or during Blackout; a hidden hero's player gets no doors.
- Doors: locking is its own tool next to Doors, and the lock is saved with the map's lighting settings (it is the map's, not the session's).
- Drawing: a player's stroke that touches a square they can't see is refused whole (not cut); what others receive is cut to whole steps on squares they see; a stroke isn't sent again when a recipient's fog opens later.
- Drawing: tenths of a square, 64 points and 2-square steps; six colours; drawings are not shown on the TV (the design doesn't ask for it).
- Floors: links are between saved maps of one campaign; only maps with stairs on them (not imported pictures); arriving reveals the room the stairs are in; no confirm before Take the party (the button on the other map takes them back).
- Floors: a drawn map's saved entry now keeps the drawn map's own id, so saving it again updates that entry instead of adding a copy (generated maps already did).

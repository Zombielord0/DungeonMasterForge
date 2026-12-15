# The Live table (stage 1, 2026-12-09)

Design: `docs/superpowers/specs/2026-12-08-live-table-design.md`. Checks: `npm run test:live` (port 8889), and `npm run test:live-qa` (port 8879) for the fixes from the 2026-12-14 QA pass.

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

One record per campaign in the `live` blob store: `{ sid, dm, at, beat, offers, answers }`. Offers and answers older than 2 minutes are dropped (`livePrune`); a table older than 12 hours, or with no heartbeat for 3 minutes, counts as off (`liveIsOn`). An offer is at most 20,000 characters and must start `v=0` (`liveSdpOk`).

| Route | Who | What |
| --- | --- | --- |
| `GET /api/campaigns/:id/live` | members | `{ on, sid }` |
| `POST /api/campaigns/:id/live` | DM | start: new `sid` (rings the `live` topic) |
| `DELETE /api/campaigns/:id/live` | DM | end (rings the topic). With `?sid=`, only if that is the current session: `{ ok, ended }` |
| `PUT .../live/beat` | DM | `{ sid }`: the hosting tab's heartbeat; 409 when that session is no longer on. Doesn't ring the topic |
| `PUT .../live/offer` | players | `{ sid, sdp }`; the name comes from the members table |
| `GET .../live/offers` | DM | offers not yet answered |
| `PUT .../live/answer` | DM | `{ uid, sdp }` |
| `GET .../live/answer` | players | their own answer, or `null`; `closed: true` when the table is off, so a joining player stops waiting |
| `GET /api/live/ice` | signed in | ICE servers: Cloudflare TURN when both keys are set, else public STUN (`liveIce`) |

## Messages (JSON strings on the channel; `liveOn`, `liveSend`)

| Type | From | What |
| --- | --- | --- |
| `scene` | DM | the player-safe scene (below) |
| `map` | DM | a new map picture is coming: `{ id, ppg }` |
| `pic` + binary | both | a picture sent in 16 KB chunks: a `{ t:"pic", id, n, i, last, type }` header, then the bytes. The receiver rebuilds it and fires a `blob` event. Only webp, png and jpeg, 8 MB at most. The map's id is `map:<map id>`; a token's is its picture id |
| `move` | player | `{ map, id, x, y }` in squares; the DM's browser checks token ownership or an explicit session grant |
| `nope` | DM | a move was refused: `why` is `locked`, `map`, `notmine` or `blocked` |
| `ping` | both | a point on the map as fractions 0 to 1. The DM rate-limits to one per 400 ms and shows it on the DM's map and TV (`hostPing`) |
| `hello` | player | "send me the scene"; sent 2.5 s after connecting if nothing arrived |
| `pulse` | DM | the change counter (below) |

`peer` and `leave` are built-in events for a channel opening or closing; a sender can't pose as them or as `blob`.

## The scene (`liveSceneFor`, `03g-live-scene.js`)

Each player is sent their own scene, again only when it changed (`liveRefresh` waits 50 ms; `LIVE_SENT` remembers what each player has):

- `map`: id, name, W, H, `ppg` (pixels per square, at most 4096 px on the long side);
- `fog`: the DM's fog, encoded (`fogEncode`);
- `tokens`: `id`, `name`, `kind`, `x`, `y`, `size`, `facing`, `pic` (a picture id), `state` ("Bloodied" or "Down", else blank), `mine` (true when the token is a hero owned by that player), and `canMove` (true for an owned hero or token the DM has granted to that player);
- `locked`.

The player-safe picture is drawn from the map and covered squares are blacked out before encoding. `liveMapPicture` copies `mapVttPicture`'s canvas onto a fresh one first and blacks out the copy, because for a generated or drawn map that canvas is the shared cached base (`mapBase`), still scaled, which the DM's map, the TV and the Roll20 export reuse (QA-1 to QA-3, 2026-12-14). When fog or revealed doors change, the picture key changes. If the fog is missing or belongs to a different map, every square counts as hidden. Live scenes and player movement stay tied to the campaign linked when the DM went live.

**Never sent to players:** room key text, HP, AC, notes, foes or NPCs on hidden squares, unfound secret doors, traps, the boss marker, or a foe's real name behind an alias. Names are drawn as canvas text only, never put into HTML.

## Picture tokens and aliases

- Pictures: a hero's `c.portrait` (a sheet upload), an NPC's picture, a monster's `m.pic` (My monsters). Each is shrunk to at most 256 px and kept only as a `data:image/(webp|png|jpeg);base64,` URL. `tokPic` picks the picture, `livePicId` gives it a short hash id, and `liveSyncPeer` sends each picture once per player.
- Tokens also have `t.facing` (turns toward the last move) and `t.alias`.
- **✎** beside a token in the Run list sets the name players see (`t.alias`). A blank alias shows "???". **↺ Real name** removes the alias. An aliased token has no picture on the table, since the picture would give it away, and goes to players as kind `unknown`, drawn grey (`TOKEN_COLORS.unknown`), since red for foes or blue for NPCs would give it away too (2026-12-14). The DM still sees its real kind.

## The player's view (`#live`, `03h-live-player.js`)

- The map fills the screen, with the DM's fog as black. Phones: one finger drags a token you can move or pans the map, two fingers pinch, hold a token to see its name, and token touch targets are at least 22 px, except that this minimum never takes more than 45% of the way to another token's centre (`liveTokR`), so tokens side by side stay apart, each with its own edge, when the whole map is fitted on a phone (2026-12-14). Laptops: drag, mouse wheel zoom, hover for names.
- Buttons: **Move**, **Ping**, **Names**, Leave. With Names on, each name goes below its token, else above, else a line further out, so names of tokens side by side don't overlap; a name with no free place is left out, and hover (or tap and hold) still shows it (2026-12-14). Dragging shows the distance in feet (5 ft a square, diagonals count 5 ft).
- Your own heroes have a gold ring; extra tokens the DM lets you move have a blue ring. Moves are checked on the DM's browser (`liveOnMove`): only owned or granted tokens, this map, not locked, onto an empty floor square the DM has revealed, with no wall in the way. Every kind of "no" gets the same answer (`blocked`), so a player can't probe for hidden squares or walls.
- A "paused" cover shows while not connected (`liveOverlay`) with a Retry button. Once the page has seen the table on and the server then says off (`LIVE.sawOn`, `LIVE.why = "off"` since stage 2), it reads "The DM's table has closed. You'll rejoin when the DM goes live again." A join attempt on a closed table stops at once (the first `GET /live`, or `closed` on the answer check) instead of waiting 30 s.

## Riding the DM's change counter

Pages normally check the change counter every few seconds (`docs/features/accounts.md`, "Live updates"). While a player is connected, `Portal.liveRelay` is true and the DM's browser passes on each counter it reads (`liveOnDmPulse`, `pulse` messages; `Portal.pulseFromLive` checks the shape), so the player's page doesn't ask. **Fallback:** if no counter arrives for 15 s (`PULSE_RELAY_MS`), the player asks for itself again, and as soon as the channel closes it asks straight away. A hosting DM counts as active, so a hidden-tab idle rule doesn't stop it.

## Cost during play

The design aims for near-zero Netlify credit use during play: nothing polls once players are connected, and players ride the DM's change counter. The one standing cost is the hosting tab's heartbeat (2026-12-14): one small `PUT /live/beat` a minute from one tab (one function call, one blob read and one write), for as long as the DM is live. It doesn't ring the change counter, so it wakes nobody else. A session record with no `beat` (started by a tab still running older code) counts from its start time `at`, so right after a deploy such a table goes off 3 minutes after it began; pressing Go live again fixes it.

## The TV

**In stage 1 the TV stays the picture TV.** The party's combined sight is the DM's fog, which the TV already shows. The TV gets picture tokens and players' moves through `tokChanged()` and `hostSend()`. It becomes a live viewer in stage 3, when combined sight differs from the fog.

## Saved fields

`c.portrait` (characters; in the `pcLevelTo` copy list), `m.pic` (My monsters), `t.facing` and `t.alias` (tokens). No new localStorage keys.

## Setting up the relay (Cloudflare TURN)

Most players connect through the free public STUN server and need nothing. Some networks (phone data, strict routers) block that, and need a relay. This is the owner's one-time setup:

1. In the Cloudflare dashboard, open **Realtime → TURN** and create a TURN key.
2. Copy its **Key ID** and its **API token**.
3. In Netlify, open **Site configuration → Environment variables** and add `FORGE_TURN_KEY_ID` (the Key ID) and `FORGE_TURN_API_TOKEN` (the API token).
4. In Cloudflare, set a spending cap or an alert, since relayed data is billed.
5. Redeploy the site so the new variables are picked up.

Without these, players on most home networks still connect through public STUN, but some won't. If Cloudflare can't be reached, the route quietly falls back to STUN.

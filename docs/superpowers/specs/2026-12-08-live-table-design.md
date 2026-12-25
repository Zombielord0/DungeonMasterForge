# Live table: design (2026-12-08)

Status: **approach chosen by the owner (A), design waiting for the owner's approval, nothing built.** After approval, write the plan in `docs/superpowers/plans/`.

## Why

Today the Forge only presents to people in the room: the TV window (`public/player.html`) gets finished pictures from the DM's window over a `BroadcastChannel`, on the same computer. Players' phones get the turn order and Journal as text they open themselves.

The owner wants to **present** to players, not share a link, in the way Roll20 does: the DM picks the map, every player's screen follows it, players move their own tokens and measure, and dynamic lighting shows each player only what their character can see. Two uses:

1. **Remote games.** The owner's customers (other DMs using the Forge) run games for **4 to 12 players, maybe more**. The owner only plays in person today but wants this ready.
2. **At the table.** The same live table on the TV, with players moving their own tokens from their phones.

Success: a DM can run a full session for a remote group (map, tokens, measuring, lighting, fights) without any other map tool, and the same thing works on the TV at the table.

## Decisions the owner made

- **Like Roll20, with the Forge's improvements** (below). Each player's browser draws the table from data, not a video.
- **Account holders only.** Only signed-in members of the campaign can join. No guests or join codes.
- **At the table, players use their phones** to move their own tokens; the TV shows the party's view.
- **Players move their own tokens** and use measuring and spell areas.
- **Dynamic lighting** is the preferred way to hide the map.
- **Picture tokens with names**, using the character's, NPC's or monster's picture and a name on hover. **3D or standee minis are not part of this**; the design only keeps room for them (see "Room for minis").
- **No voice or video.** Groups use Discord or similar.
- **Connection: approach A** (below).
- **No longer applies (owner, 2026-12-21):** the Live table now goes to the one open pull request with everything else; see CLAUDE.md, "Everything goes to one preview". *Originally:* **its own branch and its own long-running draft pull request**, as an exception to the "one open pull request at a time" rule, so it doesn't mix with everyday fixes. Push only finished stages (preview builds cost Netlify credits). Merge `main` into it now and then so it doesn't drift.

## Goals, non-goals, anti-goals

**Goals**
- The DM's browser runs the table; each player's screen follows the DM's chosen map within a fraction of a second.
- 4 to 12 players reliably, workable up to about 20 to 30.
- Near-zero Netlify credit use during play.
- Works on phones, laptops and the TV.

**Non-goals (for now)**
- Voice and video; guests without accounts; spectators on Twitch or YouTube (OBS can already capture the TV window).
- 3D or standee minis.
- The table running while the DM is away. The DM's browser is the host.
- Enforcing movement speed. Distance is shown; the DM judges.

**Anti-goals (a failure even if it works)**
- A player's browser receiving anything their character shouldn't know: room key text, HP numbers, DM notes, foes or traps they can't see, unfound secret doors.
- One person's text or picture running code in another person's browser.
- A live session quietly using Netlify function calls every second.
- Breaking the existing TV screen, fog, tokens or fight window.

## Approaches

- **A. Direct browser-to-browser, with a relay as backup (chosen).** The DM's browser holds a WebRTC data connection to each player. Netlify is only used to introduce them (a handful of messages per player at join). A TURN relay carries the connection for players whose networks block direct ones. Cheap, instant, fits 4 to 12 players. If the DM's browser closes, the table pauses and players reconnect when it's back. The connection code sits behind one small interface so B can replace it later.
- B. A paid live-updates service in the middle (Cloudflare Durable Objects, Ably and the like). Scales further and survives the DM dropping out, but costs a monthly bill, needs another account and puts customers' game data with a third party. Kept as a later swap.
- C. The Forge's own API, checked often (how chat works today, every 4 seconds). Rejected: too slow for dragging tokens, and every check is a Netlify function call.

## What exists today (worth knowing before building)

- **Maps** are square grids (`d.W`, `d.H`, `d.grid[k] > 0` is floor) of three kinds: generated, drawn (`kind: "drawn"`, map editor) and imported pictures (`kind: "image"`, with a grid laid over them). `mapBase(d, showGrid, player, found, s)` draws the player version of a generated map (no room numbers, unfound secret doors as wall).
- **Walls:** `mapVttWalls(d)` and `drawnVttWalls(d, found)` already produce wall segments (used for VTT export). Imported pictures have no walls unless traced in the map editor.
- **Fog:** `HOST.fog` (one byte per square), `fogRevealRoom`, `fogPaint`, saved per map in `dmforge.fog.v1`.
- **Tokens:** `HOST.tokens`, records `{ id, name, kind: "pc"|"npc"|"foe", x, y, campaignId, partyId?, foeId?, encounterId? }`, numbered by `tokName`, coloured by `TOKEN_COLORS`. The fight on the TV gives foes Bloodied/Down (`tokenView`). Party tokens come from the Tracker campaign's `party`, whose entries link to shared characters by `pcId`; shared characters have an owner account (`src/portal.js`).
- **Pictures:** NPCs have `img` (IndexedDB `dmforge-maps`, key `npc-<id>`) or `imgUrl`. Characters and monsters have no picture field.
- **Sight:** species traits carry text like "Darkvision 60 ft" or "Superior Darkvision 120 ft" (`07c-species.js`).
- **Live updates** go through the change counter in Netlify Blobs (`netlify/lib/pulse.mjs`, `/api/campaigns/:id/pulse`). Campaign membership and DM/player roles are checked in `netlify/lib/api.mjs`.
- **The TV rule** in the project notes ("never send the TV map data") was written for the TV. The live table changes it deliberately; see "What each player receives".

## The design

### Joining and the connection

- The DM opens a map in Run mode and presses **▶ Go live** (next to Host for players). A Tracker campaign that belongs to a signed-in campaign must be chosen; offline DMs can still use the TV.
- Signed-in players of that campaign see a **Live table** item in the side menu and a "The DM is live" banner; tapping it opens the player's table view full screen.
- **Introductions (signalling)** go through new API routes under `/api/campaigns/:id/live/…`, stored in Netlify Blobs with a short expiry, not the database. The server stamps each message with the sender's account id and role; the DM's browser trusts that, never a name the player's browser claims. Only members of the campaign can read or write; only the DM can open a session; a player can only talk to the DM, never to another player.
- **Relay:** a route `/api/live/ice` hands out short-lived TURN credentials (the provider's long-term key stays in a Netlify environment variable). **The owner has to create the relay account and add the key.** The provider is the owner's choice; Cloudflare TURN and Metered both support short-lived credentials.
- Player browsers only connect to the DM's browser (a star), so the DM's browser is the single source of truth and the single place that checks every request.
- Dropped connections reconnect on their own. If the DM closes the page, players see "The DM's table is paused".
- The connection lives behind a small interface (`send`, `onMessage`, `onPeer`, `onLeave`) so approach B could replace it.

### What each player receives

The DM's browser builds a **separate scene for each player**:
- **The map picture**, sent once per map: the player version (generated maps through `mapBase` in player mode; drawn maps likewise; imported pictures as they are). As in Roll20, the picture is whole and darkness is drawn on top in the player's browser, so a tech-savvy player could see the layout. Accepted by the owner.
- **The DM's own fog still applies**: squares the DM hasn't revealed stay black whatever the lighting says.
- **Their sight:** which squares this player's character can see now, and which they've seen before (dimmed, map only). Worked out by the DM's browser and sent as a small mask.
- **Tokens they can see.** Foes, NPCs and other tokens out of that player's sight are **not sent at all**. Unfound secret doors and traps are never sent.
- **For each visible token:** name as the DM sets it (the DM can hide a name or show something like "Hooded figure"), picture, size, Bloodied/Down for foes. **Never HP numbers, AC, notes or room key text.**
- Party members' tokens are always sent to everyone in the party and shown wherever they are (Roll20 behaviour).

### What players can do

- **Move their own token**: a token is theirs when it's a party token whose `pcId` is a character they own. The DM's browser checks each move: the token is theirs, the square is floor, and the path doesn't cross a wall or closed door. Distance moved shows while dragging. No speed limit is enforced.
- **Ping** a square (everyone sees it).
- **Measure** (ruler, distance in feet using 5-foot squares) and **place spell areas**: cone, sphere/circle, line, cube. Areas others place show for everyone until removed or the next turn (builder's call on the exact clearing rule).
- The DM can lock all player movement (for cut-scenes) with one switch.

### Dynamic lighting

- Sight is worked out on the grid (shadow-casting or ray-casting against wall segments; builder's choice), from each player token.
- **Light:** the DM marks the map as lit, dim or dark (whole map), and places light sources (torch 20/20 ft, lantern, Light spell…). Darkvision from the character's species traits; the DM can override a token's sight.
- **Doors** block sight until opened. The DM opens doors (players ask). Secret doors count as walls until found.
- **Walls** come from generated and drawn maps automatically, from imported VTT files, and from the map editor's tracing for plain pictures. A picture map with no walls falls back to the DM's fog only, with a note telling the DM.
- The DM always sees everything, with a "view as this player" switch to check.

### Token pictures and names

- **Characters:** a new picture field on the sheet (`c.portrait`). The player uploads; it's resized to at most 256 px and re-encoded as WebP (or PNG) through a canvas, so only plain pixels are kept. Saved in the character record (it syncs with the character). Needs a `pcEnsure` migration only if a default is needed, and a `pcLevelTo` copy-list entry.
- **NPCs:** their existing picture.
- **Monsters:** a picture on My monsters entries (same resize and re-encode), or on a single token. Otherwise a round token with an icon for the creature type and its first letter. No copied official art.
- Tokens are drawn round with a coloured ring for their kind (`TOKEN_COLORS`), and a **name on hover** (or always on, a viewer setting). Names are text, never HTML.
- The DM's browser sends pictures to players itself. Players' browsers never fetch outside picture links.
- Pictures are sent once per session per player and cached by an id.

### At the table

- The TV becomes a live-table viewer showing the **party's combined sight**, over the existing same-computer channel (no internet needed). The current picture-only TV stays as the default; Go live switches it.
- Players at the table join from their phones like remote players and move their own tokens.

### The fight on the table (stage 4)

- The fight on the TV (`HOST.enc`) shows its turn order on every player's table view: names, whose turn, round, Bloodied/Down and condition names, as the TV already does (`tvInitRows(c, e, { conds: true })`), never a foe's free-text note.
- The token whose turn it is gets a highlight. Conditions show as small badges.
- Handouts (`HOST.show === "handout"`) show to everyone as a pop-up over the table.

### Room for minis

Where a creature is (square, size, facing) is kept apart from how it's drawn. A token's `facing` is recorded on each move even though round tokens don't show it, so standees or 3D figures can later draw the same table differently.

### Phone layout

The player's table view is full screen: the map with pinch-zoom and drag-to-pan, a slim top bar (map name, whose turn), and a bottom bar with Move / Measure / Area / Ping. Tokens are at least 44 px tall to tap.

## Stages

Each stage is finished, tested and reviewed before its push, so the owner gets one preview build per stage.

1. **The live table:** Go live, joining, the connection and relay, following the DM's map, the player view, players' own tokens with the wall check, pings, token pictures and names, the TV as a live viewer, phones at the table. The DM's fog only (no lighting yet).
2. **Measuring and spell areas.**
3. **Dynamic lighting:** walls, sight, darkvision, light sources, doors, seen-before areas, "view as player".
4. **Fights on the table:** turn order, turn highlight, condition badges, handouts.

Later, separately: minis.

## Tests

- Playwright, two or more browser contexts in one Chromium (a DM and players); WebRTC connects locally without a relay. A new check `test:live`, with its own port, using `test/e2e/server.mjs` for the API and the stand-in sign-in.
- Checks for each anti-goal: a player's browser never receives room key text, HP numbers, notes, unseen foes or unfound secret doors (inspect the messages the player's page receives); one player can't move another's token or walk through a wall; a non-member can't join; a player can't read another player's introductions.
- API tests in `test/api.test.mjs` for the signalling and relay routes (membership, roles, expiry).
- The security reviewer runs on every stage (it touches `netlify/`, sharing and other people's text and pictures).

## Calls made after the builder check (Claude's, for the owner to check)

- **Relay:** built against a Cloudflare-style short-lived credentials route, with a stub when no key is set (local tests and the preview work on networks that allow direct connections). The owner creates the relay account, picks the provider and **sets a spending cap in the provider's dashboard** before customers rely on it. Stage 1 isn't called finished for customers until the relay works on the preview.
- **Introductions:** each side gathers all its connection details before sending (no trickle), so a join is one offer and one answer. During a join only, the joining player and the DM check the introductions route about once a second, for at most 30 seconds, then stop. Players learn a session is live from a `live` flag on the existing change counter (`netlify/lib/pulse.mjs` may be changed), so no extra calls while waiting.
- **The DM's page:** the host works from connection events, not timers, so a background tab keeps serving. Hosting is meant for a laptop or desktop; the page warns if the DM's tab is on a phone. One hosting tab per DM: a second tab that presses Go live takes over and the first stops.
- **Map pictures:** sent over the connection in chunks, downscaled to at most 4096 px on the long side and re-encoded (WebP or JPEG), so a picture is about 1 to 2 MB. Sent once per player per map.
- **Moves on picture maps:** a move must land on a floor square of the grid; walls are checked only where the map has them (generated, drawn, VTT, traced). Picture maps without walls allow any floor square.
- **Party tokens** are shown to the whole party wherever they are, even under the DM's fog (they're your friends; Roll20 does the same). Foes and NPCs follow sight and fog.
- **The TV as live viewer** works for offline DMs too: it uses the same-computer channel only and needs no account. Only players' phones need accounts.
- **Portrait size:** at most 256 px, about 10 to 30 KB, kept in the character record. Fine for syncing.

## Left to the builder

- The WebRTC wiring details (one data channel, ordered and reliable is fine), message format, how often to send moves while dragging.
- Shadow-casting versus ray-casting for sight, and how fine-grained the sight mask is.
- How long signalling records live in Blobs and how players find a session (the change counter can carry a "live" flag so players need no extra calls).
- When spell areas clear.
- Exact names of new files (likely `src/app/03f-live-table.js` for the DM side and the player view, and `netlify/lib/live.mjs`).
- The project rules still apply: NEWS entry per shipped stage, `esc()` in every template, no inline event handlers, new localStorage keys in `BACKUP_KEYS` where they're saved data.

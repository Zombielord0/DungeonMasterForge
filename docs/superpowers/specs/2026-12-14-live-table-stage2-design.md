# Live table, stage 2: design (2026-12-14)

Status: **owner's request and decisions of 2026-12-14, design written, nothing built.** The plan is `docs/superpowers/plans/2026-12-14-live-table-stage2.md`.

Read first: the stage plan `docs/superpowers/specs/2026-12-08-live-table-design.md` (its stage 2 was "Measuring and spell areas"; this stage also takes on safety and connection work the owner asked for, plus status markers and dice, which pull a little of stage 4 forward) and `docs/features/live-table.md`.

**Built on top of the QA fix pass of 2026-12-14** (`live-qa-fix-brief.md`), which lands first on the same files:
1. the live map picture's fog mask is drawn on a fresh canvas;
2. QA-4: the hosting tab's `pagehide` sends a keepalive `DELETE /live` with its sid (a stale sid is ignored), the hosting tab sends a heartbeat about every 60 s, the server treats a session with no heartbeat for 3 minutes as off, and a player whose join fails because the table is off is told quickly ("The DM's table has closed");
3. aliased tokens go to players with a neutral kind;
4. name labels don't collide;
5. phone tokens are at most about 90% of a square;
6. the Join button looks like a main button.

Where this design names the heartbeat field, it calls it `beat`. Use whatever name the fix pass chose.

## Why

Stage 1 put the DM's map on players' screens. Playing a real session on it showed what's missing:
- the DM can't see who is connected or remove someone;
- a token the DM wants to keep secret still reaches players whenever its square is revealed;
- a short Wi-Fi blip freezes a player's map until they press Retry;
- players can't measure, show a spell's area, see conditions on tokens, or show their dice rolls on the table;
- nothing stops a hero from walking 120 ft in one turn.

Success: a DM runs a fight on the live table where players measure, drop a Fireball's area, roll from their phones and see Prone and Poisoned on the tokens. The DM can hide a lurking foe and remove a disruptive player. A player whose Wi-Fi blinks is back without touching anything.

## The owner's decisions (2026-12-14)

1. **Movement limit: warn, and let the DM enforce it.**
   - The drag shows the distance in red with "over your 30 ft speed", but the move is allowed by default.
   - A DM switch, **Enforce speed**, makes the DM's browser refuse moves past the token's speed.
   - During an active fight in the linked campaign, count everything moved since that player's turn began. Outside a fight, count per drag.
   - Speed comes from the character's sheet (`pcSpeed`). Party tokens moved under a grant use that token's own character (its owner's). Monsters and NPCs have no limit for players.
   - Refusals stay generic ("blocked"), except "over speed", which reveals nothing hidden.
2. **Who's connected.** The DM's live box lists the connected players, with name and connection state.
   - **Remove** drops a player and refuses their offers until the next Go live. That needs a server-side block list on the live record for the current sid, checked in `PUT offer`.
   - The DM gets a notice when a player drops or comes back.
3. **Hide or reveal single tokens.** Each token gets a "Hidden from players" switch (`t.hidden`) in the Run-mode token list. A hidden token is never sent to any player, whatever the fog. The TV hides it too. It's saved and backed up like `t.alias`.
4. **"The DM left, waiting…".** When the channel drops or the DM's table closes, players see that overlay instead of a frozen map, and rejoin by themselves when the DM comes back, including after a short Wi-Fi blip.
   - Fix the stage-1 deferred items: dropping a peer on `disconnected` is too quick, and after a blip the player has to press Retry.
   - Rejoining is bounded, with no constant polling. It builds on QA-4's heartbeat and quick close.
5. **Measuring, spell areas, status markers and dice on the map.**
   - **Measuring:** a ruler from a token or square, in feet on 5-foot squares, with the same diagonal rule as moves (5 × max(|dx|, |dy|)). It shows live to the measurer and can be shared while held.
   - **Spell areas:** cone, sphere/circle, line and cube, placed by players and the DM, using the 5e templates. Which squares are inside follows one documented rule. Areas show for everyone until the placer or the DM removes them, or until the next turn in an active fight (the exact clearing rule is the builder's call).
   - **Status markers synced with sheets:**
     - they come from the character sheet for heroes and from the fight window for foes (`m.conds`);
     - the DM sets them on any token, and players set them on their own tokens, which updates their own sheet;
     - players see condition names only, never HP numbers; Bloodied and Down stay as they are;
     - an aliased or hidden foe shows no markers that would identify it (the rule is the builder's call).
   - **Dice:** rolls already shared from sheets pop up as a small dice bubble over the roller's token for everyone at the table. A dice button on the player's bar rolls and shares through the existing shared-roll path, so the roll log, the DM and the activity feed all get it.

## Rules carried forward (not negotiable)

- No new polling during play. Everything in this stage travels over the DM's data channel. The only server calls are the new block route (a DM click) and the bounded rejoin after a drop.
- The DM's browser validates every message from a player: its type, the sizes of its fields, and a rate limit. Stage 1's `hello` and `move` get rate limits too.
- Names and any other text from another person are drawn as canvas text. Templates use `esc()`. No inline handlers.
- Phones: touch works everywhere, and controls are at least 44 px.
- Never send hidden information: room key text, HP, AC, notes, hidden tokens, foes on fogged squares, unfound secret doors, traps, a foe's real name or identifying markers behind an alias.

## The design

### 1. Guarding the channel (DM side)

Everything below adds messages from players, so the guard comes first.

- **Size:** on the DM's page, a text message from a player longer than 2,048 characters is dropped before `JSON.parse` (`LIVE_IN_MAX`).
- **Types the DM sends are refused from players:** `scene`, `map`, `nope`, `pulse`, `replaced`, `removed`, `bubble`, `rulers` (`LIVE_DM_ONLY`), like stage 1's reserved `peer`/`leave`/`blob`. Every handler also checks `LIVE.role`, so a DM-side handler never runs on a player's page or the other way round.
- **Rate limits** with one token bucket per player and message type (`liveRate(uid, type)`). Over the limit, the message is dropped. A dropped `move` gets one `nope` with `blocked`, at most once a second.

  | Type | Burst | Refill |
  | --- | --- | --- |
  | `hello` | 2 | 1 every 2 s |
  | `move` | 8 | 8 a second |
  | `ping` | 1 | 1 every 400 ms (stage 1's rule, moved into the bucket) |
  | `ruler` | 15 | 15 a second |
  | `area` | 3 | 1 every 2 s |
  | `areaDel` | 5 | 2 a second |
  | `roll` | 3 | 1 a second |
  | `dash` | 2 | 1 a second |
  | any | 60 | 60 a second, all types together |

- Field checks per message (integers in bounds, finite numbers, known enum values, string lengths) are listed under each feature. A message that fails them is dropped, and a `move` gets `blocked`.

### 2. Hidden tokens (`t.hidden`)

- **Run mode, token list:** each chip gets an eye button, `data-tokhide`, with `aria-pressed` and the label "Hidden from players" (`👁` shown, `🚫` hidden). It toggles `t.hidden = true`, or deletes the field, then calls `tokChanged()`.
- **Never sent:** `liveSceneFor` skips hidden tokens before any other check, party tokens included. A hidden token gets no marks, bubble, ruler start or area credit on players' screens.
- **One list for everything player-facing**, `tokenPublic()`: `tokenView()` without hidden tokens and without DM-only fields (`marks`). It's used by:
  - the TV picture (`hostFrameCanvas`);
  - the Player Display (`24-presentation-windows.js`, its dungeon `signature` and its `drawDungeon` call);
  - the live scene.

  DM views keep `tokenView()` and draw hidden tokens at 45% opacity with a dashed ring (`tokenDraw`, when `t.hidden` and the drawing isn't the player version).
- **Moves:** a hidden token doesn't block a player's move (the occupancy check skips hidden tokens). Otherwise a player could find it by trying squares. Two tokens may then share a square until the DM sorts it out, as with an invisible creature in 5e.
- **Grants:** a hidden granted token isn't in the scene, so the player can't move it. The grant stays and works again once the token is revealed.
- **Saved** wherever tokens are already saved: `dmforge.fog.v1` (`fogStorePut`), the campaign's map entry (`mapEntry` fog part), and the map editor's copy. So it's in backups and the DM's account like `t.alias`. No new keys.

### 3. Who's connected, and Remove

**DM's live box:** `#livePlayers` replaces the names in `#liveStatus`. It has one row per player who joined this session (`LIVE_PLAYER_NAMES`):
- the name (`esc`);
- the state: "connected", "reconnecting…" (the connection is unsteady and inside its 8 s grace), or "left";
- a **Remove** button (`data-live-remove`, 44 px on touch).

**Remove**, after the app's `confirmBox("Remove Pia from the table?", "They can't rejoin until you end the table and go live again.", "Remove")`:
1. `PUT /api/campaigns/:cid/live/block { sid, uid, on: true }`. On any failure, toast "Couldn't remove them. Try again." and stop, so the server refuses before the player is dropped.
2. `liveSend(uid, { t: "removed" })`, then `liveDrop(uid, peer)`.
3. The player leaves `LIVE_PLAYER_NAMES`, their move grants, their rulers and their areas.

**Server (live record):** the record gains `blocked: string[]` (account ids, at most 100). `POST` (a new sid) and `DELETE` clear it.
- `PUT …/live/block` (DM only) takes `{ sid, uid, on }`:
  - 409 if the sid isn't the current one;
  - 400 unless `uid` is a string of 1 to 64 characters and `on` is a boolean;
  - `on: true` adds the uid and deletes that uid's offer and answer;
  - `on: false` takes it off the list ("Let back in", shown on a removed row).
- `PUT …/live/offer` from a blocked player: 403 `{ error: "The DM has removed you from this table", removed: true }`.
- `GET …/live` adds `removed: true` for a blocked caller, so their banner and auto-join stay quiet.
- `GET …/live/answer` returns `null` for a blocked caller.

**Player on `removed`:**
- `LIVE.auto = false`, and the player leaves without starting a rejoin;
- the overlay says "The DM removed you from this table." with no Retry;
- the banner stays hidden while `GET live` says `removed`;
- after the DM's next Go live (a new sid), the banner returns and joining works.

**Notices to the DM** (toasts), not shown during the DM's own End:
- "Pia left the table" when a peer drops for good, after the grace period. A removed player gets no notice.
- "Pia is back at the table" when a uid already in `LIVE_PLAYER_NAMES` connects again.
- A blip that recovers inside the grace period gives no toast. The row just shows "reconnecting…" for a moment.

### 4. Steadier connections and "The DM left, waiting…"

**Grace period (both sides)** in `livePeerState(uid, peer, state)`, called from `onconnectionstatechange`:
- `disconnected`: mark the peer unsteady and drop it after 8 s (`LIVE_GRACE_MS`) unless it recovers;
- `connected`: cancel the timer and mark it steady again;
- `failed` or `closed`: drop at once;
- the data channel's `close` still drops at once, because a closed channel never comes back.

**The player's overlay** (`liveOverlay`) is decided by one state, `LIVE.why`:

| State | Text | Retry |
| --- | --- | --- |
| joining | "Joining the table…" | no |
| dropped (an unplanned drop after a join) | "The DM left, waiting…" (pulsing dots) | yes |
| off (`GET live` says off: the DM pressed End, or QA-4's quick close or heartbeat expiry) | "The DM's table has closed. You'll rejoin when the DM goes live again." | yes |
| removed | "The DM removed you from this table." | no |
| replaced | "The table is open on your other screen." | no |
| not live yet (never joined) | stage 1's text | yes |

The overlay covers the map, so a frozen map is never shown as if it were live. While unsteady (inside the grace period), only the top bar says "reconnecting…".

**Bounded rejoin:** after an unplanned drop with `LIVE.auto` on, `liveRejoin()` tries `liveJoin()` at 2 s, 6 s, 20 s and 60 s after the drop (`LIVE_REJOIN_MS`), at most once at a time.
- Each try starts with one `GET live`. If that says off or removed, the schedule stops.
- After the last try, the player waits for the change counter. The player's page goes back to its own 4-second counter checks as soon as the channel drops (stage 1). The DM's Go live, or another player's offer, rings the `live` topic, and stage 1's `liveOnPulse` rejoins.
- Nothing new polls. A "planned" drop doesn't start a rejoin: the player's own Leave, a new join replacing the old peer (`liveLeave` inside `liveJoin`), `replaced` or `removed`. `LIVE.quiet` is set while `liveLeave` runs.
- Worst case per drop: 4 `GET live`, 4 offers, and each offer's answer checks (at most 30 a try, as in stage 1). Usually the first try connects within a few seconds, because the DM's next counter tick answers the offer.

### 5. Measuring

**Rule:** squares are counted from square centres. Distance in feet = 5 × max(|dx|, |dy|) (`liveFeetSq`), the same rule as moves.

**The player's bar gets Measure.**
- Press on a token you can see, or on any square, then drag. A dashed line goes from square centre to square centre, with a label such as "25 ft". It's drawn on the canvas, as the move distance is.
- Release ends it. The ruler can end anywhere on the map, fogged squares included, since it only shows a number.
- **Share switch** in Measure mode (off by default, remembered for the session only). When on, the ruler is sent while held: `{ t: "ruler", map, x0, y0, x1, y1 }`, at most 10 a second, with `{ t: "ruler", off: true }` on release.
  - The DM's page checks the map id and that each value is an integer on the map.
  - It relays `{ t: "rulers", key, by, x0, y0, x1, y1 }` (or `{ t: "rulers", key, off: true }`) to the other players, never back to the sender. `key` is a per-session short id, never the account id.
  - A shared ruler disappears 5 s after its last update, even if the release was lost.
- **DM:** a 📏 Measure switch in the live box makes a drag on the DM's map measure instead of moving tokens or painting fog, with the same Share switch. A shared DM ruler is sent only if both end squares are revealed. Otherwise it stays on the DM's screen.

### 6. Spell areas

**Shapes** (geometry in squares; `x`, `y` is the point of origin; `dir` is in radians, 0 = east, π/2 = south):
- **Sphere** (also cylinder seen from above, and Circle): radius `size`. Origin on a grid corner.
- **Cube:** side `size`, axis-aligned, with its corner on the origin, growing into the quarter that `dir` points at. Origin on a grid corner.
- **Cone:** length `size`. Its width at any distance equals that distance (the 5e cone), so its half-angle is atan(½) ≈ 26.57°. Origin on a grid corner or the middle of a square's edge, whichever is nearer the press.
- **Line:** length `size`, width `width` (5 ft unless set, 5 to 30). Origin on a corner or edge middle, as for cones.

**Which squares are inside (the one documented rule, `liveAreaCells(a, W, H)`):**
- **A square is inside when its centre is inside the shape.**
- The edge counts as inside (with a 1e-9 allowance).
- The point of origin itself is not inside for cones and lines (the centre must be ahead of the origin, distance > 0).
- Line tie-break: a centre exactly on a line's side edge counts only on the line's left (seen along `dir`, the side where `−cx·sin(dir) + cy·cos(dir) > 0`). So a 5 ft line along a grid line is one square wide, not two.
- Walls don't stop areas in this stage. Stage 3 (sight) can clip them.

**Expected counts** (the checks use these):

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

The shapes are true shapes, while the ruler counts 5 ft per diagonal square. So a 30 ft line drawn diagonally covers 4 squares, but a 30 ft ruler drawn diagonally reaches 6. That's how the 5e templates sit on a grid, and the notes say so.

**Placing:**
- **Area** mode on the player's bar opens a small panel: four shape buttons, size in feet (a number box with − and + in steps of 5; Line also has a width), and "Your areas" with ✕ for each. Every control is at least 44 px.
- Press to set the origin (snapped as above), then drag to aim. Cones and lines turn freely, a cube picks its quarter, and a sphere ignores the drag. The preview shows the shaded squares and the outline. Release places it.
- Player → DM: `{ t: "area", map, shape, x, y, dir, size, width }`. The DM's page checks:
  - `shape` is one of the four;
  - `x` and `y` are multiples of 0.5 within 0…W and 0…H, and sphere and cube origins are whole numbers;
  - `dir` is a finite number;
  - `size` is a multiple of 5: cone, sphere and cube 5–120, line 5–300; `width` is 5–30, a multiple of 5;
  - the map id matches;
  - at least one of the squares touching the origin is revealed. Otherwise the answer is `nope` `blocked`, so a player can't probe fog with areas.
- The DM's page stores the area with its id, `by` (the player's name), `owner` (uid), `stamp` and `pin: false`.
- **Limits:** 3 areas per player (a 4th removes that player's oldest) and 30 on the table.
- **Removing:** `{ t: "areaDel", id }` from the area's own player. Anyone else's is ignored. The DM removes any area from the live box ("Areas on the table", ✕) or with a long press on it in Area mode.
- **Scene:** `areas: [{ id, shape, x, y, dir, size, width, by, mine }]`. Every browser works out the squares with the same `liveAreaCells`.

**DM's areas:** the live box has ◎ Area with the same panel, used on the DM's map. A DM area whose origin touches no revealed square is kept on the DM's screen only, and is sent once a touching square is revealed.

**Clearing (builder's call):**
- An area placed during an active fight records the fight's turn (`encounter id : round : turn key`). It clears when the turn changes (Next turn), unless the DM pins it (📌 in the live box, for lasting spells like Spirit Guardians or Cloudkill). Players can't pin.
- An area placed outside a fight stays until removed.
- Changing map or ending the table clears every area.

**TV:** the TV picture and the Player Display draw the areas players can see, as shaded squares and an outline (`livePublicOverlay`). Rulers aren't drawn on the TV: re-encoding a frame for every ruler move is too much.

### 7. Movement limit

**Speed** (`liveSpeedOf(pc)`): the walking speed the sheet shows. If the player typed one (`pc.speedManual`), `+pc.speed`; otherwise `pcSpeed(pc).speed`. That already counts grappled, restrained and the other speed-0 conditions, and exhaustion. Flying, swimming and climbing speeds aren't used in this stage.
- Party tokens get their character from the party entry's `pcId` (`partyPCById`). Under a grant, it's that token's own character, never the mover's.
- Monster and NPC tokens have no limit. A party token whose character isn't loaded has no limit either.

**The fight** (`liveFight()`): the linked campaign's encounter on the TV (`HOST.enc`) if its status is Active, otherwise the linked campaign's Active encounter with the latest `startedAt`, or none.

**What counts** (`LIVE_MOVED`: token id → `{ stamp, ft, dash }`):
- **In a fight, for a token whose party entry is in the turn order:** each accepted player move adds its feet to the token's count for the turn stamp `liveTurnStamp(c, e, partyId)`. That's `encounter id : round of that hero's latest turn start`. It's the current round if the hero's place in `encOrder` is at or before the current turn, otherwise the round before.
  - It's worked out from `e.round` and `e.turn` each time, so the count resets when the hero's turn begins, with no event hooks.
  - Moves made out of turn (reactions, a DM-granted shove) count toward that hero's latest turn.
- **Outside a fight, or for a token not in the turn order:** each move is judged on its own (one drag = one move message).
- **The DM's own drags never count.**

**Dash:** in a fight, the player's bar shows **Dash** for a hero they can move.
- It sends `{ t: "dash", id }`. The DM's page allows at most 2 per turn stamp (an action and a bonus action, for Rogues and others).
- Each Dash adds the speed once more to that turn's allowance.
- The DM gets a toast: "Pia dashes (Ilsa)".

**Warning (always):**
- Scene tokens that are party tokens and `canMove` carry `move: { speed, used, dash, fight }`.
- While dragging, the label reads "15 ft", or in a fight "15 ft · 25 / 30 ft this turn".
- When the total passes the allowance, the label and line turn red and say "35 ft · over your 30 ft speed". In a fight: "over your 30 ft speed this turn".

**Enforce speed** (`#liveEnforce`, `LIVE.enforce`, off by default and reset on each Go live):
- The DM's page refuses a move that would pass the allowance, with `nope` `why: "speed"`. The player gets the toast "That's farther than your speed.".
- The scene carries `enforce`, so the hint says "The DM enforces speed".
- **Order of checks** in `liveOnMove`: map id, lock, ownership, the target in bounds, then **speed**, then fog, floor, occupancy and walls (all `blocked`). The speed answer depends only on the token's own square, the target square and the speed, so it reveals nothing hidden.

### 8. Status markers

**What a marker is:** a condition name. The 14 conditions in `CONDS`, plus "Concentrating" and "Exhaustion n". It never carries a source, a DC, rounds, a save, a spell name or a note.

**Where they come from** (`tokMarks(t)`, on the DM's page):

| Token | Source |
| --- | --- |
| Hero (party token with a character) | the sheet: `pc.conds` keys, `pc.exh`, `pc.conc`; plus the active fight's `e.pcConds` for that party entry (the same merge as `tvInitRows`) |
| Foe linked to an encounter (`t.foeId`, `t.encounterId`) | that foe's `m.conds` keys, and `m.conc` → Concentrating |
| Any other token (NPC, a foe not in a fight) | `t.conds`, a list of condition keys saved on the token |

**Shown to players:** scene tokens get `marks: [names…]` (at most 8, each at most 24 characters).
- **Hidden tokens:** nothing, because they aren't sent.
- **Aliased tokens: only conditions anyone would see on the body.** That's Prone, Grappled, Restrained, Unconscious and Petrified (`LIVE_ALIAS_MARKS`). Concentrating, Charmed, Frightened, Poisoned and the rest would hint at what the creature is or what it can do, so they're held back. Bloodied and Down are unchanged.
- Drawn as small round badges with a short code (Pr, Po, Co, Gr…) along the top of the token, at most 3 plus "+n". Holding or hovering a token shows the full names under its name label, as canvas text placed by the fix pass's label placer.

**The DM sets markers:** each Run-mode token chip gets a ◉ button that opens a small chooser (an app dialog built with `esc()`, 44 px buttons) with the 14 conditions as toggles. Concentrating and Exhaustion are shown but not changed here; they're ended on the sheet or in the fight window. A toggle (`liveCondSet(t, k, on)`) writes to the source:
- **hero:** `pcCondToggle(pc, k, on)` (below), then save the sheet. On removal, the active fight's matching `e.pcConds` entries go too (`fightRemoveCond`), so the TV strip agrees.
- **linked foe:** `fightAddCond(c, e, w, { k, ends: "removed" })` or `fightRemoveCond` for every entry with that key, then `Store.save(c)`, and re-render the fight window if it's open.
- **other:** `t.conds` on the token, then `tokChanged()`.

**Players set markers on their own heroes:**
- A **Status** button on the player's bar opens the same 14 toggles for their selected hero (tokens with `mine`). Granted tokens aren't included; those belong to someone else's sheet.
- The toggle changes **the player's own sheet on their own page** (`pcCondToggle` on their character, found by the token's `cid`, which is sent only on `mine` tokens) and saves it the usual way. The marker shows on their own canvas at once.
- Everyone else sees it after the normal character sync. The DM's page gets the `chars` counter topic, reloads the party, and `liveRefresh()` sends new scenes. That takes a few seconds.
- Players never send condition messages over the channel, so the server's ownership check on character saves stays the only gate.

**Shared code:** the sheet's condition click handler (`13e-sheet.js`) moves into `pcCondToggle(c, k, on, cause = "other") → { ok, msg }` in `13c-dice-conditions-casting.js`. It covers species protection, `COND_INCAP` ending concentration and `pcRecompute`. The sheet, the table and the DM chooser all use it. The sheet still asks the cause for Unconscious when the species needs it. The table passes "other".

**The DM's page must reload the party while hosting:** `PULSE_LOAD.chars` in `src/portal.js` loads the party for a DM on `#party` or with an active fight; add "or hosting the live table" (`liveHosting()`). After `loadParty`, call `liveRefresh()`.

### 9. Dice on the table

**Bubbles:**
- When a player's roll is shared (`shareRoll` in `portal.js`, which already posts to the activity feed), the player's page also sends `{ t: "roll", cid, text }` if it's connected to the table (`liveRollOut`).
- The DM's page checks the message:
  - `cid` is a string of at most 64 characters and `Portal.ownerOf(cid)` is that player;
  - the character has a party token on the current map that isn't hidden;
  - `text` is a string, trimmed and cut to 80 characters, with control characters removed;
  - the rate limit.
- The DM's page then sends `{ t: "bubble", id: <token id>, text }` to every player whose scene holds that token, shows it on the DM's map, and adds it to the TV picture for 4 s.
- Bubbles are canvas text in a rounded box over the token, fading after 4 s. At most 2 show over one token.
- **Only shared rolls make bubbles.** A roll the player kept private shows nothing.
- The roll dock's tick now reads "Share my rolls with the DM and the live table". The owner asked for shared rolls to reach everyone at the table, so the wording must say so.

**The table's dice button** (🎲 on the player's bar) opens a panel:
- d4, d6, d8, d10, d12, d20 and d100;
- a count from 1 to 10 and a modifier from −20 to +20, with − and + buttons;
- for d20, Normal / Advantage / Disadvantage;
- Roll.

It rolls with `rollDice`, rolling twice for advantage or disadvantage. It logs on the player's selected hero with `rollLog(c, e)` (label such as "Table: 1d20+5"), which saves to the roll log and calls `Portal.rolled(c, e, { share: true })`. **Pressing the table's dice button always shares**, tick or not: a roll at the table is public by intent. So the activity feed, the DM and the bubble all get it.

The DM's own rolls don't make bubbles in this stage. DMs usually roll in secret.

### 10. What a player's scene holds now

`{ t: "scene", map, fog, tokens, locked, enforce, areas }`. Each token has:
- `id`, `name`, `kind`, `x`, `y`, `size`, `facing`, `pic`, `state`, `mine`, `canMove` (stage 1, with the fix pass's neutral kind for aliases);
- `marks` (always, maybe empty);
- `move` (party tokens the player can move);
- `cid` (only on `mine` tokens; the player's own character id).

Nothing else.

### 11. Messages added

| Type | From | What |
| --- | --- | --- |
| `removed` | DM | you were removed; don't rejoin |
| `ruler` | player | `{ map, x0, y0, x1, y1 }` or `{ off: true }` |
| `rulers` | DM | another person's shared ruler: `{ key, by, x0, y0, x1, y1 }` or `{ key, off: true }` |
| `area` | player | a new area (fields above) |
| `areaDel` | player | `{ id }`, own areas only |
| `dash` | player | `{ id }` |
| `roll` | player | `{ cid, text }` |
| `bubble` | DM | `{ id, text }` |
| `nope` | DM | `why` may now also be `speed` |

### 12. Saved data

- Tokens: `t.hidden` (boolean) and `t.conds` (condition keys), saved with tokens in `dmforge.fog.v1`, map entries and backups, like `t.alias`.
- No new localStorage keys. Everything else (areas, rulers, budgets, the block list on the client, Enforce speed) lasts one live session only.
- Server: the live record's `blocked`.

## Builder's calls (Claude's, for the owner to check on the preview)

1. **Speed** is the walking speed shown on the sheet: a typed speed wins, otherwise `pcSpeed`, which already applies speed-0 conditions and exhaustion. Other movement modes aren't used yet.
2. **"The active fight"** is the encounter on the TV if it's Active, otherwise the linked campaign's most recently started Active encounter.
3. **Turn counting:**
   - it's per token, and resets when that hero's turn begins, worked out from the round and whose turn it is;
   - out-of-turn moves count toward the hero's latest turn;
   - tokens not in the turn order are judged per move;
   - the DM's own drags never count.
4. **Dash:** a Dash button on the player's bar during a fight, at most twice a turn, each adding the speed once. The DM is told. Without it, Enforce speed would block a legal Dash.
5. **Check order:** the speed check runs before the fog, floor, token and wall checks, and uses only the token's square, the target and the speed. So "over speed" can never tell a player anything about hidden squares.
6. **Hidden tokens don't block players' moves**, so they can't be found by trying squares. A hidden hero is hidden from everyone, its owner included (the owner's words: "never sent to any player").
7. **DM views** draw hidden tokens faded with a dashed ring. The TV and the Player Display never draw them.
8. **Remove:**
   - the block list lives on the live record and lasts until the next Go live (End, or a new sid);
   - "Let back in" undoes it within the session;
   - the server is told first, so a fast rejoin can't slip in.
9. **Grace:**
   - 8 s on `disconnected`; immediate on `failed`, `closed` or a closed channel;
   - toasts only for drops that last, and returns.
10. **Rejoin:** tries at 2, 6, 20 and 60 s after a drop, each starting with one `GET live` and stopping when the table is off or the player was removed. After that it waits for the change counter. Nothing polls.
11. **Spell-area rule:**
    - a square counts when its centre is inside the true shape, edges included;
    - the origin isn't inside a cone or line;
    - a centre exactly on a line's side edge counts on the left side only;
    - origins snap to grid corners (sphere, cube) or corners and edge middles (cone, line);
    - areas ignore walls until stage 3.
12. **Areas are true shapes;** the ruler counts 5 ft per diagonal square (the owner's rule for moves). A diagonal line covers fewer squares than a diagonal ruler of the same length. Roll20 can instead make spheres square; see the questions.
13. **Area limits:**
    - cone, sphere and cube 5–120 ft; line 5–300 ft long and 5–30 ft wide;
    - 3 per player (the oldest goes) and 30 on the table.
14. **Area clearing:**
    - in a fight, at the next turn change unless the DM pins it;
    - outside a fight, when removed;
    - every area clears on a map change or End.
15. **Area origins** must touch a revealed square, for players (otherwise refused) and for the DM (otherwise kept on the DM's screen until revealed).
16. **Rulers:**
    - shared only with the Share switch on, and only while held;
    - they can end anywhere;
    - a DM's ruler is shared only when both ends are revealed;
    - a shared ruler vanishes 5 s after its last update.
17. **Markers:**
    - the 14 conditions are toggled on the table; Concentrating and Exhaustion are shown but changed only on the sheet or in the fight window;
    - aliased tokens show only Prone, Grappled, Restrained, Unconscious and Petrified;
    - no marker ever carries a source, DC, rounds or note.
18. **Players' marker toggles** change their own sheet on their own page. Others see the change after the normal character sync (a few seconds), not instantly. That keeps one writer per sheet and the server's ownership check as the gate. The DM's toggles on a hero write the party sheet the way the fight window already does.
19. **Dice:**
    - bubbles only for shared rolls;
    - the roll dock's tick wording now names the live table;
    - the table's dice button always shares;
    - the DM's rolls make no bubbles;
    - a bubble lasts 4 s, with text cut to 80 characters.
20. **The TV** draws areas and dice bubbles, not rulers or token markers. Its turn-order strip already lists conditions when a fight is on the TV.
21. **Channel guard:**
    - the rate-limit table above;
    - player messages over 2 KB are dropped;
    - DM-only message types are refused from players;
    - every handler checks its role.
22. **New code file** `src/app/03i-live-marks.js` for the shared pure rules: feet, areas, area checks, marker names and codes. Both sides use it.
23. **New check** `npm run test:live2` (`test/e2e/live-table2.cjs`, port 8885), so `test:live` stays stage 1's and neither file grows past easy reading.
24. **`pcCondToggle`** is pulled out of the sheet's click handler so the sheet, the table and the DM's chooser change conditions the same way.

## Questions for the owner (none blocks the build; each has a default above)

1. **A hidden hero:** hidden from everyone, its owner too (built that way, following "never sent to any player"). Should the owner still see their own hidden hero, for a scouting rogue?
2. **Sphere shape:** true circles (built), or Roll20-style squares that match the 5-ft diagonal ruler?
3. **Dash button:** added so Enforce speed doesn't block a legal Dash. Keep it, or leave Dash to the DM switching Enforce off?

## Tests

- `npm run test:live2` (new, port 8885): two players (Pia, Rex) and the DM, as in `test:live`. Each feature's checks are listed in the plan, and each fails before its task.
- `npm test`: the block route, `removed` on `GET live`, and blocked offers and answers.
- `npm run test:live`, `test:live-integration`, `test:tv`, `test:fight`, `test:sheet`, `test:share` and `test:pulse` stay green.
- The security reviewer runs on the whole stage: it touches `netlify/`, `src/portal.js`, other people's text and rolls, and what players receive.

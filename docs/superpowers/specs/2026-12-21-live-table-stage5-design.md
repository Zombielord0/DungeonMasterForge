# Live table stage 5: staying connected, table tools, doing more on the map

Approved by the owner on 2026-12-21 (in chat: "Apply fixes 2,3,4 add the suggestions and apply the lighter map updates", then "Skip guest link"). The guest view-only link is **not** part of this work.

## Why

From the 2026-12-21 review of the Dungeon Map and Live table: a session should keep running through slips and weak connections, and players should be able to do more themselves without waiting on the DM.

## Goals

Three stages, each tested, reviewed and pushed to the one open pull request as one preview build.

### Stage A: staying connected

1. **Keep the DM's screen awake while live.** While hosting, ask the browser for a screen wake lock (`navigator.wakeLock.request("screen")`), ask again when the tab becomes visible, release it on End. Browsers without it keep today's warning. No setting.
2. **Resume the same table after a reload.** A reload still ends the server session (the connections die with the page). When the same tab comes back within 3 minutes, signed in as the same DM of the same campaign, it opens the same map in Run mode and goes live again by itself; players already rejoin by themselves. The one-session settings come back with it: movement lock, Enforce speed, movement grants, spell areas (the DM's and pinned ones; players' areas keep their owner), the removed list stays on the server only if the session is the same, so it is not restored. Kept in `sessionStorage` (`dmforge.liveResume.v1.<user id>`: this tab only, never in backups), written whenever one of those settings changes, removed by End, by "The live table has closed" and by a takeover from another tab. A DM who pressed End never resumes.
3. **Send only newly revealed squares.** Today every fog change re-encodes and resends the whole player-safe picture (up to 4096 px) to every player. Instead: the first picture a player gets for a map is the whole player-safe picture as now. After that, when squares become visible to that player, the DM's browser sends a **patch**: the bounding rectangle of the newly visible squares, cut from the player-safe picture (hidden squares inside the rectangle still blacked out), with its place. The player's page draws the patch onto its copy of the picture. Squares that become hidden again are never "un-sent": the fog mask already covers them (as today). Fall back to a whole picture when the patch would cover more than half the map, when the map, its size or its look changes, when found secret doors change the base picture, and for a player who has no picture yet. The safety rule stays: a player's device never receives pixels of a square that player may not see.

### Stage B: table tools

4. **Bring everyone here.** A DM tool in Run mode: click a spot, every connected player's view centres on it (keeping their zoom) with a short ring. Sent only for squares the player can see; otherwise that player's view doesn't move.
5. **End turn.** In a fight, the player whose hero's turn it is gets an **End turn** button on the table. The DM's browser checks it really is that player's hero's turn, then advances the fight exactly as the DM's Next turn does. The DM can switch this off in the Live table box (on by default); off hides the button.
6. **Connection help.** When a join fails, the cover says why in plain words (the table is off; you're not in this campaign; your network blocked the connection, try Wi-Fi or another network; the DM's browser didn't answer) instead of one generic line. The DM gets **Test my connection** in the Live table box: it reports whether a direct connection is possible and whether the relay is set up, without starting a table.

### Stage C: doing more on the map

7. **Players open doors.** Only with dynamic lighting on (doors only matter there). A player can open or close a door next to their own hero (within 1 square, on a revealed square, not during movement lock). The DM can lock any door (🔒 in the Doors tool; a locked door refuses with the same `blocked` answer as everything else) and has one switch "Players can open doors" (on by default).
8. **Drawing on the map.** Freehand marks. The DM can always draw (a Draw tool in Run mode). Players can draw only while the DM's switch "Players can draw" is on (off by default). Marks fade after 30 seconds; the DM has Clear all. Nothing is saved. Limits per player and overall, like areas. Each mark carries the drawer's colour, never an account id. A player's marks are only relayed where the points are on squares the receiving player can see.
9. **Several floors.** In Build, a staircase on one saved map can be linked to a staircase on another saved map (both ways). In Run, **Take the party down / up** on a linked staircase switches the DM's map to the linked one, moves the party tokens to the linked staircase, and every player's table follows without ending the table. Links are saved with the map entries (and so in backups and the account).

## Non-goals

- The guest view-only link (owner: skip).
- The relay setup itself (the owner adds the two Netlify settings).
- Changing what players are allowed to see. Every rule under "Never sent to players" in `docs/features/live-table.md` stays.

## Anti-goals

- Any message that lets a player learn about a square, wall, door, foe or name they couldn't already see. New refusals use the existing single `blocked` answer.
- New polling. Everything new travels over the data channel; the only new server call is none (Test my connection uses the existing `GET /api/live/ice`).
- New localStorage keys for session-only state.

## Constraints

- The DM's browser is the authority: every player message is checked there, sizes and counts are bounded, text is cleaned (`liveCleanText`), and the player's page validates everything it receives.
- The TV keeps getting finished pictures only.
- New saved fields (door locks if saved, floor links) need a place in the existing saved records, `pcEnsure`-style care for older saves, and no new backup key unless a new localStorage key is added.
- Each stage adds its own check (`test:live5a`, `test:live5b`, `test:live5c`), a What's-new entry, and notes in `docs/features/live-table.md`.

## Approaches

- **Lighter updates:** (a) patches cut from the player-safe picture (picked: keeps the safety rule, small change on the player's side); (b) send the whole unfogged picture once and only masks after (rejected: hidden art would be on the player's device); (c) fixed tiles with per-tile ids (more bookkeeping for little gain over rectangles).
- **Resume:** (a) go live again by itself from a tab-only snapshot (picked: connections can't survive a reload anyway, and players already rejoin by themselves); (b) keep the server session alive across the reload (rejected: the pagehide end is what tells players the DM left; removing it brings back the "DM is live" banner for a closed tab).
- **Floors:** (a) links between saved maps (picked); (b) several floors inside one map record (rejected: every map tool assumes one grid).

## Left to the builder

Message names and shapes, exact limits, wording, where the new buttons sit in the existing boxes, and how patches are queued behind a picture that is still being sent.

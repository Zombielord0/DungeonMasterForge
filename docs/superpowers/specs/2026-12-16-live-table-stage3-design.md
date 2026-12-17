# Live table stage 3: dynamic lighting (design, 2026-12-16)

Part of `2026-12-08-live-table-design.md`. Owner's answers (Alex, 2026-12-16) are in "Decisions".

## Intent
Each player sees only what their hero can see (walls, doors, light, darkvision), instead of only the DM's painted fog. The DM stays in charge: fog still hides things, and lighting is optional per map.

## Decisions (owner)
1. **Fog and lighting both apply.** A square is shown to a player only if the DM's fog reveals it **and** their party can see it (or has seen it before).
2. **Seen-before areas are on by default** (greyed, no tokens on them). The DM can turn it off per map.
3. **Lights:** a short list (Candle 5/5, Torch 20/20, Light spell 20/20, Lantern 30/30, Daylight 60/60 ft, bright/dim) plus a custom radius.
4. **Picture maps with no walls get no lighting**, only the DM's fog. The DM is warned plainly: *lighting only works if you map out the walls yourself* (map editor tracing). Generated and drawn maps have walls already.
5. **Stage-2 change:** a hidden hero is visible to its own player (still hidden from everyone else and from the TV).

## Anti-goals
Never send a player: squares they can't see (the picture itself is baked black there), tokens out of their sight, DM fog state beyond their mask, door/light positions, walls. No polling; sight is worked out in the DM's browser.

## Approach (chosen)
Sight is worked out in the DM's browser and each player gets **their own mask**:
- `fog` in their scene = DM fog ∩ squares that player has ever seen (so the baked picture only grows as they explore; it is re-sent only when it grows, after the existing settle delay).
- `lit` = squares visible right now. The player's page greys squares that are in `fog` but not in `lit` (seen-before), or blacks them when the DM turned seen-before off.
- Tokens are sent only when on a `lit` square (party tokens always, as before).

Rejected: sending the full picture and shading on the player's page (leaks the map); a per-move picture re-encode (too heavy on phones).

## Rules
- **Walls:** the map's wall list (`mapVttWalls`: generated, drawn, VTT-imported or traced picture maps) plus **closed doors**. Doors start closed; the DM opens and closes them (Doors tool or list). Found secret doors act as doors.
- **Visibility:** a ray from the viewer's centre to a square's centre must not properly cross a wall. A wall square is shown when a visible floor square touches it.
- **Light level** of a square = best of the map's ambient (Dark / Dim / Lit) and any light source in line of sight (bright out to its bright radius, dim out to bright+dim). A viewer sees a bright or dim square, and a dark one only inside their darkvision (parsed from the sheet's species/features; DM can override per token). A hero always sees their own square.
- **Sources of sight:** a player's own (or DM-granted) hero tokens. A player with none sees what the party sees.
- **Lights:** on tokens (`t.light = {b,d}` in feet) and placed on the map (`light.lights`).
- **View as player:** the DM picks a hero and the DM map shows that hero's mask.
- **TV:** with lighting on, the TV's picture uses the party's combined sight (union of all hero tokens, with the party's seen-before).

## Saved data
Per map, in the existing fog store entry (`dmforge.fog.v1`, already in backups): `l` = `{ on, ambient, seen, lights, open }`, and `v` = each player's seen-before mask (account id → encoded mask). Token `t.light` lives with tokens. No new localStorage key.

## Limits (stated to the owner)
Doors block sight only, not movement (the move check still uses walls). Light colours and bright-vs-dim shading are not drawn. Walls are ray-cast against square centres, so very thin gaps (diagonal corners) are treated as closed.

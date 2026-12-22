# Map exits: linking maps without stairs (design, 2026-12-22)

## Intent

The owner, 2026-12-22: "We should be able to link maps without stair cases as well in case rooms dont all fit on one map."
Stage 5C linked a staircase on one saved map to a staircase on another. A dungeon that is simply too big for one map (a
corridor running off the east edge, a cave mouth, an imported picture cut in two) has no stairs to link. An **exit** is a
place the DM marks on a map so it can be linked the same way.

## What the owner approved

- The Floors box in Build is renamed **Linked maps**. It has an **Add an exit** button: press it, click a square on the
  map, give the exit a short name ("East corridor"). Works on generated maps, drawn maps and imported pictures.
- Each exit has the same picker stairs have. An exit links to an exit **or a staircase** on another saved map of the same
  campaign. The link is written at both ends; one place leads to one place.
- In Run the button reads **Take the party to "map" (exit name)**; stairs keep "down / up". It opens the other map, puts the
  heroes at the linked place and the free squares around it, reveals the squares around it, and a live table's players
  follow by the usual map change.
- The DM sees a small numbered marker on their own map (Build and Run). **Players and the TV never see an exit and never
  learn a link exists** until the DM uses it.
- Exits are saved with the campaign's saved map entry. The DM can rename, move or delete one; deleting removes its link at
  both ends. Exits stay where they are when a generated map's level changes.
- Accepted limit: the heroes arrive together at the exit, not in formation.

## Approaches considered

1. **Exits as markers the DM places (chosen).** A named square on the saved map entry. It reuses everything stairs already
   have (the picker, the two-way link, Take the party, pruning), works the same on all three kinds of map, and the DM can
   see and manage what they made.
2. **Linking any two squares ad hoc** (pick a square here, a square there, no marker). Fewer things to name, but nothing on
   the map shows where a link is, there is nothing to rename or move, and a link to a bare square can't be offered in
   another map's picker.
3. **Finding exits at the map's edge automatically** (corridors that reach the border). Generated maps rarely run corridors
   to the border, drawn maps would need rules for what counts, and an imported picture has no floor data at all.

## Data

- `c.maps[i].exits = [{ id, x, y, name }]` on a saved map entry: at most 24, `id` a short string unique on that map, `x`/`y`
  whole squares inside the map, `name` at most 40 characters. Always read through `mapExitsOf(m)`, which drops anything else.
- Links keep their shape, `links: [{ x, y, to, tx, ty }]`. An end is valid when a staircase **or an exit** is on that square
  (`mapPlacesOfEntry`). No new storage key: the campaign's own data, so backups and the account copy carry it.

## Decisions on the open points

- **A map that isn't saved yet:** the box says to save it first; Add an exit only appears for a saved map. Nothing is held
  in memory that could be lost.
- **Where an exit may go:** on generated and drawn maps only on a floor square (the heroes have to stand there); on an
  imported picture any square of its grid. Not on a staircase (link the stairs) and not on another exit.
- **Saved again:** the entry keeps its exits (those still inside the map). Exit links are never moved by `mapLinksCarry`.
- **A copy** (Duplicate, or a map saved under a new name): starts with the exits and no links, as stairs do.
- **Moving an exit** keeps its link; both ends are updated.
- **Arriving:** the room or stretch of corridor the exit is in is revealed; on an imported picture the area its walls
  enclose, or a small circle when it has no walls.

## Non-goals

- Formation on arrival, moving only some heroes, or players using an exit themselves.
- Showing exits to players, on the TV, in exported pictures, VTT files or map files.
- Exits on World-place maps (only a campaign's saved maps), and links between campaigns.

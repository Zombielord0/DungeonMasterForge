# Live table: handoff after stage 2, and the plan from here (2026-12-16)

This file is for the next chat (human or Claude) that picks up the Live table.
Read it first, then `docs/features/live-table.md` (how it works today) and
`docs/superpowers/specs/2026-12-08-live-table-design.md` (the whole design, all stages).

## Where things stand

| | |
| --- | --- |
| Pull request | **PR 41** (`ui/production-audit`), open, not a draft. The Live table's long-running PR. |
| Preview | https://deploy-preview-41--dungeonmasterforge.netlify.app |
| Last code commit | `c0088c2` "Live table stage 2: notes and news" (also on `ccr-7dce7d7f-xkq4on`) |
| `main` | Untouched. **Never merge or push to `main` without asking the owner in that chat.** |
| Stages done | 1 (the table itself) and 2 (measuring, spell areas, markers, dice, who's connected, hidden tokens, steadier connections, movement limit) |
| Next stage | 3: dynamic lighting (below) |

### Stage 2 in one paragraph each

- **Channel guard** (`03f-live-net.js`): per-type rate limits and sizes; DM-only message types; handlers looked up as own keys only.
- **Hidden tokens** (`t.hidden`): never sent to players, the TV or the Player Display (`tokenPublic`).
- **Who's connected / Remove / Let back in**: server block list (`PUT /api/live/block`, at most 100), toasts for drops and returns.
- **Dropped connections**: 8 s grace (`LIVE_GRACE_MS`), player rejoins up to 4 times (`LIVE_REJOIN_MS`), "The DM left, waiting…".
- **Shared rules** (`03i-live-marks.js`): feet, spell-area squares (centre rule), marker names and codes.
- **Measuring**: rulers, optional Share (re-sent every 2 s, gone 5 s after the last update).
- **Spell areas**: cone, sphere, line, cube; in a fight unpinned areas clear on the next turn or when the fight ends; DM pins with 📌.
- **Movement limit**: red warning past speed; DM's "Enforce speed"; per-turn count in a fight; Dash.
- **Markers**: synced with sheets and the fight window (`pcCondToggle`, `tokMarks`, `liveCondSet`).
- **Dice**: shared rolls bubble over the roller's token for 4 s; 🎲 panel at the table.

### Checks on `c0088c2`

- `npm test`: 501 / 501.
- `npm run test:all`: 110 / 111. The one failure, `test:ru-qa-visual` (phone-320-sheet 1.55 % over a 1.2 % limit), also fails on PR 41's own code without stage 2; stage 2 changed no sheet styling. Baseline **not** regenerated.
- Live checks: `npm run test:live`, `test:live2` (port 8885), `test:live-qa`, `test:live-integration`.
- Security review: PASS, no findings. Code review (Sonnet): PASS with 4 minors (listed under "Known limits" in the feature notes).

### Waiting on the owner (built with a default; change only if they say so)

1. A hidden hero is hidden from its own player too. (Alternative: the owner still sees it, faded.)
2. Spheres are true circles on the grid. (Alternative: squares, as some tables play.)
3. The Dash button stays.

Also waiting: their feedback from the preview.

### Small things left on purpose

See "Known limits (stage 2)" in `docs/features/live-table.md`. The ones most likely to come up:
- "← Back" on the player's view doesn't leave the table.
- No long-press to remove an area on the DM's map (✕ in "Areas on the table" instead).
- A removed player loses extra tokens the DM granted; after "Let back in" the DM grants them again.
- Every encounter edit refreshes the table (debounced; fine for now).

### Working notes for the next builder

- The stage 2 work was built in a worktree on branch `pr41-fixes` tracking `origin/ui/production-audit`. A fresh chat should simply check out `ui/production-audit` and pull.
- The stage 2 ledger (`.superpowers/sdd/2026-12-14-live-table-stage2/progress.md`) is gitignored scratch and won't exist in a new container; everything that matters from it is in this file and the feature notes.
- Push to PR 41 only when a stage (or an owner-approved fix batch) is finished, tested and reviewed. Merge `origin/main` into it now and then.
- The security reviewer runs on every live table change (it shows one person's things in another person's browser).
- **Player-safe scene rule** (`liveSceneFor`): never send room key text, HP, AC, notes, hidden tokens, foes on fogged squares, unfound secret doors, traps, or a foe's real name behind an alias.

## The plan from here

### Before stage 3 (small, only if the owner asks)

- Answer the three questions above; change code only where the owner picks the alternative.
- Fix anything the owner finds on the preview (tests and reviews as usual, then push to PR 41).
- Optional: a QA pass on the live table (`qa-tester`, area "live table stage 2"); relay findings and wait.
- Optional: refresh the `test:ru-qa-visual` baselines on PR 41 (separate from the live table; ask first).
- Not done yet from stage 1: the relay must work on the preview before customers rely on it (owner sets up Cloudflare TURN and a spending cap; see "Setting up the relay" in the feature notes).

### Stage 3: dynamic lighting (from the design)

Goal: each player sees only what their hero can see, Roll20-style, instead of the DM's hand-painted fog.

Scope from the design: **walls, sight, darkvision, light sources, doors, seen-before areas, and "view as player"**. The TV becomes a live viewer here, because the party's combined sight then differs from the DM's fog.

Proposed tasks (to be turned into a full plan after a design session with the owner, using `superpowers:brainstorming` then `superpowers:writing-plans`):

1. **Walls for every map kind.** One wall list per map: generated, drawn and VTT maps already have walls; traced walls for picture maps (`03c`). Doors as wall segments that open and close (DM toggles; players see them open).
2. **Sight per token** (new file, e.g. `03j-live-sight.js`): shadow-casting on the grid from each hero, blocked by walls and closed doors. Pure functions with unit-style checks, like `03i`.
3. **Light and darkvision.** Light sources on tokens and on the map (torch 20/20, lantern 30/30, light spell, etc.); bright, dim and dark; darkvision from the character sheet (species and features), turning dark into dim.
4. **Seen-before areas.** Squares a player's hero has seen stay drawn greyed, without tokens on them; saved per map.
5. **The player-safe scene with sight.** `liveSceneFor` sends only tokens on squares that player's heroes can see now (party tokens still always shown), plus the seen-before mask. The DM's fog still overrides (fogged = hidden).
6. **"View as player"** on the DM's map: pick a hero and see exactly what that player sees.
7. **The TV as live viewer**: party's combined sight, from the same scene builder, never DM-only data.
8. **Performance on phones**: recompute sight only when something moves or a door or light changes; cap map size; measure on a 4–12 player table.
9. **Notes, NEWS, tests** (`test:live3`, its own port), reviews, push to PR 41.

Questions for the owner before planning stage 3:
- Does the DM's hand-painted fog stay alongside lighting (both apply), or does lighting replace it on maps with walls?
- Should seen-before areas be on by default?
- Lights: a short fixed list (torch, lantern, Light spell, Daylight) or DM-typed radii?
- Picture maps without traced walls: light only, or no lighting at all?

Netlify cost: stage 3 should add no polling; sight is worked out in the DM's browser and sent over the data channel as now.

### Stage 4: fights on the table (after stage 3)

Turn order on every player's table view (names, whose turn, round, Bloodied/Down, condition names, never a foe's note), the active token highlighted, condition badges (partly done by stage 2's markers), and handouts popping up over the table.

### Later

Minis (standees or 3D figures) drawing the same table: positions, sizes and `facing` are already kept apart from how tokens are drawn.

## Paste-ready prompt for a new chat

> Pick up the Live table in Dungeon Master's Forge. Check out branch `ui/production-audit` (PR 41) and pull. Read `docs/superpowers/plans/2026-12-16-live-table-handoff.md` first, then `docs/features/live-table.md`. Stages 1 and 2 are done and pushed. Next is stage 3 (dynamic lighting): start with a design session with me (brainstorming), ask me the four stage 3 questions in the handoff, then write the design and plan, and build it task by task with reviews. Push to PR 41 only when the stage is finished, tested and reviewed. Never touch `main` without asking me.

# Live Table: Realms Unbound release handoff

## Integration

PR #40 carries the remote Stage 1 from PR #38 (source `f9466949476144f365af42a203edb620fa280f40`). PR #39 is already in PR #40's ancestry; no second redesign merge is needed. Keep #38/#39 as source references until #40's replacement has been accepted. This work does not merge or deploy production.

- **Remote**: Dungeon Map → Run → Go live. The host's signed-in campaign players join the Live Table from their own devices. The map, fog, and own-token movement are the Stage 1 scope.
- **At the table**: Present to players uses independent local windows. The remote connection does not depend on opening a local display, and the DM pop-out can still control fog and ping the remote table.
- **Combat**: Encounters → Show players remains the existing campaign turn-order share. It is not yet a panel inside the remote Live Table. World map broadcast inside Live Table is also not yet implemented.
- Preview introductions use their own `forge-live-preview-v1` Blob store; the production service uses its own store after an approved release. No TURN setup or plan change is performed by this integration.

## Before release

1. Confirm focused browser/API checks, full two-shard CI, and the exact matching Netlify preview. Use isolated signed-in campaign accounts with two players on separate devices; test Start, Join, fog and tokens, Lock, reconnection, End, and campaign isolation. Confirm the local Dungeon and World pop-outs still work while hosting remotely.
2. Test the same session on Wi-Fi and cellular/a restrictive network. Validate the configured TURN relay using the owner-approved relay setup and spending cap in [the Live Table guide](features/live-table.md); a local direct connection does not certify external reachability.
3. Add an in-table initiative panel, consuming the existing player-safe turn-order view rather than DM encounter records. Then add a separate World view using the existing found-place-only rendering. Dungeon and World must remain selectable without resetting the hosted encounter; don't give the browser unrevealed art or DM notes.

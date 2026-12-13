# Live Table: Realms Unbound release handoff

## Integration

PR #41 (`ui/production-audit`) is the sole preview target for this work. PR #38 is no longer a target; do not merge or deploy production as part of preview validation. The Live Table integration stays in DungeonMasterForge and uses the Realms Unbound preview deployment.

- **Remote**: Dungeon Map → Run → Go live. The host's signed-in campaign players join the Live Table from their own devices. Players can move their own heroes; during a live session the DM can also grant/revoke a selected player control of specific extra tokens. Grants are session-only.
- **At the table**: Present to players uses independent local windows. The remote connection does not depend on opening a local display, and the DM pop-out can still control fog and ping the remote table.
- **Combat**: Encounters → Show players remains the existing campaign turn-order share. It is not yet a panel inside the remote Live Table. World map broadcast inside Live Table is also not yet implemented.
- Preview introductions use their own `forge-live-preview-v1` Blob store; the production service uses its own store after an approved release. No TURN setup or plan change is performed by this integration.

## Before release

1. Local build, API suite, and the signed-in browser integration pass, including grant scoping, movement lock, revocation, and session cleanup. Confirm full two-shard CI and the exact matching Netlify preview after the PR #41 update. The full WebRTC browser suite has a local ICE connection limitation and must be judged by CI/real-device results.
2. Use isolated signed-in campaign accounts with two players on separate devices; test Start, Join, fog and tokens, grant/revoke, Lock, reconnection, End, and campaign isolation. Confirm the local Dungeon and World pop-outs still work while hosting remotely.
3. Test the same session on Wi-Fi and cellular/a restrictive network. Validate the configured TURN relay using the owner-approved relay setup and spending cap in [the Live Table guide](features/live-table.md); a local direct connection does not certify external reachability.
4. Add an in-table initiative panel, consuming the existing player-safe turn-order view rather than DM encounter records. Then add a separate World view using the existing found-place-only rendering. Dungeon and World must remain selectable without resetting the hosted encounter; don't give the browser unrevealed art or DM notes.

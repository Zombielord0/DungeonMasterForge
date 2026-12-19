# Private characters and campaign copies

**Private characters** is available from the setup screen and account menu. Private sheets are stored in the signed-in account and remain outside every campaign. Existing campaign sheets can be explicitly saved as private copies; unsigned browser sheets are not uploaded automatically. No character export or reimport is required.

From a saved sheet, choose **Add to campaign by code**, enter the party code and the player name, and confirm the copy. The server reads only the requesting account's selected stored sheet and validates the destination’s campaign rules before adding it. The campaign gets a separate sheet owned by that player. Changes to either sheet do not change the other. Reusing the same private sheet and code does not overwrite an already-active campaign copy. The player may open the campaign through the normal account menu. Removing a campaign copy from its party does not affect the private sheet.

Private sheets are a separately listed collection in the existing per-account store, without a schema change or migration of old sheets. The campaign does not get access to the vault or other sheets. Conflicting private saves fail rather than silently overwriting a different device’s sheet. A failed save is shown in the account badge and blocks switching away; full offline recovery is not part of this change.


For DMs, choose the edition and character rules during campaign creation. When using 2024, Standard, Mixed, and Gestalt-only modes are available, with an optional allowed Gestalt variant. These rules are ready before the first player enters the code. To change Gestalt rules for an existing campaign, use the Tracker linked under Party → Campaign Tracker. A save there updates the server immediately and confirms success or offers a retry; a different local Tracker does not change that party.

## Choosing a character when joining (2026-12-18)

A player who joins a campaign by code for the first time is asked which character to bring (`showPartyPick` in `src/portal.js`). The `join` API answers `joined: true` only when the account wasn't a member before, so returning players, rejoins and the DM aren't asked. The window lists the player's own sheets already in that campaign but not in the party (they join with `changeParty`) and their private characters (copied in through `join-with-character`, the same route as **Add to campaign by code**). **Make a new character** opens the forge and sets `S.autoParty`; the next character saved there (`keepPC`, or an import's `importCommit`) joins the party through `Portal.draftSaved`, once, and only in that campaign. **Not now** changes nothing. Check: `npm run test:join-pick`. Browser checks that join a campaign press Not now straight after joining.

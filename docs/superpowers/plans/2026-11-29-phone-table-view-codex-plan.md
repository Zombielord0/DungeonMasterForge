# Dungeon Master Forge phone table view implementation plan

Prepare the installed Forge to pick up releases without a reinstall, then make spells, rolls, abilities, and HP easy to reach during play. Use the existing character sheet and its game rules for both screen sizes.

## Starting point

The design is at `docs/superpowers/specs/2026-11-29-phone-table-view-design.md` on `claude/trusting-wright-323xqi` at `6a92d66`. The design branch adds only that document to `main`. At the time of planning, PR #30 was the open Forge PR and its branch, `feature/lair-boss-encounters`, was at `ebbc453`. That branch already has sheet ordering, a Return to Fight control, and an awaitable character save task. [Design spec](https://github.com/Zombielord0/DungeonMasterForge/blob/6a92d66e413f7cf822aeb11d9bed8f2b91d06a49/docs/superpowers/specs/2026-11-29-phone-table-view-design.md) · [PR #30](https://github.com/Zombielord0/DungeonMasterForge/pull/30)

Work from a fresh checkout of the current open PR branch, or from current `main` if a new draft PR is needed. Bring over the source spec from `6a92d66` with the tested batch. Before editing, record the current Zook sheet on a phone and laptop and identify any baseline test failures in the touched areas. Keep the two parts in separate commits so each can be tested and reviewed on its own.

## 1. Add the update prompt

1. **Identify the running build.** In `tools/build.mjs` and `src/index.html`, emit the same deterministic build ID in the page and a small `/forge-version.json`. Include the app shell, fingerprinted assets, service worker, and inputs to the separate portal bundle so HTML-only, CSS-only, and portal releases are detectable. Ignore the generated version file and `public/compendium-coverage.json` in `.gitignore`. Serve the version JSON with `Cache-Control: no-store` in `netlify.toml` and let it bypass the cache in `src/sw.js`. Keep offline navigation and the existing API and sign-in cache exclusions working.
2. **Check while the app is visible.** Extend the install code in `src/app/18-news.js` to compare build IDs at launch, on foreground resume, and about every 30 minutes while visible. Coalesce overlapping checks. An offline response, failed fetch, or malformed version response ends that check and allows a later retry. Show a polite, non-modal “A new version of the Forge is ready” bar with a **Reload** button when the build changes. Use an explicit click to initiate reload, including when the service worker activates on its own.
3. **Finish saves before reload.** In `src/app/04-storage.js`, drain the 600 ms `Store.save` queue and any in-flight writes before checking the `Cloud` account-sync queue. In `src/portal.js`, reuse PR #30’s `saveTask` and version-conflict handling for the separate 700 ms character queue. Cover writes queued while a save is in flight. Review `pcPersist` in `src/app/09-character-sheets.js` for browser-only sheets and drafts. Use the existing local save path where it durably records the edit. Keep Reload pending while an applicable save or conflict is unresolved. If a write fails or times out and edits are still at risk, keep the page open and show a retryable status. Keep unfinished form or dialog input on screen until the player can finish it.
4. **Verify the update end to end.** Serve real builds A and B on the same origin with the worker active. On the same build the bar stays hidden. Switch the server to B and simulate returning to the foreground. Verify that the bar appears once, A stays open, and Reload opens B with recent edits intact. Cover a queued character edit, a Tracker edit, an in-flight save with a newer edit, an unresolved save failure, and an offline reopen. Use the existing fake sign-in and local campaign server for signed-in cases. A player still running a build from before the update prompt will need one ordinary reopen or reload to receive it.

## 2. Build the phone table view from the existing sheet

Use the existing `max-width: 600px` breakpoint. When a character sheet is open, show one bottom tab bar and a sticky top strip. Keep the Forge header and app menu reachable. Use the existing turn-order banner for players and provide a visible **Return to fight** control when the sheet was opened from Run Fight.

| Area | Controls and information |
| --- | --- |
| Top strip | Character switcher, current and max HP, one-point HP −/+, temp HP, AC, speed, conditions, and concentration. |
| Play | Ability checks and saves, initiative, attacks, abilities and remaining uses, and rest controls. |
| Spells | Slot counters, prepared and known spells, innate grants, and the existing spell detail and Cast flow. Give a noncaster a clear empty state. |
| Skills | Skill checks, passive Perception, proficiencies, and languages. |
| Gear | Equipped items, inventory, and coins. Show equipped items and coins first, with the full inventory available below. |
| More | Features and traits, notes and backstory, and a collapsible Character setup area with level, multiclass, subclass, alignment, player, XP, and campaign actions. |

1. **Group the rendered sections.** In `src/app/13e-sheet.js`, give the sections stable group identifiers and render them once through `renderRosterMain` and `rosterHTML`. Keep the existing field IDs, delegated handlers, roll and cast dialogs, and desktop section order. Apply phone grouping without overwriting `dmforge.sheetLayout.v1` or the character’s saved attack, ability, feature, and spell ordering in `13i-reorder.js`. Make `sheetJump()` activate the target tab before opening a folded section or scrolling to it. Coordinate with `19-fold.js` and route and sidebar navigation.
2. **Connect the switcher and tab state.** Reuse `#rosterList`, Forge, Import, and draft controls. The switcher opens those tools from the strip when a sheet is present. Keep onboarding controls available for an empty roster. Start on Play and remember the selected tab per saved character in browser UI preferences, outside the sheet data and backups. Restore it after refresh, switching characters, and a layout change. Use labeled tabs, visible focus, and hidden inactive panels that keyboard and assistive-technology users can skip.
3. **Wire vitals to the current sheet logic.** Share the existing current-HP adjustment path for the number input and the new buttons, including bounds, concentration checks, and the transition to or from 0 HP. Keep temporary HP visible and use the existing condition and concentration controls. Preserve focus after a sheet redraw so players can press an HP button repeatedly. Keep the existing Rolls controls reachable in Play and give expanded roll history space clear of the bottom tabs and turn-order banner.
4. **Fit the content to the phone.** Use the stone-and-gold palette, compact rows, and touch targets of at least 44 × 44 CSS pixels. Account for the phone’s safe areas and on-screen keyboard. Make the inventory editable on narrow screens and keep long lists in their own tab. Measure each tab using the imported Zook Ranger fixture on the iPhone 13 viewport. Target about 1.5 viewport heights for each tab in its default state, with more scrolling allowed for a long inventory or expanded details.

## Verification and delivery

| Check | Pass condition |
| --- | --- |
| Update and persistence | The two-build test proves click-to-reload, latest-build detection, and save recovery. Offline launch and account/campaign isolation still work. |
| Phone play | On iPhone 13 and at a narrow phone width, the strip stays visible, top and bottom controls stay clear of content, HP ± works, and tabs restore for two different characters. Exercise an attack, an ability use, initiative, a skill roll, a spell cast that spends a slot, and opening a condition or concentration control. |
| Navigation | Forge, Import, and draft actions open from the switcher. The app menu opens with usable focus, shared turn order remains reachable, and Run Fight can open an authorized player sheet and return to the same fight. |
| Desktop and boundary | Verify 600 and 601 px, resizing across the breakpoint, and the laptop layout. Confirm desktop section and list ordering, keyboard navigation, and the character-sheet workflows. |

Add focused Playwright checks for the two-build update and the phone tabs. Update legacy phone selectors to assert the new controls while retaining coverage of their workflows. Run the existing `test:assets`, `test:sheet`, `test:layout`, `test:sidebar`, `test:qabrowser`, `test:cast`, `test:sync`, `test:share`, `test:pulse`, and `test:fight` checks. Finish with `npm run build`, `npm test`, and `npm run test:all`. The full runner picks up new `test:*` scripts automatically.

Codex will implement and self-review each diff, including cache boundaries, save durability, escaped shared character text, and campaign permissions. If the local environment cannot run the browser suite, use the existing GitHub Actions Checks workflow on the same commit planned for preview. Record the exact commit, test results and retries, and the phone measurements. Add a short player-facing entry to the existing What’s New list with each release batch.

Send the tested batch to the open PR or draft preview and verify that Netlify serves the expected build. Use test accounts for a phone player walkthrough and a laptop regression check. Check installed-app resume on iOS when a device is available, and report the environments actually verified. Production deployment is a separate approval step.

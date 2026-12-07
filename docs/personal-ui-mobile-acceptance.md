# Personal layouts and phone usability

Use the character sheet’s mobile Table View as the benchmark: important actions first, readable grouped controls, and no hidden capability just because the screen is narrow. Preserve existing desktop behavior where it already works. This document is an implementation and validation checklist, not a record of tests passed.

## Character sheet Layout Edit

- Keep layout preferences personal. Changing order, size or visibility must not edit the character, change game effects or alter another player's or DM’s view.
- Offer a clear entry and exit, accessible move and resize controls in addition to drag handles, a way to restore every hidden section, and a reset to the default layout.
- Keep mobile readable even when the desktop layout has several columns. No gesture-only controls, clipped controls, or inadvertent editing while scrolling.
- Check both Standard and Gestalt sheets. Reload should restore the chosen layout while leaving HP, spells, equipment and character data unchanged. Tablet/phone rotation must not discard changes.
- Device-local preferences are the first increment. Account sync is separate: use private display preferences rather than campaign or character records, preserve a local offline fallback, isolate preferences by account on shared devices, and verify sign-out/sign-in isolation. Do not advertise cross-device support until that portion passes.

## Phone validation by surface

| Surface | Phone acceptance check |
| --- | --- |
| Character and builder | Switch Standard/Gestalt and Play/Skills/Spells/Gear/Notes; keep actions, text, saved progress and current selection accessible after rotation. |
| Compendium | Search and filter with one hand, use the existing edition and campaign source scope, open details, close or return without losing the search. |
| Campaign Tracker and DM Settings | Find the current campaign, create/join/leave through named controls, and edit DM-only options without affecting permissions or losing unsaved edits. |
| Adventure and encounters | Start manual or generated workflows, edit and save text, and access combat controls without permanent overlays covering content. |
| Maps and atlas | Preserve the map canvas and gestures; keep unrelated drawers and toolbar controls reachable and closeable without blocking pan/zoom. |
| Homebrew, tools and generators | Make filters, forms, import and results usable at phone widths, while keeping advanced options discoverable and lossless. |
| Main navigation and account | Reach every allowed tool, see the active view, and keep party/account controls and dialogs accessible. |

For each surface, check a narrow portrait layout, a short landscape layout, and desktop; verify keyboard focus, labeled controls, touch targets and that page-level horizontal scrolling is not necessary. Where dense content needs horizontal scrolling (e.g. a map or rules table), contain it within that component. Test the actual entry point without writing to production. Focused checks are not a substitute for the full preview and cumulative acceptance gates.

## First phone audit and next screens

- Compendium: the first phone batch covers search/filter fit, 20-result phone pages, top and bottom navigation, and controls in the reference dialog. Focused portrait, short landscape and desktop tests also cover keyboard focus and unchanged campaign source filtering.
- Campaign Tracker: the initial 390 px view has no page-wide overflow and its initial controls are touch-sized, but the 14-section strip has no scroll indicator. Keep the most-used actions visible and put the rest in a discoverable More menu without replacing route or campaign state.
- DM Settings: phone jump buttons lead to active campaign sourcebooks, Gestalt, or future defaults without remounting forms. Use signed-in DM and player fixtures to check rotation, unsaved choices, role restrictions, and live rules sync. Offline smoke is not an acceptance substitute.
- Spells: the standalone 390 px list shows 24 px Unfold all and 28 px level controls. The next slice enlarges phone targets, makes level filters keyboard-operable, and keeps focus on the spell card when it is opened or closed. Check the same search and character after rotation and confirm opening details does not prepare the spell.

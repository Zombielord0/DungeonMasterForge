# Realms Unbound redesign · Character Play view

**For feature review, use the [native Forge sheet candidate](native/NATIVE-SHEET-REVIEW.md).** The HTML below is the earlier isolated design fixture, not a replacement for the Forge sheet.

Open [index.html](index.html) locally. The prototype runs offline, with no build, dependencies, or account. Play opens first; try a Roll button, expand Conditions on mobile, switch characters, then return to the original sheet to see condition isolation. Arrow keys and Home/End move between sheet tabs.

## What changed from Characters Stage 4

- Tap or keyboard-activate the Initiative tile to roll. Results appear under vitals, use the active sample’s modifier, and clear when switching characters.
- One compact header: portrait placeholder, identity, HP, AC and initiative. The roster opens on demand, and character setup is not part of the turn flow.
- Desktop opens a framed ability/attacks/conditions view. Phone puts attacks immediately after the tabs, keeps touch targets large, and starts Conditions and Ability Scores collapsed. The fixed bottom bar keeps Characters, Compendium, Spells and More visible, separate from the sheet tabs.
- Aged gold frames mark the panels, with quieter inner rows and crimson reserved for selection and roll controls. The inactive Player Tools entries are visibly borderless.
- Uses the approved Stage 4 frame, textures and roster edge art from the Realms Unbound Complete Project Handoff. Without a photo, the portrait shows initials. Tap the portrait frame to add, replace, or remove a JPG, PNG, or WebP; the standalone demo saves it only in this browser.

## Integration boundary

This is a design prototype, not a patch to the live Forge. Character records and rolls are synthetic; there is no persistence, live authentication, actual rules engine, export, or deletion. The mobile player-tool buttons show prototype-only notices for screens that are not connected. The Spells notice can open the current character’s spell tab.

When integrating, use the handoff’s **Stage4-extracted** candidate and recheck its baseline. Bind the design to the native roster, vitals, attacks, initiative, conditions, rest and edit/export/delete handlers. Keep direct links, role permissions, and existing data/storage unchanged. Verify both rulesets, Standard and Gestalt, account/campaign isolation, mobile reload, keyboard focus, and full application regression before preview acceptance. Do not ship the demo data.

## Standalone verification

Run `python verify.py` with Playwright and Chromium installed (optionally set `CHROMIUM_BIN`). Verified in Chromium at 320, 390, 700, 768, 1440 and 2560 CSS pixels: first-screen attacks, no horizontal overflow, touch targets, keyboard tabs, fixed mobile navigation, roll output, condition isolation, roster switching and dialog dismissal. This is not Forge regression coverage.

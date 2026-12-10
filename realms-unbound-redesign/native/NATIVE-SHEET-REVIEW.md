# Native character sheet review: larger portrait and existing controls

This is the actual Forge character sheet with the redesign layered on it. The
standalone `index.html` design demo is not the feature baseline. The separately
delivered native review HTML shows browser captures from the built app.

## What changed

- The phone portrait frame grows from 44 px to about 90 × 112 px at a 390 px
  viewport. Tap View to see it in a large, proportions-preserving viewer.
  Owners can still change or remove the image there. Viewing an already-visible
  portrait does not grant edit access.
- The phone’s bottom Sheet shortcut resumes the active sheet instead of opening the gallery. The Characters entry and roster button still open the gallery.
- The gallery Edit shortcut opens the existing name field on mobile Standard
  sheets, including its formerly collapsed setup panel. For Gestalt it opens
  the native Change build editor and keeps that editor's existing rules.
- The desktop overview's section shortcuts open the native destination when
  folded. No rules, new permissions, or separate character store were added.

## What stays native

| Area | Existing controls still used |
|---|---|
| Play | HP and conditions, Initiative where supported, rolls and attacks, ability scores, feature uses, rests |
| Spells | Rules details, preparation and casting, spell slots and class-specific sources |
| Skills | Skill and save rolls, proficiencies |
| Gear | Inventory, equip and unequip, attunement, magic-item effects and rolls |
| More / desktop panels | Progression, features and traits, level/build editing, notes, import/export, and character management |
| Gestalt | Both tracks, shared and class-specific features and resources, native character export |

Play keeps its existing 2.2-screen maximum; it measured 1,320 px at 664 px
against the pre-compact 1,875 px baseline. Portrait enlargement does not change
record or image-size limits.

Focused browser coverage includes native armor and weapons, spell preparation and casting, JSON/PDF import, mobile reflow, rotation and saved-sheet resume, as well as both Gestalt tracks. These are local checks, not a full release certification.

## Apply and validate

Use the pinned Stage 4 handoff, then apply both prior patches
(`stage4-initiative.patch`, `stage4-compact-and-portraits.patch`) in order.
Run `git apply --check` for `stage4-larger-native-portrait.patch` before applying.
The three patches are reviewable layers; do not apply them to an unrelated
branch or over simultaneous native changes without rebasing. Full cumulative
and exact hosted preview validation still precede release.

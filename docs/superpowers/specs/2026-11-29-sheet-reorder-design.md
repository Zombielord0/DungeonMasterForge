# Rearranging the character sheet (2026-11-29)

## Why
A player asked to reorder inventory (done with ↑ ↓ on each row). The owner then asked that **everything** on the sheet can
be moved: the boxes themselves and the entries inside lists, with arrows or drag and drop. The move controls must look
different from the gold ▼ that folds a box.

## Owner's choices
- Both the sheet's boxes and the entries in its lists move.
- **Box order is each person's own:** it applies to every sheet they open, in their browser. The DM and each player keep their
  own layout; nobody changes anyone else's.
- **Arrows and drag:** ↑ ↓ everywhere (phones and laptops), and drag and drop on laptops.

## Boxes
- Every top-level box of the editable sheet (`rosterHTML`) gets `data-box="<key>"`: vitals, skills, attacks, abilities,
  spells, invocations, profs, gear, features, equipped, notes (and any later box).
- After the sheet is drawn, `sheetLayoutApply()` moves the boxes into one container in the saved order. The container is a
  two-column grid on laptops; boxes that sat side by side before (skills, attacks, features, equipped) take one column,
  the rest the full width. On phones everything is one column, as now.
- The order lives in `dmforge.sheetLayout.v1` (an array of keys). It's a UI choice, so it isn't in backups and isn't synced,
  like `dmforge.side.v1`. Keys it doesn't know keep their default place; keys no longer drawn are skipped.
- Each box title gets the same thin grey ↑ ↓ as the inventory, plus a grip (⠿) to drag by on laptops. A "Reset box order"
  button at the end of the sheet puts the default back.

## Entries in lists
- ↑ ↓ (and drag on laptops) for the Attacks, Abilities, Features & Traits and Prepared spells lists. Inventory already has them.
- These lists are worked out from the character (`pcAttacks`, `pcAbilities`, the features, `c.prepared`), so the order is
  kept as names in `c.order = { attacks: [...], abilities: [...], features: [...], spells: [...] }` and applied with a stable
  sort when drawing. New entries go after the ordered ones in their usual place; names no longer there are ignored.
  Prepared spells move within their spell level.
- `c.order` is saved with the character (so the player and DM see the same order), kept by `pcLevelTo` and set up by
  `pcEnsure`.

## Tests
- Boxes: ↑ ↓ move a box and the order survives a reload; drag moves one; Reset puts it back; another account's layout is
  untouched; the arrows keep the small buttons' height; no page widening on phones.
- Lists: ↑ ↓ on attacks, abilities, features and a prepared spell; the order is saved on the character and survives a
  level-up.

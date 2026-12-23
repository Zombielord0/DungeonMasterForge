# Live table: dim light drawn dim, and torches that can be changed (2026-12-23)

Owner: "It looks like changing the brightness of the torches does nothing" → "Sounds right, build it".

## What was wrong (each reproduced in `test:live3`'s setup before any code)

1. Bright and dim looked the same. `liveSightMask` marks a square seen when its light level is above 0, and players get a yes/no `lit` mask, so a 20/20 torch and a 40/0 one draw the same.
2. A light only mattered on Map light Dark. `liveLightCompute` skips lights on Bright, and on Dim every square is already level 1 and all are seen, so with a yes/no mask Dim looked exactly like Bright.
3. The kind menu only set what the *next* placed light would be. A placed light could only be clicked away and placed again.
4. Picking "Custom…" changed nothing until a number field was edited.

## Design

### A. Dim light is drawn dimmer

- **Rules (`03j`).** New `liveSightLevels(idx, viewer, levels, isFloor)`: for each square 0 (not seen), 1 (seen, dim) or 2 (seen, bright). A floor square in line of sight is 2 on bright light, 1 on dim light, and 1 when it has no light but lies inside the viewer's darkvision (5e: darkness inside darkvision is seen as dim). The stage 3 spec only says a dark square is seen inside darkvision, so this adds a shade, not a new vision rule. Dim light inside darkvision stays dim (5e would call it bright; left out to keep "Map light Dim" visible for the whole party, see "Left open"). A wall square takes the best level of the seen floor beside it. The viewer's own squares are always seen, at least dim. A blinded viewer sees its own squares, dim. `liveSightMask` is now `liveSightLevels` turned into yes/no, so who-sees-what is exactly as before.
- **Light (`03k`).** `liveLightCompute` is unchanged: it already applies lights on Dim as well as Dark (best of ambient and each light), and on Bright every square is level 2 and lights are skipped. Hidden tokens' lights stay left out. It now hands out each token's levels (`sight(t)`) beside the yes/no `mask(t)`.
- **Per player.** `liveLightFor`, `liveLightTv` and `liveLightViewAs` return `{ fog, lit, dim }`. `dim` is a yes/no mask: 1 only where `lit` is 1 and the best level any of that viewer's heroes sees is 1. So `dim ⊆ lit ⊆ the DM's fog`: there is never a value for a square the player doesn't see now.
- **Sent.** The scene gets one more field next to `lit`: `dim`, the same run-length text as `fog` and `lit` (values 0/1 only, same 400,000 character cap). It is left out when no square is dim. Nothing else is new: no light positions, reaches, kinds, walls or levels.
- **Player's page (`03h`).** `dim` is dropped unless it is a string within the cap; when drawing it is used only if it decodes to the map's size, and a square is shaded only where `fog` and `lit` are both 1. A missing or bad `dim` draws exactly today's picture. Shade: `rgba(5,6,12,.36)` over the square, under the tokens (remembered squares stay at `.62`, so the order is bright, dim, remembered, unseen).
- **TV.** `hostFrameCanvas` draws the same shade (`rgba(5,6,12,.36)`) over the party's dim squares after the map is drawn (`liveTvDimPaint`); the picture's size and type don't change. Remembered squares on the TV stay as they are today (not shaded).
- **View as.** The DM's overlay shades that hero's dim squares `rgba(0,0,0,.3)`.
- Token visibility (`here` in `liveSceneFor`), doors (`liveDoorsFor`), patches and the player-safe picture do not read `dim`.

### B. Change a placed torch

- `LIVE_LSEL`: the selected light (the object in `HOST.light.lights`), DM-local: not saved, not in the resume snapshot, never sent. `liveLightSel()` returns it only while it is still in the list and the tool is on.
- With Place torch on: a click on a placed torch selects it; a click on an empty square places one with the menu's choice and selects it (60 cap kept; at the cap nothing is selected); a click off the map's squares, turning the tool off, or another map deselects.
- While one is selected the menu and the Custom numbers show its reach and change it live; **Remove** (`#liveLightRemove`) and Delete/Backspace (focus in `#mapWrap`, not in a field) take it off.
- The selected torch gets a white ring with a dark edge round its square on the DM's overlay.
- Touch keeps the deferred tap already used by the tool.

### C. Custom applies at once

Picking Custom shows the numbers and uses them straight away (for the next torch, and for the selected one). Number edits apply on `input`, cleaned by `liveLightCleanFt`; 0 and 0 is ignored (use Remove).

### D. The Bright hint

`#liveLightBrightHint`: "Torches only show when Map light is Dim or Dark.", shown only while Map light is Bright.

## Left open

- 5e also treats dim light inside darkvision as bright. Not done: with a darkvision party Map light Dim would look bright around every hero.
- (Changed in review, the same day.) On the TV remembered squares now get a darker shade (`.5`) whenever lighting is active (Keep ticked or not), so a square never brightens when the party leaves it. Typed Custom numbers wait 400 ms (or Enter, or leaving the field) instead of applying on every keystroke.

# Plan: dim light and changeable torches (2026-12-23)

Design: `docs/superpowers/specs/2026-12-23-live-table-dim-light-design.md`. Test-first; one check at a time; `test:live3` (port 8884).

1. Reproduce the four findings in `test:live3`'s setup (a scratch script), note the numbers.
2. Checks in `test/e2e/live-table3.cjs`, seen failing: pure `liveSightLevels`; a 20/20 torch's outer ring dim and a 40/0 torch all bright for a player (decoded masks and a pixel); Dim differs from Bright; `dim ⊆ lit ⊆ fog` and no light coordinates in anything sent; a hidden token's light adds nothing; a malformed `dim` falls back; TV picture dim darker, same size and type; select and change, Remove, Delete; Custom at once; the Bright hint; touch tap selects. Rewrite the old "clicking it again removes" check.
3. `03j`: `liveSightLevels`, `liveSightMask` from it.
4. `03k`: lights on Dim, `dim` masks, `liveTvDimPaint`, View as shade, selection, Remove, keys, UI. `03g`: `sc.dim`. `03h`: validate and draw. `03-dungeon-map.js`: the TV call. `index.html`: Remove button, hint, wording.
5. Time `liveLightCompute` and the per-player work on a big map before and after.
6. NEWS, `docs/features/live-table.md`, `CLAUDE.md`.
7. Run one at a time: live3, live, live2, live4, live5a, live5b, live5c, tv, mapzoom, map, layout, news, `npm test`.

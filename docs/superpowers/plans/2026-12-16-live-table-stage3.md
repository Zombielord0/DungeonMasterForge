# Live table stage 3 plan (2026-12-16)

Design: `docs/superpowers/specs/2026-12-16-live-table-stage3-design.md`. Check: `npm run test:live3` (own port 8884).

1. **Pure sight rules** `src/app/03j-live-sight.js`: wall index, ray test, `liveSightMask`, light levels, darkvision parse, mask merge. Test them in the page with hand-made maps.
2. **Map settings and saving** in `HOST.light`, saved in the fog store (`l`, `v`); door list for generated and drawn maps; walls + closed doors (`liveLightWalls`).
3. **Scene**: per-player mask, `lit`, token filtering, seen-before growth, picture baked from the player's mask; hidden hero visible to its owner.
4. **Player view**: grey seen-before, black the rest.
5. **DM tools**: Lighting panel (on/off, ambient, seen-before, wall warning), Doors and Lights tools on the map, token light picker, View as player.
6. **TV**: party-combined mask in `hostFrameCanvas`.
7. **Notes, NEWS, tests**, code review, security review, push to PR 41.

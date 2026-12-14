# Realms Unbound visual baseline

Run with the repository's Playwright Chromium version and a consistent Linux
font environment. The browser uses DPR 1, a fixed date, reduced motion and
deterministic offline character/map fixtures. No account or external service is
used. Browser accessibility checks also run without the visual flag.

```sh
npm run build
node test/e2e/qa-access-visual.cjs
node test/e2e/qa-access-visual.cjs --visual
```

The same two runs as npm scripts: `npm run test:ru-qa-access` (accessibility and
the design-audit checks, part of `npm run test:all`) and `npm run test:ru-qa-visual`
(adds the screenshot comparison).

**`test:ru-qa-visual` is not part of `npm run test:all` (2026-12-14).** It gives
the same answer every run, but four baselines are out of date, so it fails until
they are reviewed and regenerated:

- the three `*-map` screens (1.4–2.4% changed): the Player Screen card's text now
  describes Go live as well as Present to players (the live table merge);
- `phone-320-sheet` (6.3% changed): the sheet's top card sits about a pixel
  lower from the HP row down.

Run it on its own with `npm run test:ru-qa-visual` (or `npm run test:all --
ru-qa-visual`). Once the owner accepts the new screens, regenerate them with the
update flag below and add the check back to `test:all` by removing it from
`MANUAL` in `tools/test-all.mjs`.

The visual check compares Home, an actual character sheet, the Compendium
reader and a generated map in a short desktop window (874×420), a narrow phone
(320×568), and phone landscape (844×390). It allows a small tolerance for minor
raster variation, but rejects significant color/position changes. On failure,
the current screenshot is saved to `.dev/qa-visual/` (or `RU_VISUAL_ACTUALS`).
The checked-in JPEG baselines are review aids, not substitutes for functional,
accessibility, phone, or TV checks.

After an intentional change, compare the failed image to its approved baseline.
Regenerate only when the new visuals are accepted:

```sh
node test/e2e/qa-access-visual.cjs --update-visual
```

Never run the update flag automatically in a pull-request test. Review the
changed baseline images with the associated visual change.

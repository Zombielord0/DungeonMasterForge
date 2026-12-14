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
the design-audit checks) and `npm run test:ru-qa-visual` (adds the screenshot
comparison). Both are part of `npm run test:all`.

The visual check compares Home, an actual character sheet, the Compendium
reader and a generated map in a short desktop window (874×420), a narrow phone
(320×568), and phone landscape (844×390). It allows a small tolerance for minor
raster variation, but rejects significant color/position changes. On failure,
the current screenshot is saved to `.dev/qa-visual/` (or `RU_VISUAL_ACTUALS`).
The checked-in JPEG baselines are review aids, not substitutes for functional,
accessibility, phone, or TV checks.

On 2026-12-14 the owner approved new baselines for the three `*-map` screens (the
Player Screen card now describes Go live as well as Present to players) and
`phone-320-sheet` (the sheet's top card sits about a pixel lower). The other
eight were left as they were.

If a check is ever too unsteady to run in every full run, add its name to
`MANUAL` in `tools/test-all.mjs`; a name filter (`npm run test:all -- <name>`)
still runs it.

After an intentional change, compare the failed image to its approved baseline.
Regenerate only when the new visuals are accepted, then keep only the screens
that were meant to change (`git checkout` the others):

```sh
node test/e2e/qa-access-visual.cjs --update-visual
```

Never run the update flag automatically in a pull-request test. Review the
changed baseline images with the associated visual change.

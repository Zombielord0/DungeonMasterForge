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

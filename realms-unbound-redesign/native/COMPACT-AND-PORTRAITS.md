# Native Forge follow-on: compact phone Play and character portraits

Apply `stage4-compact-and-portraits.patch` **after** the Stage 4 Home and
Characters installers and `stage4-initiative.patch`. The original Stage 4
checkout is pinned to PR #39 commit
`b76bef8fc864a6bd3d7d04fa21742f6ecf0f668f`. Check for drift before applying
anything to a newer branch. No deployment is included.

```powershell
git apply --check 'C:\path\to\stage4-compact-and-portraits.patch'
git apply 'C:\path\to\stage4-compact-and-portraits.patch'
npm run build
npm run test:home
npm run test:phone-table
npm run test:gestalt-sheet
```

- On phones, show the existing live sticky vitals once rather than duplicating
  them in the overview. Keep attacks, initiative, dice and active abilities
  directly available. Ability score editing now lives under the Vitals, scores,
  conditions & rests disclosure; its fields and event handlers are unchanged.
- Import, replace, or remove a portrait from the frame of an editable Standard
  or Gestalt sheet. JPG, PNG and WebP up to 12 MB are decoded locally,
  re-encoded at up to 512 px on the longer edge and bounded before saving.
  Both layouts contain the entire image, without crop or stretching.
- The actual Forge candidate stores the resized portrait in the character's
  existing record. It follows that character's existing sharing and file
  export settings. No new API or storage service is required. The standalone
  demo saves portraits in that browser only and has no account connection.
- The underlying Stage 4 Play height check was 1,875 px on a 664 px viewport.
  This candidate measures 1,252 px on the same fixture without loosening the
  height limit. Phone tabs, sticky controls, and scaling breakpoints are tested.
- This is local candidate evidence, not full cumulative or hosted preview
  validation. Production, PR #39, and the existing app preview are unchanged.

# Native Forge follow-on: one-tap Initiative

This is a **source patch**, not a deploy. It applies after the Home and Characters
Stage 4 installers in the Complete Project Handoff, in an isolated checkout of
PR #39 base `b76bef8fc864a6bd3d7d04fa21742f6ecf0f668f`. Do not apply the
patch to a bare PR #39 checkout; it expects Stage 4's overview to exist.

From the Stage 4 checkout, with an absolute path to the patch:

```powershell
git apply --check 'C:\path\to\stage4-initiative.patch'
git apply 'C:\path\to\stage4-initiative.patch'
npm run build
npm run test:home
npm run test:phone-table
npm run test:gestalt-sheet
```

The overview uses the existing standard-sheet Initiative control, including its
advantage/disadvantage, roll log, resource effects, and roll-sharing behavior.
It does not alter the roller or character model. The native sheet control stays
in place; the duplicate Stage 4 overview shortcut is removed. If the sheet has
no enabled native Initiative control, the overview shows a read-only tile.
No sample character or roll code from the standalone prototype is included.
Gestalt's existing behavior is unchanged.

Full cumulative regression and a matching Netlify preview remain required before
release. This patch does not change PR #39 or the live Forge by itself.

## Local verification, December 10, 2026

- Built the complete Stage 4 Forge plus this patch from the pinned source.
- Home/Characters: 45 checks passed. The 2014 desktop keyboard roll and 2024
  phone tap each added exactly one roll using the native advantage mode; modifier
  and total matched the native log, and disabled controls stayed read-only.
- Gestalt sheet: 56 checks passed. Mobile resume: 5 checks passed.
- The phone-table height gate failed at the same 1,875 px on both unmodified
  Stage 4 and Stage 4 plus this patch (664 px viewport, 2.2-screen maximum).
  Compacting the native Play panel is still needed; that gate was not loosened.

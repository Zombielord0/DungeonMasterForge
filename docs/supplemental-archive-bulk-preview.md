# Supplemental archive bulk update — Preview #48

One combined preview update on top of the original spell pilot `b5483c8`.
The separately reviewed content is linked to the same catalog, not installed in
one person's Homebrew. This work does not merge into PR #41 or main, deploy to
production, write to a campaign, or include the source ZIP.

| Catalog | Reviewed inputs | Included | Held or already present |
|---|---:|---:|---:|
| Spells | 69 | 20 (10 already in the preview branch) | 49 |
| Magic items | 825 | 437 | 388 |
| Mundane gear | 719 | 294 | 425 |
| Monsters | 3,913 | 441 | 3,472 |
| Feats, backgrounds, species/variants and subclasses | 305 grouped printings | 50 | 255 |
| Total | 5,831 | 1,242 | 4,589 |

The candidate adds 1,232 entries to the earlier ten-spell branch. Existing
item and spell IDs and core monster data stay intact. 50 archive options (32 feats, 8 species, 5 backgrounds, 5 subclasses) stay
Compendium-only. Unverified options were excluded. Archived
items have no fabricated cost or weight, seeded purchases/loot, automated
combat effects or Artificer grants. A DM can grant them or track them manually.
Exact-source legacy monsters support adding the specific allowed printing to a
campaign; complex or incomplete stat blocks and excluded printings stay out.

## Review and QA

- Entry-level guard and disposition notes: [spells](supplemental-import-pilot.md),
  [items](archive-item-qa.md), [monsters](supplemental-monster-batch.md),
  [character options](supplemental-option-references.md).
- Run `npm run build`, `npm run test:archive`,
  `npm run audit:compendium`, and `npm run test:all` on the combined tree.
  Compare built catalog assets against `b5483c8` for preserved old IDs,
  order, source metadata, and reference rows. Preview build and hosted checks
  must separately match the published review head.
- Two inherited gate fixes are test-only: include the actual Artificer plan limit
  functions in the scan fixture and verify both 400 and 1,600 item catalogs;
  update only the 320px phone sheet reference to the existing PR #41 Play
  header layout and add geometry/control assertions. The pixel threshold is
  unchanged. No character UI, Artificer rule, or production setting changes
  were made for these two fixes.

- The supplemental catalog regression verifies the full pre-existing spell
  order, accounts for each archive printing only in its own edition, and
  verifies exactly one Credits notice per displayed source attribution.

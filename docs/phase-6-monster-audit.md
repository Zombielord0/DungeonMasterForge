# Phase 6 — Monster content audit (2026-11-29)

## Baseline and verified inventory

Raw catalog blobs at baseline commit `a6612b911c7e4e397872617ee77a7640ccf136eb`:
- `data/monsters.json`: `53aa7a6e6678bc3819f24fc14c8ade399b2176d5`
- `data/extra-monsters.json`: `c733e8e83aef82d2cc92790f8fdfc2376d2dc39a`

The GitHub contents endpoint returned empty text for the large files; the blob endpoint returned both complete JSON documents. The audit function was executed directly on these two documents and book-reference metadata. These are raw baseline counts; the build report audits the post-recovery emitted catalogs.

| Measure | 2014 | 2024 |
|---|---:|---:|
| Base catalog rows (includes sourcebook rows) | 325 | 782 |
| Supplemental rows eligible at runtime | 1,695 | 1,695 |
| Total runtime rows | 2,020 | 2,477 |
| Rows with one or more structural/review flags | 100 | 2,143 |
| Unflagged structural candidates | 1,920 | 334 |
| Source-text or structural action flags | 0 | 444 |
| Empty action lists requiring source confirmation | 3 | 5 |
| Missing/placeholder hit dice | 97 | 97 |
| Invalid score-array review | 1 | 1 |
| Shared legacy supplement requiring revised-edition review | 0 | 1,695 |

There are 2,802 raw rows (1,107 base and 1,695 supplemental), or 4,497 edition-specific runtime entries. Counts of flags overlap. An empty action list or absent hit dice may be valid for a particular printing, but requires exact-source evidence. The 2024 action-text flags occur in sourcebook-coded rows, not SRD rows.

The 1,008 legacy Monster book-reference records have no exact same-edition/source/name payload in these catalogs. 20 have possible formula-based AC or HP in the reference metadata. No monster recovery entries are approved in the baseline manifest.

## Build output and acceptance

`npm run build` now emits `public/monster-content-audit.json` with edition/source/name/page, structural flags, matching-reference status, and dynamic formula review markers. It includes no monster rules prose. No row is marked mechanically verified solely by this audit. The build remains nonblocking for existing flagged records so current campaign saves are not deleted or silently replaced.

The recovery manifest and dependency validator reject malformed lair, mythic and regional effect content and invalid legendary budgets. A dynamic creature still needs a dedicated runtime contract; static numeric placeholders must not be promoted.

## Remaining work

- Reconcile the exact printing and source locator for each missing or flagged row; verify license/distribution clearance separately.
- Investigate the 444 revised action-text flags and other feature sections (334 traits, 129 bonus actions, 77 legendary sections, 68 reactions; counts overlap).
- Check missing hit dice, unusual ability scores and actionless entries against source.
- Review the 1,695 shared supplemental rows under revised rules, rather than treating edition compatibility as proven.
- Define and test explicit dynamic summon scaling, source-specific spell dependencies, per-monster usage/recharge and legendary/lair mechanics.
- Confirm build, unit/browser regression and the matching preview for the exact head.

No source recovery is claimed in this batch. Do not promote restricted material, change CLAUDE.md, merge, or deploy production without explicit approval.

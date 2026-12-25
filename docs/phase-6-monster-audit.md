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

`npm run build` now emits `.dev/reports/monster-content-audit.json` (not published since 2026-12-21; it was `public/monster-content-audit.json`) with edition/source/name/page, structural flags, matching-reference status, and dynamic formula review markers. It includes no monster rules prose. No row is marked mechanically verified solely by this audit. The build remains nonblocking for existing flagged records so current campaign saves are not deleted or silently replaced.

The recovery manifest and dependency validator reject malformed lair, mythic and regional effect content and invalid legendary budgets. A dynamic creature still needs a dedicated runtime contract; static numeric placeholders must not be promoted.

## Remaining work

- Reconcile the exact printing and source locator for each missing or flagged row; verify license/distribution clearance separately.
- Investigate the 444 revised action-text flags and other feature sections (334 traits, 129 bonus actions, 77 legendary sections, 68 reactions; counts overlap).
- Check missing hit dice, unusual ability scores and actionless entries against source.
- Review the 1,695 shared supplemental rows under revised rules, rather than treating edition compatibility as proven.
- Define and test explicit dynamic summon scaling, source-specific spell dependencies, per-monster usage/recharge and legendary/lair mechanics.
- Confirm build, unit/browser regression and the matching preview for the exact head.

No source recovery is claimed in this batch. Do not promote restricted material, change CLAUDE.md, merge, or deploy production without explicit approval.


## Batch 7 — source-specific remediation

Verified directly against the official SRD PDF pages:
- SRD 5.1, p. 372: Frog; p. 389: Sea Horse.
- SRD 5.2.1, p. 222: Giant Fly; p. 286: Shrieker Fungus.
- Source URLs: https://media.dndbeyond.com/compendium-images/srd/5.1/SRD-OGL_V5.1.pdf and https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf

Each has no printed Actions section and is CR 0 (0 XP). The Shrieker Fungus retains its printed reaction. Build-time metadata annotates these exact SRD records without changing their stable catalog identities. Monster display, campaign entries, random encounters, encounter XP totals and template persistence now account for explicit per-monster XP. Zero-XP foes do not increase the encounter's XP multiplier.

All 451 base 2024 records whose source is classified as reference-only lack approved recovery entries. The 444 action-text flags occur within that population. Build metadata now distinguishes these references from playable candidates; the bestiary blocks new direct additions, encounter generation excludes the records and fight spell suggestions do not infer a caster's abilities from the reference. The references remain searchable, and existing campaign data is not removed. This is a release boundary, not recovery of the missing abilities. Source-approved replacements may be promoted through the existing recovery gate.

All 97 missing-hit-dice supplemental rows belong to Black Flag. The publisher's reference system uses fixed monster HP and a different monster stat format; see https://bfrd.net/rules/monsters and https://koboldpress.com/kobold-press-releases-the-black-flag-reference-document-bfrd-in-creative-commons-updated-with-new-material-for-gms/. Do not reverse-engineer Hit Dice or cap unusual scores. Verify the exact version and license for each source before changing individual flags. The Hinn's unusual Constitution remains an open source check. No new book text was published.

The four no-Actions flags are reconciled, not fully certified monster records. The missing 1,008 legacy reference printings, incomplete revised abilities, source distribution review, supplemental compatibility and browser certification remain open.

## C6 closeout (2026-12-08)

- **Qualified defenses:** the fight window resolves "from nonmagical attacks (not made with silvered / adamantine / cold iron weapons)", "from magical weapons", "damage from spells" and "see <trait>" lines once the DM picks the damage source and the weapon's metal. 530 of the 554 monsters with such lines are worked out; 24 depend on the wielder, the moon or a choice and stay with the DM. "Other / unconfirmed" never guesses.
- **Action economy and limited powers:** every foe has a turn tracker (Action, Bonus action, Reaction) and its Recharge, X/Day, spellcasting-per-day and rest-recharge powers; used-up powers are blocked, Recharge rolls happen at the start of its turn, and Undo covers it.
- **Summons:** spells and companion cards add real stat blocks as allies; a cast can be split across kinds of one group; 14 open-licensed book summoning spells have their own scaling.
- **The 1,008 legacy book references** are Wizards books outside the SRD. Each shows its exact book and page (checked by `test:c6-monsters`, `refLocators`) and stays reference only: their rules can't be published, so this is closed as blocked by rights, not recovered. The 17 reference rows without descriptions stay as the owner chose.
- Details: `docs/features/dm-tools.md` (C6.1 to C6.4 paragraphs).

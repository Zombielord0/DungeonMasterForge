# Phase 4 — Backgrounds and feats

Baseline: `b89477b7aaf25ad317f1fdfd1105e839e4433c96` (PR #30). This candidate is separate from the active Phase 3 remediation. No production changes.

## Inventory

- 356 tracked static catalog records: 105 backgrounds and 251 feats.
- 135 core edition-specific records and 221 supplemental records; 171 supplemental descriptions are explicit incomplete-rule placeholders.
- 3 2024 supplemental backgrounds lack an explicit origin feat; source review must determine whether a choice or exception is intended.
- Counts are records, not unique names or fully playable options. The recovered-content file currently has zero entries; reference index and edition applicability still need reconciliation.

## Execution order

1. Reconcile catalog identity (edition, printing, provenance), including duplicate names, placeholder gating, and imports. Preserve homebrew IDs and existing character selections.
2. Validate 2014 background proficiencies, language/tool choices, feature descriptions and starting equipment; ensure optional kit is granted once, never on import or level-up.
3. Validate 2024 background ASI options, allowed +2/+1 or +1/+1/+1 allocation, origin feat ownership, skills/tools and equipment alternatives; review legacy backgrounds adapted to 2024 separately.
4. Validate core feats by edition: level/ability/class/feat/training prerequisites, repeatability, ASIs, active/passive mechanics, spell choices, resource recovery, and sheet actions. Reconcile source-defined prerequisite structures (including presently unchecked campaign, feature, and non-armor proficiency predicates).
5. Review supplemental content source-by-source. Do not infer missing mechanics or publish uncleared material; mark table-adjudicated effects explicitly and distinguish them from automation.
6. Exercise builder, level-up, saved-sheet, import, search and homebrew isolation paths with targeted browser tests followed by cumulative regression and preview validation. Record commit, source, tests and limitations per row.

## Integration gate

Phase 3 remains open. Keep the Phase 4 candidate separate until the current regression gate clears and the final Phase 3 candidate is reconciled. Rebase onto the actual current PR #30 head before applying; do not merge or deploy. Do not change CLAUDE.md.

## Remediation batch 1

Implemented general/epic level gates, known armor prerequisites, structured tool and martial-training prerequisites, edition-specific armor training grants, stale Crafter/Musician/Skilled tool-choice filtering and wrong-edition supplemental background isolation. Added a targeted browser audit. Campaign predicates and source-qualified feat/background identifiers remain pending; sourcebook placeholder entries are not complete. No full regression results yet.

## Remediation batch 2

Shared capped ASI allocation now repairs invalid pairs, preserves legal triples (including adapted backgrounds), and prevents advancing the builder when no full allocation fits. Core background tool and legacy language selections now use source/edition-bound keys and readiness checks. Added browser tests for choices and origin feat persistence. Equipment kit substitution and missing origin feat choice handling remain open.

## Remediation batch 3

Corrected three missing background feat declarations, added source-bound Dark Gift choice and rebuild handling, and deferred generic tool equipment until a new character selects the exact item. The equipment claim is one-time and separate from the 50 GP alternative; no retroactive grants. Full Dark Gift mechanics and source certification remain pending. Added browser assertions for equipment, selection and persistence.

## Remediation batch 4 (reconciled branch)

Reconciled source-qualified feat prerequisites and optional Ravenloft gifts on PR #30 at `fb50fbdb`; baseline regression 46338822150 passed 54/54 (TV and sidebar retries). New regression 46339889855 remains active. Prepared 15 revised PHB feat description replacements, canonical lookup for hyphenated Touched feats, background-feat duplicate checks in level-up, and dedicated ASI routing. Source: https://www.dndbeyond.com/sources/dnd/br-2024/feats and https://www.aidedd.org/feat/ . Catalog prose correction is not runtime or license certification; Blessed/Druidic Warrior selection, situational styles, and existing dual-alias saved states remain under review. Do not advance candidate during active regression.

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

Added source-qualified prerequisite matching (Eberron and Forgotten Realms source aliases, core edition identity), class-feature predicate enforcement, and source-resolved Dragonmark category checks. Same-name homebrew is not accepted as a required official printing. Existing name-only saves still cannot distinguish multiple same-name official printings; a persisted ID migration is a separate task. Campaign requirements are still displayed for DM adjudication; no new campaign-setting field or automatic setting gate is introduced. Added positive/negative browser tests. Full regression not yet run.

## Remediation batch 4

Core 2024 selected-tool packages now defer the one-time background grant until a valid source-bound choice is made; the 50 gp alternative bypasses the package. Wayfarer gaming equipment is separate from proficiency. Existing and imported characters receive no retroactive entitlement. Genie Touched now declares Magic Initiate (Wizard), cross-checked against D&D Beyond's background index. Ravenloft Dark Gift choice and tool selection are outstanding. Browser assertions added; full regression pending. Sources: https://www.dndbeyond.com/backgrounds and https://roll20.net/compendium/dnd5e/Backgrounds%3ASoldier .

## Remediation batch 5

Added revised Ravenloft background feat selection with book-record IDs, one background grant, persistence on level-up, and tool/package choices for Haunted One, Mist Wanderer and Spirit Medium. Haunted One and Investigator retain their fixed default and may select a Dark Gift instead; the other two require a choice. Fixed Moonwell Pilgrim spell list to Druid. Choice UI is on the sheet; Dark Gift mechanics remain incomplete catalog entries and require source review, not certified automation. Sources: https://www.dndbeyond.com/backgrounds and https://www.dndbeyond.com/posts/2193-a-feat-most-foul-a-look-at-dark-gifts-from . PR #30's latest run 46336373837 failed test:qafix (53/54), so integration remains gated.

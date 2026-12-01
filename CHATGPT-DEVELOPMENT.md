# DungeonMasterForge — ChatGPT development handoff

Last reviewed: 2026-11-30. Repository: Zombielord0/DungeonMasterForge. Development target: PR #30, `feature/lair-boss-encounters` → `main`.

This is the shared, cross-phase progress and coordination file. Read it alongside `CHATGPT.md` (operating instructions) and the relevant phase plan/checklist before beginning work. Keep `CLAUDE.md` and `.claude/` unchanged. Live GitHub evidence supersedes historical counts and SHA references below.

## Mandatory single-flight cumulative regression gate — owner directive

**One cumulative regression at a time across all phase chats, Work sessions, and regression automation.** Never push a new cumulative test run until the previous one is finished.

1. At the start of a task, verify the active PR, its head branch and exact SHA. Inspect ALL cumulative/Checks workflow runs on that PR branch, including earlier SHAs and attempts, not only the latest commit. Page through the run listing or use exhaustive status-filtered queries. Do not assume that an empty current-SHA result means idle.
2. Any nonterminal status (including queued, requested, waiting, pending, in_progress, or unknown) blocks branch updates, pushes, workflow dispatches and reruns. Unknown/unavailable/incomplete status also blocks publication. Do not cancel an active run to make room for another. Read-only investigation, local targeted tests, and unpublished patch preparation may continue.
3. When every relevant run is terminal, inspect the latest result and actual failure logs. A failed completed run permits a coherent corrective batch. A cancelled/skipped run is not a pass. An unvalidated newly published SHA with no run yet is awaiting validation, not an idle gate.
4. Coordinate with other phase sessions and the regression autofix automation. Consolidate related changes and update this handoff in the same safe batch; do not create documentation-only pushes during validation. Preserve other sessions' edits, existing test assertions, permissions, edition/source identities, and saved data.
5. Immediately before publication, recheck ALL branch regression runs and the expected PR head. If a run started, head moved, or state cannot be established, stop; reconcile against the new head and repeat the gate. Publish one non-force fast-forward batch only when safe.
6. After publication, verify the actual new head and matching run identity. Stop further publication/dispatch for this batch; allow validation to finish. Do not rerun or cancel a passing, active, or unchanged run blindly. Record the exact SHA, run URL, and status. Only a complete successful cumulative run for the current head plus appropriate source/runtime evidence permits certification.
7. This is a shared operating requirement, not an atomic repository lock. Independent writers must obey it. Do not alter workflow concurrency, branch protection, production, or merge behavior without explicit owner authorization. If another session violates the gate, report it and preserve its changes; do not force-push or cancel its regression.

## Shared development record format

Each phase owns its own section. Append meaningful evidence in its section; preserve other phase sections. Include parent and published commit IDs, changed files, source provenance, actual test evidence versus pending checks, limitations and next action. Use the detailed phase plan/checklist for per-record coverage. Do not equate implementation or syntax checks with certification.

## Phase 4 — backgrounds, feats, origin choices, Fighting Styles and Epic Boons

Owner: Phase 4 development session. Detailed ledger: `docs/phase-4-background-feat-plan.md`; inventory: `docs/phase-4-background-feat-checklist.json`; main browser suite: `test/e2e/character-reference.cjs`.

### Implementation addressed (not certified)

- Historical inventory: 105 backgrounds and 251 feats; 171 incomplete supplemental descriptions at audit baseline. Re-read the checklist for live counts.
- Core background allocations and choices, origin feats, 42 general feats reviewed/addressed, Fighting Styles partially integrated, 12 core Epic Boons addressed.
- Legacy supplements: 24 ordinary background proficiency/language, equipment and feature integrations; Fate-Touched DM overlay and shared legacy Lucky pool. Remaining narrative adjudication, environment, companion management, downtime, 2024 adaptations and source review.
- Eberron: 17 backgrounds audited, five tool/equipment choice corrections; 12 standard base Dragonmarks plus Aberrant Dragonmark and Greater Aberrant Mark addressed. Remaining standard Greater marks (12), Potent Dragonmark and Boon of Siberys. Optional intuition dice, setting eligibility, imports, target/reaction timing, multiclass Hit Dice and printing/source verification remain open.
- Historical implementation anchors: `2b14bb6abf1bae5ebc868314c5572d63466b96cf` (standard marks), `78677e47c8879914a471e1614257d71a96f8208e` (Aberrant marks), `f2a99e1b84a65affa2784b38b96c86b4fc607824` (readiness, gear alias, concentration regression fixture).

### Latest verified regression checkpoint

- Inspected parent SHA: `7e2c80345f3f5f0247d142a62a84e6af5b1f9ac0`.
- [Checks run 46497679792](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46497679792): completed, failure; **51/56 suites passed**. Failed suites: `test`, `test:import`, `test:qafix`, `test:character-reference`, `test:qabrowser`.
- Phase 4 failure: `test/e2e/character-reference.cjs:2622`, Innkeeper fixture reads `c.coins.gp` before its wallet exists. A zero initial balance is valid. The corrective batch changes only the pre-claim baseline to `+c.coins?.gp||0`. Post-claim amount, repeat rejection, import/older-character gating, linked selections and level-up assertions remain intact. Syntax validation and three isolated wallet cases passed. Full browser and cumulative results remain pending.
- Other failures observed: legacy spell reference unit assertion; imported PDF spell level; Silvery Barbs reference import; reference beast lookup. Do not infer they are fixed or weaken tests. Coordinate with the relevant phase and regression automation.
- All 279 branch workflow runs were inspected at the recorded parent head with no active runs. Recheck the live gate before any subsequent publication. The new batch's SHA and run identity must be obtained from GitHub/PR history; do not infer them from this file.
- Next exact action: review completed validation for the correction batch and repair any remaining Phase 4 failure before expanding Greater Dragonmarks. Then tackle remaining Greater/Potent/Siberys feats, Forgotten Realms, Ravenloft Dark Gifts, Lorwyn, supplemental feat mechanics, edition reconciliation and final certification.
- No phase certification or production deployment authorized.

### Follow-up — first three standard Greater Dragonmarks

- Parent `67d8696f2cb920dde927c0b7fef6c8dd7ca46eae`: [Checks 46506042096](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46506042096) completed successfully, 56/56. All 282 branch runs terminal at inspection. Regression maintenance already corrected the earlier Shape Water reference assertion; no duplicate changes.
- Added Greater Detection, Finding and Healing (level 4, matching source-bound base mark), d6 intuition, mark-free-cast notes and Healing's proficiency-bonus Cure Wounds resource and minimum healing dice. Changed feat catalog, spell grants, abilities, casting, character-reference tests and NEWS. Source URLs and limitations in Phase 4 plan. Greater marks addressed: 4/13 including Greater Aberrant. Not certified. Target effects, optional intuition controls and source release review remain manual/outstanding.
- New browser assertions added; syntax and isolated helper tests only locally. Check exact-head regression before next push. Next: remaining nine standard Greater Dragonmarks, then Potent and Siberys. Preserve other phase and automation changes.

## Phase 8 — combat automation, saving throws and resources

Owner: Phase 8 development session. Historical implementation: phases 8.2–8.7 concentration and damage; PC damage undo `fdf3238f0c8053a94874770c70ef65dae2906313`; save previews `8128e0bd3b39558055f3caa85f166995412e6063`; Legendary Resistance `203351181cb54537d7b421d535dc1cc253c85e43`; save resources `1aab0e639f6b70b9bf86e425bb4524e6e080d993`. Implementation is not certification.

### Phase 8.12a — area saving throw consistency

- Parent: `985c4d1a411d9325a2fdd1c0e48935a2a4e7e4dd`. [Checks 46501933764](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46501933764): completed/failure; 51/56 passed including fight and cast. Outstanding failures: reference spell count, PDF import, Silvery Barbs import, Levitate free casting assertion, null beast attack lookup. Coordinate with relevant owners.
- Branch-wide status-filtered queries for queued, in_progress, requested, waiting and pending all returned zero during preparation. Recheck immediately before publication; no cancellation or separate dispatch.
- Changes: `src/app/05b-fight.js`, `src/app/13b-abilities-rests.js`, `src/app/18-news.js`, `test/phase8-area-saves.test.mjs`. Share encounter save engine across area effects; preserve summon profiles, edition identity, exhaustion and supported conditions. Unknown save results require DM confirmation; block damage application until resolved. Existing manual damage and override paths preserved.
- Validation: 3 source syntax checks and 11 isolated assertions with actual shared helpers and mocked dependencies; Node test added; complete Node/browser suite not run locally. Obtain published SHA and matching run from GitHub history.
- Next: typed AoE damage, Evasion, area Legendary Resistance and save resources, action economy, spell-dialog undo, multiplayer verification, 2014 Lucky. No certification or production deployment.

## Remaining content phase review

Baseline reviewed at `b8f13fe`. [Checks 46510235788](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46510235788) passed all 56 suites on that commit.

| Phase | Evidence and outstanding work |
|---|---|
| 1–2 · Classes and subclasses | The class and subclass implementation is documented in [recovered content](docs/features/recovered-content.md). Exact supplemental printings, source review and full runtime coverage remain open. |
| 3 · Species and lineages | The [checklist](docs/phase-3-trait-checklist.json) records partial browser coverage for all 404 traits. Exact-source reconciliation, saved-sheet and picker coverage, and imports without a printing ID remain open. |
| 4 · Backgrounds and feats | See the detailed Phase 4 section above. The latest recorded implementation addresses the first three standard Greater marks. Additional Greater marks, Potent and Siberys, and supplemental feats remain open. |
| 5 · Spellcasting | The [plan](docs/phase-5-spellcasting-plan.md) records fixed printing contracts and choice validation. Dynamic grants, explicitly selected printing IDs, independent resource ownership and exact import migration remain open. |
| 6 · Monsters and companions | The [audit](docs/phase-6-monster-audit.md) documents reference-only printings and supported stat blocks. Exact source recovery, supplemental edition compatibility and additional summon and companion mechanics remain open. |
| 7 · Items and equipment | Existing item audit and staff/rod tests cover selected contracts. Source-qualified attunement prerequisites, remaining passive and activated effects, and catalog-wide review remain open. |
| 8 · Combat automation | See the detailed Phase 8 section above for remaining mechanics and runtime verification. |
| 9 · Certification | See the dependency audit and private reconciliation work below. |

Update the relevant detailed plan or checklist with per-printing evidence as work is verified.

## Phase 5 — Unresolved imported spells

- PDF and Companion App imports now retain the unresolved spell name, selected rules edition and available level in character notes. The import report points to the saved entry. The existing completeness gate still blocks automatic preparation and automatic homebrew for these name-only references.
- Added focused checks for the notes and existing preparation/homebrew safeguards in the PDF and Companion App browser suites. Exact printing selection and migration remain open. See [Phase 5 plan](docs/phase-5-spellcasting-plan.md).

### C5.2 — Exact printing persistence for matched imports

- Baseline `6cc3ab5` passed all 56 suites in [Checks 46513756087](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46513756087). The matching Netlify preview succeeded. All 285 branch runs were terminal at inspection.
- New Companion JSON, Fifth Edition Character Sheet XML and fillable PDF imports retain the matched published spell catalog key and deduplicate exact matches. Regression coverage exercises JSON round-trip with a later homonym, XML printing identity and PDF alias resolution. See [Phase 5 plan](docs/phase-5-spellcasting-plan.md) for open migration and selection work.

- Local Node 22 verification passed the build, 153 unit tests, and the import, cast, sync, QA fixes and character-reference browser suites using Chromium 158.

## C1.2 and C5.2 — Wizard spellbook printing identity

- Parent `1dc44ac` passed all 56 suites in [Checks 46519656560](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46519656560). All 286 branch runs were terminal at inspection.
- Wizard book selection, preparation and ritual casting now use the exact saved edition/printing. Existing unique names migrate and unresolved names require review. Spell Mastery and Signature Spells resolve only a unique eligible book entry. See [class ledger](docs/features/recovered-content.md#wizard-spellbook-tracking).
- Browser coverage exercises legacy-name migration, JSON round-trip, homonym isolation and feature choice suppression. Remaining work includes explicit printing choices for other grants, full subclass lifecycles and source-level certification.

## Phase 9 — Compendium certification

- Added transitive dependency verification to the private metadata audit. Records with cyclic or unverified prerequisites remain blocked, including when every row in a cycle is individually approved. Independent qualified records still count toward verified coverage.
- Added four synthetic cases to the standard Node test suite. Executed those cases and the 12 existing synthetic assertions in isolation. [Checks 46511967347](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46511967347) passed 56/56 on `29d8e62`; Atlas passed on retry. The matching Netlify preview succeeded. No catalog content was promoted.
- Located the private working master exports and the archived reconciliation summary. The archived summary records 7,243 entries and zero release approvals at that snapshot. The current full exports, separate Warcraft inventory, exact printing adapters and per-record evidence still need reconciliation. See [Phase 9 plan](docs/phase-9-compendium-certification.md).

## Regression maintenance — November 30, 2026

- Parent inspected: `8f0c534f105ff32bac5f54a5d34bff8904976b4d`. [Checks 46504392759](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46504392759) finished with the same five failures as the preceding run and 51/56 suites passing. All 281 branch runs were terminal when inspected. The character-reference log showed a difference at the end of the Genasi spell list. Local reproduction confirmed that Levitate retained its expected species casting option and the stale expectation was for Shape Water.
- Reconciled the spell-reference test against the four PHB printing links in `b32f15b` and verified each mapping. Exercised review reports for incomplete Companion App and PDF spell imports and retained a positive third-level PDF import check. Verified Shape Water's Xanathar reference, the exclusion of two reference-only beasts from playable forms, and a positive exact-printing Wolf attack control.
- Local verification on Node 22: build passed, all 149 Node tests passed, and the four affected browser suites passed with Chromium 158. GitHub's cumulative Checks result for the remediation commit remains the certification evidence.

## Regression automation

Existing hourly DMForge regression monitoring/autofix is a coordinating worker, not an exception to the gate. Its normal repair cadence is subordinate to the single-flight rule. Use the current repository and workflow evidence, preserve its separate remediation history, and avoid duplicated or overlapping writes.

## Phase 5 — Batch 11A: Warcraft dynamic spell grants

- Parent `ccbef80892a4b257b65955ea5f39cb9ce2ef5ffb`: [Checks 46522722610](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46522722610) passed all 56 suites. 62 distinct class/specialization spell names matched the revised catalog metadata; added explicit source/level contracts to the class and specialization paths. No source rules text changed. Browser candidate assertions added; full local execution unavailable. Review exact-head CI and preview before certification.
- Remaining Batch 11: dynamic subclass, species and lineage data, homebrew grants and unresolved diagnostics. Then persistent selection IDs, independent resource ownership, progression, components, concentration, effects and targeting, catalog reconciliation and import migration. See [Phase 5 plan](docs/phase-5-spellcasting-plan.md).
- Observe mandatory single-flight gate before any publication, including documentation updates. No production or CLAUDE.md changes.

## Phase 5 — Batch 11B: supplemental subclass grants

- Parent `a2bcaffb5b56201b94b3022a99240ae266465a52` passed 56/56 cumulative checks ([46534900410](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46534900410)). Batch 11A CI validated. Reconstructed provider spell-table metadata and added 364 exact edition/source/level contracts for 228 grant occurrences per edition across 26 owners; two Bloodbound reference entries remain unresolved. Revised Branding Smite aliases to Shining Smite. Browser assertions added; no full local execution or per-printing certification. See [Phase 5 plan](docs/phase-5-spellcasting-plan.md).
- Remaining Batch 11: dynamic subclass non-provider fields, species and lineage tracks, homebrew identity, unresolved diagnostic UI, grant removal and persisted state. Expanded lists remain separately scoped. Check exact-head CI and preview; obey single-flight gate and preserve concurrent changes. No production or CLAUDE.md changes.

### Phase 4 — Greater Handling and Passage

- Parent `a2bcaffb5b56201b94b3022a99240ae266465a52`: [Checks 46534900410](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46534900410) completed successfully. Initial publication stopped because the head advanced. Reconciled onto `d0e66414d6ecac0b7f2d7aad709dade55e34268e`, whose [Checks 46539715060](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46539715060) passed. All 289 branch runs were terminal at the rebase inspection.
- The EFOTA Greater registry now addresses six of thirteen marks including Greater Aberrant. Handling adds a proficiency-scaled long-rest Subdue Animal counter, Wisdom-based DC and mounted-hit confirmation. Passage adds the Inspired Passage note exclusively to the mark's own slot-free Misty Step. Matching source and level-4 gates, d6 intuition and removal behavior retained. Source cross-check (secondary, EFOTA p. 54): https://ems.glyphforged.com/catalog/eberron-forge-2025-ability-greater-mark-of-handling and https://ems.glyphforged.com/catalog/eberron-forge-2025-ability-greater-mark-of-passage .
- Changed feat catalog, sheet abilities/resources, casting notes, character-reference browser assertions, NEWS and both development ledgers. Static unique-anchor, rebase and self-review checks only; direct local checkout unavailable (DNS/network). Earlier isolated candidate checks do not substitute for integrated browser/CI evidence. Full build, cumulative CI and exact-head preview pending; no certification credit.
- Mount actions, target selection, saving throws, conditions, movement, reactions and duration are table-resolved; optional intuition opt-out and full source/printing review remain open. Next: Hospitality, Making, Scribing, Sentinel, Shadow, Storm, Warding, Potent and Siberys. No production or CLAUDE.md edits.

# Content recovery Phase 2 — implementation handoff

## Starting point

Stack this work on PR #30 at `cb3b8905e81b450c2bcef9579265bc117655417c`. The [cumulative regression](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46683043247) passed all 56 suites. Reconcile the branch with the actual merge result before retargeting to main. Gestalt belongs to PR #31. This delivery phase follows the private printing comparison and spans Content Rules Roadmap phases 6, 7 and 9. The original Roadmap Phase 2 subclass follow-through is specified below.

## Inputs and scope

Use the private DMForge-printing-comparison.csv and DMForge-254-readiness.csv with the all-category reconciliation archive. Join by stable ID, printed source and edition. Record each candidate once. The initial queue contains 192 item and 62 monster printings with unique matches. Preserve saved identities and homebrew. Carry ambiguous and unmatched records in separate queues. Keep the private source text, archive IDs and recovery data outside Git and public CI.

| Batch | Implementation | Acceptance evidence |
|---|---|---|
| 1. Item pilot | Start with revised Whelm. Verify the source locator and each dependency. Reuse character equipment, attack and rest paths. Track the prerequisite belt by actual attunement, spell uses independently, and the weapon's attack, return and recharge conditions. Record manual effects where target resolution requires the DM. | Exercise dwarf, eligible belt wearer, unequipped or unattuned belt, stale imports and same-name homebrew. Check equip/remove, individual spell use, recharge, save/reload and 2014 isolation. Promote only when source, mechanics, dependencies and distribution gates pass. |
| 2. Remaining equipment | Process the 108 working definitions (including the pilot) and 68 recovered source sections in source batches. Review 16 variant entries against primary printings. Reuse charge and attunement contracts already delivered on #30. | For each changed printing, verify acquisition, activation, depletion, recovery and removal where applicable. Show which records are playable, reference-only or pending and why. |
| 3. Monsters | Start with five exact private stat blocks. Review 19 excerpts, 25 reconstructed descriptions, 11 structured candidates and two secondary recoveries against their own source. Preserve the separate companion and summon action contracts. | Test bestiary lookup, campaign source filter, encounter generation and Run It. Validate actions, saves, limited uses, dependencies and persistence. Keep incomplete creatures out of new encounters while preserving existing saves. |
| 4. Subclass completion | Compare supplemental subclass printings against the existing owner-aware progression, 12 revised SRD subclasses and Phase 5 spell-grant batches. Prioritize remaining pointer descriptions, conditional effects and missing spell dependencies. | Test subclass selection, switching or removal, multiclass ownership, 2014/2024 compatibility, granted spell use and save/reload. Attribute each test to a specific printing. |
| 5. Reconciliation and release | Map the approved set to the emitted catalog. Investigate the 34 flagged item and 389 flagged monster records without a unique master match. Resolve ambiguous identities and the separate Warcraft inventory before broader imports. | Produce a private per-record ledger, deterministic dry run and rollback rehearsal. Verify exact source, edition, clearance, dependency closure and runtime evidence. Report unresolved records explicitly. |

## Execution and review

1. Refresh PR #30 and this branch. Inspect the actual implementation before applying any older candidate patch. Use the shared development handoff and phase-specific checklists.
2. Run targeted Node and browser tests on isolated saves. Include a positive case, a failed prerequisite and removal or undo for each affected gameplay path. Track manual adjudication and source blockers privately.
3. Observe the owner's single-flight regression gate before publishing. Check all branch runs and attempts and recheck both heads. Publish one coherent preview batch once eligible.
4. Run `npm ci`, install the workflow's Playwright and Chromium versions, then run `npm run build` and `npm run test:all`. Record the SHA, suite totals, retries, run URL and matching preview. Exercise the changed gameplay flow in the preview.
5. Close each batch with its passed cases and remaining blockers. Production merge and deployment require owner approval.

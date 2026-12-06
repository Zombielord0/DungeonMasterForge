# DungeonMasterForge — ChatGPT development handoff

Strategy reviewed: 2026-12-04. Repository: Zombielord0/DungeonMasterForge. Historical phase records below retain their original PRs and dates.

This is the shared, cross-phase progress and coordination file. Read it alongside `CHATGPT.md` (operating instructions) and the relevant phase plan/checklist before beginning work. Keep `CLAUDE.md` and `.claude/` unchanged. Live GitHub evidence supersedes historical counts and SHA references below.

## Development strategy v2 — scoped publication and exact-head release

Authority: [owner decision, GitHub issue #34](https://github.com/Zombielord0/DungeonMasterForge/issues/34#issuecomment-7422996970). This replaces the November 30 repository-wide single-flight rule only; historical results and release requirements stand.

**Ownership:** one writer per assigned existing branch and one owner per shared dependency. PR #33 owns classes, subclasses and Artificer; PR #35 owns items; PR #32 is a stale-base handoff pending coordination. Claude retains Gestalt. Use isolated worktrees pinned to recorded SHAs. Prepare the next batch while a frozen batch validates; prefer focused positive and negative tests, build and unit checks during implementation. Combine related changes without filler.

**RG-01, publication:** immediately before a non-force update, confirm the exact PR/base/head, approved writer and coordinator lease, all recent and earlier cumulative runs on that branch terminal (paginate), and capacity. Pending, missing, unknown or failed validation blocks normal publication on that same branch. A terminal failure may be addressed by its owning corrective batch. Review changed files and dependencies of other active publications; serialize shared code, migrations, schema, workflows, common build assets and ambiguous overlap. Independent existing PRs may run together only when isolated and within capacity. Never bypass tests, cancel a run to clear the queue, force-push or create a verification-only PR.

**Capacity:** at most two concurrent GitHub runner jobs repo-wide, including both shards of a cumulative run, and at most three Netlify builds subject to verified account capacity. A two-shard run consumes both GitHub slots. One coordinator manages publication leases; the lease is an operating convention, not a lock. If capacity or overlap cannot be verified, hold the affected publication and continue independent preparation.

**Preview authorization (owner, December 6):** the owner authorizes tested DungeonMasterForge batches to go to preview without asking each time. Use the appropriate existing PR, confirm RG-01 ownership and capacity, then verify the exact hosted run and preview. This is not approval to merge to main or deploy to production.

**RG-02, acceptance:** app-changing batches need exact-head full cumulative checks and a matching ready Netlify preview; do not label focused tests cumulative. A skipped preview for a no-app-change batch requires a verified diff and last matching app-artifact evidence; it is not an exact-head preview. Integrated release requires all relevant branches and the exact candidate to pass cumulative checks, preview, source and runtime acceptance. Critical security, integrity, licensing and unresolved regression gates are not waivable. Reaching 90% means eligible for review, not cleared for release. No main merge or production deployment without explicit owner approval.

**Two-runner trial:** retain the same full test inventory with disjoint balanced shards, fail-closed aggregation, retries, and the existing required check. Keep the single-runner fallback until measured; compare wall time, combined runner time, pass counts and retries. Preserve the 100 fixed roadmap gates and reconcile meaningful batches in issue #34 and the existing dashboard; don't credit activity as completion.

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

## Phase 6 — Monsters, Bestiary, Summons and Companions

Owner: Phase 6 development session. Audit: `docs/phase-6-monster-audit.md`. Baseline reviewed November 30, 2026: `ccbef80892a4b257b65955ea5f39cb9ce2ef5ffb`, [Checks 46522722610](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46522722610), 56/56 suites passed; matching Netlify preview status success. Earlier reference spell counts, import preservation, and beast-reference regressions were remediated by regression maintenance. Do not reapply the previous candidate. Passing CI is not per-printing certification.

### Implemented at baseline (not fully certified)

- Stable monster printing identity, build-time completeness audit, explicit reference-only gates and XP handling, Wild Shape and companion persistence; 578 frozen legacy beast IDs are compatibility hints only. Four SRD actionless CR 0 creatures verified for 0 XP. Existing campaign data preserved.
- Supported summons: automatic form statistics, concentration/expiration, owner initiative, separate ally HP, manual attack/damage rolls, XP/template exclusion, map/TV integration. Class companions: sheet-owned HP and instance IDs, link guards and supported saves/defenses. Boss resources: explicit recharge, daily limits, spell slots, named legendary actions. Special timing, effects and other printings remain manual.
- Current catalog blobs unchanged from original audit: 2,802 raw rows; 1,008 missing exact source printings, 451 revised reference-only rows, 1,695 supplemental edition reviews (97 Black Flag fixed-HP format records); recovery manifest has no entries. No missing rulebook text promoted.

### Priority 1A — exact revised SRD Draconic Spirit action economy

- Source: [SRD 5.2.1 p.166](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), inspected original page. Verbal command needs no caster action; without command, Dodge. Multiattack includes floor(slot/2) Rend attempts and one Breath Weapon use; standalone Rend/Breath are alternative actions. Breath has no recharge/day cap in this printing. Preserve cast-selected damage type and manual saves/targeting; no automatic Shared Resistances or inferred defense changes. See required attribution in new helper.
- Changes: `src/app/10d-summon-actions.js`, `05-tracker.js`, `05b-fight.js`, `18-news.js`, `test/summon-actions.test.mjs`, this ledger. Exact SRD identity and validated form stats only; other summon summaries remain manual. Track one action on own turn, confirmed hit/critical/miss and external attack resolution; counters persist in `summoned` and use existing combat undo. Reroll preserves spent action in the current round; next round renews it. Active encounter, presence, incapacitation and pending lair checks enforced. Older saves with no action history need DM confirmation of prior use.
- Eight focused Node tests exercise the action budget and source gate. The consolidated 1A–1C implementation is validated locally below; cumulative CI remains pending until the branch update completes.
- Next: source-specific companion command, reaction and limited-use budgets (reuse sheet-owned resources and undo); supported Evasion and conditional effects; multiple summons only under explicit rules; authoritative browser/multiplayer tests. Then advanced boss mechanics, supplemental compatibility, content recovery and final certification. Preserve `CLAUDE.md` and production.

### Priority 1B — class companion command, attack, Repair and reaction budget

- Added `src/app/10e-companion-actions.js`, `test/companion-actions.test.mjs`, integration changes to `05-tracker.js`, `05b-fight.js`, `18-news.js`, and this shared ledger. Based on existing runtime contracts, not new independent source certification. Supported keys: primal, primal14, steel, steel24, drake, wildfire, homunculus. Exact legacy beast14 attacks are addressed in 1C; printed Multiattack sequences remain manual.
- DM confirms owner Bonus Action or eligible replaced attack, or applicable independent action when incapacitated. Record Dodge/other eligible action; limit attacks to current contract; manual hit/critical/miss, target resolution and normal roll only. Owner resource expenditure and target effects are not automatically enforced.
- Defender Repair uses the existing `pc.used.steelRepair` pool (3 per Long Rest per existing runtime). Existing sheet HP update path, 2014 PB/2024 INT formulas. Other eligible target healing is manual. Defender Deflect Attack, Drake Infused Strikes, Homunculus Channel Magic and other confirmed reactions share one encounter reaction budget, refreshed at actual own-turn start. Rebase spent state when rerolling initiative. Integrate combat snapshots including sheet state for Repair; undo and cloud sync not yet browser verified. Sheet controls remain separate: avoid duplicate resolution through the sheet.
- Eight focused Node tests cover command and reaction budgets. Source reconciliation for each class companion and rider remains required before full certification.
- Remaining Priority 1: owner command timing/payment integration, shared sheet/encounter action enforcement, other eligible Evasion contracts, conditional save modifiers, remaining drake resources/elemental riders, Wildfire Teleportation, target application, additional source-supported summon contracts and multi-summon support. Then advanced monster mechanics, supplemental compatibility and content recovery.
- Mandatory single-flight gate: no branch publication, commit, dispatch or rerun until all branch runs are confirmed terminal. Preserve other phases; reconcile against current HEAD. No production or CLAUDE.md changes.

### Priority 1C — exact legacy Beast Master attacks and Homunculus Evasion

- Reconciled against `fe1f5da23cea508e063fe2562ee673f5d50a0204`, after the overlapping Phase 4 Handling/Passage and Phase 5 11A/11B commits. [Checks 46544494645](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46544494645) passed on the first attempt and its Netlify preview succeeded. All 290 branch runs in the three-page listing were terminal at the pre-integration check. Recheck the exhaustive single-flight gate and exact head immediately before publication.
- New local module `src/app/10f-companion-specials.js`, expanded `10e-companion-actions.js` (requires Priority 1B), and focused tests. Existing canonical saved 2014 SRD beast identity only; reject uncertain positional IDs, non-SRD printings, reference-only data and malformed attacks. Original Beast Master action payment explicitly confirmed; record individual attack and damage options, with critical dice, hit/miss resolution, and one attack before level 11 / two at level 11+. A printed Multiattack is a mutually exclusive alternative, with its sequence and riders resolved manually. Owner weapon attack, movement, nonattack commands and opportunity attacks remain manual. Rule basis: official 2014 Player's Handbook errata, Bestial Fury (p. 93), https://www.dndbeyond.com/sources/dnd/sae/players-handbook-2014. This does not certify every creature or its attack text.
- Existing active legacy Homunculus Servant Evasion contract integrated into area damage preview and apply: qualifying Dexterity saves for half damage only; success yields zero, failure yields half rounded down. No Evasion while incapacitated. Revalidate eligibility immediately before applying; if changed, reopen effect. Existing unresolved-save confirmation, damage type adjudication, and sheet-owned HP path preserved. Rule basis: official Eberron errata, https://www.dndbeyond.com/sources/dnd/sae/eberron-rising-from-the-last-war, and existing legacy infusion implementation. Not a revised homunculus spell implementation. No general PC Evasion, single-target save-damage, or automatic typed AoE defense expansion in this tranche.
- Consolidated local verification: application build passed, all 178 Node tests passed, and the fight, monster-builder and character-reference browser suites passed. A new fight-browser assertion covers the summon action and undo controls. The 25 focused tests include mocked dependencies. [Checks 46573434675](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46573434675) passed all 56 suites on the first attempt for `728610f35b0be67d92a435d326e3284c0e56897c`; the matching Netlify preview succeeded. Multiplayer synchronization and full per-printing source certification remain open. No source content was promoted.
- Next Priority 1: remaining Drake riders/resources, coordinated character-sheet and encounter action enforcement, verified additional summons and applicable multi-summon support. Source recovery and supplemental compatibility remain outstanding. No production or CLAUDE.md changes.

### Priority 1D — Wildfire Spirit encounter action

- The existing Tasha's source-qualified Circle of Wildfire companion contract supplies its level, proficiency bonus and spell save DC. A linked, active spirit can record Fiery Teleportation only on its own turn after the DM confirms the owner's Bonus Action command. The action rolls `1d6 + proficiency bonus` Fire damage once and excludes an Attack action or a second teleport that turn. A later round renews the action; the existing combat history restores it on Undo. An unavailable save DC, incapacitation, expired link or wrong turn disables the control. The original publisher's class overview confirms the command and action context at https://www.dndbeyond.com/posts/1044-druid-101-circle-of-wildfire-from-tashas-cauldron . The existing sheet contract supplies the departure and movement details.
- The DM confirms willing travelers, vacant destinations, departure-area targets, Dexterity saves and actual damage. The character-sheet area effect is a separate control and must not be resolved again for the same teleport. Full cross-device synchronization and shared sheet/encounter action enforcement remain open. No new rulebook payload is included.
- Local build and all 180 Node tests passed. Twelve focused companion-action tests include two new Wildfire cases. The fight browser suite covered the actual source-qualified companion, command, action, damage-roll history and Undo; monster-builder and character-reference browser suites were also run. [Checks 46576031825](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46576031825) passed all 56 suites on the first attempt for `c466d9acbcfd19f9050d1aa301fd0ba45536cdf2`; the matching Netlify preview succeeded. Full per-printing certification remains open.

## Phase 7 — class-qualified published item attunement

- Starting from `c466d9acbcfd19f9050d1aa301fd0ba45536cdf2`, the character-sheet inventory checks a complete published item's explicit class attunement clause against the character's primary and multiclass levels. An ineligible toggle is rejected with the required class, and stale saved attunement is cleared before sheet recalculation when the character no longer meets that class prerequisite. The normal attunement capacity gate remains in place. Official 2014 and 2024 rules specify class membership for this prerequisite: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/magic-items and https://www.dndbeyond.com/sources/dnd/br-2024/magic-items .
- Browser assertions cover 2014 Staff of Healing, 2024 Hat of Many Spells, ineligible Fighter, qualifying Cleric and Wizard multiclass levels, toggle rejection and a stale flag after class removal. The item audit build and two structural tests and character-reference browser suite passed locally. This is a bounded class-prerequisite control, not a full attunement or catalog certification. Spellcaster, ancestry, alignment, creator and contextual clauses still require explicit contracts and runtime verification; charged item actions, additional passive effects, existing-save migration and cross-device synchronization remain open. Record exact published SHA, cumulative run and matching preview below after validation.

### Follow-up — spellcaster attunement

- Parent `2324706c854e8fae2bed02635fd9875d49040eec` passed 56/56 cumulative suites in [Checks 46675343727](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46675343727). The TV suite passed on the workflow's automatic retry and in an isolated local run. The matching Netlify preview succeeded. All 293 branch runs were terminal after this run; recheck the complete gate before publication.
- A complete published item's explicit spellcaster prerequisite now accepts an available spell from a class or a resolved spell granted by a character feature or trait. An item-only spell does not qualify. The 2014 and 2024 Basic Rules define spellcaster attunement through spells cast by traits or features, excluding magic items. Source: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/magic-items and https://www.dndbeyond.com/sources/dnd/br-2024/magic-items .
- Browser assertions compare a 2014 Fighter, a level-one legacy Paladin, a Wizard and a revised High Elf Fighter, using the appropriate source-specific Wand of the War Mage printings. An unresolved grant is excluded by the existing spell-reference gate. Local application build and character-reference browser suite passed. Class prerequisites from the preceding batch still apply. Other attunement categories and full inventory lifecycle remain open. Obtain the published SHA, cumulative run and preview for this follow-up before updating its verified status.

### Follow-up — legacy Dwarf and alignment prerequisites

- Parent `02a365664769d256cd1b2d6f2a4d5ccba876aaa0` passed all 56 cumulative suites on the first attempt in [Checks 46678419365](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46678419365). Its matching Netlify preview succeeded. Recheck all branch runs and the exact head before publishing this batch.
- Exact 2014 SRD Dwarven Thrower attunement requires a Dwarf character. The 2014 SRD Talismans of Pure Good and Ultimate Evil require a recorded good or evil alignment. Full names (Lawful, Neutral or Chaotic plus Good or Evil) and standard two-letter abbreviations are recognized. Missing or ambiguous entries are rejected. Changing alignment refreshes the inventory and clears attunement when the prerequisite is lost. Source: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/magic-items .
- The 2014 DMG Whelm catalog record is a short summary referring readers to the source for charges and sunlight drawbacks. It is now explicitly reference-only for new acquisition and automatic effects. The 2024 Whelm record already fails the incomplete-rules gate; its Belt of Dwarvenkind alternative awaits a complete approved printing. Older saved references remain visible. This batch does not claim Whelm's complete item mechanics or release rights.
- Local build, 180 Node tests, Phase 7 built-catalog audit, and character-reference browser suite passed. The browser checks cover ineligible and qualified Dwarven Thrower, good and evil talismans, stale saved attunement, and both Whelm incompleteness gates. Other ancestry, creator and contextual conditions, alignment-dependent active effects, charges and catalog-wide source review remain open. Record the published SHA, cumulative run and preview after validation.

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

## Compendium classes and subclasses — draft PR #33

- Current content handoff: [Class and subclass description recovery](docs/class-subclass-description-recovery.md). Run `node tools/class-subclass-coverage.mjs --json` for exact printing counts. Continue on draft PR #33 without relaxing the regression gate or publishing production.
- First source/text pass covers 40 original and 12 revised built-in subclass printings; 36 remaining revised printings and the separately tracked supplemental classes/subclasses are still open. Exact printing, feature text, and runtime verification are separate. Start the remaining source review with Artificer and supported supplemental subclasses while pursuing complete, accessible revised Handbook pages.
- Supplemental base-class first text pass now covers 10 of 10 rows, including both Artificer printings and eight Warcraft classes. Supplemental subclass first pass is 9 of 233 raw rows. The preceding Warcraft tranche passed Checks 47090397730 and matching Netlify at `91cd844b0c26298a237474b988a4ff9a43fc4bd4`. Continue exact supplemental subclass feature text; no runtime certification or production changes.
- Verified the final four Warcraft base-class text reviews at `f6241b71d9a30ea86177d64dd6f30a5581b2656d` (Checks 47095786528 and exact Netlify). Reviewed six original Xanathar’s Barbarian and Bard subclass printings, bringing the supplemental subclass first text pass to 15 of 233 raw rows. See the class/subclass handoff for Spirit Shield errata and Storm Herald’s repeated environment labels.
- Verified the Xanathar’s Barbarian/Bard tranche at `87cb8ff493c608345bf04d2281415ce93276292b` (Checks 47100061223 and matching Netlify). Added the original Forge, Grave, Dreams, and Shepherd text pass, bringing the supplemental subclass count to 19 of 233. Text only; no changes to runtime rules or grants.
- Verified the Xanathar’s Cleric/Druid tranche at `91d525a56af67acb882af030dc8a5c3990c47be4` (Checks 47105010784 and matching Netlify). The original Arcane Archer, Cavalier, and Samurai text reviews bring the supplemental subclass count to 22 of 233. Continue with original Xanathar’s Monk and Paladin printings while the full 2024 Handbook feature pages remain outstanding.
- Verified the Xanathar’s Fighter tranche at `5a61e993b4c0e7ec6014f08d1cf3543ec73b1162` (Checks 47109809427 and matching Netlify). Reviewed three original Monk and two original Paladin entries. Supplemental subclass first text pass now covers 27 of 233 raw rows. Continue source-specific review without changing production or runtime.
- Verified the Xanathar’s Monk/Paladin tranche at `fc7a89a24f8477a25ac11ca85adc72e63c623604` (Checks 47114888524 and matching Netlify). Reviewed seven original Ranger and Rogue entries; supplemental subclass first text pass is 34 of 233 raw rows (25 of 31 Xanathar’s). Existing spell grants and edition behavior are unchanged.
- Verified the Xanathar’s Ranger/Rogue tranche at `41265b9b9b19f4227a200a1ded3fccc6050dca6d` (Checks 47120500053 and matching Netlify). Six original caster subclass reviews complete the Xanathar’s first text pass (31/31); 40/233 supplemental subclass rows are reviewed overall. Continue with original Tasha’s printings without changing grants or production.
- Revised Beast Master first feature-text pass covers levels 3, 7, 11, and 15 via supplied screenshots and publisher cross-check. The exact-printing tracker remains open for the Handbook pages; Warcraft, stat blocks, and runtime remain unchanged.
- Verified revised Beast Master text at `3527e591434252b12c23ec98b705f8c31b0f750d` (Checks 47128043235 and matching Netlify); exact published Handbook source review remains open. The Tasha’s Barbarian and Bard first text pass raises reviewed supplemental subclass rows to 44 of 233, including eight from Tasha’s. Next: original Tasha’s Cleric and Druid printings.
- Found exact 2024 Handbook rules through the licensed Roll20 edition. Revised Glory, Ancients, and Vengeance descriptions now cover all five spell tiers, auras, and action costs; Beast Master’s four submitted summaries were verified against the official digital printing. The revised subclass text count is 16 of 48. Keep the remaining 32 separate from Tasha’s supplemental tranche.
- The first text review covers all four 2024 Barbarian paths and 59 of 88 built-in subclass rows. World Tree’s targets and timing now match the licensed Handbook; Zealot’s text corrects the flight and rescue rules. The existing sheet toggle discrepancy is tracked in the handoff, not fixed by this text batch.
- The first text review covers all four 2024 Bard colleges and 62 of 88 built-in subclass rows. Dance, Glamour and Valor now distinguish timing, targeting and costs. The existing Unbreakable Majesty sheet reminder is tracked separately from the rules-text fix.
- The first text review now covers all three original Tasha’s Cleric domains and 47 of 233 raw supplemental subclass rows. Order, Peace and Twilight show their complete spell tiers and explain their action, reaction, and duration limits. The separate Ravnica Order printing and runtime are unchanged.
- The first text review covers the three original Tasha’s Druid circles and 50 of 233 raw supplemental subclass rows. The source-matched text distinguishes Tasha’s Spores and Stars from their other printings. No changes to spell grants or runtime.
- The first text review covers all four 2024 Cleric domains and 65 of 88 built-in subclasses in the unpublished candidate stack. Light, Trickery, and War now display their full spell tiers and timing. Existing grants and runtime remain unchanged.

- All four revised Druid circles have a first text review in the unpublished stack, bringing it to 68 of 88 built-in subclass printings. Moon and Sea have full spell tiers, and Stars keeps the revised star-chart trigger distinct from the original Tasha’s rules. Runtime grants and the source tables are unchanged.

- The first text review covers Champion, Eldritch Knight, and Psi Warrior, with the revised Battle Master review still open. Eldritch Knight shows complete spell progression; Psi Warrior covers every die tier. Documented the existing War Magic sheet timing discrepancy separately.

- The first text review covers all four revised Monk subclasses in the unpublished candidate. Mercy, Shadow and Elements now specify their costs, timing and exceptions. Runtime reminders are separately tracked.

- The first text review covers all four revised Ranger subclasses in the local candidate, including the Fey Wanderer and Gloom Stalker spell tiers and teleport restrictions. The existing Iron Mind proficiency substitution remains a separate sheet behavior gap.

- The combined 2024 Ranger/Rogue text batch completes the first rules-text review of all four subclasses in each class. The 2024 Arcane Trickster spell table, Assassin’s revised opening and poison effects, and Soulknife’s exact die tiers are in the character reference. Shared legacy sheet reminders remain separate.

- The 2024 Battle Master follow-up covers all 20 printed maneuvers in the character reference. Existing saved maneuver choices and the shared chooser are unchanged.

- The 2024 Sorcerer review restores both complete subclass spell lists and all 25 Wild Magic surge bands in the character reference. It does not automate the surge or change spell grants.

- The 2024 Warlock patron review covers the complete spell tiers and action, trigger and target rules for Archfey, Celestial and Great Old One. Existing runtime behavior and legacy printings remain unchanged.

- The revised Wizard text batch completes the first rules-text review of all 88 built-in subclass printings. Keep the remaining supplemental rows and runtime audits open.

- Original Tasha’s Fighter text review: Psi Warrior and Rune Knight are distinct from the revised printing and now have exact source-specific character-reference checks.

- Original Tasha’s Monk text reviewed from printed pp. 49–51. Way of Mercy and Way of the Astral Self retain their original ki rules; the revised Mercy printing is unchanged.

- Original Tasha’s Oath of Glory and Oath of the Watchers have fuller rules text; their spell grants and distinct 2024 printings were not changed.

- Tasha’s Fey Wanderer and Swarmkeeper now show the original spell tiers and complete feature rules, distinct from revised Fey Wanderer.

- Original Tasha’s Phantom and Soulknife rules are now reviewed. The 2014 Soulknife remains distinct from the 2024 rendering.

## PR #33 — original Tasha’s Sorcerer reference

- Paired the original Aberrant Mind and Clockwork Soul text and source-specific preview assertions with the original Rogue batch. Keep the original level 1 progression and spell substitutions distinct from the revised entries. Do not treat prose as spell/movement/effect automation.
- Candidate first review: 88/88 core, 62/233 supplemental raw subclasses (26/30 Tasha’s). Complete the original Tasha’s Warlock and Wizard next; verify cumulative Checks and the matching draft preview before certifying.

## PR #33 — original Tasha’s Warlock patrons

- The Fathomless and all four Genie patron choices now have original-printing rules text and source-specific compendium assertions. Expanded spell choices do not imply automatic grants. Candidate 64/233 supplemental and 28/30 Tasha’s; Wizard closes that source. Runtime verification remains separate.

## PR #33 — original Tasha’s Wizards and source milestone

- Original Tasha’s Bladesinging and Order of Scribes reference text and exact 2014 compendium assertions complete the book’s 30 subclass reviews. With Warlock, the supplemental candidate reaches 66/233. Confirm the exact draft commit through Checks and Netlify; no runtime-ready or release clearance claim.

## PR #33 — original Sword Coast review starts

- First three original Sword Coast printings have reviewed rules text and source-specific compendium assertions. Preserve the original Swashbuckler, Storm Sorcery, and Bladesinging identities separately from reprints in upcoming batches. 69/233 raw supplemental candidate, 3/11 Sword Coast. Text certification does not imply runtime automation.

## PR #33 — original Sword Coast monks and Crown

- Long Death, original Sun Soul, and Oath of the Crown now have source-checked text and exact 2014 compendium assertions. Candidate supplemental first text review: 72/233, including 6/11 original Sword Coast. Confirm hosted Checks and matching preview before certifying.

- Compendium lookups now preserve available same-name book printings and show the exact source’s progression; alternate sources remain subject to campaign rules. Forge selection defaults and runtime grants remain unchanged.

## PR #33 — Sword Coast source milestone

- The last five original Sword Coast subclasses were source-checked. Original Bladesinging is distinguished from formally corrected and reprinted rules, with the publisher’s evidence linked in the class/subclass recovery ledger. Candidate 77/233 supplemental subclasses, 11/11 Sword Coast. Existing spell grants and runtime remain unchanged.

## PR #33 — original Fizban subclass rules

- Both original Fizban printings and the drake’s base stat line now have source-reviewed reference text. Candidate 79/233 supplemental subclass records. No changes to source selection, runtime, grants or existing IDs. Verify the exact hosted draft and preview before counting them as fully validated.

## PR #33 — Van Richten subclass reference

- College of Spirits and The Undead received source-checked rules text and exact source-specific Compendium assertions. Candidate 81/233 supplemental subclass rows. Do not confuse expanded learning choices or Spirit Session descriptions with implemented runtime grants.

## PR #33 — Ravnica and Bigby subclass text

- Original Order Domain and Circle of Spores plus Bigby’s Path of the Giant have source-checked reference text. This raises the local candidate to 84/233 supplemental subclass printings, not a hosted certification. Preserve both Spores entries and earlier-order provenance, and keep runtime validation separate.

## PR #33 — revised Arcana Unleashed reference batch

- Seven Arcana Unleashed printings have source-reviewed rules text; the Monk remains open for its missing printed spellcasting table. Combined with three Ravnica/Bigby printings the candidate reaches 91/233 supplemental text reviews. Treat runtime and release status separately and attach exact hosted Checks and preview evidence after publication.

## PR #33 — six revised Ravenloft subclass references

- Six revised Ravenloft entries have source-reviewed text with exact source/edition previews. Candidate 97/233 supplemental rules-text reviews. The published Reanimator companion stat block, Mystic Arts spellcasting table, and exact Theros rules are pending. Do not replace these with playtest or reprint data.

## PR #33 — World of Warcraft subclass text

- Nine published WoW subclass printings and six same-printing class aliases have reviewed text (15 raw catalog rows). Keep raw-table progress separate from distinct printings. Leave Evoker's Draconic Sorcery spell overlay and other core-only backlinks for explicit review. No changes to runtime grants, class compatibility, saved IDs, or source defaults.


## PR #33 — Open5e Originals digital source review

- Sixteen publisher-original text reviews added to the coverage ledger with exact Compendium tests. One existing entry remains held for contradictory publisher wording in Expert Necromancer. No changes to raw data, metadata used for legacy runtime certification, edition compatibility, or spell grants.


## PR #33 — Warcraft Draconic Sorcery overlay

- Reviewed the exact four-track Evoker spell replacement and inherited subclass features. Existing spell grants, stable identities, and the normal Sorcerer feature list are unchanged. The remaining nine core-linked rows still need per-setting differences and variant classification.


## PR #33 — 2014 DMG villainous subclass references

- Both exact 2014 options have source-reviewed rules text. Death Domain and Oathbreaker remain stable choices; permission and atonement are DM-facing reference text, not new enforced runtime behavior.

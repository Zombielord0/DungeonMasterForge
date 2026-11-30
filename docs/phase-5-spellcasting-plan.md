# Phase 5 — Spells and spellcasting
Started 2026-11-29 on PR #30. Phase 3 and 4 certification remain open; no merge or production deployment. Follow CHATGPT.md; leave CLAUDE.md unchanged.

## Work packages
- 5.1 Engine: edition/printing identity, casting eligibility, source choice, independent grants and explicit manual adjudication.
- 5.2 Catalog: inventory core, supplemental and homebrew separately by edition, source and stable ID; review descriptions, casting time, range, components, duration, concentration, rituals, scaling, targeting, exceptions and source permissions. Track placeholders, duplicates and missing rules; never count them as complete.
- 5.3 Slots: preparation/known limits, multiclass progression, Pact Magic, cantrips, Mystic Arcanum, upcasting, rests and resource validation.
- 5.4 Grants: species, background, feats, subclass, class and item ownership; level gates, abilities, source-specific free uses, recharge and source removal.
- 5.5 Rituals and components: edition-specific eligibility, spellbook access, cost/consumption, casting duration, restrictions and DM overrides.
- 5.6 Concentration: edition DC, distinct damage events, incapacitation, recasting, expiry, linked encounter prompts, save resolution and undo.
- 5.7 Effects: damage, healing, scaling, attack/save mechanics and explicit unsupported effects; avoid treating text parsing as verified automation.
- 5.8 Targets: ranges, target choices, conditions, immunities, persistent areas and manual confirmation.
- 5.9 Compatibility: homebrew, pending approvals, item casts, imports, saved characters, sheet and campaign isolation.
- 5.10 Certification: source and runtime evidence per printing, local or CI checks, exact-head Netlify preview, desktop/phone and full cumulative regression. No release without explicit approval.

## Batch 1 — concentration DC boundaries
Implementation commit b50684420320ceaef5b8b1ef8b166debd732ff3c removes the arbitrary 2014 DC 99 ceiling; revised maximum remains 30. Browser assertions in 8649ff6ef964a302c9642cd09d785b5fd031f601 cover ten damage values in each edition using pcDamaged. Player-facing news in 5c0c9b2702f6b53ea63482ac232f7a0bc03bf438.
Sources: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting and https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary.
Status: implementation and test candidate committed; browser/full CI and preview verification pending. No certification credit yet.
Next: audit multiple incoming damage events (currently a scalar concCheck can overwrite the previous check); coordinate character sheet and encounter prompt resolution, save/reload and undo before implementation. Audit ritual entitlement and source selection separately. Do not confuse existing spell descriptions or regex-derived rolls with complete rules coverage.

## Batch 2 — separate concentration saves
Candidate commits: f6793fc5fecb36354ff58859474bfc4932d3266a (queue and sheet), efffd4eb292880b4762757807e8edfe80e846f04 (encounter synchronization), dcf355d58714aa1a4ff8a41dd86188991b9264a6 (browser regression).

- Each damage call enqueues its own stable save ID and DC, including equal DCs; preserve the legacy scalar as the next DC. Old sheets with one pending scalar remain readable.
- Queue is stored inside the concentration object; failed saves, manual end, and replacement discard outstanding checks. Success advances one entry. The encounter reconciles one current prompt per character and rejects stale prompt clicks.
- Exact extracted helper code passed 30 isolated assertions (20 edition DC boundaries and 10 queue/compatibility assertions), and modified application/test JS parsed successfully. No full browser or build run in this environment; CI/preview pending.
- Browser candidate checks separate events, successful resolution, sheet-side synchronization, failure, and recasting. Persistence was tested only by JSON round trip; actual saved-sheet reload, remote sync, and concurrent multi-client behavior still need runtime verification.
- Combat undo still snapshots encounter state rather than linked PC concentration. Do not certify undo or claim it restores the queue. Follow-up must add scoped PC snapshots with conflict-safe restoration and test both success/failure undo. Foe concentration queues and same-name recast linked condition identity remain separate issues. Ritual entitlement and catalog reconciliation are still pending.
- Source: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting and https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary.

## Batch 3 — scoped concentration undo
Implementation commits 1cdfd0ae0b5e2f9a21165a88ecae6ed9d6f5f9dd (history, validation and restoration), c4ce8cdbc4a0a6e405e7dc82a722847327f38f4c (DM prompt integration), 991e4e0df6b666501410c0c19d280800170c4930 (browser regression).
- DM resolution of a linked PC concentration prompt records affected concentration/check values, changed condition flags and exhaustion, and changed encounter PC condition lists, alongside existing encounter history. Other sheet fields are not snapshotted into undo history. Undo verifies the affected values, linked roster membership, and incapacitation/death before restoring; unrelated character fields are not overwritten.
- Ten isolated assertions executed against extracted tracker functions with mocked persistence, roster and condition helpers: success and failure restoration, prompt and linked condition state, rejection of changed condition/incapacitation, and persistence invocation. Modified JS and browser test syntax parsed. Browser assertions exercise successful/failed saves, stale sheet concentration conflicts and a tracked foe target; actual full browser/CI/preview still pending.
- Scope: DM PC concentration prompt resolution only. Sheet-side roll undo, foe concentration and other combat actions, cross-client atomicity/authorization verification and real reload behavior are not certified. No production deployment or phase certification. Next: ritual eligibility, spell catalog reconciliation, then outstanding concentration identity/duration issues.

## Batch 4 — ritual eligibility
Candidate commits aaad2710836323ca11c7e71eff74dae48b3fd7b7 (entitlement and source selection), 76a865d6ed3af91cb763ed7f49c54f425f6933c9 (browser cases), eb4428fb991ff9dbb5061b5aba662e7a07297a2d (revised third-caster prepared storage).
- A ritual tag alone no longer grants ritual casting. Legacy qualifying classes and explicitly ritual-only grants are checked; revised prepared spells and eligible tracked Wizard book rituals are distinguished. Quick Ritual requires a prepared spell and the existing long-rest resource; unprepared book entries and innate-only grants do not qualify. Ritual source selection is separate from slot/free casts.
- Reviewed publisher rules: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting ; https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes ; https://www.dndbeyond.com/sources/dnd/br-2024/spells ; https://www.dndbeyond.com/posts/1753-2024-wizard-vs-2014-wizard-whats-new .
- 29 isolated mocked-source assertions passed on the initial entitlement helper; modified application/test syntax parsed. Third-caster follow-up syntax passed; full actual-browser/CI/preview pending. Browser candidate covers legacy/revised classes, wizard book and feat/innate cases. Actual Quick Ritual resource use and level progression still require dedicated runtime coverage.
- Remaining: supplemental ritual-specific grants (Totem/Wild Heart, Book of Ancient Secrets, legacy Ritual Caster copying and other book features), class ownership for ambiguous manually selected multiclass spells, source-specific prepared vs free-only metadata audit, components, explicit DM overrides, catalog reconciliation and all certification. No production deployment.

## Batch 5 — supplemental ritual grants and legacy books
Candidate commits 9dbc3f27a48c2390cc6bfa32a551a88621b83e66 (choice controls), fbb28950c1615273d743e3a13576c1645c09bc0e (grant integration), f70266b5e0eae1f619c1ce34409a9dd28ff7fd4e (ritual entitlement/source notes), 98d0541cb41117bf796c15da69051bc0af8bd8ca (browser candidate).
- Legacy Book of Ancient Secrets: two initial first-level ritual choices, optional copies up to half Warlock level rounded up, independent grants removed when invocation/pact no longer qualifies, known Warlock rituals eligible with invocation. Legacy Ritual Caster: initial and copied rituals constrained by chosen list and half total character level rounded up. Copy controls record completed transcription; labels calculate 50 GP and two hours per spell level. The player/DM confirms discovered written spell, expense, time, book possession; no automatic gold deduction or elapsed-time simulation. Optional copies do not block readiness.
- Totem Warrior/Wild Heart: Beast Sense and Speak with Animals at Barbarian level 3, Commune with Nature at 10, ritual-only, revised Wisdom ability; legacy ability unspecified and flagged for adjudication (Wisdom fallback for display). Existing spell catalog completeness gates remain in force.
- Source references: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes ; https://roll20.net/compendium/dnd5e/Book%20of%20Ancient%20Secrets ; https://www.aidedd.org/en/barbarian-2024/ ; legacy PHB Ritual Caster and Totem Warrior require full source reconciliation. Publisher and permitted source descriptions only.
- Twelve isolated assertions executed against exact extracted book-choice helpers using mocked catalog and choice dependencies; modified JS and browser candidate syntax parsed. Full browser/build/preview verification remains pending. Browser cases cover level gates, initial limit, copying cost/time, source ability, removal, and feat restrictions. Actual persisted edits, multiclass combinations, duplicate independent grants, and imports need additional runtime checks. Catalog inventory is the next priority; no certification credit or production deployment.

## Batch 6 — emitted spell catalog inventory
Audit implementation cd6428eaf0dc04dbda16d70297ccdb4aae60fcae, build integration 54308f3150dfba6157b2ad3f86801458cc6f3610, unit test f36f29a390546da71b1a6b9f266e8a171c8c317a. Build produces public/spell-content-audit.json, a per-row source/edition/printing checklist, flags, pending mechanics/runtime/distribution checks, reference coverage and excluded-edition records. It follows the browser's actual supplemental edition filter. No raw rules or private data emitted. No player-facing functionality changed, so no news entry.

Baseline reconstructed directly from GitHub data and the build's spell-specific transformations at f647ca4642b0e39d38f978a7ded7536d892a986c (not a full repository build). 350 raw 2014 core + 513 raw 2024 core + 920 raw supplemental + 2 legacy grants; recovered manifest has zero entries. Supplemental references and shared edition applicability produce the following emitted totals:

| Status | 2014 | 2024 |
|---|---:|---:|
| Core rows | 352 | 513 |
| Supplemental rows | 1071 | 914 |
| Total | 1423 | 1427 |
| Payload candidate | 1149 | 356 |
| Structural review | 123 | 991 |
| Summary only | 97 | 80 |
| Reference only | 37 | 0 |
| Canonical SRD link shell | 17 | 0 |
| Certified by this audit | 0 | 0 |

The 468 indexed book references resolve to 315 canonical SRD links, 97 summary-only entries, 37 reference-only entries, 17 missing exact printings and 2 structural-review candidates. These are reference counts, not additional spell rows. A canonical link is not certification of the sourcebook printing. 914 supplemental rows exposed in 2024 have no explicit edition and require compatibility review. Missing material details flagged on 187 legacy and 121 revised rows; some require source verification of component metadata rather than adding new text. Examples of missing exact printings: TCE Booming Blade, XGE Catapult and Chaos Bolt, PHB 2014 Commune with Nature. Some names are present elsewhere; absence of exact printing does not mean no spell with that name exists.

Verification: 19 isolated assertions executed against the actual audit module via a minimal test harness, plus successful reconstruction of actual source data and audit counts. Full Node test runner, build, browser/CI and exact-head preview remain unverified. No completeness certification granted. Next: review source identity/link gaps and gate reference shells with incomplete rules before cast/preparation, including cross-edition fallback; do not invent spell mechanics. Then audit per-printing class lists, components, scaling, targeting and runtime. Exhaustive external sourcebook inventory, hardcoded grants and homebrew remain separate reconciliation passes.

## Batch 7 — incomplete rules and edition lookup gates
Candidate commits a68d38b89b81b3f70eec11b64456982bba36f324 (shared rule gate, strict requested-edition lookup, casting), f4ce14faf1b73814f982118f81d61848f26f9bfb (sheet/preparation), 0c75bc1993e02897be7b29cf88eb246cf0d386ae (browser labels), 4c09cb2c496fa8a92c4b661ab407e76591fab64f (feature choices), fce6a2a9c51ff9b3f725562e26d2b0664c626087 (browser regression).
- Published ref/referenceOnly/referenceSummary/rulesSummary entries and obvious missing/placeholder descriptions cannot be newly prepared or cast through the normal spell workflow. Explicit canonical SRD alias resolution stays within the requested edition. Complete manual-effect spells are not blocked merely for requiring tabletop resolution. Pending homebrew ownership and approval checks remain distinct. Saved manual entries remain visible/removable; missing edition shows a reference notice. No data files or spell IDs modified.
- Twelve isolated assertions executed against exact extracted lookup and gate functions with mock catalog and character dependencies; modified JS/test syntax parsed. Actual browser regression pending. No full build or preview verified. Generic choice lists no longer offer incomplete records; previously selected incomplete feature choices may need source restoration or reselection, and grant synchronization can change derived entries. This is intentional gating, not deleting saved manual choices. Check dependent feature tests and imports on CI.
- Scope: requested-edition lookup, not a complete source-specific selection redesign; explicit edition selections in existing UI and untagged shared supplemental rows remain distinct compatibility questions. Exact printing reconciliation, 914 shared supplemental compatibility reviews, material component remediation, item/feature-specific bypass audit and saved data migration tests are outstanding. No new spell content or certification credit. Next: reconcile the missing exact printing list against source-supported metadata, preserve source IDs, and audit dedicated casting paths.

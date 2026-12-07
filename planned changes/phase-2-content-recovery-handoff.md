# Content recovery Phase 2 — implementation handoff

Refreshed 2026-12-07 against `main` at `461115a` (PR #36) and draft PR #33 at `ccda34b`. The first version of this handoff (commit `f9b298a`, 2026-12-01) was written on the PR #30 branch before that PR merged.

## Where things stand

- **PR #30 merged** to `main` on 2026-12-01 (`52aa61b`). Gestalt (PR #31) merged on 2026-12-03. A fixes-only release (PR #36) went to production on 2026-12-06 with no catalog changes.
- **PR #33 is the single open preview.** On 2026-12-07 it absorbed PR #35 (item census and the shared charge engine), which was then closed. All content recovery work in this plan lands on PR #33's branch, following the one-open-PR rule in `CLAUDE.md`.
- **Live tracker:** [issue #34](https://github.com/Zombielord0/DungeonMasterForge/issues/34) (work packages C0–C9). The batches below map onto C4 (subclasses), C6 (monsters), C7 (items) and C2/C8/C9 (reconciliation and release).
- **Publication rules:** owner-approved development strategy v2 (issue #34, 2026-12-04) replaces the older repository-wide single-flight gate. One writer per PR branch; an exact-head passing run and matching preview before any publication claim; no production merge without the owner's yes.

## Inputs and scope (unchanged)

Use the private DMForge-printing-comparison.csv and DMForge-254-readiness.csv with the all-category reconciliation archive. Join by stable ID, printed source and edition. Record each candidate once. The initial queue is 192 item and 62 monster printings with unique matches (issue #34, C2.4); all are still blocked, none promoted. Preserve saved identities and homebrew. Carry ambiguous and unmatched records in separate queues. Keep private source text, archive IDs and recovery data out of Git and public CI.

## Batch status

| Batch | Status | What is done (on PR #33 unless noted) | What remains |
|---|---|---|---|
| 1. Item pilot (Whelm) | **Not started; ready to start** | The building blocks exist: class, spellcaster, Dwarf and alignment attunement gates that clear stale attunement; the shared charge engine (carried use, finite pools, once-per-dawn charges, destroy or convert on empty, DM charge adjustment); passive item effects (resistance, immunity, vulnerability, save bonus, initiative, skill advantage). Both Whelm printings are explicitly reference-only: the 2014 entry is a short summary and the 2024 entry fails the incomplete-rules gate. | Everything in the original pilot: verify the source locator, model the Belt of Dwarvenkind alternative (2024) by actual attunement, track spell uses independently, the thrown attack, return and recharge, and record DM-resolved effects. Acceptance cases unchanged (dwarf, eligible belt wearer, unequipped or unattuned belt, stale imports, same-name homebrew, equip/remove, spell use, recharge, save/reload, 2014 isolation). |
| 2. Remaining equipment | **Foundation done; queue untouched** | Shared contracts proven on about 20 open SRD items in both editions (Winged Boots, Medallion of Thoughts, Ring of Evasion, Trident of Fish Command, Wand of Binding, Ring of Three Wishes, Cubic Gate, Cube of Force, Scarab of Protection, Ring of Shooting Stars, Wands of Wonder and Fear, Gem of Brightness, Pipes of the Sewers, Robe of Scintillating Colors, Luck Blade). Item audit and census tools (`tools/item-content-audit.mjs`, `tools/phase7-item-census.mjs`). Audit review queues stood at 188 (2014) / 443 (2024), charge contracts 43 / 50, on 2026-12-04. | The 108 working definitions (including the pilot) and 68 recovered source sections from the private queue, in source batches; the 16 variant entries against primary printings; the 226 incomplete-rules markers classified per record. Each changed printing: acquisition, activation, depletion, recovery, removal, and a visible playable / reference-only / pending state with the reason. |
| 3. Monsters | **Descriptions well advanced; rules recovery open** | The first five exact candidates (Arcanaloth, Arch-hag, Banshee, Beholder, Blob of Annihilation) have original descriptions and stay reference-only. Original descriptions across the SRD (both editions), Tome of Beasts 1–3, Creature Codex and 417 reference-only rows from nine other books; revised SRD numbers cross-checked against the publisher PDF; Black Flag modifiers verified. `recovery-coverage` now counts `monsterContentStatus: "reference_only"` as incomplete. See `docs/monster-description-recovery.md`. | Full rules (actions, saves, limited uses, dependencies) for the 62-printing queue, starting with the five above; 19 excerpts, 25 reconstructed descriptions, 11 structured candidates and two secondary recoveries against their own source; the 17 unmatched reference rows listed in the monster doc. Test bestiary, campaign source filter, encounter generation and Run It for each promoted creature. Keep incomplete creatures out of new encounters while preserving existing saves. |
| 4. Subclass completion | **Text nearly done; runtime checks open** | First rules-text pass: all 88 built-in subclass printings, 217 of 233 supplemental subclass rows, all 10 supplemental classes. Every class progression row from level 1 to 20 has a description in both rule sets. Phase 5 batches 11A/11B added spell-grant contracts for Warcraft and supplemental subclasses. Run `node tools/class-subclass-coverage.mjs`. | 16 supplemental rows not reviewed: Sapper (Tome of Heroes); 2014 College of Eloquence and Oath of Glory (Theros); 2024 Banneret and Bladesinger (Heroes of Faerûn); Warrior of the Mystic Arts (Arcana Unleashed); Reanimator (Ravenloft: The Horrors Within); nine 2024 World of Warcraft subclasses that inherit a core printing (check the inheritance, don't copy text). Known sheet gaps logged in the class handoff: War Magic timing, Iron Mind proficiency, Unbreakable Majesty reminder, a 2024 Barbarian path toggle. Then per-printing runtime tests: selection, switching or removal, multiclass ownership, 2014/2024 compatibility, granted spell use and save/reload. |
| 5. Reconciliation and release | **Not started** | Building blocks only: issue #34 holds the C2 inventory and scorecard; the item census and monster audit emit metadata-only rows; `recovery-coverage` is corrected. `data/recovered-content.json` is still empty. | Map the approved set to the emitted catalog; investigate the 34 flagged item and 389 flagged monster records with no unique master match; resolve ambiguous identities and the separate Warcraft inventory; publish the versioned ledger (issue #34, C2.6). Private per-record ledger, deterministic dry run and rollback rehearsal; report unresolved records explicitly. |

## Suggested order

1. Batch 1 (Whelm pilot), because every dependency it needs now exists and it proves the item path end to end.
2. Batch 4's 16 unreviewed subclasses, a small finite list, alongside the pilot (different files: class data and docs versus items).
3. Batch 2 in source batches, reusing the pilot's tests.
4. Batch 3 rules recovery for the 62 monster printings.
5. Batch 5 once batches 1–4 have approved records to reconcile.

## Execution and review

1. Start from the current PR #33 head. Read issue #34 and the latest entries in `CHATGPT-DEVELOPMENT.md` before claiming records, so Claude and Codex sessions don't overlap.
2. Run targeted Node and browser tests on isolated saves: a positive case, a failed prerequisite and removal or undo for each affected gameplay path. Track manual adjudication and source blockers privately.
3. Before pushing, follow `CLAUDE.md`: `npm test` and `npm run test:all` pass, the code reviewer passes, and the security reviewer passes when the change touches risky areas. Push finished batches, not each small change.
4. Record the SHA, suite totals, retries, run URL and matching preview for each batch, and exercise the changed gameplay flow in the preview.
5. Close each batch with its passed cases and remaining blockers. Production merge and deployment require the owner's yes.

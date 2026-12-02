# Gestalt implementation progress

The checklist follows `DungeonMasterForge_Gestalt_Implementation_Handoff.md`. See the [implementation specification](design.md) for the rules source, Phase 1 data contract and level audit.

| Foundation checkpoint | Evidence |
|---|---|
| Base | `main` at `4670949e39493c9171f3fffb6cf76c25b34c3094` |
| Branch | `feature/gestalt-character-rules` |
| Other active work | PR #30 remains open. A trial merge against `67fcf9e7f3cebd7d86df7fbe1728f5e5ace107f2` on November 30 surfaced conflicts in eight files. Its GitHub Actions run [46365734318](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/46365734318) was in progress when checked. |
| Baseline verification | `npm run build` and `npm test` passed on `main` with 80 tests. |
| Phase 1 implementation | All 12 foundation tasks verified locally on November 30. |
| Release | GitHub Actions and Netlify preview required before release. The project's one-open-PR workflow applies. |

## Verification log

| Commit | Scope | Evidence |
|---|---|---|
| [`b59c35e`](https://github.com/Zombielord0/DungeonMasterForge/commit/b59c35ed5bb9f3970ea060b29ec1bb49af550c39) | Phase 1 | Self-review, build and 84 Node tests passed. The focused browser check passed offline save and reload, signed-in save and reload, and DM sync. The full suite passed 53 of 54 checks. The atlas pin-menu check timed out in the suite and its automatic retry. The same checkout passed `npm run test:atlas` in a separate run. |
| [`d37c1a4`](https://github.com/Zombielord0/DungeonMasterForge/commit/d37c1a40da7773097967f94501aee55c286e1e69) and [`4faeabb`](https://github.com/Zombielord0/DungeonMasterForge/commit/4faeabba83f3da95217ad184e388cb12873834e6) | Phase 2 | Tested on `4faeabb`: build, 91 Node tests, `test:gestalt-builder` (44 browser checks, desktop and phone), `test:gestalt-foundation`, `test:chartab`; `npm run test:all` 55 of 55, with `test:backup` and `test:npcpic` passing on the automatic retry (`test:backup` passed first time on `d37c1a4`). Code review: one Important finding on `d37c1a4` (Gestalt score pool carried into the Standard builder), fixed in `4faeabb` with a regression check; PASS on the fix. Security review: PASS; its below-bar finding (unchecked rolled dice, inherited method names) fixed in `4faeabb`; PASS on the fix. GitHub Actions and Netlify preview pending (no pull request). |
| [`0182ed0`](https://github.com/Zombielord0/DungeonMasterForge/commit/0182ed05f0828fa414019d7d782d986b86dbe004) and [`9987118`](https://github.com/Zombielord0/DungeonMasterForge/commit/99871184981eb2c10305f9db2aa95453869234fc) | Phase 3 | Tested on `9987118`: 98 Node tests, `test:gestalt-stats` (36 browser checks with hand-worked values), `test:gestalt-builder`, `test:gestalt-foundation`; `npm run test:all` 56 of 56 with no retries (also on `0182ed0`). Code review: one Important finding on `0182ed0` (Wizard Scholar Expertise missing) and a Minor one (Jack of All Trades on Initiative), both fixed in `9987118` with checks that failed first; PASS on the fix. Security review: PASS on both commits. GitHub Actions and the Netlify preview run on PR #31. |
| [`22cccc7`](https://github.com/Zombielord0/DungeonMasterForge/commit/22cccc793274191d02ac91c1226b163427151e00) and [`afee4f1`](https://github.com/Zombielord0/DungeonMasterForge/commit/afee4f15e134f00139553a12312c3eb7758d4ef6) | Phase 4, part 1 | Tested on `afee4f1`: 103 Node tests, `test:gestalt-features` (29 checks), the other Gestalt checks; `npm run test:all` 57 of 57 with no retries (also on `22cccc7`). Code review: one Important finding on `22cccc7` (Change build dropped feat picks) and a Minor one (+2 on a non-ASI feat), fixed with checks that failed first; PASS on the fix. Security review: a homebrew feat's ability text reached the page unescaped (Gestalt feat menu and the Standard level-up window), fixed in `featAbs` with a check that failed first; PASS on the fix. |
| [`a0e47cf`](https://github.com/Zombielord0/DungeonMasterForge/commit/a0e47cfbfc39541c99427050e0b142c6c3bffa92) | Phase 4, part 2 | 106 Node tests, `test:gestalt-stacking` (21 checks), the other Gestalt checks; `npm run test:all` 58 of 58, `test:character-reference` passing on the automatic retry (it passed alone twice: timing). Code review: PASS with Minor notes (a stale Channel Divinity tie choice after lowering the level, Defense not counted when picking the default base AC, Paladin and Ranger style alternatives). Security review: PASS. |
| [`3ac5968`](https://github.com/Zombielord0/DungeonMasterForge/commit/3ac59688809472dd0187c2c6d5f0d9f9d4b95853) and [`1b07a43`](https://github.com/Zombielord0/DungeonMasterForge/commit/1b07a43b08feeeff4707f2e5edb3e684c3248a3a) | Branch review fixes | Seven findings from a review of the whole branch: six fixed (Channel Divinity choice kept by Change build, earlier feats meet later prerequisites, no Expertise deadlock, missing feats explained, class levels read the tracks alone, Blessed and Druidic Warrior), one found not to be a bug (Defense and the default AC; a check confirms it). 108 Node tests, the Gestalt browser checks, `npm run test:all` 58 of 58 with no retries. Code review and security review: PASS on `3ac5968`; `1b07a43` is the code reviewer's one-line hardening, code review PASS, security review skipped (strictly narrower, non-Gestalt records only). |
| [`46773e9`](https://github.com/Zombielord0/DungeonMasterForge/commit/46773e9d248eaddf4aab9b8e2afbe3938d99f178) | Phase 5, part 1 | 113 Node tests, `test:gestalt-spells` (23 checks), the other Gestalt checks; `npm run test:all` 59 of 59 with no retries. Code review: PASS (slot tables, half and one-third progressions, Pact counts and the PDF's 9 prepared / 4 cantrips checked by hand); Minor notes: no spellbook limit or Eldritch Knight school rule yet, Mage Hand can also take a counted cantrip, Mystic Arcanum not yet. Security review: PASS. |
| [`e8116ad`](https://github.com/Zombielord0/DungeonMasterForge/commit/e8116ad082d58291456f03c42a1e35eab2b8a921) and [`f2d6a53`](https://github.com/Zombielord0/DungeonMasterForge/commit/f2d6a53427df3a75dc184c8ea3b54eda0f036610) | Phase 5, part 2 | 113 Node tests, `test:gestalt-spells` (42 checks), `npm run test:all` 59 of 59 with no retries on `e8116ad`, and 59 of 59 on `f2d6a53` with `test:npcpic` passing on the automatic retry (a known timing check). Code review: PASS (the stand-ins don't touch the real record); its Minor notes on an empty spellbook and a hidden grant error fixed in `f2d6a53`, PASS. Security review: PASS on `e8116ad`; skipped for `f2d6a53` (a fixed message and a console warning only). |
| [`4db861b`](https://github.com/Zombielord0/DungeonMasterForge/commit/4db861bdc4f39c1811ff6b8df86461c4ea6ce3f5) and [`44df1af`](https://github.com/Zombielord0/DungeonMasterForge/commit/44df1af50f490e4e396e50ae84f75cd443752c5e) | Phase 6 | 119 Node tests, `test:gestalt-level` (31 checks), the other Gestalt checks; `npm run test:all` 60 of 60 on both commits (`test:map` on `4db861b` and `test:atlas` on `44df1af` passing on the automatic retry; both listed in CLAUDE.md as occasionally slow). Code review: PASS; four of its Minor notes fixed in `44df1af` with checks that failed first (one Hit Die roll, fuller level-down notes, swapping A and B isn't retraining, retraining drops the old class's spells), PASS. The level-down Channel Divinity and over-limit sentences aren't covered by a check yet. Subclass changes asking for DM approval are left for 10.8. Security review: PASS on `4db861b`; skipped for `44df1af` (messages and the builder's own choices only). |
| [`9ff01b7`](https://github.com/Zombielord0/DungeonMasterForge/commit/9ff01b7), [`77d6f5b`](https://github.com/Zombielord0/DungeonMasterForge/commit/77d6f5b), [`3ccefe7`](https://github.com/Zombielord0/DungeonMasterForge/commit/3ccefe7) and the next commit | Phase 7 | 119 Node tests; `test:gestalt-sheet` (36 checks: header, features by subclass, resources, AC sources, printable sheet, spell window and cards, phone and tablet widths) and the extended `test:gestalt-foundation` (the player and the DM see the same full sheet); `npm run test:all` 60 of 61 on `3ccefe7`, the one failure being `test:gestalt-features`, whose description check also caught the new Resources rows: scoped to Features in the next commit, then all 8 Gestalt checks passed. Security review: two findings on `9ff01b7` (a tampered track id and a prepared spell's level reaching markup), fixed in `77d6f5b` with checks that failed first; PASS on the fix. Code review: one Important finding (species resources repeated under each class) and three Minor, fixed in `77d6f5b` and `3ccefe7` with a check that failed first; PASS on the fixes. 7.12 waits for magic items (Phase 9). |
| [`3d44fc4`](https://github.com/Zombielord0/DungeonMasterForge/commit/3d44fc4) and [`7d11511`](https://github.com/Zombielord0/DungeonMasterForge/commit/7d11511) | Phase 8, part 1 | 124 Node tests; `test:gestalt-play` (resource uses, rests, recovery features, hit points, casting, Concentration); `npm run test:all` 62 of 62 on `3d44fc4` (`test:lorelink` on the automatic retry; Lore links, untouched); all 9 Gestalt checks on `7d11511`. Code review: one Important finding (species and feat spell pool ids refused by the record check) and three Minor (stale ids after a Long Rest, ritual casting for every class, recovery features used with nothing spent), fixed in `7d11511` with checks that failed first; PASS. Security review: PASS on both. Minor left: if `pcResources` ever threw for a class, its pools would be missing and a Long Rest would drop their uses. |
| [`8b49b5a`](https://github.com/Zombielord0/DungeonMasterForge/commit/8b49b5a) | Phase 8, part 2 | 131 Node tests; `test:gestalt-turn` (the turn, Action Surge, one slot a turn, Rage, Martial Arts, Sneak Attack, Divine Smite, Metamagic, Font of Magic); `npm run test:all` 63 of 63 with no retries. Code review: PASS with Minor notes (Action Surge order, a partial turn record, Quickened Spell's 2024 limit, Sneak Attack with Advantage and Disadvantage, and smaller gaps), taken up with part 3. Security review: PASS. |
| [`9e66468`](https://github.com/Zombielord0/DungeonMasterForge/commit/9e66468) and [`f5ecc5c`](https://github.com/Zombielord0/DungeonMasterForge/commit/f5ecc5c) | Phase 8, part 3 | 134 Node tests; `test:gestalt-fight` (Tracker party, Party glance, fight window, damage, death saves, conditions, caster DC); `npm run test:all` 64 of 64 on `9e66468` (`test:npcpic` on the automatic retry: a known timing check); Gestalt, fight, tracker and TV checks on `f5ecc5c`. Security review: one finding on `9e66468` (a character's Concentration save reminder written unescaped in the Party glance; Standard sheets didn't coerce it either), fixed in `f5ecc5c` with checks that failed first; PASS on the fix. Code review: PASS on both. Minor notes left: damage typed on the Gestalt sheet doesn't set the fight window's save prompt; massive-damage death doesn't clear Concentration; the Tracker party entry's level and classes refresh only when Add to campaign party is pressed again. |
| [`73d143c`](https://github.com/Zombielord0/DungeonMasterForge/commit/73d143c) and [`89f508e`](https://github.com/Zombielord0/DungeonMasterForge/commit/89f508e) | Owner's requests, 2026-12-01 | The Artificer as a Gestalt class, any save in each group (Restrained, Balanced), Enter manually for scores. 135 Node tests; Gestalt builder and sheet checks (an Artificer/Wizard 5; DEX and CHA saves on a Fighter/Wizard); `npm run test:all` 64 of 64 on `73d143c` (`test:world` on the automatic retry; World tab, untouched). Code review: PASS (it also tried the Artificer with every other class at six levels); its Minor finding (a chosen save labelled "Starting save ()") fixed in `89f508e` with a check that failed first, PASS. Security review: PASS; skipped for `89f508e` (a fixed label). Minor notes left: an emptied manual score becomes 10; no check yet that Change build restores typed scores; the Artificer has no ritual casting in the Forge's data. |
| [`e210e64`](https://github.com/Zombielord0/DungeonMasterForge/commit/e210e64) and [`9568cc8`](https://github.com/Zombielord0/DungeonMasterForge/commit/9568cc8) | Phase 9, part 1 | 138 Node tests; `test:gestalt-gear` (inventory seeding, AC from equipment, attunement by variant and class, protective items once, untrained armor and shields, carrying); `npm run test:all` 65 of 65 on `e210e64` with no retries; Gestalt, fight and sheet checks on `9568cc8`. Code review: one Important finding (a Monk holding a shield kept Unarmored Defense, Unarmored Movement and Martial Arts) and Minor ones (Bracers of Defense with a shield, overloaded speed not applied, background starting coins and deferred gear, test gaps), fixed in `9568cc8` with checks that failed first; PASS. Security review: PASS on both (a low hardening note applied). |
| [`226d0df`](https://github.com/Zombielord0/DungeonMasterForge/commit/226d0df) and [`71e2c17`](https://github.com/Zombielord0/DungeonMasterForge/commit/71e2c17) | Phase 9, part 2 | 138 Node tests; `test:gestalt-gear` (attacks, magic and homebrew weapons, Mastery, Martial Arts, Rage, Sneak Attack, item spells and effects, critical range, the slow-text check) and a phone label check in `test:gestalt-sheet`; `npm run test:all` 65 of 65 on `71e2c17` (`test:tokens` on the automatic retry; Dungeon Map tokens, untouched). Security review: one finding on `226d0df` (a long item description without spaces made the item-spell search take minutes), fixed in `71e2c17` with a timing check that failed first; PASS. Code review: one Important finding (a subclass's critical range lost on the track the attack engine didn't run as) and Minor ones (critical damage, tags twice, Tactical Master), fixed in `71e2c17` with checks that failed first; PASS. Left: the Critical button names extras such as Sneak Attack without rolling them; Weapon Mastery picks rely on the sheet's list for each class's limits. |
| [`8196930`](https://github.com/Zombielord0/DungeonMasterForge/commit/8196930) and [`22dab1b`](https://github.com/Zombielord0/DungeonMasterForge/commit/22dab1b) | Phase 10 | 144 Node tests (new API tests for the rules, approval, overrides, existing characters and the server log); `test:gestalt-campaign` (signed-in DM and player) and the updated `test:gestalt-foundation`; `npm run test:all` 66 of 66 on `22dab1b` (`test:map` on the automatic retry: a known timing check). Security review: one finding on `8196930` (the approval override matched the sheet's id, so a Standard sheet carrying an approved id could be saved into a Gestalt-only campaign), fixed in `22dab1b` with an API test that failed first; PASS. Code review: two Important findings (a signed-in DM limited by their own rules; a refused new character retried every 5 seconds) and Minor ones, fixed in `22dab1b` with checks that failed first; PASS. Left: the browser's memory of refused characters isn't cleared when switching campaigns (a reload clears it). |
| [`fe05639`](https://github.com/Zombielord0/DungeonMasterForge/commit/fe05639) | Phase 11 | 152 Node tests (9 in `test/gestalt-encounter.test.mjs`, one added for an unknown variant key); `test:gestalt-encounter` (18 browser checks, desktop and phone); `npm run test:all` 67 of 67 with no retries. Code review: PASS (Minor: the Gestalt budget counts the Tracker party while the Standard rating can use the generator's party size; fractional party sizes for random rolls work; no What's new entry until Gestalt ships). Security review skipped: only the DM's own monster names and numbers are shown; players' characters supply only their level and variant, and an unknown variant counts as Balanced. |
| [`f18fc2f`](https://github.com/Zombielord0/DungeonMasterForge/commit/f18fc2f) | Phase 10 fix (from Phase 11's CI) | GitHub's run of `test:gestalt-foundation` timed out: just after a player's page loaded, the campaign's Gestalt rules hadn't arrived, so the page refused a Gestalt save as Standard only. Now the server decides until they arrive. New check in `test:gestalt-campaign` failed on the old code; `test:gestalt-campaign` and `test:gestalt-foundation` pass; `npm run test:all` 67 of 67 (`test:backup` on the automatic retry). Code review: PASS (Minor: gritty rest labels can lag a moment after a reload). Security review: PASS (no enforcement moved from the server). |
| [`871a3ac`](https://github.com/Zombielord0/DungeonMasterForge/commit/871a3ac) to [`89cfbe4`](https://github.com/Zombielord0/DungeonMasterForge/commit/89cfbe4) | Owner's rule answers; Phase 12 part 1 | Saves only from the two classes' own, attunement the larger limit (owner, 2026-12-01). Data audit (709 Gestalt characters) and feature tags. 157 Node tests; `test:gestalt-data`; `npm run test:all` 68 of 68 with no retries. Code review: PASS on the rules (Minor comments fixed); one Important on the tags (features counted under another name marked "by hand"), fixed with a check that failed first; the tags then broke two older label checks, moved after the label; PASS on both fixes. Security review: PASS. |
| [`b632229`](https://github.com/Zombielord0/DungeonMasterForge/commit/b632229) to [`ed87736`](https://github.com/Zombielord0/DungeonMasterForge/commit/ed87736) | Phase 4–5: 4.8, 5.14, 5.19 | `npm test` 173 Node tests; the Gestalt browser checks; `npm run test:all` 68 of 68 (`test:tv` on its automatic retry). Code review: FAIL on b632229 (Critical: an item's Concentration spell stored the item's name as the class, which made the record invalid and the sheet stop responding; Important: spent charges could not be reset). Fixed in 53ecd5a and ed87736, with checks that failed first; re-review PASS. Security review: PASS (no findings; one rules gap noted: a charge maximum that can't be read casts without limit). |
| [`6ded425`](https://github.com/Zombielord0/DungeonMasterForge/commit/6ded425) to [`6110841`](https://github.com/Zombielord0/DungeonMasterForge/commit/6110841) | Phase 12 part 2 | 181 Node tests; `test:gestalt-homebrew`; `npm run test:all` 69 of 69 (no retries on `7d31044`). Code review: PASS (Minor notes taken up). Security review: FAIL on `6ded425` (a 2014 subclass passed the DM's refusal with a 2024 source in its id; a player's homebrew class rules weren't compared with the DM's class), fixed in `7d31044`; re-review FAIL (the class part of the id), fixed in `6110841`; PASS. |
| [`8ce23b5`](https://github.com/Zombielord0/DungeonMasterForge/commit/8ce23b5) to [`8bd9000`](https://github.com/Zombielord0/DungeonMasterForge/commit/8bd9000) | Phase 15 | `test:gestalt-transfer`; `npm run test:all` 69 of 70 (`test:mythweaver`, `test:character-reference` on retry; `test:atlas` failed twice while another browser test ran alongside, then passed alone). Code review: FAIL (a cancelled conversion followed into Change build), fixed in `f042ad1`; PASS. Security review: FAIL (a file's homebrew could reuse an existing id; a Standard record's edition reached the Feats tab unescaped), fixed in `8bd9000`; PASS. |
| [`5b68b0b`](https://github.com/Zombielord0/DungeonMasterForge/commit/5b68b0b) and [`50016ff`](https://github.com/Zombielord0/DungeonMasterForge/commit/50016ff) | Phase 16 | `test/gestalt-matrix.test.mjs` (13 tests) and `test:gestalt-matrix`. Code review: FAIL (loose checks and values copied from the code), fixed with values from the 2024 rules in `50016ff`; PASS. Security review skipped: tests and notes only. |

## Integration checkpoint

The trial merge flagged `netlify/lib/api.mjs`, `src/portal.js` and the encounter, sheet, gear and resource modules `05-tracker.js`, `05b-fight.js`, `09-character-sheets.js`, `13a-gear-ac-speed.js`, `13b-abilities-rests.js` and `13e-sheet.js` under `src/app/`. Recheck against the updated main branch before integration. Preserve PR #30's campaign access, combat, item and recovery changes alongside the Gestalt validation and progression paths.

## Deployment phase 2

The owner chose on 2026-12-01 to finish Phases 12, 15, 16 and 17 for the first release. These wait for a second release, marked **Deferred** in their own rows:

- Phase 13 (optional multiclassing inside a track): done 2026-12-02.
- Phase 14 (Gestalt NPCs and villains): done 2026-12-02.
- 4.22 (a DM ruling record for unsupported interactions): done 2026-12-02.

## Phase 1 — Core rules engine and data structure

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 1.1 | Audit existing character level calculations throughout the application. | Verified | Level audit in the specification |
| 1.2 | Introduce Standard and Gestalt progression modes. | Verified | Standard and Gestalt level readers |
| 1.3 | Introduce versioned Gestalt rule configurations. | Verified | Version 1 variant definitions |
| 1.4 | Support two independent class progression tracks. | Verified | Two track identifiers and independent class levels |
| 1.5 | Establish one authoritative character level. | Verified | One authoritative character level |
| 1.6 | Implement class and subclass source tracking. | Verified | Class keys and source-qualified subclass IDs stored in both tracks |
| 1.7 | Create ruleset-specific calculation functions. | Verified | Character-level and class-level calculations |
| 1.8 | Update existing character migration logic. | Verified | Standard is inferred for pre-feature saves |
| 1.9 | Add save and load validation. | Verified | Local save and restore, API save and campaign sync |
| 1.10 | Preserve compatibility with existing 2014 and 2024 characters. | Verified | Legacy, revised and ordinary multiclass regression coverage |
| 1.11 | Establish feature flags for controlled deployment. | Verified | Server flag disabled by default and no creation controls |
| 1.12 | Create foundational automated tests. | Verified | Rules, API and browser tests |

## Phase 2 — Character creation builder

The Forge form in `src/index.html` uses `src/app/07e-generator.js` for quick creation and opens the step-by-step builder in `src/app/07d-builder.js` for custom builds. Carry the selected mode across that transition. The existing class list and progression previews can serve both selectors. The builder's ability step supports array, rolled and manual scores today. The point-buy methods and validation against both class prerequisites belong in that step.

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 2.1 | Add Gestalt Rules checkbox. | Verified | `npm run test:gestalt-builder`: offered for 2024 only, unticked by default, hidden for 2014 |
| 2.2 | Add variant selection. | Verified | `npm run test:gestalt-builder`: Restrained, Balanced (default) and Heroic in the Forge form and builder |
| 2.3 | Display rules descriptions and tooltips. | Verified | Variant summaries and tooltips from PDF §16; rule references (§1.1, §3.2, §3.3, §5) on each step |
| 2.4 | Add Class A and Class B selectors. | Verified | `npm run test:gestalt-builder`: Class A and Class B chosen from one class list |
| 2.5 | Prevent selection of the same class twice. | Verified | `npm run test:gestalt-builder`: the other track's class is disabled; `test/gestalt-builder.test.mjs` and the record check refuse duplicates |
| 2.6 | Validate ability prerequisites for both classes. | Verified | `npm run test:gestalt-builder` and `test/gestalt-builder.test.mjs`: STR/DEX 13 and INT 13 for Fighter/Wizard, counting background increases; API test refuses a hand-made illegal build |
| 2.7 | Integrate approved homebrew classes. | Verified | Homebrew classes the DM approved are offered as Class A or B (`gbHomebrewChoices`); see 12.9 and 12.14 |
| 2.8 | Add dual subclass selection. | Verified | `npm run test:gestalt-builder`: both source-qualified subclasses required from level 3, none below |
| 2.9 | Display both class progression tables. | Verified | Each class pick opens its progression table; both tables stay one click away on the Classes step |
| 2.10 | Support starting characters at levels 1–20. | Verified | `npm run test:gestalt-builder`: levels 1 to 20 recorded on both tracks. HP, features and slots by level are Phase 3 to 6. |
| 2.11 | Add 32-point-buy support. | Verified | `npm run test:gestalt-builder` and `test/gestalt-builder.test.mjs`: 32-point buy is the default, overspending refused |
| 2.12 | Add enhanced standard array. | Verified | `npm run test:gestalt-builder` and `test/gestalt-builder.test.mjs`: 16, 15, 14, 13, 10, 8, each score once |
| 2.13 | Retain standard array, 27-point buy and rolled scores. | Verified | `test/gestalt-builder.test.mjs`: standard array, 27-point buy and rolled scores (3 to 18) validated; rolls kept in the build |
| 2.14 | Restrict starting equipment to one class. | Verified | `npm run test:gestalt-builder`: Class A or Class B equipment, never both. Class starting wealth instead of equipment isn't offered: the Forge has no 2024 class wealth data yet. |
| 2.15 | Add combined character review screen. | Verified | `npm run test:gestalt-builder`: Review shows the headline, scores, saves, skills, equipment and any problems |
| 2.16 | Validate incomplete and conflicting selections. | Verified | `npm run test:gestalt-builder` and `test/gestalt-builder.test.mjs`: Next and Create stay disabled until each step is legal; the API applies the same checks |
| 2.17 | Support mobile and desktop layouts. | Verified | `npm run test:gestalt-builder`: every step fits a 390 px phone; desktop screenshots reviewed |
| 2.18 | Test draft saving, cancellation and character generation. | Verified | `npm run test:gestalt-builder`: cancel leaves nothing, a draft survives reload, saving and reloading keep the build, Change build updates the same character |

**Phase 2 decisions (owner, 2026-11-30):** prerequisites count the background's ability increases; Heroic class skills add both classes' counts; the Forge shows **Enable Gestalt Rules** to everyone, marked "In development". Gestalt characters stay on the device until campaign policy (Phase 10): the browser explains this to signed-in players, and the server still refuses Gestalt saves without `DMFORGE_GESTALT_FOUNDATION=1`.

## Phase 3 — Character statistics and proficiencies

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 3.1 | Calculate proficiency bonus from character level. | Verified | `test/gestalt-stats.test.mjs`: +2 to +6 at every boundary (4→5, 8→9, 12→13, 16→17); `npm run test:gestalt-stats`: +3 for a level 5 Barbarian/Wizard, not +4 |
| 3.2 | Identify the larger class Hit Die. | Verified | `test/gestalt-stats.test.mjs`: §2 table, either track order |
| 3.3 | Calculate starting HP using the larger Hit Die. | Verified | `test/gestalt-stats.test.mjs` and `npm run test:gestalt-stats`: PDF §2 example, Barbarian/Wizard L5 CON 16 = 55 |
| 3.4 | Support fixed and rolled HP advancement. | Verified | `npm run test:gestalt-stats`: fixed 55, rolled [1, 12, 6, 3] = 49; the builder rolls one die per level after the first; out-of-range rolls refused |
| 3.5 | Apply Constitution once per character level. | Verified | `test/gestalt-stats.test.mjs`: CON once per level, at least 1 per level |
| 3.6 | Grant one Hit Die per level. | Verified | `npm run test:gestalt-stats`: 5d12 for a level 5 Barbarian/Wizard |
| 3.7 | Apply Tough, subclass features and other HP modifiers. | Verified | `npm run test:gestalt-stats`: Dwarven Toughness, Tough (Farmer) and Draconic Resilience together = 32. Boon of Fortitude and other feats join with feat choices (Phase 4). |
| 3.8 | Combine armor training. | Verified | `test/gestalt-stats.test.mjs` and `npm run test:gestalt-stats`: Fighter/Wizard gets heavy armor and shields from Fighter. Cleric Protector and Druid Warden armor come with class feature choices (4.4). |
| 3.9 | Combine weapon proficiencies. | Verified | `test/gestalt-stats.test.mjs`: full Martial covers the Monk and Rogue's narrower grants; Monk + Rogue keep both |
| 3.10 | Combine tool proficiencies. | Verified | `test/gestalt-stats.test.mjs` and `npm run test:gestalt-stats`: class tools plus the background's tools. Picking the Bard's instruments or the Monk's tool waits for feature choices (4.4). |
| 3.11 | Implement saving throw selection rules. | Verified | `npm run test:gestalt-stats`: chosen saves proficient; Monk 14 and Rogue 15 add theirs (all six at Monk 15/Rogue 15) |
| 3.12 | Calculate class skill selection allowances. | Verified | Phase 2 (`test/gestalt-builder.test.mjs`): higher, higher + 1 or combined by variant |
| 3.13 | Handle overlapping skill proficiencies. | Verified | `npm run test:gestalt-stats`: a skill from the background isn't offered again as a class skill; each skill lists every source |
| 3.14 | Apply Expertise from both classes. | Verified | `npm run test:gestalt-stats`: Rogue Expertise picked in the builder and shown as Expertise (Rogue); Wizard Scholar (level 2, one of its six skills) added after code review; Bard, Ranger and Wizard counts in `test/gestalt-stats.test.mjs` |
| 3.15 | Prevent duplicate proficiency multipliers. | Verified | `test/gestalt-stats.test.mjs`: the same skill can't take Expertise twice; `npm run test:gestalt-stats`: Stealth +7 (proficiency doubled once) |
| 3.16 | Calculate valid alternative AC formulas. | Verified | `npm run test:gestalt-stats`: Barbarian/Monk offers each Unarmored Defense, never CON + WIS together; Draconic Resilience; armor; the player's choice is kept |
| 3.17 | Recalculate equipment, movement and defenses. | Verified | `npm run test:gestalt-stats`: AC from the chosen starting equipment (chain mail and shield 18), Fast Movement, Unarmored Movement, heavy-armor STR penalty, species resistances. The full inventory joins in Phase 9. |
| 3.18 | Add source attribution for derived statistics. | Verified | `npm run test:gestalt-stats`: HP, AC, speed, initiative, saves, skills and training each list their sources on the sheet |

## Phase 4 — Class features, subclasses and feats

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 4.1 | Grant features from both classes at the appropriate levels. | Verified | `npm run test:gestalt-features`: Fighter/Rogue 20 shows Action Surge (Fighter lv 2), Sneak Attack (Rogue lv 1) and every class feature up to each track's level |
| 4.2 | Grant both subclasses at level 3. | Verified | `npm run test:gestalt-features`: Battle Master and Thief features (Combat Superiority, Fast Hands) at their levels |
| 4.3 | Track the source of every feature. | Verified | `npm run test:gestalt-features`: each feature tagged with its class or subclass and level, grouped by Class A, Class B, species and background |
| 4.4 | Support independent class feature choices. | Verified | `npm run test:gestalt-features`: Divine Order and Primal Order chosen and removed on the sheet; Protector adds heavy armor and martial weapons, Magician adds WIS to Arcana; Battle Master 3 knows 3 maneuvers |
| 4.5 | Support both classes' Fighting Styles. | Verified | `npm run test:gestalt-stacking`: Fighter 1 and Paladin 2 each give a Fighting Style; Champion 7 adds a third; Defense adds +1 AC in armor |
| 4.6 | Prevent duplicate Fighting Style feats where prohibited. | Verified | `npm run test:gestalt-stacking`: a style taken in one slot isn't offered in another; a hand-edited repeat is ignored |
| 4.7 | Resolve Extra Attack using the strongest feature. | Verified | `test/gestalt-feats.test.mjs` and `npm run test:gestalt-stacking`: PDF §4.2 Fighter/Paladin, 1, 2, 3 and 4 attacks at 1–4, 5–10, 11–19 and 20 |
| 4.8 | Restrict attack replacements to one class feature per Attack action. | Verified | `test/gestalt-turn.test.mjs` (4.8) and `npm run test:gestalt-turn`: “Attack action” counts for an attack-replacing feature (Breath Weapon for a Dragonborn, War Magic, a Bladesinger or Valor cantrip); “Replace an attack” is refused without one and once per Attack action; Action Surge's extra action allows a second. Reading of §4.2 (one per Attack action) is from the design notes; the PDF wasn't available to check the wording |
| 4.9 | Resolve Weapon Mastery using the greater selection allowance. | Verified | `test/gestalt-feats.test.mjs` and `npm run test:gestalt-stacking`: PDF §4.4, one set of 3 masteries for Fighter/Rogue 1, from either class's weapons |
| 4.10 | Preserve class-specific Weapon Mastery enhancements. | Verified | `npm run test:gestalt-stacking`: Tactical Master and other class mastery features stay listed under their class |
| 4.11 | Prevent duplicate Evasion benefits. | Verified | `npm run test:gestalt-stacking`: Evasion from Monk 7 and Rogue 7 shown as counted once |
| 4.12 | Prevent duplicate resistance benefits. | Verified | Resistances are a set (a type from two sources counts once) and shown with that rule; Phase 3 Dwarven Resilience check |
| 4.13 | Support multiple alternative AC calculations. | Verified | Phase 3 `npm run test:gestalt-stats`: one chosen base AC (armor, either Unarmored Defense, Draconic Resilience); Defense +1 in this phase |
| 4.14 | Implement shared Channel Divinity. | Verified | `test/gestalt-feats.test.mjs` and `npm run test:gestalt-stacking`: Cleric/Paladin pool is the greater count; a tie (levels 3–5, 11–17) asks whose recovery; Cleric supplies at 6 |
| 4.15 | Merge feat and ASI eligibility schedules. | Verified | `test/gestalt-feats.test.mjs`: Fighter (6, 14) and Rogue (10) schedules merged with the standard 4, 8, 12, 16, 19 |
| 4.16 | Prevent overlapping feat grants in Balanced and Restrained. | Verified | `test/gestalt-feats.test.mjs` and `npm run test:gestalt-features`: PDF §6, eight opportunities for a Balanced or Restrained Fighter/Rogue |
| 4.17 | Allow both feat grants under Heroic. | Verified | `test/gestalt-feats.test.mjs` and `npm run test:gestalt-features`: Heroic takes both where the classes overlap (13 picks for Fighter/Rogue 20) |
| 4.18 | Apply feat prerequisites across both classes. | Verified | `npm run test:gestalt-features`: a Spellcasting feat is open to Fighter/Wizard but not Fighter/Barbarian; Actor needs CHA 13; feats aren't taken twice |
| 4.19 | Implement Epic Boon eligibility. | Verified | `npm run test:gestalt-features`: Epic Boons are offered only at 19; Boon of Fortitude +40 HP, Boon of Speed +30 ft; scores up to 30 |
| 4.20 | Grant both level 20 capstones. | Verified | `npm run test:gestalt-features`: Extra Attack (3) and Stroke of Luck both at 20; Barbarian and Monk capstones raise STR, CON, DEX and WIS by 4 (max 25) |
| 4.21 | Validate potentially conflicting feature interactions. | Verified | `npm run test:gestalt-stacking`: the PDF's interactions shown for the pair (Rage and casting, Rage and Flurry, Sneak Attack and Smite, Monk limits, Metamagic, Action Surge, Pact slots) |
| 4.22 | Add DM adjudication for unsupported interactions. | Verified | The sheet says the DM adjudicates unintended interactions and resource loops (`npm run test:gestalt-stacking`). The DM's rulings (Sources tab → Gestalt rules → My rulings, `gestaltRules.rulings`) are checked by the server, logged, and shown on players' Gestalt sheets under Your DM's rulings; `test/gestalt-campaign.test.mjs`, `test/api.test.mjs`, `npm run test:gestalt-campaign` |

## Phase 5 — Spellcasting engine

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 5.1 | Identify each class's caster progression. | Verified | `test/gestalt-spells.test.mjs`: Full, Half, One-third (Eldritch Knight, Arcane Trickster) and Pact by class and subclass |
| 5.2 | Support full, half, one-third, Pact and non-casters. | Verified | `test/gestalt-spells.test.mjs` and `npm run test:gestalt-spells`: full, half (from 1), one-third (from 3), Pact and non-casters, with no Spellcasting section for Fighter/Barbarian |
| 5.3 | Calculate standard slots using the better progression. | Verified | `test/gestalt-spells.test.mjs`: Fighter/Wizard, Wizard/Cleric, Paladin/Wizard, Ranger/Druid and EK/AT use one pool from the better progression, never the sum |
| 5.4 | Support separate standard slot pools under Heroic. | Verified | `test/gestalt-spells.test.mjs` and `npm run test:gestalt-spells`: Heroic Wizard/Cleric 5 has two separate 4/3/2 pools |
| 5.5 | Implement the Restrained Pact slot limit. | Verified | `test/gestalt-spells.test.mjs` and `npm run test:gestalt-spells`: Restrained Warlock/Sorcerer 5 has one Pact slot; a Warlock with a non-caster keeps two |
| 5.6 | Track independent spell preparation limits. | Verified | `npm run test:gestalt-spells`: PDF §7.2, 9 prepared spells for each of Wizard and Cleric 5; a tenth is refused |
| 5.7 | Track independent cantrip allowances. | Verified | `npm run test:gestalt-spells`: PDF §7.2, 4 cantrips for each class; Paladin has none |
| 5.8 | Preserve class-specific spell lists. | Verified | `npm run test:gestalt-spells`: Fireball only for the Wizard, Cure Wounds only for the Cleric; Detect Magic on both |
| 5.9 | Track independent spellcasting abilities. | Verified | `npm run test:gestalt-spells`: INT for the Wizard, WIS for the Cleric |
| 5.10 | Calculate separate spell save DCs. | Verified | `npm run test:gestalt-spells`: Wizard DC 14, Cleric DC 13 |
| 5.11 | Calculate separate spell attack modifiers. | Verified | `npm run test:gestalt-spells`: Wizard +6, Cleric +5 |
| 5.12 | Apply subclass-granted spells. | Verified | `npm run test:gestalt-spells`: Life Domain 5's six spells always prepared under the Cleric; Arcane Trickster's Mage Hand under the Rogue |
| 5.13 | Apply always-prepared spells from both classes. | Verified | `npm run test:gestalt-spells`: always-prepared spells listed per class and not counted against that class's prepared limit |
| 5.14 | Apply feat, species and magic item spell grants. | Verified | Item spells: `npm run test:gestalt-turn` casts a Wand of Magic Missiles from its charges (not a slot): the action is used, the charges shown as “6 of 7 left”, refused at 0 (`test/gestalt-item-spells.test.mjs`). Charge costs from the item's own text (the wand's “For 1 charge”, the staff's table). Limit: charges that regain a roll at dawn (1d6 + 1) stay as spent; only items that say they regain all their charges are cleared on a Long Rest. There's no button to set the count by hand |
| 5.15 | Support spells granted by multiple sources. | Verified | `npm run test:gestalt-spells`: Detect Magic prepared by both classes is listed under each, tagged with the class that casts it |
| 5.16 | Allow selection of the casting source. | Verified | `npm run test:gestalt-play`: Cast as <class> in the spell window, each class with its own DC and attack |
| 5.17 | Enforce class-specific spell level eligibility. | Verified | `test/gestalt-spells.test.mjs` and `npm run test:gestalt-spells`: Paladin/Wizard 5, the Paladin prepares up to 2nd level although the shared slots reach 3rd |
| 5.18 | Support ritual casting and class-specific spellbooks. | Verified | `npm run test:gestalt-spells`: a Wizard spellbook (at least 6 + 2 per Wizard level), the Wizard prepares levelled spells only from it, Ritual Adept for its rituals, and prepared spells outside it are flagged |
| 5.19 | Validate spellcasting focuses and components. | Verified | `test/gestalt-components.test.mjs` and `npm run test:gestalt-spells`: a material component with no cost needs the class's focus in the inventory (Holy Symbol for Cleric and Paladin, an Arcane Focus or spellbook for Wizard, Thieves' Tools for Artificer, and so on), refused otherwise, and the spell window says which; a costed component (a pearl worth 100 gp) can't be replaced by a focus, so the window says so. The focus names are the Forge's table; a Wizard's spellbook counts as a focus, as the existing text says |
| 5.20 | Maintain one Concentration effect. | Verified | `npm run test:gestalt-play`: one Concentration for the character (8.8) |
| 5.21 | Integrate independent spell recovery features. | Verified | `npm run test:gestalt-play`: Arcane Recovery, Natural Recovery, Magical Cunning and Sorcerous Restoration restore the right pool (8.19); Font of Magic in `npm run test:gestalt-turn` |
| 5.22 | Implement Pact Magic and standard slot interoperability. | Verified | `npm run test:gestalt-play`: either class casts with a Pact Magic slot, and the Warlock with the shared standard pool (Restrained, Balanced) |
| 5.23 | Prevent Pact-to-Sorcery Point conversion and Pact consumption to create standard slots. | Verified | `npm run test:gestalt-turn`: Font of Magic only offers standard slots and states the Pact rule |
| 5.24 | Support Metamagic across eligible spells. | Verified | `npm run test:gestalt-turn`: Metamagic on the other class's spell (8.14) |
| 5.25 | Integrate Mystic Arcanum. | Verified | `npm run test:gestalt-spells`: a Warlock 11's chosen 6th-level Mystic Arcanum (Eyebite) is granted, once per Long Rest, separate from the slot pools |
| 5.26 | Test slot expenditures, restoration and casting restrictions. | Verified | `npm run test:gestalt-play`, `npm run test:gestalt-turn` and `test/gestalt-rest.test.mjs`: slots spent, restored by rests and features, one a turn, none while raging |

## Phase 6 — Leveling and character advancement

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 6.1 | Modify level-up workflow to advance both classes. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: Fighter/Rogue 4 → 5 moves both tracks to 5, one character level |
| 6.2 | Maintain a maximum character level of 20. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: no level above 20 and no Level up button at 20 |
| 6.3 | Calculate newly unlocked features for both classes. | Verified | `npm run test:gestalt-level`: the summary lists both classes' new features (Extra Attack, Tactical Shift, Cunning Strike, Uncanny Dodge at 5) |
| 6.4 | Identify new subclass choices. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: reaching 3 needs both subclasses; their features show before confirming |
| 6.5 | Resolve feat and ASI eligibility. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: a new feat level is named in the summary (Fighter 6); feat picks above a lower level are dropped |
| 6.6 | Update spell slots and preparation limits. | Verified | `npm run test:gestalt-level` and `test/gestalt-level.test.mjs`: slots and each class's cantrip, prepared and spell-level limits before and after; prepared spells above a class's new limit dropped on the way down |
| 6.7 | Update maximum HP and Hit Dice. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: hit points and Hit Dice before and after (+9 for a Dwarf Fighter/Rogue 5); a rolled d10 is needed and kept |
| 6.8 | Update class resources. | Verified | Counts recalculate with the level (Phase 4); uses are tracked per pool from Phase 8 (`npm run test:gestalt-play`) |
| 6.9 | Update Extra Attack and Weapon Mastery. | Verified | `npm run test:gestalt-level`: Extra Attack appears among the new features at 5; attacks per action and the mastery count recalculate from the level (Phase 4 checks) |
| 6.10 | Preserve existing ability scores and choices. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: ability scores, Expertise and other choices kept |
| 6.11 | Preserve inventory, equipment and attunement. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: inventory and notes kept |
| 6.12 | Preserve spent resources and existing damage appropriately. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: damage taken kept (current hit points move with the maximum); spent resources (`used`) kept |
| 6.13 | Support experience-based advancement. | Verified | `npm run test:gestalt-level`: experience on the sheet, "500 XP to level 5" and "Enough XP for level 5" at 6,500 by the one character level |
| 6.14 | Support milestone advancement. | Verified | `npm run test:gestalt-level`: Level up works without experience (milestones) |
| 6.15 | Support level reduction and rebuilding. | Verified | `test/gestalt-level.test.mjs` and `npm run test:gestalt-level`: level down explains and drops subclasses below 3, feat picks, Expertise, prepared spells and the last hit point roll; Change build rebuilds |
| 6.16 | Support DM-authorized retraining. | Verified | `npm run test:gestalt-level`: changing a saved character's classes asks whether the DM approved and records it; in a shared campaign the DM's approval (10.8) covers characters outside the rules |
| 6.17 | Prevent unauthorized multiclassing. | Verified | `npm run test:gestalt-level`: no Standard level-up (multiclass) control on a Gestalt sheet; a record with an ordinary multiclass entry is refused |
| 6.18 | Present a combined level-up summary before saving. | Verified | `npm run test:gestalt-level`: the summary before confirming: hit points, Hit Dice, proficiency, slots, spell limits, spellbook, feat and features |

## Phase 7 — Character sheet redesign

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 7.1 | Display both classes and subclasses in the header. | Verified | `npm run test:gestalt-sheet`: the header and its tags show Cleric 6 · Life Domain and Paladin 6 · Oath of Devotion |
| 7.2 | Display Gestalt variant and rules version. | Verified | `npm run test:gestalt-sheet`: Gestalt · Balanced, Gestalt rules v1 and the variant's rules line |
| 7.3 | Group features by class and subclass. | Verified | `npm run test:gestalt-sheet`: each class's features, then its subclass's under their own heading |
| 7.4 | Add source labels to abilities. | Verified | `npm run test:gestalt-sheet`: every class and subclass feature tagged with its class or subclass and level; species and background too |
| 7.5 | Display complete feature descriptions. | Verified | `npm run test:gestalt-sheet`: every feature has its description, the full text a tap away |
| 7.6 | Separate spellcasting sources. | Verified | Phase 5 sections; `npm run test:gestalt-sheet`: each class's own block, DC and attack, and the spell window per class |
| 7.7 | Display shared and independent resources. | Verified | `npm run test:gestalt-sheet`: shared Hit Dice, Channel Divinity, slot pool and Concentration; each class's own (Lay on Hands, Second Wind, Arcane Recovery, Heroic pools, halved Pact Magic); species. Tracking uses is 8.15 |
| 7.8 | Display the source of AC calculations. | Verified | `npm run test:gestalt-sheet`: "AC 16 = Scale Mail … 14 + Shield 2", also on the AC tag |
| 7.9 | Add explanations for non-stacking features. | Verified | Phase 4 part 2 section; `npm run test:gestalt-sheet` and the printable sheet's non-stacking box |
| 7.10 | Display combined proficiencies. | Verified | `npm run test:gestalt-sheet`: armor, weapons and tools with their classes, and languages |
| 7.11 | Integrate feats, species and background features. | Verified | `npm run test:gestalt-sheet`: species traits, background and feats among the features, with sources |
| 7.12 | Integrate magic item abilities. | Verified | `npm run test:gestalt-gear`: Magic items section with equipped items' effects and spells (Phase 9) |
| 7.13 | Update printable character sheets. | Verified | `npm run test:gestalt-sheet`: ⎙ Export character sheet with both classes, subclasses, variant, rules version, features by source, resources and each class's spellcasting |
| 7.14 | Update spell cards and reference dialogs. | Verified | `npm run test:gestalt-sheet`: prepared and granted spells open their rules with the casting class's DC; 🃏 Spell cards prints them all |
| 7.15 | Optimize for phone and tablet use. | Verified | `npm run test:gestalt-sheet`: nothing wider than a 390 px phone or 820 px tablet; the phone jump bar reaches Resources |
| 7.16 | Verify player and DM character sheet access. | Verified | `npm run test:gestalt-foundation`: the player and the DM (Party tab) see the same full sheet; campaign joining itself waits for Phase 10 |

## Phase 8 — Combat, actions and class resources

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 8.1 | Maintain a single normal Action. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: one Action a turn; a third use is refused |
| 8.2 | Maintain a single normal Bonus Action. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: one Bonus Action (Rage, Martial Arts, Cunning Action, Quickened Spell and Divine Smite all use it) |
| 8.3 | Maintain a single Reaction until refreshed. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: one Reaction until the start of your next turn (Next turn) |
| 8.4 | Maintain one movement allowance with applicable bonuses. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: one movement allowance from the combined speed; Dash adds the speed again |
| 8.5 | Implement eligible additional actions. | Verified | `npm run test:gestalt-turn`: Action Surge's extra action, the Rogue's Cunning Action Dash, the Monk's Martial Arts Bonus Action |
| 8.6 | Restrict Action Surge from using the Magic action. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: Fireball with Action Surge's extra action is refused; the extra action can Attack |
| 8.7 | Enforce the one-spell-slot-per-turn casting rule. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: Magic Missile, then Shield the same turn is refused; any pool, created slots included |
| 8.8 | Track Concentration globally per character. | Verified | `npm run test:gestalt-play`: one `conc` for the character; casting Shield of Faith as Paladin ends Bless cast as Cleric; damage asks for the Constitution save; a Long Rest ends it |
| 8.9 | Apply Rage restrictions on spellcasting. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: no spells while raging |
| 8.10 | Apply Rage restrictions on Concentration. | Verified | `npm run test:gestalt-turn`: Rage ends Concentration on Bless |
| 8.11 | Validate Monk equipment restrictions. | Verified | `npm run test:gestalt-turn`: Martial Arts off, with the reason, while the base AC uses armor or a shield |
| 8.12 | Validate Sneak Attack eligibility. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: a Finesse or Ranged weapon and Advantage or an adjacent ally, never Disadvantage alone; 3d6 at Rogue 5; once a turn |
| 8.13 | Apply Divine Smite casting and resource requirements. | Verified | `npm run test:gestalt-turn`: Divine Smite as a Bonus Action with Paladin's Smite (no slot) or a slot (counts as the turn's one); 2d8 + 1d8 a slot level |
| 8.14 | Integrate eligible Metamagic interactions. | Verified | `npm run test:gestalt-turn` and `test/gestalt-turn.test.mjs`: Quickened Spell on the Wizard's Magic Missile spends 2 Sorcery Points and makes it a Bonus Action |
| 8.15 | Support independent resource pools. | Verified | `npm run test:gestalt-play`: each class's resources stored under its own name (`Paladin:loh`), species and feats under `other:` |
| 8.16 | Prevent shared-resource duplication. | Verified | `npm run test:gestalt-play`: one Channel Divinity pool, one Hit Dice pool and one standard slot pool, each stored once |
| 8.17 | Update short-rest recovery. | Verified | `npm run test:gestalt-play` and `test/gestalt-rest.test.mjs`: Short Rest brings back short-rest pools, one use of one-a-Short-Rest pools (Channel Divinity, Second Wind) and Pact Magic; Hit Dice spent to heal |
| 8.18 | Update long-rest recovery. | Verified | `npm run test:gestalt-play` and `test/gestalt-rest.test.mjs`: Long Rest brings back every pool and all Hit Dice, full hit points, ends Concentration |
| 8.19 | Support recovery through individual class features. | Verified | `npm run test:gestalt-play` and `test/gestalt-rest.test.mjs`: Arcane Recovery and Natural Recovery after a Short Rest (half the class level in slot levels, none of 6th), Magical Cunning, Sorcerous Restoration |
| 8.20 | Integrate the Run It encounter system. | Verified | `npm run test:gestalt-fight`: a Gestalt character joins a Tracker party from its sheet; the Party glance and the fight window show its AC, hit points and Concentration; damage (temporary hit points first, the Concentration save, 0 hit points, death saves), healing, conditions and the caster's spell save DC work. Server campaigns wait for Phase 10 |

## Phase 9 — Equipment and magic items

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 9.1 | Combine armor and weapon training. | Verified | Phase 3 training; `npm run test:gestalt-gear`: a Fighter/Wizard wears Chain Mail and a Shield with the Fighter's training, a Wizard/Sorcerer is flagged untrained |
| 9.2 | Validate armor-based spellcasting restrictions. | Verified | `npm run test:gestalt-gear`: casting is refused while wearing armor or a shield the character isn't trained with; an untrained shield gives no AC |
| 9.3 | Evaluate magic item class prerequisites against both classes. | Verified | `npm run test:gestalt-gear` and `test/gestalt-gear.test.mjs`: "Required by a Wizard" (Hat of Wizardry) for a Fighter/Wizard, refused with the reason for a Fighter/Rogue; spellcaster requirements; others left to the DM |
| 9.4 | Maintain one inventory. | Verified | `npm run test:gestalt-gear` and `test/gestalt-gear.test.mjs`: the chosen class's kit and the background's gear and gold become one inventory once; coins; the record check covers both |
| 9.5 | Maintain one equipment loadout. | Verified | `npm run test:gestalt-gear`: one set of equipped items; equipping and unequipping change AC |
| 9.6 | Implement variant-specific attunement limits. | Verified | `npm run test:gestalt-gear` and `test/gestalt-gear.test.mjs`: Balanced 3 (a 4th refused), Heroic 4 |
| 9.7 | Apply features that modify attunement capacity. | Verified | `npm run test:gestalt-gear` and `test/gestalt-gear.test.mjs`: Artificer 10 raises the limit by 1 (+2 at 14, +3 at 18), Thief 13 by 1; the larger increase counts |
| 9.8 | Prevent duplicate item bonuses. | Verified | `npm run test:gestalt-gear`: two Rings of Protection give +1 AC and saves once; each weapon's own bonus applies only to that weapon |
| 9.9 | Integrate class-specific weapon and item abilities. | Verified | `npm run test:gestalt-gear`: Weapon Mastery from the one Gestalt list (Longsword: Sap), the Monk's Martial Arts only without armor or shield, Rage damage on Strength weapons, the Rogue's Sneak Attack on Finesse and ranged weapons, Fighting Styles and Pact weapons through the Standard engine |
| 9.10 | Support homebrew item bonuses. | Verified | `npm run test:gestalt-gear`: a homebrew item's +2 to attack and damage applies once attuned |
| 9.11 | Recalculate AC when items are equipped or removed. | Verified | `npm run test:gestalt-gear`: Chain Mail 16 + Shield 2 = 18; off, 16; armor off, 12 with the no-armor options back; Chain Mail +1 gives 17 |
| 9.12 | Integrate magic weapon attacks and damage. | Verified | `npm run test:gestalt-gear`: attacks from equipped weapons (+5, 1d8+2 for a STR 15 Fighter/Wizard 5); Longsword +1 gives +6, 1d8+3; attack and damage rolls; the printable sheet lists them |
| 9.13 | Display magic item-granted spells and abilities. | Verified | `npm run test:gestalt-gear`: spells from equipped, active items (the Wand of Magic Missiles; the Staff of Fire's Burning Hands, Wall of Fire and Fireball with charges once attuned) open their rules; item effects listed |
| 9.14 | Calculate carrying capacity normally. | Verified | `npm run test:gestalt-gear`: carrying load against STR × 15 (doubled for Powerful Build), and the over-capacity note |

## Phase 10 — Campaign configuration and DM controls

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 10.1 | Store campaign-level Gestalt policies. | Verified | `npm run test:gestalt-campaign`, `test/gestalt-campaign.test.mjs` and `test/api.test.mjs`: the DM's Gestalt rules (mode, variants, approval, gritty resting, approvals) kept in the Tracker campaign and shared with the journal |
| 10.2 | Restrict campaign rules editing to the DM. | Verified | `npm run test:gestalt-campaign` and `test/api.test.mjs`: only the DM can write the rules (403 for a player) |
| 10.3 | Enforce applicable settings during character creation and joining a campaign. | Verified | `npm run test:gestalt-campaign` and `test/api.test.mjs`: the API checks every save; the Forge form hides Gestalt (Standard only), ticks it (Gestalt only) and turns off variants the DM didn't allow; saving outside the rules is refused with the reason |
| 10.4 | Allow mixed standard and Gestalt parties when authorized. | Verified | `npm run test:gestalt-campaign` and `test/api.test.mjs`: Standard and Gestalt characters together in a mixed campaign |
| 10.5 | Support standalone Gestalt characters outside campaigns. | Verified | `npm run test:gestalt-campaign`: without an account, Gestalt characters with every variant |
| 10.6 | Prevent characters appearing in unrelated campaigns. | Verified | `test/api.test.mjs`: characters are stored per campaign; another member of another campaign sees none (Phase 1 check kept) |
| 10.7 | Validate imported characters against campaign policies. | Verified | `test/api.test.mjs`: imports are saved through the same checked endpoint, so a Standard import into a Gestalt-only campaign is refused. Native Gestalt import is Phase 15 |
| 10.8 | Add DM override and approval workflows. | Verified | `npm run test:gestalt-campaign`, `test/gestalt-campaign.test.mjs` and `test/api.test.mjs`: with approval on, new Gestalt characters (and ones outside the rules) wait; the DM approves from the Party card or the Sources tab, which also overrides the rules; the DM can save any character |
| 10.9 | Add character ruleset and variant indicators to party trays. | Verified | `npm run test:gestalt-campaign`: party cards show Gestalt · variant, and Waiting for approval or Outside your rules, with Approve |
| 10.10 | Synchronize Gestalt character data to the DM. | Verified | `npm run test:gestalt-campaign` and `npm run test:gestalt-foundation`: a player's Gestalt character syncs to the DM and the DM's Tracker party with its classes; the test-only server switch is gone |
| 10.11 | Support gritty resting. | Verified | `npm run test:gestalt-campaign`: gritty resting labels the rests Short Rest (4 hours) and Long Rest (24 hours), PDF §13 |
| 10.12 | Record ruleset changes and overrides. | Verified | `npm run test:gestalt-campaign`, `test/gestalt-campaign.test.mjs` and `test/api.test.mjs`: each change, approvals with the character's name, logged by the server (a forged log is ignored) and in the Tracker campaign |
| 10.13 | Handle existing characters if campaign rules change. | Verified | `npm run test:gestalt-campaign`, `test/gestalt-campaign.test.mjs` and `test/api.test.mjs`: characters made before a change keep saving; they can't switch ruleset or move to a variant the rules don't allow; the Sources tab lists Gestalt characters outside the rules |
| 10.14 | Update campaign backups and restoration. | Verified | `npm run test:gestalt-campaign`: the DM's backup carries the campaign's Gestalt rules and their log |

## Phase 11 — Encounter balancing

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 11.1 | Detect Gestalt characters in the selected campaign. | Verified | `gbEncMembers` finds Gestalt characters in the Tracker party (`partyChars`); `npm run test:gestalt-encounter` |
| 11.2 | Use actual character levels for difficulty calculations. | Verified | Each character's own level (`totalLv`); `test/gestalt-encounter.test.mjs` (a Standard party matches the DMG) |
| 11.3 | Implement Gestalt XP budget multipliers. | Verified | `GESTALT_ENCOUNTER_WEIGHTS` by character level from the PDF's §12 (owner, 2026-12-02): levels 1–4 ×1.25, 5–10 ×1.5, 11–16 ×1.75, 17–20 ×2; `test/gestalt-encounter.test.mjs` |
| 11.4 | Calculate mixed-party encounter budgets. | Verified | Standard characters ×1 beside Gestalt ones; random rolls sized for the party (`gbEncPartySize`); unit and browser checks |
| 11.5 | Support parties with different character levels. | Verified | Thresholds summed per character at its own level, unsaved heroes at the encounter's level; browser check (Gestalt 6, Standard 3, hireling) |
| 11.6 | Allow DM-adjustable encounter multipliers. | Verified | Weights on the Sources tab's Gestalt rules form (`c.gestaltEncounter`, 1 to 3, logged, not shared with players); browser check |
| 11.7 | Display both standard and adjusted difficulty. | Verified | Encounter cards show the Gestalt party's rating beside the Standard one (`gbEncMetaHTML`); browser check |
| 11.8 | Suggest monster HP adjustments. | Verified | `encounterSuggestions`: monster hit points +% to reach the Standard difficulty, at most +50% |
| 11.9 | Suggest cautious damage adjustments. | Verified | Damage at most +20% (PDF §12.2) and half the shortfall, raised after hit points |
| 11.10 | Suggest additional enemy counts. | Verified | The fewest extra monsters of the main kind that reach the Standard difficulty |
| 11.11 | Integrate boss, lair and legendary action management. | Verified | Guidance (How to run this encounter): a boss with legendary actions uses them all; one without gets 1 to 3 legendary actions, lair actions or minions. Tracking legendary action uses in the fight window isn't built |
| 11.12 | Integrate environmental hazards and tactical objectives. | Verified | Guidance: a hazard each round or a second goal |
| 11.13 | Preserve standard XP rewards. | Verified | XP to award is the monsters' own (`encMath` raw), unchanged; browser check |
| 11.14 | Integrate encounter results and campaign progression. | Verified | Awarded XP reaches Gestalt characters (`gbFightPC` writes `xp` to the record) and the Gestalt sheet's level-up reads it (`xpNext`) |

## Phase 12 — Homebrew and compendium compatibility

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 12.1 | Audit existing 2024 class data. | Verified | `npm run test:gestalt-data`: every 2024 class's hit die, saves, training and caster kind agree with the Forge's class data (the Artificer's own slot table equals the 2024 half-caster slots) |
| 12.2 | Audit existing subclass progression data. | Verified | Every class has subclasses from level 3; every subclass (built-in, extra books, 2014 compatibility) builds a valid Gestalt character at levels 3, 11 and 20 (709 characters). Found and fixed: the Samurai's Elegant Courtier choice crashed the Gestalt sheet (the view had no save list) |
| 12.3 | Ensure class prerequisites are structured and machine-readable. | Verified | `GESTALT_PREREQUISITES`: lists of abilities, inner lists "or"; checked for every class |
| 12.4 | Validate Hit Dice and proficiency data. | Verified | Hit dice and saves against the class data; proficiency bonus at every level |
| 12.5 | Validate spellcasting progression data. | Verified | The Gestalt slot table equals the Forge's full-caster table; every caster's spell DC and attack are numbers at every tested level |
| 12.6 | Validate feature activation types. | Verified | `featureActivation`: Action, Bonus Action, Reaction, Magic action or passive, from the 2024 text; shown on each Gestalt feature (`gbFeatureTagger`); `test/gestalt-data.test.mjs` |
| 12.7 | Add feature stacking classifications. | Verified | `GESTALT_FEATURE_STACKING` and `STACKING_TEXT`: the stronger one counts, one pool, choose one AC, different choices, counted once, by variant; shown on the feature |
| 12.8 | Add resource recovery classifications. | Verified | `featureRecovery` (Short Rest, Long Rest, dawn, per turn); every resource pool of every audited character has a known recovery |
| 12.9 | Support homebrew class features. | Verified | `npm run test:gestalt-homebrew`: a Fighter / Blood Hunter 5 shows the homebrew class's features; the record carries the class's Gestalt rules (`gestaltClasses`, `classDefError`), so the server and other devices check it; a device without the homebrew shows a message instead of failing |
| 12.10 | Support homebrew subclasses. | Verified | Homebrew subclasses for a homebrew class and for a core class are on the sheet (`2024|homebrew|…` ids) |
| 12.11 | Support homebrew feats. | Verified | A homebrew feat is offered at Gestalt feat levels |
| 12.12 | Support homebrew spellcasting progressions. | Verified | A homebrew class's full, half or Pact Magic progression feeds the slot pools (`casterKind` reads the record's copy); two Pact Magic classes are refused; `test/gestalt-homebrew.test.mjs` |
| 12.13 | Add DM approval for legacy classes and subclasses. | Verified | Gestalt rules → "Allow 2014 subclasses" (`gestaltRules.legacy`, on by default): with it off, players aren't offered them and the server refuses new ones (`isLegacySubclassId`); characters saved before keep saving; API test |
| 12.14 | Support approved additional classes, including Artificer. | Verified | The Artificer is a core Gestalt class (owner, 2026-12-01). Homebrew classes: the DM ticks them in the Gestalt rules (`gestaltRules.classes`); unapproved ones aren't offered to players and the server refuses them (with approval on, they wait for the DM); changes are logged; API test |
| 12.15 | Add Gestalt rules to the reference compendium. | Verified | Compendium → Other rules (2024): five Gestalt rules entries in the Forge's own words, built from the shared tables (`gbCompendiumEntries`) |
| 12.16 | Flag incomplete or unsupported feature mechanics. | Verified | `featureHasUses`: a feature with limited uses the sheet has no counter for is marked “count its uses by hand” (224 such features, mostly the extra books' subclasses) |

## Phase 13 — Optional Gestalt multiclassing

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 13.1 | Enable multiclassing through DM authorization. | Verified | Tracker → Sources → Gestalt rules → "Allow multiclassing inside a track" (`gestaltRules.multiclass`, off by default); the server refuses a player's multiclassed character otherwise (with approval on it waits); players aren't offered a new class; logged and shared; `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.2 | Allow multiple classes within each track. | Verified | A track holds up to four classes whose levels add up to the character level (`gestaltOptions.allowMulticlassing`); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` (Fighter 5 + Rogue 1 / Warlock 6) |
| 13.3 | Validate new class prerequisites. | Verified | Every class on the character needs its prerequisite on the final scores; the level-up menu names it; `test/gestalt-multiclass.test.mjs` |
| 13.4 | Prevent a class from appearing on both tracks. | Verified | A class is never on both tracks or twice on one (record check, and the level-up menu doesn't offer it); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.5 | Add a class advancement selection for each track. | Verified | Level up chooses which class gains the level on each track (default: the one that gained the last), or a new one (`GP.gestaltLevelTo` `advance`); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.6 | Calculate subclass eligibility from individual class levels. | Verified | Each class takes its subclass at its own level 3 (the Rogue at character level 8 in the PDF's example); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.7 | Apply multiclass proficiency rules within tracks. | Verified | A class taken later gives only its 2024 multiclass training (`GESTALT_MULTICLASS_TRAINING`), and a Bard, Ranger or Rogue one skill (`gestaltBuild.mcSkills`); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.8 | Track historical Hit Die choices per character level. | Verified | `gestaltLevels` records the class that advanced on each track at every level; each level's Hit Die is the larger of those two (owner, 2026-12-02; `levelHitDice`); hit points and Hit Dice (5d10 + 1d8) follow it; `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.9 | Calculate spellcasting progression within each track. | Verified | Within a track with several Spellcasting classes, the 2024 multiclass caster level (full, half rounded up, a third rounded down); each class prepares by its own level; Pact Magic by the Warlock's own level; `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.10 | Resolve spell slots between tracks. | Verified | The better track's progression is the shared pool (Restrained, Balanced), a pool per track in Heroic; `test/gestalt-multiclass.test.mjs` |
| 13.11 | Resolve overlapping feat opportunities. | Verified | Feats at each class's own levels; two at one character level are one (both in Heroic) (`gestaltFeatOpportunities`); `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.12 | Preserve per-class feature progression. | Verified | Each class's features, resources, spells and Expertise by its own class level (`gbTracks` lists every class); the Features section shows a later class marked (multiclass); `npm run test:gestalt-multiclass` |
| 13.13 | Support retraining and rebuilding. | Verified | Retraining: level down past a later class and up again choosing differently (each level recorded in the history); Change build works on the starting classes and says so for a multiclassed character; `test/gestalt-multiclass.test.mjs`, `npm run test:gestalt-multiclass` |
| 13.14 | Test advanced multiclass combinations. | Verified | `test/gestalt-multiclass.test.mjs` (the PDF's §16.1 example, caster combinations, feats, Hit Dice, permissions) and `npm run test:gestalt-multiclass` |

## Phase 14 — Gestalt NPCs and villains

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 14.1 | Add an optional Gestalt NPC template. | Verified | The monster builder's Gestalt villain card, off by default (`src/app/10c-gestalt-npc.js`, `MB.f.gestalt`); §15's three example villains start it; `npm run test:gestalt-npc` |
| 14.2 | Allow selection of two class inspirations. | Verified | Class A and Class B (the 12 SRD classes, never the same one twice) and a class level 1–20; `npm run test:gestalt-npc` |
| 14.3 | Import selected class abilities into the monster builder. | Verified | Ticked abilities go into Traits, Actions, Bonus actions, Reactions, Legendary and Lair actions, worked out from the creature's scores and proficiency bonus (DC 8 + PB + modifier); Extra Attack and Evasion once (§4.2); `npm run test:gestalt-npc` |
| 14.4 | Preserve monster-specific actions and reactions. | Verified | Only entries the card made (`gx`) change: unticked ones go, untouched ones get fresh numbers, edited ones keep the DM's words; turning the card off removes only its own; `npm run test:gestalt-npc` |
| 14.5 | Support independent or shared resource pools. | Verified | Each ability its own uses (n/Day), or one Gestalt Reserve the size of the larger class's total (as Channel Divinity, §4.6); Legendary Resistance stays 3/Day; `npm run test:gestalt-npc` |
| 14.6 | Calculate CR from final combat statistics. | Verified | The recommended CR counts each added ability's extra damage a round (`gxExtra` in `crOffense`: Sneak Attack, Rage, Smite, Hunter's Mark, Flurry, more Eldritch Blast beams) and Multiattack; `npm run test:gestalt-npc` |
| 14.7 | Integrate legendary and lair actions. | Verified | Each class offers a legendary and a lair action, plus Legendary Resistance; Run It's Boss & lair kit takes them as for any monster; `npm run test:gestalt-npc` |
| 14.8 | Support multi-phase bosses. | Verified | Boss phases in the builder (name, hit points, rules), shown on the stat block; Add a second phase sets the other class's phase at half hit points; `npm run test:gestalt-npc` |
| 14.9 | Integrate the Run It encounter interface. | Verified | `bossSeed` gives the encounter's kit the monster's phases (unless its boss kit has its own); they open as its hit points fall; `npm run test:gestalt-npc` |
| 14.10 | Support NPC and monster export. | Verified | ⬇ Save as file and Open a monster file (`monFileMake`, `monFileRead`: a new id, every field checked and clamped, the boss kit through `bossConfig`); Copy stat block and campaign files as before; `npm run test:gestalt-npc` |

## Phase 15 — Character import, export and existing character conversion

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 15.1 | Extend the character JSON export schema. | Verified | ⬇ Save as file on every sheet writes a Forge character file (`pcFileMake`: `app: "dmforge-character"`, `v: 1`, the whole record, the homebrew it uses, and a readable summary); `npm run test:gestalt-transfer` |
| 15.2 | Export both class tracks and subclasses. | Verified | `gestalt.tracks`: track, class, level, subclass name and id for A and B |
| 15.3 | Export ruleset and variant information. | Verified | `ruleset`, and `gestalt.variant`, `rulesVersion`, `characterLevel` |
| 15.4 | Export feature choices and spellcasting sources. | Verified | The record keeps every choice (feats, Expertise, saves, skills, prepared spells by class); `gestalt.spellSources` lists each casting class's ability, DC and attack |
| 15.5 | Export current resource states. | Verified | `gestalt.resources`: hit points, temporary hit points, resource uses, Concentration, item charges, created slots |
| 15.6 | Implement native Gestalt JSON import. | Verified | Import character reads a Forge character file as a new character (`pcFileRead`), checks the record with the shared rules, and brings the homebrew it carries |
| 15.7 | Support explicit Gestalt mapping of compatible third-party imports. | Verified | A 2024 file from another app with two classes at the same level offers Import as Gestalt (`pcGestaltPair`), which opens the Gestalt builder filled in |
| 15.8 | Add class name and subclass resolution. | Verified | Core class names in any letter case are resolved; a homebrew class or subclass the device doesn't have is reported (the file normally carries it) |
| 15.9 | Distinguish ordinary multiclass imports from Gestalt imports. | Verified | The import window shows both readings: multiclass character level 6, or Gestalt character level 3; ordinary multiclass stays the default |
| 15.10 | Prevent silent character level miscalculations. | Verified | A file whose summary and record disagree on levels is refused, never imported at a changed level; a record that doesn't check out is refused with the reason |
| 15.11 | Add optional standard-to-Gestalt conversion. | Verified | ⇄ Convert to Gestalt on a Standard 2024 sheet opens the Gestalt builder filled in (`gbConvertStart`); finishing makes a new Gestalt character with `gestaltConvertedFrom` |
| 15.12 | Add a conversion preview and backup. | Verified | The builder's Review step is the preview; the note says the original stays as it is and offers ⬇ Save as file for it |
| 15.13 | Support DM authorization for campaign conversions. | Verified | In a shared campaign, conversion is offered only where the DM's rules allow Gestalt, and the new character goes through their rules and approval; the DM's Gestalt rules list marks converted characters |
| 15.14 | Verify export/import round-trip accuracy. | Verified | Export → import keeps the whole record except the new id and the import note, for Gestalt (with homebrew) and Standard characters |

## Phase 16 — Testing and regression validation

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 16.1 | Test all core class combinations. | Verified | `test/gestalt-matrix.test.mjs`: all 78 pairs of the 13 classes, both track orders, levels 1–20, three variants (9,360 records); `npm run test:gestalt-matrix`: all 78 pairs as real sheets at 1, 5, 11 and 20, one variant each in turn (312 sheets: exact hit points and attacks per Attack action, casting abilities, slots, no undefined or NaN) |
| 16.2 | Test levels 1–20. | Verified | `test/gestalt-matrix.test.mjs`: every level 1–20, and levelling 1 → 20 → 1 for every pair |
| 16.3 | Test all three Gestalt variants. | Verified | `test/gestalt-matrix.test.mjs`: Restrained, Balanced and Heroic for every pair and level; `npm run test:gestalt-matrix`: each variant on a third of the sheets |
| 16.4 | Test subclass progression boundaries. | Verified | `test/gestalt-matrix.test.mjs`: no subclass below 3, both needed at 3, added on the way up and removed on the way down; `npm run test:gestalt-level` |
| 16.5 | Test class prerequisites. | Verified | `test/gestalt-matrix.test.mjs`: the prerequisite table checked against the 2024 rules written out (only the Fighter's is STR or DEX; Monk, Paladin and Ranger need both), each class at 12 fails and at 13 passes; `npm run test:gestalt-builder` |
| 16.6 | Test HP and Hit Dice. | Verified | `test/gestalt-matrix.test.mjs`: the larger Hit Die for every pair, fixed values at CON −1, 0, +3 for levels 1–20, rolled dice limits; `npm run test:gestalt-matrix`: the sheet's hit points equal the rules' value exactly |
| 16.7 | Test saves, skills and Expertise. | Verified | `test/gestalt-matrix.test.mjs`: save choices by variant from the classes' own saves, skill counts, Expertise in different skills; `npm run test:gestalt-stats` |
| 16.8 | Test proficiency bonus and cantrip scaling. | Verified | `test/gestalt-matrix.test.mjs`: proficiency by character level (a Fighter/Wizard 10 is +4); `npm run test:gestalt-matrix`: Fire Bolt 1d10, 2d10, 3d10, 4d10 at levels 1, 5, 11, 17 |
| 16.9 | Test AC and equipment calculations. | Verified | `npm run test:gestalt-gear` (hand-worked AC from armor, shields, Unarmored Defense and protective items); `npm run test:gestalt-matrix` only checks AC is a sensible number on every sheet |
| 16.10 | Test Extra Attack and attack replacements. | Verified | `npm run test:gestalt-matrix`: the attacks per Attack action on every sheet equal the better class's Extra Attack from the 2024 tables (never the sum); `test/gestalt-matrix.test.mjs`: Extra Attack (2) and (3); `npm run test:gestalt-turn` (replacing an attack, 4.8) |
| 16.11 | Test Weapon Mastery. | Verified | `test/gestalt-matrix.test.mjs`: Weapon Mastery counts from the 2024 tables (Fighter 3/4/5/6, Barbarian 2/3/4, Rogue, Paladin, Ranger 2) and the greater, not the sum, for every pair; `npm run test:gestalt-gear` |
| 16.12 | Test feats and ASI schedules. | Verified | `test/gestalt-matrix.test.mjs`: feat levels for every pair and variant (one or two at shared levels); `npm run test:gestalt-features` |
| 16.13 | Test spell slot progression combinations. | Verified | `test/gestalt-matrix.test.mjs`: the slot and Pact tables against the 2024 rules, hand-worked pools (Paladin/Wizard 5, Paladin/Ranger 5, Restrained Warlock/Wizard 5, Heroic Cleric/Wizard 5), and every pair, level and variant; `npm run test:gestalt-matrix`: the sheet's pools equal the rules' |
| 16.14 | Test class-specific spell preparation. | Verified | `npm run test:gestalt-matrix`: each casting class's DC and attack use its own ability (checked against the 2024 rules); `npm run test:gestalt-spells` (each class's own list; the PDF's 9 prepared and 4 cantrips per class) |
| 16.15 | Test always-prepared and granted spells. | Verified | `npm run test:gestalt-matrix`: a Life Domain Cleric 5 has Bless and Cure Wounds always prepared; `npm run test:gestalt-spells` (species and feat spells) |
| 16.16 | Test independent spellcasting modifiers. | Verified | `npm run test:gestalt-matrix`: each class's spellcasting ability matches the 2024 rules (INT, WIS or CHA by class) on all 312 sheets |
| 16.17 | Test Pact Magic restrictions. | Verified | `test/gestalt-matrix.test.mjs`: Pact slots by level from the rules, always a separate pool, halved in Restrained with Spellcasting; two Pact classes refused (`test/gestalt-homebrew.test.mjs`); `npm run test:gestalt-spells` and `test:gestalt-turn` |
| 16.18 | Test action economy. | Verified | `test/gestalt-matrix.test.mjs`: one action, one Bonus Action, one spell slot a turn, no casting while raging (the turn helpers); `npm run test:gestalt-turn` on real characters |
| 16.19 | Test Concentration. | Verified | `test/gestalt-matrix.test.mjs`: one Concentration effect on the record; `npm run test:gestalt-play` and `test:gestalt-fight` on real characters |
| 16.20 | Test resource recovery and shared pools. | Verified | `test/gestalt-matrix.test.mjs`: Short and Long Rest recovery and the shared Channel Divinity pool (the rest helpers); `test/gestalt-rest.test.mjs`, `npm run test:gestalt-play` |
| 16.21 | Test level-up and level-down behavior. | Verified | `test/gestalt-matrix.test.mjs`: every pair 1 → 20 → 1; `npm run test:gestalt-level` |
| 16.22 | Test homebrew class and item support. | Verified | `npm run test:gestalt-homebrew` (homebrew classes, subclasses, feats, spellcasting) and `npm run test:gestalt-gear` (magic and homebrew items) |
| 16.23 | Test character synchronization. | Verified | `npm run test:gestalt-foundation`: offline save and reload, signed-in save and reload, the DM sees the player's sheet |
| 16.24 | Test campaign isolation and permissions. | Verified | `npm test` API tests: the campaign's Gestalt rules on every save, approval by stored id, homebrew class rules matched to the DM's, players can't write the rules |
| 16.25 | Test encounter difficulty calculations. | Verified | `test/gestalt-encounter.test.mjs` and `npm run test:gestalt-encounter` |
| 16.26 | Test imports, exports and backups. | Verified | `npm run test:gestalt-transfer` (export, import, round trip) and `npm run test:gestalt-matrix` (a backup carries a Gestalt character whole) |
| 16.27 | Test mobile and desktop interfaces. | Verified | `npm run test:gestalt-matrix` (phone and desktop), `npm run test:gestalt-sheet` (phone and tablet), `npm run test:gestalt-builder` (desktop and phone) |
| 16.28 | Regression-test existing 2014 characters. | Verified | `npm run test:gestalt-matrix`: Standard 2014 characters of every class at 1, 5 and 20 (no Gestalt fields, level, proficiency, level-up, sheet); `npm run test:sheet` |
| 16.29 | Regression-test existing 2024 characters. | Verified | `npm run test:gestalt-matrix`: the same for 2024 characters; `test/gestalt-matrix.test.mjs` |
| 16.30 | Regression-test ordinary multiclassing. | Verified | `npm run test:gestalt-matrix`: a Fighter 3 / Wizard 2 is level 5 with +3; `test/gestalt-matrix.test.mjs`: multiclass records are untouched by the Gestalt rules |

## Phase 17 — Integration, review and production release

| Task | Work | Status | Evidence or blocker |
|---|---|---|---|
| 17.1 | Create a dedicated Gestalt development branch. | Verified | `feature/gestalt-character-rules`. |
| 17.2 | Reconcile the branch with other active development work. | Verified | PR #30 merged into `main` on 2026-12-01; `main` (350 commits) merged into this branch in `6a0ee97`: 13 files resolved keeping both sides, then Gestalt joined main's party model (+ Add to campaign party on the Gestalt sheet), main's fight-window saves and item effects list. `npm test` and `npm run test:all` on the merged branch |
| 17.3 | Create a Gestalt implementation specification in the repository. | Verified | [Implementation specification](design.md). |
| 17.4 | Create a persistent task completion checklist. | Verified | This ledger covers all 288 handoff tasks. |
| 17.5 | Commit completed phases individually. | Verified | Each phase is its own commit or commits (see the verification log); Phases 13 and 14 wait for Deployment phase 2 |
| 17.6 | Conduct code self-review after each phase. | Verified | The `code-reviewer` on every piece, and the `security-reviewer` on every piece touching the API, the portal, imports or shared text; findings fixed with checks that failed first (verification log) |
| 17.7 | Run automated tests after each phase. | Verified | `npm test` and `npm run test:all` before every push (verification log) |
| 17.8 | Use GitHub Actions when local testing is unavailable. | Verified | GitHub Actions run `npm run build` and `npm run test:all` on every push to PR #31 |
| 17.9 | Create a Netlify preview build. | Verified | Netlify deploy preview: https://deploy-preview-31--dungeonmasterforge.netlify.app |
| 17.10 | Complete browser-based acceptance testing. | Waiting for the owner | The owner tries the preview in the browser (players and DM) |
| 17.11 | Document Gestalt rules and user workflows. | Verified | `README.md` (Gestalt characters), `docs/features/gestalt.md`, `docs/gestalt/design.md`, CLAUDE.md's tables, the What's new entry, and the Compendium's Gestalt rules |
| 17.12 | Release to production after approval. | Waiting for the owner | Merge to `main` (a production deploy) only after the owner's yes in the chat |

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

## Remediation — origin feat runtime follow-up

Candidate changes: Tavern Brawler exposes a standard unarmed attack even alongside equipped weapons, preserves Monk Martial Arts dice, uses a d4 for an ordinary strike, and rerolls base damage dice showing 1 once in the 2024 roller (including critical dice; bonus damage dice excluded). The push/grapple and improvised weapon adjudication remain manual; alternate species strike dice, other feat combat mechanics, and full source certification remain open. Crafter and Musician readiness now checks three distinct valid tool choices while the feat is active. Updated guidance for Healer, Musician, Tavern Brawler and Lucky based on the publisher's [origin feat overview](https://www.dndbeyond.com/posts/1785-the-backgrounds-and-origin-feats-in-the-2024). This does not certify full source descriptions or mechanics. Added focused browser assertions. Local full suite unavailable; exact-head CI and preview pending. No checklist verification credit yet.

## Remediation — revised Healer

Added Healer-specific healing dice rerolls to parsed immediate spell healing, preserving Supreme Healing and Disciple of Life. Battle Medic provides a confirmed self-use path for one Hit Die on single-die sheets and a manual recipient dice calculator. The healer's proficiency bonus (not recipient Constitution) is added. No kit-charge schema is inferred, no recipient sheet is mutated, and mixed-die pools require manual expenditure. The 2014 feat is untouched. Source: publisher overview https://www.dndbeyond.com/posts/1785-the-backgrounds-and-origin-feats-in-the-2024 and licensed reference https://roll20.net/compendium/dnd5e/Feats%3AHealer?expansion=32231. Focused browser assertions added; full runtime and matching preview verification pending for this batch. Prior commit 7ce63df passed GitHub Actions run 46342986617; this does not certify complete feat mechanics or the source checklist.

## Remediation — Crafter and Musician

Corrected the eight eligible Crafter tool sets. Verified reference: https://roll20.net/compendium/dnd5e/Feats%3ACrafter?expansion=32231. Existing invalid tool choices remain visible for correction; they no longer grant a proficiency. Catalog nonmagical purchases (including generated shops and custom shop prices) apply the buyer's 20% discount at checkout, rounded to copper; shared prices and magic items are unchanged. Unclassified custom items remain manual. After a long rest, Fast Crafting can record one source-listed temporary item using a proficient tool set with possession confirmed; the record expires at the next long rest. Temporary gear is a sheet ability record, not a tradeable or permanent inventory item; actual gear use is table-adjudicated. Musician's Encouraging Song uses one allowance after either rest and validates a proficient instrument and number of allies against proficiency bonus; hearing, eligibility and recipient Inspiration are confirmed at the table. No cross-player sheet mutation. Source: https://roll20.net/compendium/dnd5e/Feats%3AMusician?expansion=32231. Added targeted browser assertions, updated a former invalid Crafter/Inscription Adept fixture, and release notes. Full runtime and preview validation pending; no checklist certification credit.

## Remediation — combat origin feats

Source: https://www.dndbeyond.com/sources/dnd/br-2024/feats. Revised Lucky can be armed for the next D20 Test, spending one point only on an eligible non-automatic-failure roll and applying normal advantage/disadvantage cancellation. Incoming attacks are manual, and 2014 Lucky retains manual extra-d20 adjudication. Savage Attacker exposes a confirmed weapon damage roll, compares two base weapon dice totals and selects the higher; additional damage riders are rolled once. Legacy scope is melee weapons; revised scope includes ranged weapons. Unarmed, unsupported attacks and non-inventory weapons are excluded. Confirm new turns manually; no automatic encounter turn synchronization. Alert offers an initiative swap confirmation after sheet initiative rolls, not automatic tracker mutation. Source-aware identity and alternative lower-total selection remain open. Added targeted browser assertions and release notes. Full CI/preview verification pending; no checklist certification credit.

## Remediation — independently owned repeatable origin grants

New 2024 bonus awards and level-up selections of Magic Initiate or Skilled receive a stable repeatId and independent saved choice keys. Existing unscoped and Human species grants retain their keys to avoid silently transferring old choices. New Magic Initiate grants validate separate lists, casting abilities and spells and expose independently keyed free casts. New Skilled selections validate against other recorded grants and existing proficiencies and revoke grant-owned proficiency when removed. Added sheet controls, readiness, regression assertions and release notes. Legacy pre-existing ambiguous repeated grants and list-change level-up restrictions still require a migration/review path; old choices are not guessed. The hard three-list cap is applied to bonus awards; level-up and Human acquisition gating still need integration. Source: https://www.dndbeyond.com/sources/dnd/br-2024/feats. Full runtime and preview pending; no checklist certification credit.

## Remediation — revised general combat feat controls

Verified the 2024 Great Weapon Master, Polearm Master, Sentinel, Defensive Duelist and Shield Master mechanics against the Roll20 licensed Player's Handbook entries. Added explicit Heavy Weapon Mastery damage option for qualifying heavy weapons (including ranged), flat proficiency rider not doubled on critical hits, Hew and Reactive Strike attack rolls with equipped weapon validation, and Pole Strike d4 bludgeoning attack rows only for qualifying weapons. Timing, bonus action/reaction budget, same-weapon trigger, target eligibility and movement remain player/DM confirmed. Sentinel offers Guardian/Halt guidance, Defensive Duelist computes contextual melee AC without raising global AC, and Shield Master tracks one bash per confirmed own turn plus Interpose Shield guidance. No automatic target conditions or incoming damage rewrites. Legacy rules unchanged. Added focused browser regression assertions and release notes; combined Savage/GWM selection, advanced reaction/turn integration and legacy versions remain outstanding. No checklist certification credit. Sources: https://roll20.net/compendium/dnd5e/Rules%3AFeat%20Descriptions?expansion=32231.

Self-review follow-up: ability enumeration now inspects equipped weapon/shield metadata directly, avoiding recursion through pcFx → pcAbilities → pcAttacks/pcAC. Parry computes the contextual AC only on explicit use. Syntax and static call-site review passed; browser verification pending.

## Remediation — armor, dual wielding and ranged feats

Verified revised rules against Roll20 PHB entries for Heavy Armor Master, Dual Wielder, Crossbow Expert, Sharpshooter and War Caster. Heavy Armor Master adds a type/source-aware calculator for equipped heavy armor (revised attack hits including magical; legacy nonmagical physical damage), before resistance/vulnerability; it does not modify HP. Dual Wielder and Crossbow Expert provide distinct extra-attack rows only with a different equipped Light weapon, preserving negative modifiers and independent flat bonuses; revised dual wielding excludes Two-Handed/ranged weapons. Action budget, same-turn trigger, Nick timing, ammunition, and hand occupancy remain manual; ranged benefits are contextual notes, not unconditional advantage. War Caster concentration advantage is restricted to Constitution, and the reaction action directs a confirmed one-action single-target cast through the existing spell controls; reaction targeting is manual. Updated descriptions, tests and release notes. Full runtime/preview and cumulative certification pending. Sources: https://roll20.net/compendium/dnd5e/Rules%3AFeat%20Descriptions?expansion=32231.

## Remediation — damage-type and movement feats

Source-checked revised Crusher, Piercer, Slasher, Charger and Grappler against the 2024 PHB Roll20 entries. Added separate once-per-turn and own-turn usage records, explicit reset actions, and rest cleanup. Piercer's optional weapon base-dice reroll selects the lowest die and retains the replacement; qualifying critical damage adds one die once. Other damage riders/spell attacks and user-selected dice are not covered by this control. Charger adds 1d8 (doubled on critical) after confirmed qualifying hit; its push alternative shares the same allowance. Improved Dash guidance does not change persistent Speed. Crusher/Slasher critical and on-hit effects, Grappler target save/movement/advantage remain table-confirmed; no automatic target writes. Legacy unchanged. Added focused browser assertions and release notes. Full cumulative CI and preview pending; no checklist certification credit. Source links: https://roll20.net/compendium/dnd5e/Rules%3AFeat%20Descriptions?expansion=32231.

## Remediation — mobility, recovery and skill feats

Revised Athlete climb speed, movement guidance, Speedy contextual notes, Durable death-save advantage and single-pool Hit Die recovery (no Constitution), plus scoped skill proficiency/Expertise choices for Keen Mind, Observant and Skill Expert. Quick Study/Search use the normal skill roll pipeline with player-confirmed Bonus Action. Skill Expert may select the newly trained skill for Expertise. Rebuild preservation now excludes the new feat-owned proficiency/expertise and earlier repeatable Skilled flags; ordinary manual skill toggles cannot overwrite those flags. Legacy Observant passive Perception +5 restored (passive Investigation not a separate sheet field). Mixed Hit Dice recovery, target-specific movement/reaction adjudication, multiple overlapping skill grant arbitration/import reconciliation, and legacy supplemental Skill Expert remain outstanding. Source: https://roll20.net/compendium/dnd5e/Rules%3AFeat%20Descriptions?expansion=32231. Browser assertions added; exact-head runtime/preview pending, no checklist certification credit.

## Remediation — support and elemental feats

Source-checked revised Chef, Inspiring Leader, Resilient and Elemental Adept against Roll20 PHB entries. Chef grants cook's utensils proficiency, supports confirmed short-rest diners who spent Hit Dice in the dialog, and tracks treat batches, one-hour/long-rest production, self consumption, manual transfers and expiry (game time manual; long rest clears old batches). Revised Inspiring Leader uses the actually increased ability and a rest-end allowance, non-stacking self temp HP and manual other recipients; legacy speech guidance and recipient cooldown manual. Revised Resilient excludes existing save proficiencies in level-up and bonus feat paths; generation already grants the selected proficiency. Revised Elemental Adept new ability-increasing grants own distinct element choices; older and 2014 grants use counted shared choices. Simple single-type automated spell attack, save and automatic damage dice treat 1s as 2; resistance/immunity and mixed or manual spell effects require DM adjudication. Bonus award cap five; level-up cap and all import/creation paths still require verification. Added targeted browser assertions and release notes. No checklist certification credit; exact-head CI and preview pending. Sources: https://roll20.net/compendium/dnd5e/Rules%3AFeat%20Descriptions?expansion=32231.

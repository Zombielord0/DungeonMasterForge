# Monster descriptions and rules recovery

Tracker: [compendium issue #34](https://github.com/Zombielord0/DungeonMasterForge/issues/34).
Pilot built on `7df460157fd7321a02f76be606841f69b6156d36` and reconciled with PR #33 at `d06807525e917544be6501d14eb93d53a73c0162`. This candidate contains only monster changes. Keep parallel class and Gestalt work out of this batch.

## Pilot

| Creature | 2014 | 2024 |
| --- | --- | --- |
| Aboleth | Original description; existing stat block unchanged | Description; Tentacle hit text; printed 4 legendary uses and 7,200 XP in lair |
| Owlbear | Original description; existing stat block unchanged | Description and Rend hit text |
| Red Dragon Wyrmling | Original description; existing stat block unchanged | Description and Rend hit text |
| Young Red Dragon | Original description; existing stat block unchanged | Description and Rend hit text |
| Adult Red Dragon | Original description; existing stat block unchanged | Description, Rend hit text, level 2 Command, printed 4 legendary uses and 20,000 XP in lair |
| Ancient Red Dragon | Original description; existing stat block unchanged | Description, Rend hit text, level 2 Command, level 3 Scorching Ray, level 6 Fireball, 4 legendary uses and 75,000 XP in lair |

Sources: [SRD 5.1](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf) and [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), Creative Commons Attribution 4.0. Revised rule corrections come from pp. 258, 313, 318–319. Descriptions are original Forge copy. In-lair figures are displayed, not automatically applied to an encounter. This batch does not invent lair actions absent from the SRD, certify all pilot mechanics, or promote any reference-only printing.

## Second batch

- Black, blue, green, and white dragons: 16 names in both editions (32 entries), covering wyrmling through ancient in each color. Legacy mechanics are unchanged. Restored revised Rend hit text, eight older dragons' printed in-lair XP and four-use legendary budgets, and the printed Acid Arrow and Mind Spike casting levels. Source: SRD 5.2.1, pp. 263–267, 293–295 and 339–341.
- Revised Monster Manual: added original encounter descriptions to Arcanaloth (p. 19), Arch-hag (p. 21), Banshee (p. 29), Beholder (p. 36) and Blob of Annihilation (p. 47) after checking the exact book Markdown. These five scoped descriptions are not a promotion or a claim to have identified the five candidates from the separate private recovery ledger. Their existing rules and Reference only status are unchanged.

## Third batch

- **Metallic dragons:** 20 names across both editions (40 entries): brass, bronze, copper, gold, and silver, wyrmling through ancient. Revised stat blocks restore the printed Rend hit label, adult and ancient lair figures, printed spell levels, and the older dragons' special Shapechange limits. Source: SRD 5.2.1, metallic dragon stat blocks on pp. 268–271, 275–277, 290–292, 324–325.
- **Underground monsters and outsiders:** Original descriptions for 14 SRD names (28 edition entries): Balor, Black Pudding, Chuul, Cloaker, Darkmantle, Drider, Gibbering Mouther, Mimic, Otyugh, Phase Spider, Purple Worm, Roper, Rust Monster, and Xorn. Existing mechanics remain intact. Exact revised page anchors are in the data.
- **Revised Monster Manual:** Seven more original descriptions based on the exact book printing: Barlgura, Carrion Crawler, Death Tyrant, Displacer Beast, Kuo-toa, Nothic, and Umber Hulk. All seven retain their reference-only status.
- **Coverage:** The generated audit now reports description presence separately from rules status and lists missing/placeholder counts by edition and source. No prose is exported by the audit. This candidate has 124 edition-scoped descriptions across 4,497 stat-block rows. The two SRD buckets account for 112 of 656; the 2025 Monster Manual accounts for 12 of its 173 reference-only rows. The 1,008 separately indexed book references still lack an exact-source stat block match and are not included in the 4,497.

## Fourth batch: SRD beasts

Original encounter descriptions now cover every canonical beast row already emitted by the app: **98 legacy and 91 revised entries**, representing 111 distinct names. No stat block, playability state, edition identity, homebrew record, or same-name book printing was changed. Renamed printings and variants such as Seahorse vs. Sea Horse and Giant Rat vs. Giant Rat (Diseased) stay distinct. This is a complete description pass for these emitted SRD beasts, not a certification of their mechanics or other book printings.

The four batches together raise description coverage to **313 of 4,497** edition-scoped stat-block rows in the candidate build. The SRD section covers 154 of 325 legacy and 147 of 331 revised rows; 355 SRD rows still need descriptions. The 1,008 separately indexed references remain a separate inventory.

## Fifth batch: SRD fiends and undead

Original descriptions cover the remaining **50 fiend and 37 undead** SRD rows, including contrasting legacy and revised printings such as Succubus/Incubus versus the separate Succubus and Incubus. The newly classified revised fiends are not retroactively recategorized in legacy. Coverage is now **400 of 4,497** total stat-block rows: **194 of 325 legacy SRD rows** and **194 of 331 revised SRD rows** have descriptions, leaving **268 SRD rows** without one. This overlay changes descriptions only and does not certify or promote any stat block. Based on the matching publisher SRDs linked above; no book-specific text or mechanics were added. Locally verified: production build, 200 unit tests, complete asset test, and bestiary browser assertions for the legacy combined fiend, revised Incubus and Swarm of Crawling Claws on desktop and phone. The preceding beast batch passed [GitHub Checks 47005650942](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47005650942).

## Sixth batch: elementals, constructs, celestials, plants, oozes and aberrations

Original encounter descriptions fill the remaining **89 canonical SRD rows in these six creature types**: 39 legacy and 50 revised. This includes 31 elementals, 19 constructs, 19 celestials, 12 plants, six oozes and two aberrations. Different editions still retain their own families, such as the revised celestial Giant Eagle and legacy beast Giant Eagle. No mechanics or publication status changed. SRD description coverage is now **477 of 656** rows, with 179 still missing.

The five exact private stat-block candidates were identified in the readiness ledger and matched to their book Markdown. Added original descriptions for **Dracolich** (Monster Manual p. 102), **Larva** (p. 193), **Ebonbane** (Ravenloft p. 150), **Harkon Lukas** (Ravenloft p. 124), and **Swarm of Corrupted Rats** (Hellfire Club, matching section heading and existing rules signature; no page in the catalog). The app keeps these five reference-only. Identity evidence does not certify mechanics, dependencies, runtime, or permission to distribute full text. No private source text was committed. Overall description coverage is now **494 of 4,497** rows.

| Printing | Still needs release verification |
| --- | --- |
| Dracolich | Traits, actions, and legendary actions, including how lair budgets are shown. |
| Larva | Bite source comparison and reference-only behavior. |
| Ebonbane | Traits, actions, Parry reaction, and legendary actions. |
| Harkon Lukas | Traits, resulting forms, form-gated actions, and legendary actions. |
| Swarm of Corrupted Rats | Swarm traits, Death Burst, and Bite. Match by section until a page locator is available. |

All five still need explicit rules distribution clearance and runtime evidence before promotion. Audit flags point to sections to check; they are not themselves a finding that every rule in those sections is absent.

## Seventh batch: fey, giants, dragons and monstrosities

Original descriptions cover the remaining **111 SRD rows** in these four creature types: 50 legacy and 61 revised. This includes 21 fey, 20 giants, eight dragons and 62 monstrosities. All non-humanoid entries in the two canonical SRD buckets now have descriptions, with their source, edition, stat blocks and playability unchanged. **588 of 656 SRD rows** and **605 of 4,497 total stat-block rows** now have descriptions. The 68 remaining SRD entries are all humanoids.

## Eighth batch: SRD humanoids

Original descriptions cover the final **68 canonical SRD humanoids**: 42 legacy and 26 revised. Now **all 656 canonical SRD stat-block rows** emitted by the app have original descriptions, with 2014 and revised identities and mechanics kept separate. Total catalog description coverage is **673 of 4,497**. This closes the canonical SRD description queue only. Mechanical certification and supplemental or separately indexed book printings remain separate scopes.

## Ninth batch: revised SRD attack text

Compared the incomplete attack openings against [Wizards' SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), matching by the exact creature, action, attack modifier, range/reach, and damage or opening result. Restored **380 Hit labels across 285 revised canonical entries**. The per-action receipts record the printed page and pin the input opening so a future catalog update or same-name book printing cannot receive an incorrect overlay. Thirteen attack names restored their printed form restrictions (Vampire and five lycanthropes). Ice Devil, Merfolk Skirmisher, Salamander and Solar regained their printed **Hit or Miss** label on their weapon return. Two reviewed exceptions on p. 260 recovered the correct printed damage: Awakened Tree Slam **14 (3d6 + 4)** bludgeoning, Axe Beak Beak **6 (1d8 + 2)** slashing.

This is coverage of the missing attack-text boundaries, not full source certification. It does not validate alternate action text, spell levels, monster resources, conditions, saves, encounter behavior, or separately licensed printings. No 2014 entry, name/source/edition identity, or playability status changed.

## Tenth batch: Black Flag reference document

The seven-pilot and expansion together add **97 original descriptions for all existing shared-edition Black Flag monster printings**. The build emits 97/97 described in each edition's Black Flag catalog: 194 edition-scoped rows, not 194 distinct printings. Overall description coverage rises from 673 to **867 of 4,497** rows. No sourced prose was imported, and no stat block, source, edition, or playability status changed.

Every match used the printed name, CR, AC, hit points and one feature/action heading from the publisher's reference documents. Ninety-six match [BFRD 1.2](https://koboldpress.com/wp-content/uploads/2026/09/Black-Flag-Roleplaying-v1-2.pdf) (CC BY 4.0). Insatiable Brood matches p. 307 of the [2024 BFRD](https://koboldpress.com/wp-content/uploads/2024/05/Black-Flag-Roleplaying.pdf); the application's existing stats do not match the newer rendering and were not relabeled or changed. Exact version/page proof is in the data file. For distribution information, see [Kobold Press's publisher license page](https://koboldpress.com/black-flag-roleplaying/). Identity evidence does not certify every save, roll or action in the printing.

## Eleventh batch candidate: revised legendary and lair rules

All **30** published revised SRD monsters with legendary actions now carry their explicit three-use budgets, including nine whose imports fell back to a generic default. The remaining **six** published four-use in-lair budgets and alternate XP figures are now restored: Kraken 62,000; Lich 41,000; Mummy Lord 15,000; Sphinx of Lore 8,400; Sphinx of Valor 20,000; Vampire 11,500. Solar, Tarrasque and Unicorn do not gain an invented lair budget. The stat block displays and exports the conditional values; encounter XP and the default resource tracker do not assume the creature is in its lair.

The [revised publisher SRD](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), cross-checked with the project’s SRD 5.2.1 Markdown, also confirms the Lich's at-will level-5 Fireball and Lightning Bolt (p. 304), the Mummy Lord's level-7 Insect Plague (p. 310), and the Vampire's Recharge 5–6 Charm and form restrictions on Multiattack and Bite (pp. 335–336). Earlier legendary action content, saved printing keys, and all 2014 and same-name book printings are untouched. This check verifies the listed printed values and effects, not every spell, dependency or possible monster mechanic.

The separate spellcasting comparison restores 13 more printed spell levels across Ancient Black Dragon, Ancient Blue Dragon, Efreeti, Green Hag, Guardian Naga, Mage, Archmage, Night Hag, Oni and Spirit Naga. It also clarifies that Mage Armor is already included in Mage and Archmage AC and that Archmage casts Mind Blank before combat. Oni's imported empty At Will heading is removed; its printed Invisibility bonus action remains unchanged. Level, casting condition, frequency and edition are separate rules; these corrections do not silently grant extra casts.

The printed-heading comparison also restores fourteen non-Vampire recharge or prerequisite headings, including Incubus Nightmare (Recharge 6), nine bonus actions that recharge on a 5–6 rather than a rest, the correct Basilisk and Blink Dog 4–6 markers, the real Cloaker rest recharge with no duplicate, and the Night Hag's Soul Bag requirement. These are exact source/edition/section-bound corrections; action body text and user-made versions do not change.

## Twelfth batch candidate: printed monster gear

Recovered the **45 printed Gear entries** in the revised SRD, including weapon quantities where printed (such as the Guard Captain's six javelins, Warrior Veteran's equipment, and Lich's component pouch). Matched canonical source name and challenge and retained the printed source page. Gear is shown in the bestiary, Compendium and Run It stat blocks, included in monster clipboard text, and searchable when rules-text search is on. It is reference information: no attack, armor class, inventory, loot, 2014 or same-name book printing is changed.

## Thirteenth batch: retained Tome of Beasts 2016 monsters

Added original descriptions to all **55** existing shared-edition rows labeled `tob` (2016), giving 55/55 described in each rules edition and **977 of 4,497** edition-scoped rows overall. The original catalog intentionally retains only those matching the earlier source after preferring overlapping 2023 printings. Matched all 55 by source key, exact name, CR, AC, HP, creature type, and at least one named trait or action against the same [pinned Open5e Tome of Beasts 2016 fixtures](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob) used by the Forge. The fixture metadata records Kobold Press, 2016, and OGL 1.0a. Also cross-checked the [publisher's Adult Rime Worm](https://koboldpress.com/wp-content/uploads/2016/08/Tome-of-Beasts-Rime-Worms.pdf) and [Nihilith](https://koboldpress.com/creature-codex-nihileth-aboleth/). These are verification of identity, not a line-by-line certification of printed actions or an assertion that the 2023 source matches. No published description prose, 2023 entry, rule, identifier, or playability status changed.

## Fourteenth batch: legacy SRD source pages and two rules corrections

Cross-checked the [printed SRD 5.1](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf) for exact names, AC, hit points, challenge and all six ability scores. **317 of 325** legacy SRD catalog records now have verified page anchors in the bestiary, Compendium, Run It and text export. Eight aliases or variant records did not have a distinct exact-name match in this check and were not silently bound to a different printing. Found and corrected two import values: **Chain Devil** p. 275 is **CR 8 (3,900 XP)**, not CR 11; **Giant Elk** p. 375 has **AC 14**, not AC 15. The other 315 matched records have no stat changes. Revised monsters, books, reference-only records, homebrew and saved printing identities are unchanged. Existing saved encounters are not migrated or rewritten; the corrected source values apply when using the current printing.

## Fifteenth batch candidate: Tome of Beasts 1 (2023), first ten families

Added original descriptions to 224 exact shared printings: **32 beasts, 34 constructs, 13 elementals, six oozes, 42 dragons, 11 giants, 15 plants, 13 celestials, 20 aberrations, and 38 monstrosities**. The [2023 publisher edition](https://koboldpress.com/kpstore/product/tome-of-beasts-1-2023-edition-hardcover/) remains independent from the 2016 source. The [pinned Open5e OGL 1.0a fixture](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob-2023) matches each name, type, CR, AC, HP, and feature. Source identity and every mechanical field remain unchanged. This covers 224/408 printings in each rules edition for this specific source, and **1,425 of 4,497** description rows overall. No original published description text or private data were copied.

## Verification

Before publishing batches five and six together, [Checks 47007601157](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47007601157) completed 55 of 56 suites on the current class-work parent. The sole remaining failure expected older wording for the revised Ranger's Foe Slayer. The test now verifies the same level-20 row and the full d10-instead-of-d6 Hunter’s Mark rule against the new wording. No class description or class rule was edited. The token test passed on retry in that run.


PR #33 Checks run `47004332821` found that `test:assets` was comparing emitted monster data against its pre-description input. The fourth batch updates the expected overlay sequence and adds a separate identity assertion while retaining the full asset equality check. The atlas suite passed on retry in the same run.

Local build and 191 unit tests passed on the reconciled candidate. The focused browser test `node test/e2e/srd-monster-descriptions.cjs` passed at 1280px and 390px for Monster Manual description search, edition switching, Compendium detail, and a reference-only creature still blocked from campaign addition. Run It and full cumulative regression remain release checks.

## Work queue

The pinned build emits 4,497 edition-scoped stat-block rows (2,020 legacy and 2,477 revised). Of those, 451 revised rows are flagged reference-only or unapproved. Separately, the 1,008 book-reference rows have no exact source/page stat block match in that build. These are different inventories; do not add these counts to estimate unique missing monsters.

1. Extend the open-content pass by related families. Reconcile full attacks, saves, reactions, limited uses, tactics and lair exceptions against the exact SRD. Use edition-specific overrides instead of copying text across editions.
2. The first five exact candidates from the 62-printing monster queue in the [recovery handoff](https://github.com/Zombielord0/DungeonMasterForge/pull/32) now have descriptions and retained blockers above. Compare their remaining rules and then triage the other candidates against the corresponding private DND Markdown. Keep private prose and source extracts out of Git. Use licensed rules text where allowed and original descriptions and rules summaries otherwise. Keep any unresolved source, mechanic, dependency, distribution, or runtime blocker explicit.
3. Separately match the unresolved book references to exact printings. Do not clear an entry or substitute a same-name SRD version just because a name search returns a result. Keep reference-only content out of new encounters while preserving saved records.
4. For each eligible printing, check the Monster Manual and Compendium, campaign source filters, encounter creation and reloading, and the Run It stat block. Validate printed uses, saves, dependencies and scaling before certifying a creature. Check the full branch regression history and any concurrent work before publishing a consolidated preview batch. No production merge without owner approval.

## When this work is done

A description is ready when an original or licensed paragraph renders on the right printing in the bestiary and Compendium. A playable rules entry additionally needs source, mechanical, dependency, and runtime verification. Preserve actions (including reactions and legendary/lair actions where printed), targets, triggers, DCs, damage, uses, spell levels, durations, and exceptions. Record any genuine source or rights blocker instead of guessing or promoting the entry. Completion requires every row to have a verified result or a documented blocker; a green build, a source-page pointer, or an SRD entry with the same name does not certify a separate printing.

### 2023 Tome of Beasts closeout

Added original descriptions to the final 184 retained shared printings: **52 fey, 33 fiends, 51 humanoids, and 48 undead**. Each was matched to the same edition-specific Open5e fixture by name, type, CR, AC, HP and a named trait/action; matches do not certify every rule against the publisher PDF. The descriptions are encounter-facing prose, not additional rules, and do not reproduce publisher setting lore. The phase distinguishes all 408 retained 2023 printings from the independently retained 55 original 2016 printings. Nothing in the existing stat blocks, edition mappings or saved encounter identities changed. Unit and built-catalog checks enforce this, and the browser checks exercise a printing from each of the four families in both rules editions. The 408/408 milestone is for this volume's retained printings, not the end of all monster content work.

## Tome of Beasts 2: first ten families

Added 200 original descriptions: 40 beasts, 22 humanoids, 22 fiends, 29 constructs, 20 dragons, 19 plants, 13 elementals, 13 celestials, 12 oozes and 10 giants. The retained [2020 Kobold Press volume](https://koboldpress.com/tome-of-beasts-2/) catalog is distinct from either printing of the first book. The [pinned Open5e fixture](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob2) lists OGL 1.0a. All 383 retained rows have a candidate with matching name, type, CR, AC, HP and named feature. The 200 authored rows are checked against that identity, not transplanted between volumes, and retain their previous mechanics. The other 183 descriptions remain open: 56 monstrosities, 47 undead, 43 aberrations and 37 fey. This pass did not copy publisher setting lore or certify all existing rules against the printed book.

### Tome of Beasts 2 closeout

The final 183 exact retained printings received original descriptions (56 monstrosities, 47 undead, 43 aberrations and 37 fey) for 383/383 in each rules edition and 2,559/4,497 edition-scoped descriptions overall. All existing mechanics and identities remain unchanged, and the prior catalog and browser assertions stay in place. This completes descriptions for the retained 2020 volume, not a source mechanics certification. In particular, the existing Wintergrim trait says a DM can determine its customary rules of conduct but does not enumerate them; this batch does not invent a list or change the published triggers.

Follow-on provenance audit: the pinned Open5e dataset matches all 356 retained Creature Codex printings by exact name, type, CR, AC, HP and a named v2 feature. For Tome of Beasts 3, the same test matched 390/396 directly in v2. The remaining six match identical v2 identity/stats and the complete existing catalog action arrays to the pinned v1 fixture: Doom Creeper; Dragon, Prismatic Wyrmling; Dragon, Prismatic Young; Giant, Firestorm; Giant, Shire; and Npc: Merchant Captain. These are identities for a subsequent original description pass, not a claim that every in-app rule is complete or independently publisher-verified.

## Creature Codex: first four families

Added 66 original descriptions for 21 beasts, 23 dragons, 11 giants and 11 oozes in the retained 2018 catalog. The [pinned Open5e fixture](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/ccdx) lists OGL 1.0a. The import guards on exact source, shared printing, core identity stats and a named feature. The new text is original encounter material, not a new rule or publisher lore; the original catalog is unmodified except for adding descriptions. Still open: 290 retained descriptions, before separately checking printed rule corrections against [publisher errata](https://koboldpress.com/errata/).

### Creature Codex: six further families

Added 120 exact original descriptions: 35 constructs, 24 aberrations, 20 celestials, 17 fey, 13 plants and 11 elementals. Existing stats, mechanics, source identity and save compatibility are unchanged. This completes ten families and reaches 186/356 retained shared printings in each rules edition, or 2,931/4,497 description rows overall. The remaining 170 are 56 humanoids, 46 monstrosities, 44 undead and 24 fiends. The secondary fixture supports identification and named mechanics; it is not evidence all rules have been compared to publisher errata.

### Creature Codex closeout

Added the last 170 original descriptions to retained printings (56 humanoids, 46 monstrosities, 44 undead and 24 fiends). Creature Codex now has 356 of 356 retained printings with descriptions in both rules editions, or 3,271/4,497 described rows overall. Catalog identity and all existing stats and rules remain unchanged. Keep the publisher-errata and source-mechanics review separate from the description milestone.

## Creature Codex and Tome of Beasts 2: published rules errata

Applied the selected rule corrections in [the publisher's 2025-05-29 errata](https://koboldpress.com/errata/) to 41 retained Creature Codex printings and six retained Tome of Beasts 2 printings. See the exact source/page and prior-value receipts in the errata data: hit dice and HP, senses, ability scores and saves, hover, attack bonuses and DCs, damage types, spell substitutions, effects and attack options. Corrections apply after descriptions, only to exact shared catalog printings, not homebrew, references, other source books or saved encounter instances. The corrected shared printings appear in both rules-edition views without implying a revised 2024 version of either book. The Vampire Priestess uses the canonical indexed spell name for protection from evil and good. Publisher lines already correct, appendix-only terrain listings, variant entries absent from the retained catalog and unmatched base spellcaster entries were not changed. Other fields are not certified by this pass.

## Tome of Beasts 3: descriptions and verified errata

The first 204 retained printings received original descriptions: 26 plants, 23 giants, 19 celestials, 17 oozes, 42 beasts, 21 dragons, 29 constructs and 27 elementals. The [pinned v2 catalog](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/kobold-press/tob3) identifies the printing by exact name and stats. Doom Creeper, both Prismatic Dragon hatchling and young printings, Firestorm Giant and Shire Giant additionally use their matching [pinned v1 action arrays](https://github.com/open5e/open5e-api/blob/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v1/tob3/Monster.json), which are the exact pre-existing imported action arrays. This is 204 of 396 retained printings in each edition, for 3,679/4,497 rows with descriptions overall. The other 192 are 43 humanoids, 42 monstrosities, 31 fey, 28 fiends, 26 aberrations and 22 undead.

Also applied nine exact retained corrections from the [publisher's Tome of Beasts 3 errata (2025-05-29)](https://koboldpress.com/errata/), without assuming every remaining field is publisher-verified. Spell-slot force damage, the numbered Cornucopia outcomes, senses, pike damage accounting and the corrected spells/actions are preserved in the guarded overlay receipts. The Ghost Hunter's Flame Jet now appears as an action instead of a trait, and Nullicorn's mislabeled darkness ripple is replaced by Spread Blight with its recharge, save and success/failure outcomes. Existing correct CRs and already-equivalent behavior were not changed. Edition/source names and existing saved instances are untouched.

### Tome of Beasts 3 closeout

Added the final 192 descriptions (43 humanoids, 42 monstrosities, 31 fey, 28 fiends, 26 aberrations and 22 undead) to reach 396 of 396 retained printings under each rules edition, and 4,063 of 4,497 rows across both. All six v1 fallback receipts are recorded against the same exact v2 identities, including the Merchant Captain. No further mechanic changes were made in this description-only pass. All 434 remaining gaps are 2024 reference-only or unapproved rows (159 Monster Manual 2025, 84 rows coded wow, 67 Ravenloft, 42 aif, 25 efota, 19 au, 13 Hellfire Club, 11 hotb, eight lfl and six deadfall). No retained playable catalog description gaps remain in this audit. Work on original source-exact reference summaries and recoverable rules is separate from any decision about making those printings playable. Avoid guessing book titles from codes or borrowing text from same-name printings. This milestone does not certify every imported rule or authorize public redistribution of private source material.

## Reference-only monster summaries: seven sources

Added 236 original, short descriptions already supported by exact stat-block headings in the corresponding source: 19 Arcana Unleashed, six Deadfall, 40 Adventures in Faerûn, eight Lorwyn: First Light, 66 Ravenloft: The Horrors Within 13 Welcome to the Hellfire Club and 84 World of Warcraft. Matches were checked on name, type, CR, AC, HP and a named feature; existing catalog page markers (including null for unpaginated references) are identity guards only. No private source text, URLs or extracts were committed. Stats and source identities were not changed, and these 236 entries remain reference-only; new encounter use is still disabled. This brings description coverage to 4,299 of 4,497 entries (95.6%) across the two rules editions, including all 4,046 playable entries and 253 reference-only entries. Descriptions do not authorize public redistribution or certify an unapproved rules text.

### Monster Manual (2025) and Forge of the Artificer

Added 181 more original reference descriptions: 158 Monster Manual (2025) and 23 Eberron: Forge of the Artificer. Matches came from their own book stat blocks, comparing heading, type, CR, AC, HP and a named feature; the Stirge swarm's collective creature type was recognized from its exact printed swarm line. The two Eberron transcription formats were compared for the entries missing a clear heading in one format. No publisher text or private files are included, and these remain reference-only. The build has 4,480 of 4,497 rows with descriptions (99.6%), including all 4,046 playable rows; 434 of 451 reference rows have descriptions. Do not treat that number as official rules verification or authorization to promote the entries.

The 17 unmatched reference rows remain visibly unfilled: Psychic Gray Ooze (Monster Manual); Sivis Scribe and Vulkoori Stingblade (Forge of the Artificer); Domestic Wonder and Flying Wonder (Adventures in Faerûn); Swarm of Gremishkas (Ravenloft: The Horrors Within); and all 11 Heroes of the Borderlands entries (Curate, Gray Ooze Glob, Ivlis, Jacko, Kuo-toa Marauder, Lizardfolk Warden, Narthus, Pral, Sprite Skirmisher, Vinx, Wight Lifedrinker). The available Markdown does not contain matching full printings for the first six, and no matching Borderlands source has yet been found in the D&D folder. An index entry, another version of the same name, or a discussion of an entry is not a substitute for the corresponding source. Keep these separate from the 1,008 indexed book references without exact retained stat-block matches.

## Native Black Flag ability modifiers

Verified all 97 retained Black Flag printings against the original PDF header, CR, AC, flat HP and six ability modifiers (96 in [Black Flag Reference Document 1.2](https://koboldpress.com/wp-content/uploads/2026/09/Black-Flag-Roleplaying-v1-2.pdf) and Insatiable Brood in [the 2024 reference document](https://koboldpress.com/wp-content/uploads/2024/05/Black-Flag-Roleplaying.pdf)). Those blocks print modifiers and flat HP, not D&D ability scores or hit dice. The Forge now displays and exports the printed modifiers and links to the exact page, while keeping compatibility scores unchanged for existing encounter calculations. Hinn, for example, prints CON +11, not a score of 32. The audit treats verified absence of hit dice or a D&D ability score as native format rather than a rules gap; no action or trait was certified by this check. Remaining independent issues include Vellso's incomplete Carrion Curse sidebar and the Boomer's reactive-only action model, which need their exact publisher text before further rules changes.

## Revised SRD numerical tables

Cross-checked all 331 retained revised SRD numeric stat tables against the [SRD 5.2.1 publisher PDF](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf): name, CR, AC, HP and dice, initiative, six ability scores and explicit signed saves. Added source page anchors and corrected three discrepancies: Mastiff Wisdom save +3, Octopus Constitution 11, and Swarm of Rats Dexterity save +2. The other printed numeric fields match. The PDF shows an unsigned INT save for Young White Dragon; no positive or negative proficiency override was inferred. This comparison is numeric only, not a certification of every trait, attack, and spell. Book printings, encounter compatibility identities and existing saved records are unchanged.

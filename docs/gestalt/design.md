# Gestalt character rules

The rules source is the supplied 11-page `Gestalt_Campaign_Rules_2024.pdf`. The implementation roadmap and acceptance criteria are in `DungeonMasterForge_Gestalt_Implementation_Handoff.md`. The [progress ledger](progress.md) has one row for each of the 288 handoff tasks.

## Player workflow

Forge Character will offer **Enable Gestalt Rules** for 2024 builds. Standard is the default. With Gestalt enabled, choose two distinct classes, their subclasses from level 3, and one species, background, Origin feat, ability score set and starting class equipment package. Balanced is the default Gestalt variant. The character sheet will show both class tracks and spell sources. Every level-up advances both tracks while keeping one character level.

| Rules source | Implementation contract |
|---|---|
| §§1–3, pp. 2–3 | Use the character level for proficiency and XP. Use the higher Hit Die once per level. Combine starting training and apply the variant's save and skill rules. Both starting classes require their normal multiclass ability prerequisites. |
| §§4–6, pp. 4–5 | Grant both classes' features and subclasses. Use the strongest Extra Attack and the greater Weapon Mastery allowance. Resolve overlapping feat opportunities by variant. Choose one base AC and share the greater Channel Divinity pool on qualifying pairs. |
| §§7–10, pp. 5–7 | Track spell preparation, casting abilities and resources by source. Balanced and Restrained use the better standard slot progression. Heroic uses separate standard slot pools. Pact Magic stays separate with the stated conversion restrictions. Track one Concentration effect, normal actions and the spell-slot-per-turn rule. |
| §§12–15, pp. 8–9 | Apply optional encounter-budget guidance by actual level. Award normal XP. Use normal rest and equipment rules with explicit variant overrides. Use monster stat blocks for NPCs with selected Gestalt class features. |
| §16, pp. 9–10 | Support Restrained, Balanced and Heroic. Defer within-track multiclassing to the DM-authorized workflow. |

## Phase 1 record

`src/character-progression.mjs` defines the shared browser and API contract. Use the app's existing `ed` field and an explicit `ruleset: "gestalt"` marker. Older characters infer Standard when the marker is absent.

- `rulesVersion: 1` pins the rules interpretation. `gestaltVariant` stores the selected variant.
- `characterLevel` is the authoritative integer from 1 through 20. If compatibility fields `level` or `totalLevel` are supplied, they must agree. Ordinary `multi` entries are incompatible with the Gestalt record.
- `classTracks` contains A and B in either stored order. Each track contains one of the 12 core classes, or the Artificer (owner, 2026-12-01), at the character level. Class keys match the Forge catalog. Persist a source-qualified `subclassId` at level 3 and above. Validate fulfillment of class prerequisites and resolution of subclass source entries when implementing the builder.
- `classes` is an array within each track to accommodate a future rules version with DM-authorized multiclassing. Version 1 rejects multiple classes per track and any enabled multiclassing option.
- Other sheet data such as inventory, notes and spent resources travels with the character in the existing JSON payload. Keep ownership, campaign scoping and optimistic version checks in the existing character endpoints. This phase needs no database migration.

Phase 1 to 9 kept the campaign API closed to Gestalt writes behind a test-only `DMFORGE_GESTALT_FOUNDATION` setting; Phase 10 replaced it with each campaign's own Gestalt rules. The browser preserves staged or unsupported Gestalt records and shows their status without running Standard calculations on them. Keep the Forge checkbox and playable controls gated until their rules and regression checks are ready.

| Variant | Starting saves | Class skills | Overlapping scheduled feats | Standard slots | Pact slots | Base attunement |
|---|---|---|---|---|---|---:|
| Restrained | Two | Higher count | One | Better pool | Half rounded up if Spellcasting is present | 3 |
| Balanced | Two | Higher count + 1 | One | Better pool | Normal separate pool | 3 |
| Heroic | Combined | Combined | Both | Separate pools | Normal separate pool | 4 |

## Phase 1 level audit

Use the character-level accessor for whole-character thresholds. A use of the individual class level in Standard may remain correct for class feature scaling. Review its class and source when porting it to Gestalt.

| Consumer | Existing path | Gestalt work |
|---|---|---|
| Forge and progression previews | `07d-builder.js` and `07f-progression.js` | Feed two source-aware class selections to the builder and keep previews per track. |
| Generation and derived totals | `generateCharacter` in `07e-generator.js` calculates total level from `level` + `multi` for proficiency, HP, features, ASIs and casting. | Keep the Standard calculation and implement Gestalt generation against the shared character level. |
| Saved sheet and class access | `totalLv`, `clsLv`, `classFeatureLevel`, `pcKeep`, `pcEnsure`, `pcIncoming` and `pcRestore` in `09-character-sheets.js` | Phase 1 reads both level forms and preserves persisted track data. Carry track selections through rebuilds when advancement is implemented. |
| Class and species features | `07a-classes.js`, `07b-feats-homebrew.js`, `07c-species.js`, `07g-spell-grants.js` and `13d-choices.js` | Replace primary-class assumptions in source-specific feature use. Keep feat, species and grant level gates on their existing semantic levels. |
| XP, multiclass and rebuild | `12-level-homebrew-feats.js` and `pcLevelTo` in `13a-gear-ac-speed.js` | XP uses the whole character. Class level controls class unlocks. Guard the Standard rebuild until a Gestalt rebuild can preserve choices, conditions and equipment. |
| Spellcasting and combat | `08-spells.js`, `09-character-sheets.js`, `13b-abilities-rests.js` and `13c-dice-conditions-casting.js` | Use character level for cantrip scaling, and the track's class level for spell access and resources. Normalize rests, concentration and action tracking when those features are implemented. |
| Equipment and descriptions | `11-items-shops.js`, `13a-gear-ac-speed.js`, `13e-sheet.js`, `13f-item-details.js` and `21-sidebar.js` | Show both tracks. Reuse the inventory and equipment engine with combined training and source-aware prerequisites. |
| Campaign and encounters | `05-tracker.js`, `05b-fight.js`, `03-dungeon-map.js`, `13h-campaign-sharing.js` and `src/portal.js` | Treat one record as one party member and turn. Level-based encounter advice uses `totalLv`. Add explicit campaign policy and keep early records out of Standard-only combat actions. |
| Import and persistence | `04-storage.js`, `16-character-import.js`, `17-mythweaver.js`, `src/portal.js`, `netlify/lib/api.mjs` and `netlify/lib/diff.mjs` | Local and server persistence keep the versioned JSON. Add native import and round-trip validation later, preserving ordinary multiclass mapping. |

## ChatGPT development workflow

Use `feature/gestalt-character-rules` for this work. Review the current PRs and overlapping files before each integration. Follow the repository's one-open-PR workflow. PR #30 carries the shared `CHATGPT.md` instructions and continues its own development. Use repository guidance for architecture and preserve `CLAUDE.md` unchanged.

Self-review each batch. Run `npm run build`, `npm test`, targeted suites and `npm run test:all`. The foundation suite is `npm run test:gestalt-foundation` and uses an isolated local campaign and database. Record pass counts, retries and the tested SHA in the [progress ledger](progress.md). Review GitHub Actions and the Netlify preview for the exact release SHA when the Gestalt PR is eligible to open. Obtain explicit approval for production.

## Phase 2 builder

Forge Character shows **Enable Gestalt Rules** (marked "In development") for 2024 rules, with Restrained, Balanced (default) and Heroic. Ticking it always opens the step-by-step builder; the random forge stays Standard. `src/app/07d1-gestalt-builder.js` adds Gestalt mode to the builder in `07d-builder.js`: `CB.gestalt` switches the steps to Species, Classes, Background, Abilities, Training, Equipment and Review. `CB.cls` is Class A and `CB.clsB` is Class B, so the species, background and background-increase steps are the Standard builder's own. Standard mode is unchanged.

The saved record adds the build to the version 1 record. `gestaltRecordError` checks it whenever `gestaltBuild` is present, so the browser and the campaign API apply the same rules. Phase 1 records without a build remain valid.

| Field | Contents |
|---|---|
| `race`, `sub`, `bg`, `name`, `gender`, `align` | One species, lineage and background (§1.4) |
| `gestaltOptions.abilityScoreMethod` | `standard-array`, `enhanced-array`, `point-buy-27`, `point-buy-32` or `rolled` (§1.3) |
| `gestaltOptions.startingEquipmentTrack` | `A` or `B`: one class's starting equipment (§1.5) |
| `gestaltBuild.abilities` | `method`, `base` scores, background `bonus` (+2/+1 or +1/+1/+1) and, when rolled, the dice |
| `gestaltBuild.saves` | Balanced and Restrained: one of DEX/CON/WIS and one of STR/INT/CHA from the classes' saves. Heroic: both classes' saves (§3.2, §16) |
| `gestaltBuild.skills`, `speciesSkill`, `bgGold50` | Class skills (§3.3), a species skill choice, and 50 gp instead of background equipment |

Checks shared with the server: method rules and point-buy budgets, background increases, both classes' prerequisites on the final scores, the variant's saves, known and unique skill names, and one equipment track. The browser also checks the catalog: background abilities, the combined class skill lists and the count (higher, higher + 1 or both by variant, plus species extras, capped at the skills left after background and species), and that subclass ids resolve to the campaign's allowed subclasses. Subclass ids are `2024|<source>|<class>|<subclass>`, with `phb-2024` for built-ins and `homebrew` for homebrew subclasses.

Until the full sheet exists, a Gestalt character's sheet shows its build with **Change build**, which reopens the builder on Review and updates the same character. Expertise, Fighting Styles and Weapon Mastery choices move to the sheet with Phase 4. Combined armor, weapon and tool training is calculated in Phase 3.

## Phase 3 statistics

`src/app/07d2-gestalt-stats.js` works out a Gestalt character's numbers with `gestaltStats(c)`, and every number lists its sources on the sheet. The rules live in `src/character-progression.mjs` (`proficiencyBonus`, `GESTALT_HIT_DIE`, `baseHitPoints`, `combinedTraining`, `expertiseCount`, `featureSaves`). The Forge's catalog supplies species, backgrounds, armor (`eqArmorOf`) and subclass bonuses (`subBonuses`, called once per track at that track's level). The Standard sheet code (`pcAC`, `pcSpeed`, `generateCharacter`) is untouched.

- **Hit points (§2):** the larger Hit Die's maximum + CON at level 1, then its fixed value (or a roll) + CON each level, at least 1 per level. Then species (Dwarven Toughness), Tough and subclass hit points. One Hit Die per level of the larger die. `gestaltBuild.hp` is `{ method: "fixed" }` or `{ method: "rolled", rolls: [one roll per level after the first] }`; Phase 2 records without it count as fixed.
- **Saves:** the build's saves, then Monk 14 (all) and Rogue 15 (WIS, CHA), and subclass saves.
- **Skills:** background, species and class skills with their sources. `gestaltBuild.expertise` is `[{ skill, classId }]`: each class's own picks, in different proficient skills, no more than that class grants (§3.4). Wizard Scholar (level 2) gives one Expertise in Arcana, History, Investigation, Medicine, Nature or Religion (`EXPERTISE_SKILLS`). Jack of All Trades from Bard 2 adds half proficiency to unproficient skills and to Initiative (a DEX check in 2024).
- **Training (§3.1):** both classes' starting armor, weapons and tools, plus the background's tools. Full Martial training covers the Monk and Rogue's narrower grants.
- **AC (§4.3):** one base calculation, chosen on the sheet (`gestaltBuild.acBase`: `unarmored`, `armor`, `barbarian`, `monk` or `subclass`), defaulting to the best one the character can use. Armor counts only with training; a shield adds to any base but the Monk's.
- **Equipment, speed and defences:** until the inventory engine joins (Phase 9), the chosen class's starting equipment counts as worn. Speed adds Unarmored Movement (no armor or shield), Fast Movement and Roving (not in heavy armor) and subclass speed, less 10 ft for heavy armor without its Strength. Species resistances count once.

Known and left as the Standard sheet does: heavy armor without its Strength costs a Dwarf no speed (a 2014 trait; change both sheets together). The server doesn't check that Expertise skills are proficient; the builder does, and the sheet ignores Expertise on an unproficient skill.

Not yet: features that change training or saves through a choice (Cleric Divine Order, Druid Primal Order, Resilient) wait for feature and feat choices in Phase 4.

## Phase 4 features and feats

`src/app/07d3-gestalt-features.js` shows both classes' and both subclasses' features on the Gestalt sheet, each with its tag (class or subclass and level) and description, using the Standard sheet's `featLi`, `featureChoiceHTML` and `CHOICES`. `gestaltView(c)` gives that shared code the record with its worked-out scores and a feature row for everything: class features to each track's level, subclass features (`subclassCharacterFeatures`), species features by character level, the background and its Origin feat, and feat picks. Feature choices are stored in `c.choices`, as for any character; the Gestalt sheet's own listener checks them against the view (`S.opts`, `S.n`). `characterSubclassLevel` and `armorTraining` read a Gestalt record's tracks; Standard characters take their old path.

- **Feats (§6, §16):** `featOpportunities(variant, A, B, level)` merges the classes' feat levels (standard 4, 8, 12, 16, 19; Fighter adds 6 and 14; Rogue adds 10). One feat where both classes overlap (Restrained, Balanced), both (Heroic). `gestaltBuild.feats` is `[{ level, slot, feat, abilities }]`. Each pick is an Ability Score Improvement (+2 to one or +1 to two) or a feat from the Forge's list that `featBlock` allows with the scores before that pick, where either class meets class requirements. Epic Boons only at 19. Increases stop at 20 (30 for Epic Boons). No feat twice, except Ability Score Improvement.
- **Feat effects on the numbers:** Tough, Alert, Resilient (save), Speedy, Boon of Fortitude, Boon of Speed, and the armor feats' training.
- **Capstones (§6):** both classes' level 20 features. Barbarian and Monk capstones raise their scores by 4, to 25 (`coreCapstoneScores` for each track).
- **Orders:** Divine Order (Protector: heavy armor, martial weapons; Thaumaturge: + WIS to Arcana and Religion) and Primal Order (Warden: medium armor, martial weapons; Magician: + WIS to Arcana and Nature).

### What doesn't stack (Phase 4, part 2)

`src/app/07d4-gestalt-stacking.js` adds a Shared and non-stacking section to the Gestalt sheet. The counts are in `src/character-progression.mjs`.

- **Extra Attack (§4.2):** attacks per Attack action from the strongest feature (`attacksFromFeature`). Features that replace attacks are listed with the one-per-Attack-action rule; enforcing it in an Attack action waits for actions (Phase 8).
- **Weapon Mastery (§4.4):** one choice list, `CHOICES["Weapon Mastery: Gestalt"]`, of the greater count (`masteryCount`), from weapons either class can use. The per-class lists are off for Gestalt characters. `eqProficient` uses `gbWeaponProficient` for them.
- **Fighting Styles (§4.5):** one slot per Fighting Style feature (Fighter, Paladin, Ranger) and Additional Fighting Style; `c.fightStyles` by slot, never the same style twice. Defense adds +1 AC in armor.
- **Channel Divinity (§4.6):** one pool of the greater count (`sharedChannelDivinity`): Cleric 2, 3, 4 at 2, 6, 18; Paladin 2, 3 at 3, 11. On a tie the player chooses whose recovery (`gestaltBuild.channelDivinity`). Tracking uses waits for resources (Phase 8).
- **Counted once (§4):** features both classes give (Evasion, Uncanny Dodge…), the same resistance, and Unarmored Defense (one base AC).
- **Interactions (§§4, 9, 10):** the PDF's notes for the pair, and that the DM adjudicates what the Forge doesn't automate.

## Phase 5 spellcasting (part 1)

`src/character-progression.mjs` works out spell slots (`gestaltSpellSlots`): one pool from the better progression for Restrained and Balanced, one pool per standard caster for Heroic, and Pact Magic always separate, halved (rounding up) under Restrained when Spellcasting is also present. A class's progression is its full-caster level: full casters their level, half casters half (from level 1 in 2024), Eldritch Knight and Arcane Trickster a third (from 3). `classSpellLevel` is the highest spell level a class may prepare by its own progression.

`src/app/07d5-gestalt-spells.js` adds a Spellcasting section to the Gestalt sheet. Each class shows its ability, save DC, spell attack, highest spell level, and cantrip and prepared counts (2024 tables through `revisedSpellAllowance`; Eldritch Knight and Arcane Trickster through `THIRD_KNOWN`). Each class prepares from its own list (`gbSpellPool`), stored as `c.prepared` entries tagged `cls`. A spell prepared by both classes appears under each, tagged with the class that casts it (§7.3). The rules notes cover one Concentration, the class's own focus and components, the Pact Magic restrictions and slot recovery.

### Part 2

- **Granted spells:** `gbGrantedSpells` runs the Standard grant tables (`syncGrantedSpells`) on two unsaved stand-ins: both classes at their track levels for class and subclass grants (subclass spells, Mystic Arcanum, Divine Order cantrips, the Arcane Trickster's Mage Hand…), and the one character level for species and feat grants (Tiefling legacies, Fey Touched…). Each class lists its always-prepared and granted spells, which don't count against its limits; species and feat spells have their own list.
- **Spellbook:** `c.spellbook` (`[{ n, l }]`) for a Wizard: at least 6 + 2 per Wizard level after 1st; the Wizard prepares levelled spells only from it; Ritual Adept names its rituals; prepared spells outside it are flagged.
- **Focus, recovery, Metamagic:** each class's focus; Arcane Recovery, Natural Recovery, Magical Cunning, Font of Magic and Sorcerous Restoration explained with the shared-pool limit; a Sorcerer told Metamagic works on the other class's spells.

Not yet: magic item spells (Phase 9); using slots, casting, Concentration and recovery (Phase 8).

## Phase 6 levelling

`gestaltLevelTo(record, level, { subclassIds, hpRoll, at })` in `src/character-progression.mjs` moves a record one level up or down: both tracks to the new level; subclasses chosen at 3 and removed below it; a roll of the larger Hit Die added (rolled hit points) or the last removed; feat picks, Expertise and prepared spells the new level doesn't allow dropped (everything once a class has no Spellcasting yet); a Channel Divinity choice dropped if it's no longer a tie; and a `gestaltHistory` entry. Everything else is kept. The result must pass the record check.

`src/app/07d6-gestalt-level.js` adds Level and experience to the Gestalt sheet: experience against `XP_LEVELS` by the one character level, Level up with a summary first (hit points, Hit Dice, proficiency, slots, each class's spell limits, spellbook, new feat level, both classes' new features; subclass, Hit Die and new Expertise choices required before confirming), and Level down with a confirmation listing what it removes. Current hit points move with the maximum, so damage taken is kept. Changing a saved character's classes through Change build asks whether the DM approved retraining (§1.1) and records it.

## Phase 7 sheet

`src/app/07d7-gestalt-sheet.js` frames the Gestalt sheet. The other Phase 7 changes are in the existing Gestalt modules.

- **Header (7.1, 7.2):** the name, the headline (`[data-gbhead]`, `gbHeadLine`), a tag for each class track with its level and subclass, the character level, the variant (its rules in a line below) and `Gestalt rules v<rulesVersion>`. The old Class tracks section is gone; the header carries it.
- **Features (7.3–7.5, 7.11):** each class track lists its class features, then its subclass's under their own heading (rows with `sub`, and the `Subclass:` row). Every row keeps its source tag and description (`featLi`); species traits, the background and feats follow.
- **Resources (7.7):** `gestaltResources(c)` runs the Standard sheet's `pcResources` on unsaved stand-ins: each class at its track level with only its own feature rows and granted spells, and one for species and feats at the character level (`cls: ""`). Their Hit Dice and Channel Divinity entries are dropped and replaced by the Gestalt ones. Shared: one Hit Dice pool of the larger die, Channel Divinity when both classes give it (§4.6), the standard spell slot pool under Restrained and Balanced when two classes have Spellcasting (§7.1), and one Concentration (§7.4). Each class's own: its resources, its slot pool under Heroic, the Warlock's Pact Magic. Counts only; marking uses and rests come with Phase 8.
- **AC, non-stacking, proficiencies (7.8–7.10):** the AC line reads `AC n = parts` and the AC tag's tooltip repeats it; Shared and non-stacking is unchanged; Training adds Languages (`RACE_LANGS`, as the Standard printable sheet).
- **Spells (7.6, 7.14):** prepared and granted spell names open `gbSpellRef`, the rules window (`characterReference`) with each class's DC and attack for that spell and its grant source. 🃏 Spell cards prints every prepared and granted spell (`spellCardHTML`).
- **Printable sheet (7.13):** ⎙ Export character sheet opens `gestaltSheetDoc` in the Standard overlay (`openOverlay`, `SHEET_CSS`): page 1 numbers with their sources, resources and non-stacking rules (`gbStackingLines`); page 2 features by class, subclass, species and background; page 3 each class's spellcasting and the slot pools.
- **Phones (7.15):** a jump bar (Combat, Resources, Features, Spells, Feats), one column of saves and skills, full-width buttons. `npm run test:gestalt-sheet` checks phone and tablet widths.
- **Access (7.16):** the same sheet renders for its player and for the DM from the Party tab (`test:gestalt-foundation`, test server only until Phase 10).

Not yet: magic item abilities (7.12) wait for the inventory (Phase 9).

## The Artificer (2026-12-01, owner's request)

The Artificer joins the Gestalt classes from the Forge's 2024 Artificer data: d8 Hit Die, CON and INT saves, INT 13 to start, light and medium armor, shields, simple weapons, thieves' tools, tinker's tools and one artisan's tool. It is a half caster rounding up from level 1 (as the 2024 Paladin and Ranger), with the Standard sheet's 2024 prepared and cantrip counts (`GB_ARTIFICER_SPELLS`) and its own resources (Tinker's Magic, Flash of Genius, Replicate Magic Item) through `pcResources`. Its features with magic items wait for the inventory (Phase 9).

## Phase 8 play (part 1)

`src/app/07d8-gestalt-play.js` makes the Resources section playable; the rules are in `src/character-progression.mjs`.

- **Uses:** `c.gestaltUsed` is `{ id: uses spent }`, one id per pool so nothing is counted twice: `hd`, `channel`, `slot:std:<level>` (the Restrained and Balanced pool, or the only caster's), `slot:<Class>:<level>` (Heroic), `pact`, `<Class>:<key>` (a class's own resource, `<key>` from `pcResources`), `other:<key>` (species and feats). `gestaltPlayError` checks it, with `conc`, `hpCur`, `hpTemp` and `gestaltAfterShort`, for the browser and the campaign API.
- **Rests (§11):** `restRecovery(pools, used, kind)`: a Long Rest brings everything back (2024: all Hit Dice) and full hit points, and ends Concentration; a Short Rest brings back Short Rest pools, Pact Magic, and one use of one-a-Short-Rest pools. Hit Dice are spent to heal (larger die + CON) at any time.
- **Recovery features (§7.4):** Arcane Recovery and Natural Recovery after a Short Rest (`gestaltAfterShort`), up to half the class level in slot levels, none of 6th level or higher, in the class's own pool or the shared one (`slotRecoveryError`); Magical Cunning (half the Pact slots, rounded up); Sorcerous Restoration after a Short Rest (half the Sorcerer level). Each is once per Long Rest.
- **Casting:** the spell window's Cast as <class> spends a slot of the spell's level or higher from the class's pool, or a Pact Magic slot (§8: either pool casts either class's eligible spells; Heroic's other standard pool stays an open decision), or none for cantrips and rituals. A Concentration spell replaces `c.conc = { spell, cls }`, one for the character; lowering current hit points while concentrating names the Constitution save.

### Part 2: the turn

`src/app/07d9-gestalt-turn.js` adds a Turn section; the rules are in `src/character-progression.mjs` (`newTurn`, `turnUse`, `castTurnError`, `moveError`, `sneakAttackError`, `fontCreateError`).

- **Turn tracking is optional:** Start turn tracking, Next turn, End. `c.gestaltTurn` holds one Action, one Bonus Action, one Reaction (back on Next turn), movement against the combined speed (Dash adds it again), Action Surge's extra action (once a turn; not for the Magic action) and the one spell slot a turn, from any pool (§9). Without tracking, casting checks only Rage.
- **Casting:** an Action spell takes the Magic action, a Bonus Action spell the Bonus Action, a Reaction spell the Reaction (`castingTime`); a slot, Pact slot or created slot counts as the turn's one. Quickened Spell makes an Action spell a Bonus Action.
- **Rage (§10):** Rage spends a use and the Bonus Action, ends Concentration, and no spells until it ends (`c.gestaltRage`; a Long Rest ends it).
- **Monk (§10):** Martial Arts' Bonus Action Unarmed Strike is off, with the reason, while the base AC uses armor or a shield.
- **Sneak Attack (§10):** a checklist (Finesse or Ranged weapon; Advantage, or an ally within 5 ft without Disadvantage) rolls ceil(Rogue level / 2)d6, once a turn.
- **Divine Smite (§10):** cast as a Bonus Action with Paladin's Smite (no slot, once per Long Rest) or a slot; it rolls (1 + slot level)d8 radiant.
- **Metamagic and Font of Magic (§§8, 10):** the Sorcerer's chosen Metamagic on either class's spells (Quickened and Heightened 2 points, others 1). Font of Magic turns standard slots, never Pact Magic slots, into points, and creates 1st–5th level slots (2/3/5/6/7 points, Sorcerer 2/3/5/7/9) as a Bonus Action (`c.gestaltCreated`, gone at a Long Rest).

### Part 3: the fight window

`src/app/07da-gestalt-fight.js` lets a Gestalt character join a party in the Campaign Tracker on this device (Add to campaign party on its sheet; `addPCToCampaign`), and shows it in the Party glance, the fight window (Run It) and the TV's turn order. `partyPCById(id)` returns a Standard sheet or `gbFightPC(record)`, a Proxy that reads `hp`, `ac`, `passive`, `init`, `hpCur`, `level` and `spell.dc` (the higher class DC) from `gestaltStats` and passes everything else, and every write (conditions, exhaustion, Concentration, XP), to the record. `actApply` sends a Gestalt character's damage and healing to `gbActApply`: temporary hit points first, the Concentration save (DC 10 or half the damage), at 0 hit points Concentration and Rage end and death saves start (damage at 0 is a failed save; massive damage kills), and healing from 0 clears them. The Gestalt sheet shows conditions, exhaustion and death saves (`conds`, `exh`, `death`, checked by `gestaltPlayError`). Shared campaigns on the server still refuse Gestalt characters until Phase 10.

Review fixes from part 2: an Attack uses Action Surge's extra action first, keeping the normal one for the Magic action; Quickened Spell's 2024 limit (no level 1+ spell before or after it in the turn: `leveled`, `quickened`); Advantage and Disadvantage cancel for Sneak Attack, and the condition is another enemy of the target within 5 ft; no Rage in Heavy armor, and a Short Rest ends it; Font of Magic refuses to turn a slot into points when they're full.

## Phase 9 equipment (part 1)

`src/app/07db-gestalt-gear.js` gives a Gestalt character one inventory and one purse in the Standard sheet's shapes (`c.inv`, `c.coins`), so the Items tab, item details and the inventory helpers work on it. When its sheet first opens, the chosen class's starting kit becomes inventory (armor, shields and weapons equipped), with the background's gear and gold or 50 gp (`gbInvEnsure`, `c.gbKitMoved`); before that, `gestaltStats` counts the kit as worn, as in Phase 3. `gestaltInventoryError` checks the inventory and coins for the campaign API.

- **AC (§4.3, 9.11):** from what is equipped: the best body armor (with its magic bonus once attuned, `eqArmorBonus`) is the base while worn, so Unarmored Defense and other no-armor calculations are offered only without body armor; the best shield adds to any base but the Monk's, and only with shield training (2024). Protective items (Ring and Cloak of Protection, Bracers of Defense) add to AC and saves, the same item counting once (`gbProtItems`).
- **Training (9.1, 9.2):** both classes' training combined (Phase 3). Armor without training still gives its AC but stops spellcasting; an untrained shield gives no AC.
- **Attunement (§16, §12):** `gestaltAttunementLimit`: 3 (Restrained, Balanced) or 4 (Heroic), raised by features: the Artificer +1, +2, +3 at 10, 14, 18 and the 2024 Thief +1 at Rogue 13, the larger increase counting. The limit is the larger of the variant's limit and the feature's (3 plus its increase); they don't add (owner, 2026-12-01), so a Heroic Artificer 10 has 4, at 18 has 6. `attunementRequirementError`: "Required by a Wizard", "a druid or warlock", "a Spellcaster" against either class; requirements the Forge can't check are the DM's.
- **Carrying (9.14):** the Standard `pcLoad`: STR × 15, doubled for Powerful Build.

### Part 2: attacks and magic items

- **Attacks (9.12, 9.9):** `gestaltAttacks` runs the Standard `pcAttacks` on a view of the record: the Monk class while Martial Arts is usable (no armor, no shield), Rage active while raging (its damage on Strength weapons), both classes' Fighting Styles. On top: Weapon Mastery from the one Gestalt list (`Weapon Mastery: Gestalt`, the greater count, §4.4), a Sneak Attack note on Finesse and ranged weapons, Disadvantage in untrained armor. Magic and homebrew weapon bonuses come from the item (`inventoryEnhancement`), once attuned where needed. The section shows the strongest Extra Attack's attacks per Attack action and rolls to hit and damage; the printable sheet lists the attacks.
- **Magic items (9.13):** equipped, active items' effects (`inventoryEffectsHTML`) and the spells they let you cast: charged spells from the item data, and names read from its rules ("cast Magic Missile", "the Fireball spell", a spell table's "Burning Hands  1"), each checked against the spell list and opening its rules.
- The inventory's phone cards now say Item, Notes, Equip and Attuned on both sheets (the Standard sheet showed the party table's AC and HP labels).

## Phase 10 campaigns

A DM sets each campaign's **Gestalt rules** on the Tracker's Sources tab (`campaignGestaltHTML` in `src/app/13h-campaign-sharing.js`): Standard characters only (the default), Standard and Gestalt, or Gestalt only; the variants allowed; whether new Gestalt characters need the DM's approval; and gritty resting. They are kept in the Tracker campaign (`c.gestaltRules`, with `c.gestaltRulesLog`, so offline play and backups have them) and, for a shared campaign, published in the journal record (`journalFor`, `sharedClean`).

- **Checked for the party (10.3, 10.4, 10.13; owner, 2026-12-02):** a character is the player's own until they add it to the party, so anyone signed in can build and save any Gestalt character. The campaign API (`netlify/lib/api.mjs`) reads the journal's rules (`campaignRules`) and runs `gestaltCampaignError` (and `gestaltHomebrewError`) when a player's character joins the party (`PUT …/party`, or a create with `inParty`) and on each save while it's in the party: the mode and the variant for a new character; a character made before a change keeps saving unless it switches ruleset or moves to a variant the rules don't allow. The DM can always save. No journal yet means Standard only.
- **Approval (10.8):** with approval on, a player's new Gestalt character, even one outside the rules, is accepted and waits (`gestaltPending`: "pending" or "outside"). The DM approves it from its Party card or the Sources tab; an approved character id in `approved` also overrides the rules. The player's sheet says when it waits.
- **The log (10.12):** the server writes `gestaltLog` in the journal record from the previous record and the change (`gestaltRulesChanges`, approvals with the character's name), never from the request; the DM's Tracker campaign keeps its own `gestaltRulesLog`.
- **The browser (10.3, 10.5):** `gbCampaignRules` reads the shared campaign's rules (`Portal.gestaltRules`); the Forge form and the builder offer only what they allow; on a device without an account there are no limits. `gbRulesFor(c)` finds the rules for a saved character (gritty rest labels).
- **Party (10.9, 10.10):** players' Gestalt characters sync to the DM and into the Tracker party (`gbPartyFields`); Party cards show the ruleset, variant and state.
- **Worth knowing:** approval is matched on the id a character is stored under, never the id written in its sheet. "Waiting for approval" is a label: the character plays as usual until the DM approves or removes it. The rules and their server log live in the journal record, so unlinking the Tracker campaign (which removes the journal) returns the campaign to Standard only until a Tracker campaign is linked again; characters already saved keep saving. A save the campaign refuses is reported once and not sent again until the sheet changes. The DM's own Forge form and saves aren't limited by the rules.

## Phase 11 encounters

The Tracker's own rating (the encounter's level × party size) is unchanged for every party. When the party has a Gestalt character (`src/app/07dc-gestalt-encounter.js`):

- **Both ratings (11.7):** the encounter card adds a line: the rating for this party, the Standard rating and the budget. `encounterThresholds` (shared rules) adds each character's threshold at its own level (`totalLv`; a hero without a saved sheet counts at the encounter's level), a Gestalt character times its level band's weight (PDF §12).
- **Weights (11.3, 11.6):** `GESTALT_ENCOUNTER_WEIGHTS` by character level, from the PDF's §12 (owner, 2026-12-02): levels 1–4 ×1.25, 5–10 ×1.5, 11–16 ×1.75, 17–20 ×2, whatever the variant. The DM changes them per campaign on the Sources tab (`c.gestaltEncounter`, 1 to 3 in steps of 0.05, `normalizeEncounterWeights`); weights saved by variant before 2026-12-02 are ignored. They stay in the DM's Tracker campaign and aren't sent to players.
- **Suggestions (11.8–11.10):** when the party makes a fight easier than its Standard rating, `encounterSuggestions` says what restores it: more of the main monster, more hit points (at most +50%), or cautiously more damage (at most +20%, PDF §12.2). The card shows the first two; How to run this encounter shows all three.
- **Bosses, hazards and goals (11.11, 11.12):** advice in How to run this encounter. Legendary actions in a stat block are found in either edition's Monster Manual (`gbHasLegend`).
- **Random encounters (11.4):** sized for the party (`gbEncPartySize`: the Gestalt budget as a number of normal characters).
- **XP (11.13, 11.14):** awards are the monsters' own XP, split as before; Gestalt characters receive their share and level up from the sheet.

## Phase 12 data and homebrew (part 1)

- **The data audit (12.1–12.5):** `npm run test:gestalt-data` builds a Gestalt character for every 2024 class and every subclass the Forge offers (built-in, the extra books, 2014 compatibility) at levels 1, 3, 11 and 20, and checks it validates, its numbers are numbers, every resource has a known recovery, every caster has a spell DC, and its sheet renders. It also compares the Gestalt rules' tables (hit dice, saves, training, prerequisites, caster kinds, slots, proficiency) with the Forge's class data.
- **Feature tags (12.6, 12.7, 12.16):** each feature on a Gestalt sheet shows how it's used (`featureActivation`: Action, Bonus Action, Reaction, Magic action), how it combines when both classes give it (`featureStacking`), and "count its uses by hand" when its text gives limited uses (`featureHasUses`) and the sheet has no counter for it. They're read from the feature's text, so homebrew features get them too.
- **Recovery (12.8):** `featureRecovery` reads Short Rest, Long Rest, dawn or per turn from a feature's text; resource pools use the sheet's recharge kinds (`GB_RECHARGE`).

## Phase 4–5 completion (attacks, item spells, components)

- **Attack replacements (4.8):** an Attack action (the turn's “Attack action” button, which uses the action like “Use Action”) counts as one Attack action. “Replace an attack” takes one attack-replacing feature per Attack action (`turnUse` “replace”, with `attacks` and `replaced` on the turn). Action Surge's extra action is another Attack action.
- **Focuses and components (5.19):** `spellComponentCheck` runs before a Gestalt spell is cast and in the spell window. A material component with no cost needs a focus of the casting class's kind (`focusMatches`); a costed one is noted, because the Forge can't check the item.
- **Spells from items (5.14):** an equipped, active item's spell is cast with the “Cast” button: no slot, the turn's action economy and Concentration apply, and its charges are spent (`gbCastItem`, `itemSpellCharge`). Maximum charges come from the item's text (`itemChargesMax`). A Long Rest clears spent charges only for items whose text says they regain all their charges.

## Phase 12 part 2: homebrew classes and the compendium

- **Homebrew classes (12.9–12.12, 2.7):** a homebrew class (Homebrew tab) can be Class A or B. Its Gestalt rules (hit die, two saves, prerequisite, spellcasting kind, training, feat levels) are copied into the character as `gestaltClasses` (`gbClassDef` in `src/app/07dd-gestalt-homebrew.js`), and the shared rules read them while checking that record (`withClassDefs`) or from the browser's own homebrew (`registerClassDefs`). Its features, subclasses and spells come from the homebrew, as on a Standard sheet. Every Gestalt class takes its subclass at level 3. A class with fewer than two saves can't be adapted and says why. Two Pact Magic classes can't be combined. A device without the homebrew shows a message instead of the sheet.
- **DM approval (12.13, 12.14):** the Gestalt rules form lists the campaign's homebrew classes (`gestaltRules.classes`) and has "Allow 2014 subclasses" (`gestaltRules.legacy`, on by default). The server refuses a player's new character with an unapproved class or, with the box off, a 2014 subclass (`gestaltRuleProblems`); with approval on it waits for the DM; a character saved before a change keeps saving unless what it changes is newly outside the rules.
- **Worth knowing:** approval is by the class's name; the character's copy of its rules is checked for shape, not compared with the DM's homebrew (homebrew is trusted campaign content). The copy is made when the build is made or changed (Change build refreshes it), not when the homebrew is edited later. Saving the rules form drops an approved class that can no longer be adapted or was deleted, and logs it.
- **The Compendium (12.15):** Other rules, with the 2024 rules: five Gestalt rules entries in the Forge's own words (`gbCompendiumEntries`).

## 4.22 the DM's rulings

§4: "The DM adjudicates unintended interactions and infinite resource loops." The Forge doesn't automate those; the DM writes rulings instead. They're part of the campaign's Gestalt rules (`gestaltRules.rulings: [{ id, text, at }]`, at most 50, one line of up to 500 characters each), added and withdrawn on the Sources tab, checked by the server (`normalizeGestaltRules`), logged ("DM ruling: …", "DM ruling withdrawn: …"), and shown as text on every Gestalt sheet in the campaign, under Shared and non-stacking.

## Phase 14 Gestalt NPCs and villains (PDF §15)

§15: reserve Gestalt builds for major villains, rivals and elite mercenaries; "use monster stat blocks with selected class features rather than full PC sheets, and assess CR from final combat capabilities." So a Gestalt villain is a monster made in the monster builder, not a character.

- **The card (14.1, 14.2):** the monster builder's Gestalt villain card (`src/app/10c-gestalt-npc.js`), saved on the monster as `gestalt: { a, b, lv, pool, picks }`. The 12 SRD classes (the Artificer isn't in the SRD, so it has no monster abilities), never the same class twice, one class level for both. §15's three example villains (Death Revenant, Silent Hand, Abyssal Warlord) fill in the classes.
- **Abilities (14.3):** `GN_ABILITIES`, the Forge's own short versions of SRD 5.2 class features, five or six a class, each with the class level it needs and where it goes (trait, action, bonus action, reaction, legendary or lair action). Numbers come from the monster's own scores and its CR's proficiency bonus: DC 8 + PB + modifier, attack PB + modifier, cantrips by level. Spellcasting is one trait per caster class with its own DC (§7.3) and a few SRD spells as suggestions. Extra Attack is one Multiattack at the better class's count, Evasion once (§4.2).
- **The monster's own entries (14.4):** each added entry carries `gx` (the ability), `gxn`/`gxt` (what the Forge wrote) and `gxd` (its damage a round). Add again refreshes untouched entries and leaves edited ones alone; unticked ones go; entries without `gx` are never touched.
- **Pools (14.5):** each ability with its own uses, or one Gestalt Reserve the size of the larger class's total, the way §4.6 shares Channel Divinity. Legendary Resistance is always 3/Day.
- **CR (14.6):** `crOffense` adds `gxExtra`, the added abilities' damage a round, so the builder's recommended CR is from the final stat block. The DM still picks the CR.
- **Legendary and lair (14.7), phases (14.8, 14.9):** each class has a legendary and a lair option. Boss phases are a list on the monster (`phases`: name, hit points, rules), shown on the stat block; Run It's Boss & lair kit takes them (`bossSeed`) unless the monster's boss-kit JSON has its own, and opens each as the boss's hit points fall to it (`bossPhase`). Add a second phase puts the other class's phase at half hit points.
- **Files (14.10):** ⬇ Save as file writes `{ app: "dmforge-monster", v: 1, made, monster }`; Open a monster file reads one as a new monster in My monsters (`monFileRead`: a new id, each field checked and clamped, the boss kit through `bossConfig`). Copy stat block and campaign files work as before.

## Phase 15 character files and conversion

- **Character files (15.1–15.5):** ⬇ Save as file on every sheet (`src/app/16a-character-file.js`, `pcFileMake`) writes `{ app: "dmforge-character", v: 1, made, ruleset, character, homebrew, gestalt | standard }`. `character` is the whole record; `homebrew` is the homebrew it uses (classes, subclasses, feats, species, background, spells); `gestalt` is a readable summary: variant, rules version, level, both tracks, spell sources and current resources.
- **Import (15.6, 15.8, 15.10):** Import character reads the file as a new character with a new id (`pcFileRead`): the shared rules check a Gestalt record, the summary must agree with its levels, core class names are matched in any letter case, and the homebrew it carries joins the campaign (a player's waits for the DM, as other imports do).
- **Other apps' files (15.7, 15.9):** a 2024 character with two classes at the same level is still imported as a multiclass character, but the window says both readings and offers Import as Gestalt, which brings the homebrew and opens the Gestalt builder filled in.
- **Converting (15.11–15.13):** ⇄ Convert to Gestalt on a Standard 2024 sheet opens the Gestalt builder filled in (class, subclass, level, species, background, base scores; `gbConvertStart`). Finishing makes a new Gestalt character (`gestaltConvertedFrom`); the original stays as it is (the backup), and the builder offers to save it as a file. In a shared campaign the DM's Gestalt rules and approval apply; the server never changes a character's ruleset in place.

## Phase 13 multiclassing inside a track (PDF §16.1)

- **Permission (13.1):** off unless the DM ticks "Allow multiclassing inside a track" (`gestaltRules.multiclass`). The server refuses a player's character with several classes on a track otherwise; with approval on, it waits. Offline and for the DM there's no limit; the record says it's on (`gestaltOptions.allowMulticlassing`).
- **The record (13.2, 13.4, 13.8):** a track holds up to four classes (`classTracks[].classes`), each with its own level and subclass, adding up to the character level; a class is never on both tracks or twice. `gestaltLevels` records which class gained each level on each track, so every level's Hit Die is the larger of those two classes' dice (owner, 2026-12-02) and the history is exact for retraining. With one class a track it's left out, as before.
- **Levelling (13.5, 13.6, 13.13):** the level-up window chooses which class gains the level on each track (default: the one that gained the last) or adds a new class, which needs its prerequisite; a class takes its subclass at its own level 3. Level down takes away the last level recorded, and a class whose level reaches 0 leaves the track. Retraining is levelling down and up again differently; Change build works on the two starting classes only.
- **Rules by class (13.7, 13.9–13.12):** saves and starting training come from the starting classes; a later class gives its 2024 multiclass training and, for a Bard, Ranger or Rogue, one skill. Features, resources, Expertise and prepared spells go by each class's own level. A track with several Spellcasting classes uses the 2024 multiclass caster level (full levels, half rounded up, a third rounded down); the better track is the shared pool (a pool per track in Heroic); Pact Magic goes by the Warlock's own level. Feats come at each class's own feat levels; two at the same character level are one (two in Heroic).
- **Worth knowing:** spending a Hit Die rolls the largest die the character has. Multiclass skills are chosen when the class is added.

## Rules decisions for later phases

| Decision | Resolve before implementing |
|---|---|
| Saving throws | Decided 2026-12-01 (owner, revised the same day): Restrained and Balanced choose one save from DEX, CON or WIS and one from STR, INT or CHA, only from the saves the two classes give (every 2024 class gives one in each group); the builder shows which class gives each. |
| Ability scores | Decided 2026-12-01 (owner): Enter manually (3 to 20 before background increases) joins the standard and enhanced arrays, point buys and rolled scores. |
| Starting prerequisites | Decided 2026-11-30: checked on the final starting scores, after background increases. Still open: whether a later drop in a score affects an established class. |
| Heroic | Decided 2026-11-30: class skills add both counts over the combined list, capped by the skills left. Still open: whether eligible spells and recovery can use either standard pool. |
| Optional track multiclassing | Decided 2026-12-02 (owner): each level records which class gained it on each track; its Hit Die is the larger of those two. Retraining is levelling down and up again, with the DM's permission. |
| Encounter budgets | Decided 2026-12-02 (owner, from the PDF's §12): each character adds the DMG threshold for its own level, a Gestalt one times its level band's weight (1–4 ×1.25, 5–10 ×1.5, 11–16 ×1.75, 17–20 ×2); the sum is rounded to the nearest XP once. The DM can change the four weights per campaign. (Until 2026-12-02 the weights went by variant.) |
| Homebrew | Decided 2026-12-01 (Phase 12): the DM approves homebrew classes per campaign; 2014 subclasses are allowed unless the DM turns them off; other interactions are the DM's call (4.22, Deployment phase 2). |
| Granted spells | Decided 2026-12-02 (owner): spells from a species, feat or item need a focus or their material component the way class spells do. |
| Item charges | Decided 2026-12-02 (owner): items that regain charges on a dice roll at dawn are reset by hand. The Forge reads the maximum charges of every built-in item that has them (174 of 176 items mentioning charges; the other two aren't charge items); only homebrew text written another way casts without a limit. |
| Rituals | 2026-12-02: the 2024 rules let any class cast a prepared spell with the Ritual tag as a ritual (SRD 5.2.1 glossary, "Ritual"); the Gestalt sheet now offers it for every class, the Artificer included. |
| Campaign rules and players' own characters (owner, 2026-12-02) | "Characters do not and should not go to a campaign unless explicitly added." Every signed-in player sees the Gestalt option and can save any Gestalt character; the campaign's Gestalt rules (mode, variants, approval, multiclassing, homebrew classes, 2014 subclasses) apply only to a character in its party. Saving one the party wouldn't take says why; joining the party is refused with the reason. |
| Checked against the PDF (2026-12-02) | §4.2 (one attack-replacing feature per Attack action) and §7.4 (the focus and components of the class supplying the spell) match. Changed to the PDF: gritty resting is a Short Rest of 4 hours and a Long Rest of 24 hours (§13); monster damage suggestions stop at +20% (§12.2). Encounter multipliers now follow §12, by character level (owner, 2026-12-02). |

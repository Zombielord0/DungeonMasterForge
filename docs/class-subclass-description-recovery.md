# Class and subclass description recovery

Scope: improve supported class and subclass descriptions in the level 1–20 character reference, separately for the 2014 and 2024 printings. A populated row does not certify the rule or imply automated resolution. Track new catalog entries and runtime automation separately.

## Published baseline

- `ae101a1` populated the progression rows. `d068075` added core class introductions, selected rules, and Fighter subclass detail. `1a59728` expanded core Paladin, Ranger, and Wizard rules and additional subclass features.
- Treat unpublished Paladin and Ranger subclass work as a separate candidate. Reconcile when it reaches the branch; do not replace another session's edits from a stale base.
- Supplemental entries from pinned providers are not necessarily primary-source verified. Respect the source and edition, and preserve distinct IDs, saved choices, and homebrew.

## First targeted batch: Rogue and Thief

- Legacy Rogue and Thief: [SRD 5.1, printed pp. 39–41](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf#page=39).
- Revised Rogue and Thief: [SRD 5.2.1, printed pp. 61–64](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=61).
- Descriptions adapted in original wording from the System Reference Documents 5.1 and 5.2.1 by Wizards of the Coast LLC, available at [D&D Beyond](https://www.dndbeyond.com/srd), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode).
- Recovered conditions, timing, die costs, and recovery in the base-class rules; kept Revised Rogue's Cunning Strike options separate from Legacy Rogue's Blindsense and Stroke of Luck. The legacy Thief's second opening turn is at initiative −10 and unavailable while surprised; the revised feature has no such surprise exception. These are description changes, not encounter automation.
- Desktop browser regression exercises both printings in the character Forge, including the subclass comparison.

## Next verification

Audit base-class rows that still fall back to short, generic text; prioritize Cleric, Druid, and Monk. For subclasses, compare the exact class, source and printing before filling placeholders. Leave unverified printings and restricted material labeled rather than substituting a different printing. Confirm availability and scrollable descriptions in the player-facing preview.

## Second batch: Cleric, Druid, Monk and their SRD subclasses

- Legacy class and subclass references: SRD 5.1, printed pp. 16–23 (Cleric, Life, Druid, Land) and 28–30 (Monk, Open Hand).
- Revised class and subclass references: SRD 5.2.1, printed pp. 36–40 (Cleric, Life), 41–46 (Druid, Land), 50–53 (Monk, Open Hand). The revised subclass rules were already mostly detailed; keep those separate from the legacy changes.
- Verified core class rows cover actions, DCs, conditions, choices, level scaling and resource recovery. Note the editions differ on Turn Undead’s restrictions, Wild Shape hit points and known forms, Stunning Strike’s timing, and Quivering Palm’s effect.
- Added the legacy Life spell tiers and legacy Land lists. The seven SRD Land lists were checked against SRD 5.1; the existing Underdark spell list was checked separately against chapter 3 of the 2014 Player’s Handbook (not SRD 5.1). No spell grants, features, automation or saved-data behavior changed.
- Next: finish the detailed pass on remaining built-in classes and SRD subclasses, then review other supported printings using their exact books.

## Third batch: Bard, Sorcerer, Warlock and their SRD subclasses

- Legacy source: [SRD 5.1](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf), printed pp. 12–15 (Bard and Lore), 42–46 (Sorcerer and Draconic Bloodline), and 47–52 (Warlock and The Fiend).
- Revised source: [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), printed pp. 32–35 (Bard and Lore), 65–71 (Sorcerer and Draconic Sorcery), and 71–76 (Warlock and Fiend Patron).
- Documented Bardic Inspiration timing, the omitted 2014 progression rows for Song of Rest, inspiration die changes, and Magical Secrets; full choices for edition-specific Metamagic; and the 2014 Pact Boons versus the revised invocation choice. Expanded legacy SRD subclasses to preserve exact targeting, timing, limits, and exceptions. Revised subclasses were checked separately. The changes are to reference text and progression display, not casting or combat automation.
- The next core review covers the remaining shorter class and subclass rules, with non-SRD built-in printings checked against the corresponding Player's Handbook. A populated overview is not a feature-by-feature check.

## Fourth batch: Barbarian, Fighter, Wizard and their SRD subclasses

- [SRD 5.1](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf), printed pp. 8–10 (Barbarian/Berserker), 24–25 (Fighter/Champion), and 52–55 (Wizard/Evocation); [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), printed pp. 28–30 (Barbarian/Berserker), 47–49 (Fighter/Champion), and 77–82 (Wizard/Evoker).
- Reviewed already-detailed features rather than rewriting them wholesale. Clarified when a revised Rage can be extended, the number of Barbarian masteries, legacy Fighting Style choices, the difference between copying a found Wizard spell and replacing a lost book, and the distinct effects of legacy and revised Evocation features.
- No attack, spells, inventory, or rest automation changed. Current core next pass: 2014/2024 Paladin and Ranger; then non-SRD class and subclass printings. Keep supplemental coverage separate.

## Fifth batch: Paladin, Ranger, Oath of Devotion, and Hunter

- Legacy reference: [SRD 5.1](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf), printed pp. 30–34 (Paladin and Devotion) and 35–38 (Ranger and Hunter). The existing legacy Underdark terrain choice is from the 2014 Player's Handbook, not the SRD terrain list. Revised reference: [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), printed pp. 54–57 (Paladin and Devotion) and 57–61 (Ranger and Hunter).
- Expanded legacy Divine Sense, Fighting Styles, Channel Divinity, Ranger spells known, terrain and stealth features, the ten oath spells, and all four Hunter feature choices. Clarified revised weapon mastery, Blessed Warrior, Channel Divinity and its built-in Divine Sense, Aura Expansion, and Ranger prepared spells. Checked the already detailed revised Devotion and Hunter rows against the revised SRD.
- Added browser assertions for both class and subclass pairs. No choice IDs, grants, character data, or runtime rules changed.
- This concludes the first textual pass on the 12 standard base classes and their paired SRD subclasses. Next: verify remaining built-in Player's Handbook subclass printings against their exact editions, then supplemental Artificer, Warcraft classes, and indexed subclasses. Do not count unpublished candidates or infer source verification from the existence of a description.

## Sixth batch: 2014 Ancients, Vengeance, and Beast Master

- Sources: 2014 *Player's Handbook*, printed pp. 86–88 (two oaths) and p. 93 (Beast Master), checked against the owner's Drive Markdown and the publisher's [2014 PHB errata](https://media.wizards.com/2020/dnd/downloads/PH-Errata.pdf). Summaries are in original wording. Both oath spell lists now include every tier, and the original companion's commands, Dodge default, independent reactions, replacement and Multiattack are shown. No spell grants, feature IDs, or runtime behavior changed.
- Prior batch: GitHub Checks [47049626221](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47049626221) and Netlify preview passed at `c009bea869de78c645466d6e344fc6648ed43a43`.
- Run `node tools/class-subclass-coverage.mjs --json` for per-entry tracking. Built-ins: 24 base-class edition rows and 88 subclass edition rows, of which 27 subclass printings have had this first source/text pass. The 10 supplemental class and 233 supplemental subclass rows are raw catalog entries and can overlap the built-in catalog or be reference-only. Do not sum those inventories into a total completion number. Source/text review, presence of a summary, preview coverage and runtime verification are separate. Prior source-review metadata is carried through without being promoted to the current pass.
- The available 2024 Handbook Markdown lists the remaining Paladin and Beast Master subclasses in the class index but does not contain their feature text. Keep the existing 2024 rows separate and use accessible exact printed pages/publisher material before marking them reviewed. Continue other source-supported printings independently.

## Seventh batch: six 2014 Cleric domains

- Sources: 2014 *Player's Handbook*, printed pp. 59–63; original wording based on the owner's Drive Markdown and [publisher errata](https://media.wizards.com/2020/dnd/downloads/PH-Errata.pdf). Knowledge, Light, Nature, Tempest, Trickery and War now list every spell tier and fuller level features. The Light and Nature bonus cantrip exceptions and War's nonmagical **attacks** wording follow the errata. These were display-only edits, not grant tables, reaction controls, or general resistance behavior.
- Prior batch: GitHub Checks [47053649485](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47053649485) and Netlify preview passed at `a36307435051514738ddba0df901fcf6637fa6e5`.
- First text review reaches 33 of 88 built-in subclass printings. All seven built-in original Cleric domains are now covered. Continue other 2014 Player's Handbook printings and resolve 2024 exact-source gaps independently.

## Eighth batch: 2014 Totem Warrior, Valor, Moon, Battle Master, and Eldritch Knight

- Sources: 2014 *Player's Handbook*, printed pp. 50 (Totem Warrior), 55 (College of Valor), 69 (Circle of the Moon), 73–74 (Battle Master), and 74–75 (Eldritch Knight), with [official errata](https://media.wizards.com/2020/dnd/downloads/PH-Errata.pdf) for Feinting Attack's turn limit and replacing the unrestricted level-3 Knight spell.
- Descriptions now cover independent totem choices and exceptions, the timing of Combat Inspiration, Circle Forms' limits, all 16 original maneuvers, and the Knight's spell-school exceptions. The reference preserves line breaks for long feature lists. No runtime feature behavior changed.
- Prior batch: GitHub Checks [47057764693](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47057764693) and Netlify preview passed at `b34ec99abcae216b4b8b18911fef33224bd46e47`.
- First text review reaches 38 of 88 built-in subclass printings. Next are the original Monk traditions and Rogue archetypes, then the remaining original Sorcerer, Warlock, and Wizard subclasses.

## Ninth batch: 2014 Shadow, Four Elements, Assassin, and Arcane Trickster

- Sources: 2014 *Player's Handbook*, printed pp. 80–81 (Monk) and 97–98 (Rogue), checked against the owner's Drive Markdown and [official errata](https://media.wizards.com/2020/dnd/downloads/PH-Errata.pdf).
- The 2014 Four Elements text now lists the disciplines with costs, prerequisites, and spell/ki limits. It uses the errata's action for Water Whip and level 17 for Eternal Mountain Defense. Shadow's teleport boundaries, Assassin's feature conditions, and Arcane Trickster's spell restrictions and Spell Thief save use their 2014 rules. These edits explain rules without automating or changing character features.
- Prior batch: GitHub Checks [47061699127](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47061699127) and Netlify preview passed at `a528c5dd9ff940f4bd93f967dc00fd57649c0c2c`.
- First text review reaches 42 of 88 built-in subclass printings. The ten original printings still to review are Wild Magic, Archfey, Great Old One, and seven Wizard schools other than Evocation.

## Tenth batch: final ten original subclass printings

- Sources: 2014 *Player's Handbook* pp. 103–104 (Wild Magic), 108–110 (Archfey and Great Old One), and 115–119 (the seven Wizard schools other than Evocation), checked against the owner's Markdown, [official errata](https://media.wizards.com/2020/dnd/downloads/PH-Errata.pdf), and the [2014 Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium).
- Preserved the original surge trigger and Tides of Chaos reset, full five-tier spell choices for both Warlock patrons (not automatic grants), one-way Awakened Mind, and the original wizard schools' conditions and choice lists. Sage Advice clarifies Arcane Ward damage order and ritual recharge, what Minor Conjuration can copy, one object per spell for Illusory Reality, and the need to prepare Polymorph for Shapechanger. The original published surge outcome table remains an external reference. No grants, feature identifiers, or runtime behavior changed.
- Prior batch: [Checks 47066123289](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47066123289) and the matching Netlify preview passed at `851235c0db43e84a43a4872ba7789ecb30a97eca`.
- The first text pass now covers all 40 original built-in subclass printings, 12 revised SRD subclass printings (52 of 88 built-in subclass printings total), and all 24 built-in base class edition rows. The 36 other revised printings and the separately counted supplemental catalog are not complete. Ten character-reference browser cases cover the text in this batch; this is not runtime certification.

## Eleventh batch: both Artificer printings and the revised Cartographer

- Legacy source: *Tasha’s Cauldron of Everything*, printed pp. 9–14 for the class, pp. 20–23 for legacy infusions, with the [official errata](https://www.dndbeyond.com/sources/dnd/sae/tashas-cauldron-of-everything). Revised source: *Eberron: Forge of the Artificer*, supplied D&D Beyond source export PDF pp. 10–19 for the class and pp. 26–28 for Cartographer. The class makes clear what changes by edition: replacing cantrips, prepared spells, spellcasting tools, the two approaches to making magic items, and when the items stop working. The spell and infusion/plan catalogs remain separate from this class text review.
- Cartographer now shows all seven feature descriptions, the full list of always-prepared spell tiers, and the costs, ranges and conditions of its maps and teleportation. Unerring Path follows the supplied feature text: the Artificer must hold one of their maps to cast Find the Path. The [publisher’s preview article](https://www.dndbeyond.com/posts/2113-preview-the-new-cartographer-artificer-subclass) describes this differently, so do not use it in place of the rule text. Exact-source wording and behavior are separate; this batch does not change spells granted, teleportation, character data or any runtime authority.
- Prior batch: [Checks 47070800630](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47070800630) and the matching Netlify preview passed at `3612ab986c033be1032e18635704d3e3e56e89b2`.
- The tracker retains prior source-review metadata and starts the current supplemental text pass at 2 of 10 base-class rows and 1 of 233 subclass rows. The built-in counts do not change. Continue exact Tasha’s and Eberron specialist printings and separate catalog sources; do not substitute an adapted or playtest version for a published one.

## Twelfth batch: both Alchemist and both Artillerist printings

- Sources: *Tasha’s Cauldron of Everything*, printed pp. 14–15 (Alchemist) and 17–18 (Artillerist); *Eberron: Forge of the Artificer*, supplied source PDF pp. 20–21 (Alchemist) and 23–25 (Artillerist). Spell lists were already in the matching edition records and remain unchanged.
- The Alchemist reference distinguishes the original action and incapacitated-recipient rule, legacy Alter Self result and elixir temporary HP from the revised bonus action, scaling elixirs, and chemical capstone. The Artillerist reference distinguishes the original action and force dice for detonation from the revised damage-triggered reaction, Protector increase, and broader firearm focus. Rules text only; no new elixir, weapon or turret automation is implied.
- Prior batch: [Checks 47075816496](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47075816496) and matching Netlify preview passed at `8c524ac699205c4deb53a0b654824ee7e34947b8`.
- Supplemental first text pass: two base classes and five subclass printings. Next: compare Armorer and Battle Smith across the same two printings, preserving edition-specific interactions and existing companion behavior.

## Thirteenth batch: both Armorer and both Battle Smith printings

- Sources: *Tasha’s Cauldron of Everything*, printed pp. 15–17 (Armorer) and 18–20 (Battle Smith), with the [official Perfected Armor erratum](https://www.dndbeyond.com/sources/dnd/sae/tashas-cauldron-of-everything); *Eberron: Forge of the Artificer*, supplied source PDF pp. 21–23 (Armorer) and 25–26 (Battle Smith).
- Armorer now separates the old infusion limits and Guardian’s proficiency-based uses from the revised armor plan, three model upgrades, and revised reaction and flight uses. Battle Smith now separates when the Defender acts, how it revives, the legacy Mending rule and +2 AC upgrade, and the revised option to trade an attack for Rend. Existing item effects, companion implementation, spell lists and grants were not changed.
- Prior batch: [Checks 47080689296](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47080689296) and matching Netlify preview passed at `98458c819860c2b9fe34c4d07f82da6fbf9ed2e1`.
- First source/text pass now covers both Artificer base classes and all nine subclass printings in these two books. The additional Ravenloft Artificer subclass and other supplemental classes/subclasses remain separate. Source and display review does not certify companion or armor runtime code.

## Fourteenth batch: Warcraft Death Knight, Demon Hunter, Hunter and Shaman

- Source: supplied *D&D: World of Warcraft*, class chapters **Death Knight**, **Demon Hunter**, **Hunter**, and **Shaman**. The adapted 2024 class feature lists identify this compilation; it is not the distinct *World of Warcraft 5e* v3.5 fan conversion. Inherited rules were checked in the supplied compilation against the corresponding base class logic, and differences are explicit.
- Filled exact class progression descriptions. Death Knight uses Death Coil and Runic Smite in place of the corresponding Paladin features and adds an Undead steed choice. Demon Hunter uses an Arcane Focus, can choose Void Warrior, and trades Feral Senses for truesight. Hunter’s Beast Master path replaces Roving with Pet Specialization; Shaman’s Totems replace Primal Knowledge rather than adding to it.
- The Hunter feature inventory continues to carry both Roving and Pet Specialization rows for display and identity. This text change does not certify that every conditional Hunter benefit or spell is automated. Source-stated alternatives and runtime must be verified separately. IDs, spells granted, and feature behavior are unchanged.
- Prior Artificer batch: [Checks 47085726696](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47085726696) and matching Netlify preview passed at `a5bf26522bf92f5746b2da885f3bea18869b4b70`.
- Supplemental first text pass: six of ten class rows and nine of 233 subclass rows; the built-in counts are unchanged. Next Warcraft classes: Evoker, Mage, Priest and Warrior.

## Fifteenth batch: Warcraft Evoker, Mage, Priest and Warrior

- Source: supplied *D&D: World of Warcraft*, class chapters **Evoker**, **Mage**, **Priest**, and **Warrior**. The base class and setting overview are distinct from subclass texts and from the alternate *World of Warcraft 5e* v3.5 conversion.
- Evoker now explains all ten Metamagic options, cost and selection thresholds, the Hero Class convention, and its replacement for Draconic Spells. Mage reflects the source chapter’s Long Rest cantrip swap, spellbook transcription, and slot-free casting and notes the separate Kirin Tor Renown rule. Priest explains its Channel Divinity and Blessed Strikes choices. Warrior preserves all repeated-use thresholds at every occurrence of Action Surge and Indomitable.
- Prior Warcraft batch: [Checks 47090397730](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47090397730) and matching Netlify preview passed at `91cd844b0c26298a237474b988a4ff9a43fc4bd4`.
- First text review now covers all ten raw supplemental base-class rows (two Artificers and eight Warcraft classes); nine of 233 raw supplemental subclass rows are reviewed. All 24 built-in base classes and 52 of 88 built-in subclass printings remain reviewed for text. The batch does not add an automatic Renown grant, change spell grants, certify runtime behavior, or complete the Warcraft subclass rows.
- Next: source-checked supplemental subclasses, starting with exact *Xanathar’s Guide to Everything* and *Tasha’s Cauldron of Everything* printings while pursuing the missing revised Handbook source.

## Sixteenth batch: original Xanathar’s Barbarian and Bard subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 9–11 (Ancestral Guardian, Storm Herald, Zealot) and pp. 14–16 (Glamour, Swords, Whispers). The early Ancestral Guardian progression table says d8; feature prose and the [publisher’s errata](https://www.dndbeyond.com/sources/dnd/sae/xanathars-guide-to-everything) specify 2d6, 3d6, and 4d6. The app text follows the correction.
- Storm Herald’s three environment names recur at levels 3, 6, and 14. Each original row retains its level and name and describes the distinct effect at that level, including ranges, damage scaling, saves, reactions, and passive benefits. Bard entries distinguish each flourish, Glamour’s attack and saving throw effects, and the scope of a stolen identity. These descriptions do not change automated effects, source selection, or feature IDs.
- Prior base-class tranche: [Checks 47095786528](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47095786528) and matching Netlify preview passed at `f6241b71d9a30ea86177d64dd6f30a5581b2656d`.
- Supplemental first text review now covers 15 of 233 raw subclass rows and all 10 supplemental base classes. Built-in counts are unchanged. Next: Xanathar’s Cleric, Druid and Fighter entries, retaining exact source attribution and the publisher’s Arcane Shot correction.

## Seventeenth batch: original Xanathar’s Cleric and Druid subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 18–20 (Forge and Grave Domains) and pp. 22–24 (Circles of Dreams and the Shepherd). Both Cleric overviews list all five tiers of their always-prepared domain spells. This description edit does not change automatic spell grants.
- Forge explains the metal, value, time, and placement limits of Artisan’s Blessing. Grave gives the full trigger and expiration of its curse and the limits of detecting undead. Dreams distinguishes its short-rest casting from long-rest recovery. Shepherd lists all Spirit Totem choices and preserves the original Conjure Animals rules for Faithful Summons instead of using the revised spell.
- Prior batch: [Checks 47100061223](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47100061223) and matching Netlify preview passed at `87cb8ff493c608345bf04d2281415ce93276292b`.
- Supplemental first text review now covers 19 of 233 raw subclass rows and all ten supplemental base classes. Built-in counts are unchanged. Next: original Xanathar’s Arcane Archer, Cavalier, and Samurai, including the publisher’s Arcane Shot correction.

## Eighteenth batch: original Xanathar’s Fighter subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 28–31 (Arcane Archer, Cavalier, Samurai), with the [official Arcane Shot erratum](https://www.dndbeyond.com/sources/dnd/sae/xanathars-guide-to-everything). Arcane Shot works with a nonmagical arrow fired from a shortbow or longbow; Curving Shot retains its magic-arrow requirement. The eight Arcane Shot options are described under their existing rules entry, with scaling, targeting, saves, and restrictions. Additional Arcane Shot Option entries distinguish levels 7, 10, 15, and 18 without changing saved names.
- Cavalier distinguishes the mark from the limited special attack, and the Vigilant Defender reaction from the normal reaction. Samurai shows all three Fighting Spirit thresholds and the conditions under which Strength before Death grants an extra turn. These descriptions do not change runtime effects.
- Prior batch: [Checks 47105010784](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47105010784) and matching Netlify preview passed at `91d525a56af67acb882af030dc8a5c3990c47be4`.
- Supplemental first text pass: 22 of 233 raw subclass rows and all 10 base classes. Built-in coverage is unchanged. Next: original Xanathar’s Monk and Paladin subclass printings; keep the distinct 2024 Handbook printing requirements open.

## Nineteenth batch: original Xanathar’s Monk and Paladin subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 33–35 (Drunken Master, Kensei, Sun Soul) and pp. 37–39 (Conquest and Redemption). This reviews the Xanathar’s printings only, not the Sword Coast Sun Soul or the revised Handbook subclasses.
- The Monk previews now distinguish Flurry target restrictions, Kensei weapon eligibility and progression, and the two ways Sun Soul spends ki on area damage. Both Paladin oaths show all five always-prepared spell tiers, Channel Divinity options, and aura ranges and conditions. Existing tier data and runtime grants are unchanged.
- Prior batch: [Checks 47109809427](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47109809427) and matching Netlify preview passed at `5a61e993b4c0e7ec6014f08d1cf3543ec73b1162`.
- Supplemental first text pass: 27 of 233 subclass rows and all ten base classes. Built-in coverage is unchanged. Continue with the original Xanathar’s Ranger and Rogue entries.

## Twentieth batch: original Xanathar’s Ranger and Rogue subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 41–43 (Gloom Stalker, Horizon Walker, Monster Slayer) and pp. 45–48 (Inquisitive, Mastermind, Scout, Swashbuckler). The three original Ranger spell lists are displayed without altering any spell grant records or using revised Gloom Stalker rules.
- The Ranger previews describe the original first-turn Dread Ambusher attack, Distant Strike’s third-target requirement, and the timing of Slayer’s Counter. Rogue previews give the precise limits on their alternate Sneak Attacks, expanded Help, and Panache. This does not change the underlying automation or the separate Sword Coast printings.
- Prior batch: [Checks 47114888524](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47114888524) and matching Netlify preview passed at `fc7a89a24f8477a25ac11ca85adc72e63c623604`.
- Supplemental first text pass: 34 of 233 subclass rows, including 25 of 31 original Xanathar’s printings, and all ten supplemental base classes. Continue with the remaining Xanathar’s Sorcerer, Warlock, and Wizard entries.

## Twenty-first batch: final original Xanathar’s caster subclasses

- Source: *Xanathar’s Guide to Everything*, printed pp. 50–52 (Divine Soul, Shadow Magic, Storm Sorcery), pp. 54–56 (The Celestial and The Hexblade), and pp. 59–60 (War Magic). These are original printings, not the revised Celestial Patron or the Sword Coast Storm Sorcery entry.
- Divine Soul now lists all affinities and the Cleric spell replacement restriction. Shadow Magic explains its hound’s commands, duration and save penalty. The two Warlock spell lists distinguish additional spell options from automatic grants. War Magic distinguishes restoring or gaining a surge from spending one.
- Prior batch: [Checks 47120500053](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47120500053) and matching Netlify preview passed at `41265b9b9b19f4227a200a1ded3fccc6050dca6d`.
- First text review now covers all 31 original Xanathar’s subclass printings and 40 of 233 supplemental subclasses overall. Built-in reviews remain at 52 of 88. Next: exact Tasha’s printings beyond Artificer; continue following up on the revised Handbook editions separately. This is not runtime certification.

## Revised Beast Master feature-text pass (source cross-check outstanding)

- User-supplied screenshots of a community transcription cover Primal Companion, Exceptional Training, Bestial Fury, and Share Spells. The [publisher’s revised Ranger comparison](https://www.dndbeyond.com/posts/1759-2024-ranger-vs-2014-ranger-whats-new) independently supports Wisdom scaling, the companion’s additional Bonus Action, and the once-per-turn benefit from Hunter’s Mark. The Warcraft Pet Specialization sidebar is separate and was not used for the Handbook entry.
- The preview distinguishes the two command routes, independent movement and reactions, revival and replacement, and the specific Beast’s Strike command that Bestial Fury doubles. It also specifies the marked-target Force damage and the self-targeting spell that can be shared within 30 feet. The description does not change stat blocks, grants, or runtime. The exact-printing tracker remains open pending the published Handbook pages.

## Twenty-second batch: original Tasha’s Barbarian and Bard subclasses

- Source: *Tasha’s Cauldron of Everything*, printed pp. 24–25 (Path of the Beast), 25–26 (Path of Wild Magic), 28–29 (College of Creation), and 29–30 (College of Eloquence). The distinct *Mythic Odysseys of Theros* Eloquence printing was not reviewed in this batch.
- All three Form of the Beast weapons and eight Wild Surge results are now described, including the timing of repeated surges and the per-recipient restriction on recovering spell slots. Creation separates the bonus-action command from animation and lists the animated item’s key combat values, with the complete Dancing Item stat block still a source lookup. Eloquence distinguishes retaining a spent die on a failure from passing a free die to someone else after a success.
- Prior revised Beast Master text: [Checks 47128043235](https://github.com/Zombielord0/DungeonMasterForge/actions/runs/47128043235) and matching Netlify preview passed at `3527e591434252b12c23ec98b705f8c31b0f750d`. The separate exact-source requirement remains unchanged.
- First text review: 44 of 233 raw supplemental subclass rows, including 8 of 31 Tasha’s entries. IDs, levels, grants and runtime are unchanged. Next: Order, Peace and Twilight, then Tasha’s Druid circles.

## Twenty-third batch: licensed digital 2024 Paladin and Beast Master review

- Exact 2024 Player’s Handbook sources: Roll20’s licensed digital edition for [Oath of Glory](https://roll20.net/compendium/dnd5e/Subclasses:Oath%20of%20Glory?expansion=32231), [Oath of the Ancients](https://roll20.net/compendium/dnd5e/Subclasses:Oath%20of%20the%20Ancients?expansion=32231), [Oath of Vengeance](https://roll20.net/compendium/dnd5e/Subclasses:Oath%20of%20Vengeance?expansion=32231), and [Beast Master](https://roll20.net/compendium/dnd5e/Subclasses:Beast%20Master?expansion=32231). Wizards’ published Paladin and Ranger comparisons corroborate the revised features; no playtest rules or Warcraft sidebars enter these four rows. This supersedes the earlier exact-source blocker.
- All three oaths list their five spell tiers. Glory explains when allies pick up and lose its movement boost. Ancients clarifies the repeated Strength save and that Elder Champion can accelerate any qualifying spell. Vengeance disambiguates transferring the vow, ending the speed reduction, and which enemies are checked for fear. Existing spell grants already match the three source tables and remain unchanged. Beast Master’s existing four descriptions were cross-checked against the digital edition; no stat block or companion runtime changes.
- The coverage tracker records 56 of 88 built-in subclass rows reviewed for text, including 16 of 48 revised. This is not runtime certification. Continue the remaining revised printings using exact licensed online editions where available, and continue the supported supplemental catalog separately.

## Twenty-fourth batch: remaining 2024 Barbarian paths

- Exact sources in the licensed 2024 Handbook: [Wild Heart](https://roll20.net/compendium/dnd5e/Subclasses:Path%20of%20the%20Wild%20Heart?expansion=32231), [World Tree](https://roll20.net/compendium/dnd5e/Subclasses:Path%20of%20the%20World%20Tree?expansion=32231), and [Zealot](https://roll20.net/compendium/dnd5e/Subclasses:Path%20of%20the%20Zealot?expansion=32231). Wild Heart is not the 2014 Totem Warrior, and revised Zealot is not the Xanathar’s printing.
- Wild Heart states when to switch each animal gift. World Tree distinguishes the temporary-hit-point recipient and expiration, the reaction’s save and landing space, reach on your own turn, and the six passengers’ landing spaces. Zealot lists its regeneration dice by level, failed save reroll, recharge, and the divine form’s flight, hover, and rescue reaction.
- Scope is rules text, not effects. The existing Rage of the Gods sheet toggle still sets a fixed 60-foot flight speed in the runtime effect instead of matching the character’s Speed. Its reminder also differs from the revised rescue rule. Track these separately; no runtime certification or change in this text batch.
- All four 2024 Barbarian paths have a first rules-text review. Coverage is 59 of 88 built-in subclass rows, including 19 of 48 revised. Supplemental totals are unchanged. Next: revised Bard colleges or the original Tasha’s domains.

## Twenty-fifth batch: remaining 2024 Bard colleges

- Source: licensed 2024 Handbook entries for [Dance](https://roll20.net/compendium/dnd5e/Subclasses:College%20of%20Dance?expansion=32231), [Glamour](https://roll20.net/compendium/dnd5e/Subclasses:College%20of%20Glamour?expansion=32231), and [Valor](https://roll20.net/compendium/dnd5e/Subclasses:College%20of%20Valor?expansion=32231). The original Valor printing and Xanathar’s Glamour are distinct and unchanged.
- Dance now distinguishes the Bard’s and ally’s reactions, Initiative eligibility, and the shared Dexterity save. Glamour lists the Charisma target cap, slot-free Command with Concentration and recharge, and the first-hit save that can turn a hit into a miss. Valor explains its focus, the recipient’s defensive reaction and damage option, and the single-cantrip replacement on its turn.
- Text and preview coverage only. The existing Unbreakable Majesty sheet toggle still displays a legacy-style retargeting reminder, rather than a save after the first hit on a turn. Record this as a separate runtime discrepancy. No changes to spells granted, feature identifiers, or automated behavior.
- All four 2024 Bard colleges have a first text review. Coverage is 62 of 88 built-in subclass rows, including 22 of 48 revised. Supplemental counts are unchanged. Continue revised Cleric domains and supported Tasha’s printings.

## Twenty-sixth batch: original Tasha’s Cleric domains

- Source: *Tasha’s Cauldron of Everything*, printed pp. 31–32 (Order), 32–33 (Peace), and 34–35 (Twilight). All five always-prepared spell tiers appear in each overview. The *Guildmasters’ Guide to Ravnica* Order printing remains separate and was not edited.
- Order now says which ally gets to react and when the curse ends. Peace distinguishes a recipient’s once-per-turn bonus, the damage-transfer teleport and the range increase. Twilight explains who can share the 300-foot darkvision, how sanctuary benefits trigger, and when flight and half cover apply. Existing spell grants, feature identities, automated effects, and optional feature replacements are unchanged.
- The first text pass covers 47 of 233 raw supplemental subclasses, including 11 of 31 from Tasha’s. Core coverage is unchanged. Next supplemental batch: Spores, Stars and Wildfire.

## Twenty-seventh batch: original Tasha’s Druid circles

- Source: *Tasha’s Cauldron of Everything*, printed pp. 36–38 (Spores), 38–39 (Stars), and 39–40 (Wildfire). Original Ravnica Spores and revised 2024 Stars remain separate. The Star Map appearance table, Zombie stat block, and complete Wildfire Spirit stat block remain source lookups.
- Spores now distinguishes Halo scaling, Symbiotic Entity’s duration, and the rule that a persistent cube replaces the Halo reaction. Stars gives each constellation’s trigger, Cosmic Omen’s timing, and the level-10 flight and swap. Wildfire gives all five spell tiers, distinguishes the spirit’s arrival damage from its teleport, and lists the limits of the level 6–14 features.
- First text pass: 50 of 233 raw supplemental subclasses, including 14 of 31 Tasha’s printings. These summaries do not change spell grants, companion stat block records, or runtime automation.

## Twenty-eighth batch: remaining 2024 Cleric domains

- Source: the licensed 2024 Handbook entries for [Light](https://roll20.net/compendium/dnd5e/Subclasses:Light%20Domain?expansion=32231), [Trickery](https://roll20.net/compendium/dnd5e/Subclasses:Trickery%20Domain?expansion=32231), and [War](https://roll20.net/compendium/dnd5e/Subclasses:War%20Domain?expansion=32231). Each feature preview includes all four spell tiers. The 2014 printings remain distinct.
- Light uses the attacker’s range for Warding Flare and the attack target for its temporary hit points. Trickery explains the illusion’s placement, spell origin, movement, and healing. War distinguishes the reaction for another creature’s Guided Strike and the duration and ending conditions when Channel Divinity replaces a spell slot.
- Text only: War Priest’s current sheet reminder names a weapon attack but does not mention Unarmed Strike, and the Invoke Duplicity reminder does not spell out the level-3 positioning condition. These are separate runtime UI corrections. Existing grants match the source tables and remain unchanged.
- All four 2024 Cleric domains have a first text review. This unpublished stack has completed first text review for 65 of 88 built-in subclasses (25 of 48 revised) and 50 of 233 raw supplemental rows. Continue revised Druid or original Tasha’s Fighter subclasses without releasing this stack until the preview branch is ready.

## Twenty-ninth batch: remaining 2024 Druid circles

- Source: licensed 2024 Player’s Handbook entries for [Moon](https://roll20.net/compendium/dnd5e/Subclasses:Circle%20of%20the%20Moon?expansion=32231), [Sea](https://roll20.net/compendium/dnd5e/Subclasses:Circle%20of%20the%20Sea?expansion=32231), and [Stars](https://roll20.net/compendium/dnd5e/Subclasses:Circle%20of%20the%20Stars?expansion=32231). The 2014 Moon and original Tasha’s Stars entries are separate and untouched.
- Moon clarifies the form AC comparison, slot level for restoring Moonlight Step, and the two ranges for its passenger. Sea explains that the first pulse can occur upon activation, the push is size-limited, and an ally uses your DC. Stars distinguishes holding the focus from replacing it and retains the revised Wisdom-based slot-free casts and reactions.
- Text scope only: Moon and Sea already have the correct spell grant tables. Stars has no hardwired always-prepared grant in the table; its printed grants require holding the map. This change neither adds a permanent grant nor automates item-held or form checks.
- All four revised Druid circles have a first text review. Candidate totals: 68 of 88 built-in subclass rows (28 of 48 revised); 50 of 233 raw supplemental rows remain reviewed. This is not runtime certification.

## Thirtieth batch: remaining 2024 Fighter subclasses

- Source: licensed 2024 Player’s Handbook entries for [Eldritch Knight](https://roll20.net/compendium/dnd5e/Subclasses:Eldritch%20Knight?expansion=32231) and [Psi Warrior](https://roll20.net/compendium/dnd5e/Subclasses:Psi%20Warrior?expansion=32231). The 2014 Eldritch Knight and original Tasha’s Psi Warrior remain distinct.
- Eldritch Knight lists every level’s preparation and slot progression, clarifies independent changes on level-up, and distinguishes replacing attacks from taking a Bonus Action. Psi Warrior states which die pool pays for powers and when costs, triggers and recharge apply. Nothing changes the actual sheet or its resources.
- Existing sheet reminders for War Magic and Improved War Magic still give the shared legacy Bonus Action timing. Track this discrepancy separately rather than certifying runtime from a text review.
- Three revised Fighter subclasses now have a first text review; Battle Master remains open. Unpublished candidate: 70 of 88 built-in subclass rows (30 of 48 revised), 50 of 233 raw supplemental rows.

## Thirty-first batch: remaining 2024 Monk subclasses

- Source: licensed 2024 Player’s Handbook entries for [Mercy](https://roll20.net/compendium/dnd5e/Subclasses:Warrior%20of%20Mercy?expansion=32231), [Shadow](https://roll20.net/compendium/dnd5e/Subclasses:Warrior%20of%20Shadow?expansion=32231), and [Elements](https://roll20.net/compendium/dnd5e/Subclasses:Warrior%20of%20the%20Elements?expansion=32231). This does not change Tasha’s Mercy or the original 2014 Shadow and Four Elements printings.
- Mercy distinguishes the cost of Flurry from the additional cost of healing and lists all revivification conditions. Shadow separates its movable Darkness from normal Darkvision and lists the light, destination and ending rules. Elements covers the turn-start trigger, forced movement, burst radius and per-creature damage limit.
- Text only. The shared Elemental Attunement sheet metadata still says Bonus Action rather than start of turn. Cloak of Shadows’ current reminder and the Mercy Flurry reminder are abbreviated and do not model all of their revised effects. Treat these as separate runtime gaps.
- All four revised Monk subclasses now have a first text review. Unpublished totals: 73 of 88 built-in subclass rows (33 of 48 revised) and 50 of 233 supplemental rows.

## Thirty-second batch: remaining 2024 Ranger subclasses

- Source: licensed 2024 Player’s Handbook entries for [Fey Wanderer](https://roll20.net/compendium/dnd5e/Subclasses:Fey%20Wanderer?expansion=32231) and [Gloom Stalker](https://roll20.net/compendium/dnd5e/Subclasses:Gloom%20Stalker?expansion=32231). Original Tasha’s Fey Wanderer and original Xanathar’s Gloom Stalker remain distinct and unmodified.
- Fey Wanderer covers per-target weapon hits, all five spell tiers, the two visible targets for Beguiling Twist, and separate component, slot and Concentration rules for Summon Fey. Gloom Stalker covers opening speed, Dreadful Strike uses, both Stalker’s Flurry options, and Shadowy Dodge’s actual destination rule.
- Existing revised spell grants already match the printed spell tiers. The revised Gloom Stalker’s sheet still grants Wisdom proficiency unconditionally rather than modeling Iron Mind’s substitution when already proficient; track this separately. No runtime changes in this text pass.
- All four revised Ranger subclasses have a first text review. Candidate coverage is 75/88 built-in subclass rows (35/48 revised), plus 50/233 supplemental rows already reviewed in their own right.

## Thirty-third batch: remaining 2024 Rogue subclasses

- Source: licensed 2024 Player’s Handbook entries for [Arcane Trickster](https://roll20.net/compendium/dnd5e/Subclasses:Arcane%20Trickster?expansion=32231), [Assassin](https://roll20.net/compendium/dnd5e/Subclasses:Assassin?expansion=32231), and [Soulknife](https://roll20.net/compendium/dnd5e/Subclasses:Soulknife?expansion=32231). This leaves the 2014 Arcane Trickster and Assassin and original Tasha’s Soulknife untouched.
- Arcane Trickster lists every prepared-spell and slot tier and clarifies Trip, the same-turn spell save, and the difference between negating a spell and actually stealing it. Assassin preserves the extra opening damage, moving after Steady Aim, recurring Poison saves, and exact Death Strike DC. Soulknife lists every die tier, the recovery schedule, blade mastery and range, plus the cost, timing, and endings of its powers.
- Text pass only. Existing shared Magical Ambush and Versatile Trickster action reminders still reflect the legacy printing, and the one-use Spell Thief reminder does not distinguish a successful theft. Do not treat the descriptions as a fix for the sheet automation.
- All four 2024 Rogue subclasses have a first text review. Combined Ranger/Rogue candidate coverage: 78 of 88 built-in subclasses (38 of 48 revised) and 50 of 233 raw supplemental rows.

## Thirty-fourth batch: 2024 Battle Master

- Source: licensed 2024 Player’s Handbook [Battle Master](https://roll20.net/compendium/dnd5e/Subclasses:Battle%20Master?expansion=32231). The existing 2014 Battle Master review remains distinct.
- The character reference now describes all 20 printed maneuvers and every die count and size. Level 18 explains the official Ultimate Combat Superiority name without renaming the saved internal label. The text distinguishes the revised Evasive Footwork, Lunging Attack, Rally, and Relentless from older behavior.
- This does not change the sheet’s shared maneuver chooser. Its Evasive Footwork reminder still describes the legacy trigger and the selectable Grappling Strike is not one of the 20 printed revised options. Note these separately from text and preserve existing choices.
- This completes the first text review of all four revised Fighters. Candidate coverage: 79/88 built-in subclasses (39/48 revised) and 50/233 raw supplemental.

## Thirty-fifth batch: remaining 2024 Sorcerer subclasses

- Source: licensed 2024 Player’s Handbook [Aberrant Sorcery](https://roll20.net/compendium/dnd5e/Subclasses:Aberrant%20Sorcery?expansion=32231), [Clockwork Sorcery](https://roll20.net/compendium/dnd5e/Subclasses:Clockwork%20Sorcery?expansion=32231), and [Wild Magic Sorcery](https://roll20.net/compendium/dnd5e/Subclasses:Wild%20Magic%20Sorcery?expansion=32231). Keep the legacy Wild Magic and Tasha’s Aberrant Mind and Clockwork Soul separate.
- Includes all printed always-prepared spells, all shape and ward options, and all 25 Wild Magic outcome bands and their subrolls. The revised Tides of Chaos forces a surge without DM discretion, and Tamed Surge cannot choose the last band. Canonical printed spell names are expanded in the prose; existing spell grants use the catalog’s equivalent Black Tentacles and Telepathic Bond names and are unchanged.
- Text only. The surge table is a tabletop reference, not an automated roller or effect tracker. The existing sheet action metadata and choice behavior are unchanged.
- All four revised Sorcerer subclasses now have a first text review. Combined Battle Master/Sorcerer candidate totals: 82/88 core subclass printings (42/48 revised), 50/233 supplemental.

## Thirty-sixth batch: remaining 2024 Warlock patrons

- Source: licensed 2024 Player’s Handbook [Archfey](https://roll20.net/compendium/dnd5e/Subclasses:Archfey%20Patron?expansion=32231), [Celestial](https://roll20.net/compendium/dnd5e/Subclasses:Celestial%20Patron?expansion=32231), and [Great Old One](https://roll20.net/compendium/dnd5e/Subclasses:Great%20Old%20One%20Patron?expansion=32231). This does not overwrite legacy or Xanathar’s printings.
- Lists every spell tier and describes all four Steps of the Fey, Celestial Resilience’s separate formulas, Searing Vengeance’s target and radius, the Awakened Mind range and language limits, and precisely when the aberration gains defense and deals bonus damage.
- Existing revised patron spell tables match the printed spell tiers (the catalog name Hideous Laughter is the printed Tasha’s Hideous Laughter). This is a reference text change only; it does not change grants, spell automation, or existing sheet reminders.
- All four revised Warlock subclasses have a first text review. Candidate totals 85/88 core (45/48 revised), 50/233 raw supplemental.

## Thirty-seventh batch: remaining 2024 Wizard subclasses

- Source: licensed 2024 Player’s Handbook [Abjurer](https://roll20.net/compendium/dnd5e/Subclasses:Abjurer?expansion=32231), [Diviner](https://roll20.net/compendium/dnd5e/Subclasses:Diviner?expansion=32231), and [Illusionist](https://roll20.net/compendium/dnd5e/Subclasses:Illusionist?expansion=32231). Earlier Wizard schools stay distinct.
- Expanded each Savant spellbook choice, ward timing and Resistance ordering, Portent’s timing and dice retention, and Illusory Self and Reality limits. The revised Third Eye has three choices, not the earlier Ethereal Sight choice.
- Text only: existing spell grant tables and runtime are unchanged. Check the Abjurer’s and Illusionist’s always-prepared spells and the Wizard chooser in a separate mechanics review; the reference describes their printed behavior without claiming that it is automated.
- This completes the first text review of all 88 built-in subclass printings, including 48 revised printings, alongside all 24 standard base class entries. At this candidate, only 50/233 additional raw supplemental subclass rows have a first text review.

## Thirty-eighth batch: Tasha’s Fighter subclasses

- Reviewed the original Psi Warrior and Rune Knight against Tasha’s Cauldron of Everything, printed pp. 42–46. This is distinct from the revised 2024 Psi Warrior’s recovery, scaling and other feature rules.
- Psi Warrior now describes its original bonus-action recovery, dice progression, distances and costs, differences between the short- and long-rest features, and Telekinesis’s turn rules. Rune Knight retains its complete six-rune rules and now explicitly displays rune totals at every milestone and the one-rune-per-object limit.
- Added source-specific compendium preview coverage. No runtime, printed IDs or order, choice data, spell grants or other printings are changed. This text review adds two Tasha’s rows (16/30); candidate supplemental first pass is 52/233.

## Thirty-ninth batch: Tasha’s Monk subclasses

- Reviewed original Way of Mercy and Way of the Astral Self against Tasha’s Cauldron of Everything, printed pp. 49–51. Original ki costs, free riders and disease removal stay distinct from revised 2024 Mercy.
- Mercy covers the masks, separate Flurry and feature costs, disease/condition choices, and the resurrection limits. Astral Self covers all four forms, activation and ending conditions, range, reactions, damage reduction and the three-attack rule.
- No IDs, feature order, runtime or revised entries changed. Exact source/edition Forge compendium checks added. Supplemental candidate coverage 54/233 raw subclasses, including 18/30 Tasha’s.

## Fortieth batch: Tasha’s Paladin subclasses

- Reviewed original Oath of Glory and Oath of the Watchers against Tasha’s Cauldron of Everything, printed pp. 53–55. Verified their listed spell tiers without changing grants or other printings.
- Expanded the tenets, original Glory aura and Living Legend, and the Watchers’ turned-behavior, mental saves, initiative and banishment rules. Preserve the distinct revised Glory entry.
- Source-specific Forge compendium coverage confirms exact 2014 identities. Supplemental candidate coverage 56/233 raw subclasses including 20/30 Tasha’s.

## Forty-first batch: Tasha’s Ranger subclasses

- Reviewed original Fey Wanderer and Swarmkeeper against Tasha’s Cauldron of Everything, printed pp. 58–60. Original Fey Wanderer learns Dispel Magic at Ranger 9 and Summon Fey separately at 11; the revised printing is unchanged.
- The reference describes both full spell lists, Fey Wanderer’s original gifts and conditional teleports, and every swarm option and its cost, range and recovery. No grant, class identity, runtime or other source record changed.
- Exact 2014 compendium previews tested. Candidate coverage 58/233 raw supplemental subclass printings, including 22/30 Tasha’s.

## Forty-second batch: Tasha’s Rogue subclasses

- Reviewed Phantom and original Soulknife against Tasha’s Cauldron of Everything, printed pp. 62–65. The separate revised Soulknife, its different psionic die recovery, weapon range and action rules remain unchanged.
- Expanded Phantom’s borrowed proficiencies, Wails targeting, all three trinket uses and the spectral form. Soulknife now states the original range and Attack action trigger, language rules, independent costs, and veil and stun endings.
- Original source-specific Forge compendium checks added. No runtime, unrelated data, feature names/order or revised entry changes. Candidate 60/233 raw supplemental subclasses, including 24/30 original Tasha’s.

## Forty-third batch: Tasha’s Sorcerer subclasses

- Reviewed the original Aberrant Mind and Clockwork Soul using Tasha’s Cauldron of Everything, printed pp. 66–69. Source-specific previews show the original level 1 spell pools, eligible schools and level-up substitutions, psionic component exception, forms, ward dice, and both capstone costs and limits. Background options and spellcasting signs are also included.
- Text only. No changes to existing grants, prepared-spell behavior, runtime effects, feature order, IDs or revised Sorcerer printings. Exact 2014 compendium assertions added.
- With the paired Rogue changes the candidate covers 62/233 raw supplemental subclass printings, including 26/30 in Tasha’s. The original Warlock and Wizard entries are next.

## Forty-fourth batch: Tasha’s Warlock subclasses

- Reviewed The Fathomless and The Genie in Tasha’s Cauldron of Everything, printed pp. 72–75. Displayed the full expanded spell choices, including the water-only restriction and all four Genie columns, without marking expanded options as automatically known.
- Rules cover the tentacle’s attack and damage reduction, concentration protection and water teleport, and the vessel’s limited stay, durability, guests, resistance, Wish and Limited Wish distinctions. No grant metadata, choices, runtime or row IDs changed.
- Added exact original 2014 compendium preview assertions. Candidate 64/233 raw supplemental subclass printings, including 28/30 Tasha’s.

## Forty-fifth batch: Tasha’s Wizard subclasses

- Reviewed original Bladesinging and Order of Scribes against Tasha’s Cauldron of Everything, printed pp. 76–78. Bladesinging retains its level 2 starting rules, armor restrictions, one-handed training, and proficiency-based uses; prior and revised Bladesingers retain their own records and mechanics.
- Scribes now shows exact conditions for changing damage, quick rituals and the full mind and scroll rules, plus the long-rest cost of preventing damage. Rules are reference text, not claims about runtime effects or spell automation.
- With the original patron changes, this makes all 30/30 original Tasha’s subclass printings through first text review. Raw supplemental subclass candidate total 66/233, scoped to the current index. Continue with the next supported source.

## Forty-sixth batch: original Sword Coast subclasses

- First text review of Path of the Battlerager, Arcana Domain and Purple Dragon Knight (Banneret), against Sword Coast Adventurer’s Guide, printed pp. 121, 125–126, and 128. The original dwarf restriction includes its DM exception. Graceful leadership and original save/reroll language are retained for Cormyr’s fighter, distinct from the revised printing.
- The Arcana Domain preview now lists every original domain spell tier and the Arcane Banishment CR table. Later optional replacements are not presented as part of the original printing. No grant data, feature levels or runtime behavior changed.
- Candidate coverage: 69/233 raw supplemental subclasses, 3/11 original Sword Coast. Next: Way of the Long Death, Way of the Sun Soul, and Oath of the Crown.

## Forty-seventh batch: original Sword Coast monk and Crown oath rules

- Source: Sword Coast Adventurer’s Guide, printed pp. 130–133. Reviewed Long Death, original Sun Soul and the Oath of the Crown. These source-specific previews retain the instant/no-action ki save, opaque total cover exception, original Sun Bolt die and action limits, Crown tenets, oath spells, and challenge and capstone endings.
- This text pass does not change ki counters, grants, identities, choice metadata, effects, or Xanathar’s Sun Soul. Candidate: 72/233 supplemental subclass entries, including 6/11 Sword Coast. Next: Mastermind, Swashbuckler, Storm Sorcery, The Undying and original Bladesinging.

- The first local preview of original Sun Soul found that Compendium search deduplicated the Sword Coast and Xanathar printings by subclass name. Compendium and menu search now offer distinct allowed book printings and open their exact text and progression; the class chooser, defaults, and saved identities are unchanged. Browser regression confirms both source results appear once and show different matching text.

## Forty-eighth batch: remaining Sword Coast subclasses

- Reviewed Mastermind (pp. 135–136), Swashbuckler (pp. 135–136), Storm Sorcery (p. 137), The Undying (pp. 139–140), and original Bladesinging (pp. 141–142). The reference includes the Undying expanded choices, not automatic grants; retains both outcomes of Panache; and preserves storm flight costs and targeting.
- The supplied Bladesinging transcription includes later rules changes. The publisher’s [first-printing comparison](https://www.dndbeyond.com/posts/1048-wizard-101-bladesinging-from-tashas-cauldron-of) and [Sword Coast errata](https://media.wizards.com/2020/dnd/downloads/SCAG-Errata.pdf) confirm which rules changed. The original reference uses the elven tradition restriction, two Bladesong uses per short or long rest, and no cantrip substitution in Extra Attack. The Tasha’s and 2024 rows are unchanged. Swashbuckler retains the publisher’s printed Rakish Audacity correction.
- Rules text only; no feature levels, IDs, grants or runtime mechanics changed. Candidate: 77/233 raw supplemental class-subclass records of kind subclass, including all 11 Sword Coast printings. Next: Fizban’s Ascendant Dragon and Drakewarden or another available exact source.

## Forty-ninth batch: Fizban’s subclass rules and companion reference

- Source: Fizban’s Treasury of Dragons, printed pp. 13–18. Reviewed Way of the Ascendant Dragon and Drakewarden, adding origin options, both aura modes and saves, the exact breath and wing limits, and the drake’s complete base stat line with summon and advancement rules.
- Explicitly distinguishes the drake’s chosen essence from Drake’s Breath, ground riding at level 7 from flying when ridden at level 15, and base Bite from Infused Strikes. The stat line is readable in the subclass preview; it does not change the separate companion card, grants or encounter automation.
- Candidate 79/233 raw supplemental subclass printings: 2/2 Fizban, 11/11 Sword Coast, 30/30 Tasha’s, 31/31 Xanathar. Next: College of Spirits and the Undead, from Van Richten’s Guide to Ravenloft.

## Fiftieth batch: Van Richten’s original subclass rules

- Source: Van Richten’s Guide to Ravenloft, printed pp. 28–31. College of Spirits now displays a numbered twelve-tale rules reference, the focus and casting requirements, the Spirit Session participant and spell thresholds, and the start-of-rest reset.
- The original Undead patron now shows its complete expanded spell options, Form of Dread limits, Necrotic Husk’s long-rest count, and Spirit Projection’s shared consequences, component distinctions and healing. It does not overwrite The Undying or the revised patron.
- Rules text only, no changes to grant tables, feature levels/IDs, homebrew or effects. Candidate 81/233 supported raw supplemental subclass entries (2/2 from this book and 2/2 Fizban).

## Original Ravnica and Bigby subclass text

- [Guildmasters’ Guide to Ravnica](https://www.dndbeyond.com/sources/dnd/ggtr), 2018 first printing, pp. 25–27. The original Order Domain spell tiers appear in the overview, and the separate later optional Blessed Strikes row is still labeled as a Tasha’s replacement rather than part of Ravnica. Original Symbiotic Entity deals Poison on melee weapon hits; the Halo itself deals Necrotic. The Wild Shape and cube ending conditions are distinct.
- [Bigby Presents: Glory of the Giants](https://www.dndbeyond.com/sources/dnd/gotg), pp. 11–12, Path of the Giant. Replaced all five source-only pointers with original summaries; preserved Rage gating, thrown-weapon range and instantaneous return, unwilling saving throw, and size and reach limits. [Publisher overview](https://www.dndbeyond.com/posts/1533-path-of-the-giant-barbarian-hurl-your-enemies-with).
- Exact source-specific Compendium previews now check the three summaries and the coexistence of the Ravnica and Tasha’s Spores entries. No changed IDs, feature levels, spell grants, source defaults, or combat automation.

- The Giant entry replaces its older secondary build-time fallback; the stable catalog row now supplies the verified text directly.

## Arcana Unleashed: seven revised subclass references

- [Arcana Unleashed, chapter 1](https://www.dndbeyond.com/sources/dnd/au), pp. 8–11 and 13–21, checked against the corresponding published-printing rules. Expanded Arcana Domain, Arcane Archer, Vestige Patron, Conjurer, Enchanter, Necromancer and Transmuter in original wording. The publisher’s [subclass overview](https://www.dndbeyond.com/posts/2209-harness-magical-might-with-these-8-arcana) corroborates the revised source rather than the 2014-era versions or playtest.
- Added exact revised Compendium checks for the seven references, including Arcane Shot scaling, Vestige companion stat line and powers, revised school spells, and restrictions on summons, charms, undead and transmutations. No automated combat, grants, saves or resource handling changed.
- Warrior of the Mystic Arts remains open: the supplied Markdown describes the progression table but does not include its spell-slot and prepared-spell rows. Do not substitute the pre-release playtest for the published table.

## Six revised Ravenloft: The Horrors Within subclass references

- [Ravenloft: The Horrors Within, chapter 1](https://www.dndbeyond.com/sources/dnd/rthw), pp. 17–25, and the [publisher’s subclass overview](https://www.dndbeyond.com/posts/2191-become-the-monster-in-the-shadows-with-7). Reviewed College of Spirits, Grave Domain, Hollow Warden, Phantom, Shadow Sorcery and Undead Patron. Preserved distinct earlier Van Richten, Xanathar and Tasha printings.
- Revised spirits use the new table and can be chosen outright within the Inspiration die’s range. The reference also includes the Grave curse, Favored Enemy transformation, Phantom’s tiered trinket capacity, Shadow’s concentration option, and revived Undead patron effects. These are rules-text improvements, not new counters or active spell grants.
- Reanimator remains open pending the published companion stat block, which is not present in the available Markdown. Do not lift its stat block from the earlier playtest.

## D&D: World of Warcraft subclass text

- [D&D: World of Warcraft, chapter 1](https://www.dndbeyond.com/sources/dnd/wow) and the [published nine-subclass overview](https://www.dndbeyond.com/posts/2254-ready-your-champion-all-9-world-of-warcraft). Nine actual subclass printings reviewed: Oath of the Ebon Blade, Demon Hunter, Oath of the Holy, Discipline Domain, Shadow Domain, Path of the Elements, Warrior of Mystic Brews, Swashbuckler and Path of the Spiritual Guardian. Earlier playtest or announcement counts are not the published roster.
- The six existing WoW class aliases reuse the same corresponding published subclass text. They count as separate raw catalog rows, not separate source printings. Existing stable IDs, feature names, levels, spell tracks, mechanics aliases and selection remain unchanged. Description changes include all four spell columns for Ebon Blade and Demon Hunter, options, costs, recovery and damage gates.
- The separate Evoker/Draconic Sorcery overlay changes the spell list of an existing tradition; this pass does not certify it or the base-subclass backlinks without their own compatibility audit.


## Open5e Originals digital source review

- [Open5e Originals, publisher source and OGL 1.0a listing](https://open5e.com/sources/open5e) and [publisher data revision](https://github.com/open5e/open5e-api/tree/7d21c969d9290259a04ab678addc6c758f4ffa03/data/v2/open5e). This is the publisher’s own digital rules, not a match to a third-party printed book. Catalog compatibility `both` in 15 reviewed originals does not certify a separate revised printing. The sixteenth, Abjurationist, is revised and its slot-preservation, prepared-spell, and resistance timing remain distinct from the legacy school.
- Reviewed 16 of 17 existing entries against the publisher export; 17 overviews and all 90 feature descriptions structurally match. Checked the first-level fallback for the legacy subclass’s initial features: Sleight of Mage Hand at Rogue 3 and Oath Spells and Tenets at Paladin 3. The two one-third casting tables run from 3 to 20, and Wyrd Magic retains all 50 paired d100 results. Compendium tests check actual contents, not just the catalog digest.
- School of Necrotic Arts: the [publisher's digital record](https://api.open5e.com/v2/classes/open5e_school-of-necrotic-arts/) confirms all five feature levels and texts. Expert Necromancer still says the discount applies to Abjuration. The reference preserves that rule and calls out the ambiguity for the DM; no automatic discount, assumed correction, spell grant, or alternate printing. Count the published text as reviewed, not the DM ruling or runtime.
- No data or runtime changes. Pipe tables remain readable as source text with line breaks; table presentation and rule automation are separate work. This review does not clear individual license or production-release gates.


## Warcraft Evoker: one source-specific subclass overlay

- Checked [World of Warcraft chapter 1](https://www.dndbeyond.com/sources/dnd/wow), Playing an Evoker and its four-column spell table, against all five resolved feature rows. The printed Evoker replaces Draconic Spells only; its subclass keeps the four other revised Draconic Sorcery features. Normal Sorcerer Draconic Sorcery, existing tracks and spell-grant code stay unchanged. Count this as one variant, not a tenth native Warcraft subclass.
- The nine remaining Warcraft links need distinct treatment: Hunter Beast Master has setting pet rules; Warrior Battle Master has setting maneuver recommendations and additions. Shaman World Tree’s Totems and related adaptation rules belong to the base class, not the subclass feature list. Priest War Domain and Shaman Berserker are not independently printed Warcraft subclasses. Preserve each canonical reference and do not add duplicate PHB feature data. Four core chassis given in the Warcraft chapter (Hunter, Mage Evoker, Priest Life Domain, Warrior Champion) are reference comparisons, not new native rules printings.


## 2014 Dungeon Master's Guide: Death Domain and Oathbreaker

- [2014 Dungeon Master's Guide, chapter 4](https://www.dndbeyond.com/sources/dnd/dmg-2014), pp. 96–97. Checked both exact original villainous options. Death Domain bounds the resistance exception to Necrotic damage from its spells and Channel Divinity, and retains material consumption per target. Oathbreaker preserves its alignment/level/DM guidance, optional atonement and no-repeat limit, old oath spell replacement, Aura of Hate affecting allies and enemies, and Dread Lord’s sight and damage triggers.
- No alignment, approval, atonement workflow, triggers, effects or spell-grant logic changed. Legacy runtime provenance stays conservative; the first-pass ledger is for source-reviewed reference text, not runtime or 2024 compatibility certification.


## Warcraft: nine core-linked catalog entries
- Two misfiled Warcraft references no longer appear as new Priest or Shaman picks in character creation or advancement. The exact entries remain searchable and labeled Historical reference. Existing imports and saves retain their identifiers and inherited progression. The other seven linked choices and the nine native subclass write-ups are unaffected. This fixes placement; it does not raise the 299/321 first-text count.

- Audited [World of Warcraft chapter 1](https://www.dndbeyond.com/sources/dnd/wow). Nine existing saved links still resolve to their unmodified 2024 feature progressions. Separate dashboard category: five inherited official chassis, two setting overlays with distinct pet or maneuver rules, and two old placement mismatches. These are not nine new subclass printings or nine additional completed first rules-text passes.
- Hunter Beast Master and Warrior Battle Master show reference summaries of the setting mechanics. The Hunter reference now includes all 47 published Pet Families assignments: 33 Land, 9 Sky, 4 Sea, and Serpent choosing Land or Sea, including all five families requiring a special taming ability. Family selection, specializations and Beast’s Strike mastery remain reference-only, like the Battle Master additions. Fire Mage's Renown and Shaman Restoration's Totems are base-class rules. The two unexpected placements remain addressable for old saves: the book's War Domain example is a Cleric alternative to Holy Paladin, and its Berserker is a Barbarian alternative to Fury Warrior, not a Priest/Shaman specialization.


## Heroes of Faerûn: publisher-built Winter Walker, Spellfire, and Noble Genies

- The publisher's released [Winter Walker guide](https://www.dndbeyond.com/posts/2102-winter-walker-ranger-embrace-the-cold-to-vanquish), [Spellfire guide](https://www.dndbeyond.com/posts/2091-lets-build-a-spellfire-sorcery-sorcerer), and [Noble Genies guide](https://www.dndbeyond.com/posts/2087-lets-build-an-oath-of-the-noble-genies-paladin) link public level-20 sheets for these exact printings. Verified the released feature definitions there, not the advice by itself or earlier playtest rules. The Winter Walker update retains Polar Strikes scaling, Fortifying Soul, Chilling Retribution limits, and every protection, range, cost and timing for Frozen Haunt; Spellfire now lists all ten always-prepared spells.
- Noble Genies keeps the app's feature identity Elemental Smite (the publisher's article uses that term; its sheet data labels it Elemental Strike). The options' actions, costs and range origin match the released mechanics. The publication title-label difference is not a reason to silently rename stored actions. No selection, spell grant or combat automation changes. Text only; confirm runtime and any licensing or wider release independently.

## Tome of Heroes: partial publisher errata pass (legacy printing)

- Compared the six supported subclasses below with Kobold Press's [Tome of Heroes errata](https://koboldpress.com/errata/#tome-of-heroes), updated May 29, 2025. Updated only seven affected feature descriptions in original wording: College of Tactics (p. 64), Wind Domain (pp. 72–73), Pugilist (p. 88), Oath of the Hearth (p. 106), Wasteland Strider (p. 116), and Hunter in Darkness (p. 142). Preserve other effects, original levels and source IDs; app compatibility with both editions does not create a new revised printing.
- The 76 supported rows remain outside the full source-review numerator. The pinned provider's populated text is not exact-printing verification, and the publisher preview does not supply the full feature pages. The p. 139 Earth-affinity erratum is handled in a separate follow-on below.

## Exact-source partial recovery: Warrior of the Mystic Arts and Reanimator

- [Arcana Unleashed](https://www.dndbeyond.com/sources/dnd/au), chapter 1, pp. 11–12: the reference now includes the published text mechanics for choosing, swapping and preparing spells, the spellcasting ability and focus, multiclassing, the complete four-row Focus Point recovery table, and the attack-action or Flurry substitutions. The source extract lacks the main Spellcasting progression table. No spell-per-level or slot assumptions, including those from playtest, were added.
- [Ravenloft: The Horrors Within](https://www.dndbeyond.com/sources/dnd/rthw), chapter 1, Reanimator: clarified companion creation, commands, replacement and duration; the five prepared-spell tiers; Jolt to Life; both original modifications and all three later choices; and the level 9 and 15 rules. The [publisher's subclass overview](https://www.dndbeyond.com/posts/2191-become-the-monster-in-the-shadows-with-7) corroborates the three previously listed companion capabilities, but the extracted prose does not include the Reanimated Companion stat block. Retain the source gap and do not use the playtest statistics.
- Wizards of the Coast’s [Ravenloft Encounters premade characters](https://wizardsprod.a.bigcontent.io/v1/static/Dnd-Encounters-Ravenloft-Premade-Characters#page=1) now supply a supplemental example for Crem’s level-3 companion. The app summarizes size, movement, senses, defenses and the three core trait/action effects as a labeled example, not the generic source block. Sample-specific AC, hit points, attack bonus, damage and save DC are deliberately not treated as published defaults. No import, automated companion or source-review promotion.
- Both are partial reference-text updates only. Existing identifiers, feature order and levels, spell grants, ability mechanics and policies are unchanged. Keep these rows out of the fully reviewed total.

## Tome of Heroes companion references

- The pinned provider’s Circle of the Green and Haunted Warden features name companion stat blocks that were not imported. Added original summaries of the [Green Spirit](https://5esrd.old.opengamingnetwork.com/database/classoption/circle-of-the-green/) and [Spirit Usher](https://www.5esrd.com/database/creature/spirit-usher/) from the attributed *Tome of Heroes* Open Game Content in the Open Gaming Network. Source credit: *Tome of Heroes* ©2022 Open Design LLC; Celeste Conowitch, Jeff Lee, Sarah Madsen, Ben McFarland, Kelly Pawlik, and Brian Suskind (OGL 1.0a).
- This is a subclass reference patch, not a new monster catalog entry or a summoned-creature engine change. Both original feature bodies, provider checksums, spell grants, saving data, and runtime behavior are unchanged. Keep these supplemental rows outside the full-printing review numerator.

## Tome of Heroes: open subclass designation and Hunt Domain overview

- The publisher’s [licensed sample, legal page](https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/402102-sample.pdf#page=2) identifies subclass rules as Open Game Content under OGL 1.0a with specific exceptions. The 76 currently supported subclass titles do not match the named reserved options. This is not an exhaustive Product Identity audit. The open-books credits now name the displayed open-licensed subclass rules separately; the existing licence and copyright notices remain.
- The Hunt Domain overview used a protected setting name. Its opening now describes the same theme without naming the setting. No printed mechanics, feature levels, IDs, grants, or runtime logic changed. Neither the license check nor this wording repair promotes a subclass first-text review.
- Hunt Domain first text pass: original *Tome of Heroes* pp. 66–67 and [attributed OGL rules](https://5esrd.old.opengamingnetwork.com/database/classoption/hunt-domain/). The level-1 table names Bloodhound, not the provider’s Bloodbound. The progression and grant note now show Bloodhound as a reference without substituting the separately sourced Deep Magic spell or allowing it to be cast. Removed the outdated Hunt-only reference from the older grant table so existing sheets replace it on refresh. The raw provider snapshot and shared spell-print contracts remain unchanged.
- Do not use a third-party site’s license badge to override the publisher’s exclusions, or treat mirrors that credit the same upstream as independent rules evidence.

### Legacy Artificer spell details and search (December 4)
- The 2014 Tasha Artificer list has 95 names. The emitted catalog already maps all 95 to the class list; 72 have a playable record and 23 still have reference-only records. This pass does not promote those records or change the counts.
- In the 2014 spell browser's Artificer filter, expose seven exact Tasha printings: Booming Blade, Green-Flame Blade, Lightning Lure, Sword Burst, Tasha's Caustic Brew, Intellect Fortress and Summon Construct. Keep earlier Sword Coast printings outside this source-bound subset. Preparation, casting and revised spell records do not change.
- Checked the user's copy of Tasha's Cauldron of Everything, printed pp. 106–107, 111 and 115. Update the original-wording references for the blade cantrips, line and radius, material cost, Caustic Brew start-of-turn damage and removal action, and Intellect Fortress target restrictions. Show Summon Construct's priced component without changing its existing printing/errata note or automating the companion.

## Revised Artificer replica replacement

- The revised *Eberron: Forge of the Artificer*, Artificer class, Replicate Magic Item section, replaces the oldest active replica when a creation exceeds the active limit. Inventory display order is not creation order. Transmute Magic Item transforms an existing replica: this implementation retains its order and the existing death expiry.
- New and migrated saves store replica order without rearranging inventory. Older saves lack historical creation data, so the first load seeds order from their saved inventory display. The active limit and replica eligibility did not change.
- Character-reference regression covers reorder plus save/load, older saves, transmutation, duplicate rejection, preservation of ordinary gear, and clearing the expired item's Spell-Storing Item state. This does not certify proximity, tool possession, attunement, container contents, or item effects.

### Removing a revised magic item plan

The revised Artificer can exchange one known plan when advancing in Artificer, and a replica from the old plan disappears. The sheet explains that limit and asks before a manual edit would delete active replicas, naming the affected inventory objects. Confirming removes only replicas from that plan and clears a stored spell linked to a vanished item; cancelling keeps the records intact. Unused plans can still be edited as sheet corrections. This is not automatic level-up enforcement: future advancement must distinguish Artificer levels from other class levels and preserve imports and authorized corrections.

### Animal Lords Earth-affinity erratum
Kobold Press's [Tome of Heroes errata](https://koboldpress.com/errata/#tome-of-heroes), p. 139, corrects the Earth column's fifth-level option to Tree Stride. Apply this overlay before deriving the options so the reference and chooser use the same table. Hold Monster stays in the ordinary Warlock list; Tree Stride is an option, not automatically prepared. The stable provider input and identifiers remain unchanged. This single erratum does not complete a full subclass source pass.

## Supplemental community references for two revised subclasses

Alex chose to proceed using the two community screenshots he supplied. The Mystic Arts reference shows all 18 Monk-level rows of prepared and slot counts, labeled as community-sourced and not used for character calculations. The Reanimator reference lists the community block’s statistics and scaling separately from the existing publisher’s fixed level-3 companion example. Neither replaces publisher-verified rules, grants spells, or implements a companion. The supplemental references do not change first-text or runtime verification counts. No screenshot images or verbatim feature prose were included.

## Theros legacy community comparisons
Alex supplied the two community entries labeled for both *Mythic Odysseys of Theros* and *Tasha’s Cauldron of Everything*. They support expanded original-wording references for the five Eloquence and eight Oath of Glory feature rows, but do not independently prove everything specific to the original printing. Keep the two Theros IDs, Tasha IDs and 2024 Paladin separate. The legacy Glory comparison retains the ten-minute Peerless Athlete and the five-foot ally aura increasing to ten at level 18; that is not the revised Paladin behavior. No spell grants, rules automation or full-printing count changes.

## Tome of Heroes Barbarian paths, first rules-text pass
Checked the original pp. 52–58 in the owner-supplied reading copy, attributed Open Game Content copies, and [publisher errata](https://koboldpress.com/errata/#tome-of-heroes). All seven paths now have original-wording mechanics. This fills four previously missing Hellfire feature rows and clarifies limited reactions, the single-Rage Roar limit, Dragon choices, and legacy grapple behavior. No saved IDs, combat automation, or spell grants changed. The original source edition stays 2014 with current compatibility; no new 2024 printing is implied. [License declaration](https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/402102-sample.pdf#page=2), p. 3. Excluded setting text is not carried over. Local first-text candidate: 229/321; hosted status is unchanged until publication and checks.


## Original 2017 Tal’Dorei subclass rules

Verified four exact original Green Ronin printings against Chapter 3, pp. 101–104 (ISBN 9781934547847), and replaced OCR-derived descriptions with original rules summaries. Blood Domain, Path of the Juggernaut and Runechild remain distinct from later versions. The original monk printing is **Way of the Cobalt Soul**; Forge’s existing **Way of the Cerulean Spirit** name and ID stay intact for saved characters and compatibility, with the printed title clearly noted. The flexible display in both rules views does not assert a revised printing. The first-text audit advances from 301/321 to 305/321 after validation; nine inherited or overlay references remain separate. No spell grants, costs or action automation were changed.

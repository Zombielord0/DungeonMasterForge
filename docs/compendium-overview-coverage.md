# Book-backed Compendium overviews

Goal: a substantive Overview tab for each exact Compendium printing that has accessible book evidence. Keep Progression, Rules, or Stat block independently accessible and unchanged. The starter does not imply that every entry is verified or ready.

## Baseline inventory

The Compendium search census on the local starter counted 15,152 rows over both rulesets. The app's search rows include book references and differently sourced printings, so the census is not a denominator for uniqueness or release readiness. The read-only audit identifies shared display identities for follow-up.

| Category | 2014 rows | 2024 rows | First source-backed example |
| --- | ---: | ---: | --- |
| Class | 26 | 21 | Wizard, both editions |
| Subclass | 262 | 249 | Revised Cleric Life Domain |
| Species | 204 | 53 | Dwarf, both editions |
| Background | 91 | 91 | Revised Acolyte |
| Feat | 144 | 209 | Revised Alert |
| Spell | 1,738 | 1,427 | Revised Magic Missile |
| Item | 2,856 | 1,938 | Revised adventuring-gear Potion of Healing; do not overwrite the separately sourced DMG listing |
| Monster | 3,028 | 2,477 | Cat, both editions |
| Other rules | 164 | 174 | Revised SRD glossary Advantage |
| **Total** | **8,513** | **6,639** | **Nine example entries across nine categories; three of the examples have both editions** |

Run `npm run build` followed by `node tools/audit-compendium-overview-scope.cjs [output.json]` to recalculate locally. Give each worklist entry its exact kind, edition, publisher/book source, and printing identity (and page when known). Do not treat equal names or source display labels as an identity match. Start with playable/core sources, then expand by source in reviewable batches; keep homebrew creator text and book-reference-only/pending records distinct.

## Rules for authoring

- Use the exact book or authorized edition-equivalent rules. Keep the publisher link with the entry. Never substitute a revised source for a same-name legacy entry.
- Use an original summary with enough space for an introduction, physical appearance or typical equipment when the source describes it, and context for play. For abstract mechanics give a plain-language explanation instead of forcing an appearance section. Keep the actual rules, stat block and ability progression in the separate tab.
- Do not invent an unspecified detail, reproduce protected prose at length, or export book extracts. Distinguish absent features from unverified source coverage.
- Treat tested layout, complete source review, runtime behavior, and acceptance gates as different measures. Count a verified overview only after the exact printing and rendering have both been checked.

## Revised core species batch

The publisher’s [2024 Basic Rules: Character Origins](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#CharacterSpecies) covers nine core species; all nine have matching Overview prose in this batch. The five added entries are Gnome, Goliath, Human, Orc and Tiefling. Their 2024 core ancestry or lineage selections retain the same verified species overview and have separate rules in Progression. Supplemental printings and homebrew do not receive the core prose by name. The 2024 Aasimar is not in this chapter and is not counted here. Legacy coverage is separate.

## Legacy core species batch

All nine core player species in the [2014 Basic Rules races chapter](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races) have original summaries. The eight added entries are Dragonborn, Elf, Gnome, Half-Elf, Half-Orc, Halfling, Human and Tiefling. Official legacy core subraces and variants share their own edition’s base Overview; imported printings and setting-specific overlays keep separate identities. Dwarf was covered previously.

## Revised origins batch

Criminal, Sage and Soldier complete the four example backgrounds in the public [2024 Character Origins chapter](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#BackgroundDescriptions) with Acolyte. Magic Initiate, Savage Attacker and Skilled join Alert in the [public Origin feat list](https://www.dndbeyond.com/sources/dnd/br-2024/feats#OriginFeats); the remaining feats are not counted here. Same-name legacy and supplemental references keep separate rules and do not inherit revised prose.

## Revised spell batch

Eight revised [Basic Rules spell descriptions](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions) gain distinct Overview prose: Cure Wounds, Eldritch Blast, Fire Bolt, Fireball, Healing Word, Mage Hand, Minor Illusion and Shield. Magic Missile was covered previously. The work is limited to the Compendium’s optional reading pane and does not change casting, prepared spells, or the Artificer spell list.

## Revised Basic Rules subclass batch

The [2024 Character Classes chapter](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) covers one public subclass per core class. All twelve now have a book-backed Overview: Life Domain plus eleven new entries. The Overview lookup includes the owning class, subclass, revised edition and core printing check, and leaves 1–20 Progression and character features untouched. This count does not include the other Player’s Handbook subclasses or supplements.

## Revised equipment batch

Six additional items in the [2024 Basic Rules Equipment chapter](https://www.dndbeyond.com/sources/dnd/br-2024/equipment) have Overview prose: Backpack, Bedroll, Grappling Hook, Healer’s Kit, Rope and Thieves’ Tools. Rules and sourcing remain separate. The lookup keeps the revised base gear and tool entries separate from same-name magic-item, supplemental and custom printings.

## Legacy core subclass Overviews

Each of the twelve public [2014 Basic Rules](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes) subclasses now has an Overview: Path of the Berserker, College of Lore, Life Domain, Circle of the Land, Champion, Way of the Open Hand, Oath of Devotion, Hunter, Thief, Draconic Bloodline, The Fiend, and School of Evocation. They distinguish legacy levels and features from revised names and choices, and appear only on the legacy core or exact legacy PHB printing. Progression still has all 20 levels; no grants or subclass eligibility change.

## Legacy and revised beast batch

The editions of Wolf, Brown Bear and Owl in the public Basic Rules now have six distinct Overview records alongside the two Cat records. The stat blocks and creature behavior are unchanged. Appendices or supplements with the same-name monster keep separate printings, and the deferred monster references are unaffected.

## Giant Eagle, Giant Wolf Spider, and Riding Horse in both editions

Six original Overviews match the public [2014 entries for Giant Eagle and Giant Wolf Spider](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/monster-stat-blocks-g) and [Riding Horse](https://www.dndbeyond.com/monsters/16997-riding-horse), and the [2024 creature stat blocks](https://www.dndbeyond.com/sources/dnd/br-2024/creature-stat-blocks). Giant Eagle is explicitly a Beast in the legacy edition and a Celestial in the revised one; the revised Giant Wolf Spider does not inherit legacy web sense or paralysis. Existing stat blocks, encounters, homebrew and source-coded printings are unchanged.

## Raven and Spider in both editions

Four original, source-linked Overviews are separate from their stat blocks. Corrected the revised SRD base Raven and Spider size from Small to Tiny, matching the publisher's exact [SRD 5.2.1 Raven, p. 359](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=359) and [Spider, p. 361](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=361). The legacy entries were already Tiny and are unchanged. No other catalog fields or rows were adjusted.

## Revised rules glossary batch

Nine public [2024 Rules Glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary) topics add plain-language usage context next to the existing rules: Disadvantage, Concentration, Cover, Difficult Terrain, Temporary Hit Points, Prone, Grappled, Help and Dodge. Each uses its exact SRD 5.2 reference ID and cannot attach to a same-name house rule by title alone. Advantage was covered previously.

## Player’s Handbook Aasimar and Multiverse species

The revised Aasimar has a separate Overview from the nine public Basic Rules species, using Player’s Handbook p. 186, checked against the publisher’s 2024 species preview. It does not borrow the older Aasimar appearance suggestions. Six existing Monsters of the Multiverse book references (Aarakocra p. 5, Aasimar p. 7, Firbolg p. 15, Kenku p. 24, Tabaxi p. 33 and Tortle p. 34) now show original book-matched summaries. These entries stay reference-only and other printings with the same name are not modified.

Six further exact Monsters of the Multiverse printings add original Overviews: Bugbear (p. 8), Centaur (p. 9), Changeling (p. 10), Deep Gnome (p. 11), Duergar (p. 12) and Eladrin (p. 13). Together with the preceding batch, twelve exact Compendium book references have Overview text. Reference status and edition-specific rules are unchanged. This candidate also includes the separate 182/404 source-only species trait review; its runtime status is unchanged.

## Monsters of the Multiverse reference-only species

The 17 remaining exact reference-only entries in the book’s Fantastical Races chapter now have an original, source-linked Overview: Fairy, Githyanki, Githzerai, Goblin, Goliath, Harengon, Hobgoblin, Kobold, Lizardfolk, Minotaur, Orc, Satyr, Sea Elf, Shadar-Kai, Shifter, Triton and Yuan-Ti. This completes the 29 visible reference-only entries in this catalogue, not the playable Genasi group and its four separate elemental lineages. The general Genasi book-reference row is suppressed by the existing playable entry. Rules and playability are unchanged; this does not change the 182/404 species trait source-review count or runtime status.

## Playable Genasi from Monsters of the Multiverse

The existing playable Genasi group and four elemental lineages have exact-source Overviews (general and Air on p. 16; Earth, Fire and Water on p. 17). Changing lineage in Progression refreshes the optional Overview but does not change the rules or a saved character. The earlier Elemental Evil printings and homebrew stay separate.

## Volo’s Guide to Monsters

Six original Volo book references receive source-specific Overviews: Firbolg (p. 107), Goliath (p. 109), Kenku (p. 111), Lizardfolk (p. 113), Tabaxi (p. 115) and Triton (p. 117). The owned book text and the publisher’s updated errata were checked; no removed alignment assignments or other printings’ appearance were added. The same-named Multiverse and core rows retain their own descriptions and the Volo entries remain book references.

## Playable Artificer printings

The playable Tasha’s Cauldron of Everything and Eberron: Forge of the Artificer class entries have separate Overviews, using their own starting gear and infusion or replication distinction. The original Eberron: Rising from the Last War book reference is not substituted or counted. Both playable printings keep their full existing Progression; lists, spells and mechanics are out of scope.

## Remaining Volo species references

Six more exact Volo reference Overviews complete the visible book-only species set: Bugbear, Goblin, Hobgoblin and Kobold (p. 119), and Orc and Yuan-ti Pureblood (p. 120). Context distinguishes Volo’s accounts from universal character traits. Existing rules, character picker choices and same-name Multiverse references are unchanged.

## Guildmasters’ Guide to Ravnica

The six existing book-only Ravnica species entries have separate original Overviews: Centaur (p. 15), Goblin (p. 16), Loxodon (p. 17), Minotaur (p. 18), Simic Hybrid (p. 20) and Vedalken (p. 21). The summaries use the exact source’s setting, features and appearance. Main rules, character-picker choices and same-name printings are unchanged.

## Playable Volo Aasimar lineages

Volo’s playable Aasimar group (p. 104) and its Protector, Scourge and Fallen lineages (p. 105) have distinct Overviews. The existing 20-level Progression remains separate and refreshes the Overview when comparing lineages. The Multiverse reference and revised Player’s Handbook Aasimar keep their own versions. No rules, alignment requirements or playability changes.

## Original core lineage Overviews

The legacy rules dialog now shows six distinct lineage Overviews when comparing Drow, High Elf, Wood Elf, Forest Gnome, Lightfoot Halfling and Stout Halfling. The exact Player’s Handbook and errata or legacy Basic Rules identify each printing. Tabs refresh to match the selected lineage or base species. These are comparison choices, not additional catalog rows, and no revised or supplemental printing inherits this text.

## Revised Eberron species

All five playable Forge of the Artificer species have exact-book Overviews: Changeling, Kalashtar, Khoravar, Shifter and Warforged. Exact book and app printing keys preserve the separate legacy and supplemental sources. The source audit marks 23 previously unreviewed traits and adds missing descriptive conditions, choices and durations where the rules text was abbreviated. Mechanics, spell handling and partial browser status are unchanged.

## Azeroth species

All 17 exact playable Warcraft species entries gain edition- and printing-specific Overviews. They are linked to the publisher’s species index and use the book’s own setting and appearance, not the common D&D printings. This is reading coverage only, not a new review of trait runtime or rules sources.

## Azeroth rules-source follow-up

An exact source pass checks 25 additional Warcraft species traits, primarily darkvision, resistances and clearly scoped abilities. Twenty-one short catalog entries now state their actual conditions, ranges or actions instead of a book-only pointer. The four separate resistance entries retain their machine-readable values. Existing partial browser status and character playability stay unchanged; no attempt was made to automate the remaining tabletop effects.

## Azeroth rules-source completion

A second exact source pass checks the remaining 32 Azeroth trait rows, adds rule context to 28 abbreviated entries, and records the four distinct Eredar lineage spell-and-resistance tracks. The rule text now covers applicable timing, limits, recharge, targets and exceptions. All source-review marks for this book are now verified; individual runtime status remains partial.

## Revised Ravenloft and Lorwyn species

Four playable Ravenloft species and six playable Lorwyn species have separate Overviews from their exact books. The follow-up verifies 24 remaining tracked trait-source entries from these two books, expanding 21 abbreviated catalog descriptions and retaining three resistance values. Original Ravenloft and other same-name printings stay separate. The Lorwyn Elf reference is not promoted. Boggart, Faerie, Flamekin and Kithkin also show an expandable Adapted source rules reference alongside the progression table. This includes key level, recharge, armor, and Shadowmoor distinctions without applying new mechanics. Absent structured trait entries for these adaptations are outside the tracked census. No mechanics or runtime certification changes.

## Original Eberron reference and dragonmark source review

The original Rising from the Last War Warforged has a separate book-only Overview from the revised playable Warforged. Thirteen existing dragonmark variant trait summaries were checked against their exact original variant sections. The original Mark of Shadow and Mark of Warding also have separate Overviews when selected in a legacy Elf or Dwarf progression comparison. These are not independent catalog rows or revised dragonmark feats. Source review does not certify every expanded spell or runtime effect. Playability is unchanged.

## Exact Artificer specialist Overviews

Four legacy Tasha Artificer specialists and five revised Forge of the Artificer specialists have original, edition-specific Overviews. The exact class, subclass, source and printing ID control the tab. Revised Dreadnaught and Cartographer are not projected back to Tasha; the separately sourced Ravenloft Reanimator and original 2019 specialist references are not counted here. These descriptions do not change progression, spell lists, mechanics or first-text subclass certification.

## Playable Warcraft class Overviews

All eight playable Azeroth class entries have a separate source-linked Overview, with the exact book, class identity, edition and adapted progression preserved. Core Wizard, Paladin, Ranger, Sorcerer, Cleric, Barbarian and Fighter do not inherit the Warcraft Overviews. This is descriptive coverage, not changed class mechanics or an expansion of playable options.


## Tome of Heroes tracked species rules

The final 73 tracked species trait and lineage summaries were compared with their exact sections in chapter 1 of the published 2022 Tome of Heroes. This completes **source review for the fixed 404-row inventory**, not per-trait implementation or runtime certification. Forge preserves the revised ability-score rules; the corrected Wisdom and Charisma bonuses apply to new legacy Darakhul builds with Dwarf or Tiefling Heritage. No saved characters are rewritten. Eleven existing playable Tome of Heroes species now have book-linked Overviews in both edition views (22 rendered rows). Shade has its own Overview but no tracked trait rows in this inventory. This adds original summaries, not newly transcribed book text or options. Other omissions, such as fields outside the tracker, are not part of the 404-row source count.

## Revised support and control spell Overviews

Aid, Bane, Bless, Command, Guidance, Guiding Bolt, Hold Person and Lesser Restoration now have reading panes tied to their exact [2024 Basic Rules spell descriptions](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions). They explain what to plan around at the table, including revised Guidance's chosen skill and Lesser Restoration's bonus action. Existing Rules, editions, casting, preparation and spell lists are unchanged. Same-name legacy and supplemental printings do not inherit these descriptions.

## Revised utility and counter-magic spell Overviews

Added source-linked reading panes for Counterspell, Detect Magic, Dispel Magic, Feather Fall, Fly, Invisibility, Mirror Image and Misty Step from the [2024 Basic Rules](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions). The descriptions call out edition distinctions such as Counterspell’s Constitution save and unspent interrupted slot, the separate aura action for Detect Magic, Invisibility ending after damage, and Mirror Image’s revised dice. Legacy and alternate printings keep their own rules. Casting, spell preparation and Artificer are unchanged.

## Additional original 2014 Player’s Handbook subclasses

Eight non-SRD [2014 Player’s Handbook](https://www.dndbeyond.com/sources/dnd/phb-2014) printings now have original summaries: College of Valor (p. 55), Circle of the Moon (p. 69), Battle Master (pp. 73–74), Eldritch Knight (pp. 74–75), Oath of the Ancients (pp. 86–87), Oath of Vengeance (pp. 87–88), Beast Master (p. 93) and Arcane Trickster (pp. 97–98). The original rule checks and errata are recorded in [description recovery](class-subclass-description-recovery.md). The Compendium result source label is corrected from the generic SRD fallback to the 2014 Player’s Handbook. These Overviews preserve the separate 1–20 Progression and do not affect options, same-name revised printings, or homebrew.

## Complete original 2014 built-in subclass Overviews

The final 20 original built-in Player’s Handbook subclass Overviews are now attached to their exact class and printing, with source attribution corrected from the generic SRD label. This completes 40 built-in original subclasses: 12 public Basic Rules plus 28 additional 2014 Handbook printings. The printed chapter and relevant page range are shown for each new entry and the distinct 1–20 Progression remains available. The Compendium’s campaign source filters now exclude these Handbook-only references when the Handbook is not enabled. The existing Book reference result remains available beside the detailed progression when its book is enabled. Character-builder selection and saved-character identities are unchanged. This does not complete supplemental, revised, homebrew, or rules-runtime certification.

## Complete revised 2024 built-in subclass Overviews

All 48 revised built-in subclasses have separate reading panes: 12 in the public Basic Rules and the 36 other [2024 Player’s Handbook](https://www.dndbeyond.com/sources/dnd/phb-2024) printings. The Handbook-only entries are attributed to the Handbook, not to SRD 5.2. See [description recovery](class-subclass-description-recovery.md) for the exact licensed feature-source checks. The Compendium applies each campaign’s existing book permissions to the corrected source. Character-builder options, grants and runtime remain unchanged. Legacy, supplemental, and homebrew entries are not substituted for the native revised printing.

## Original Tasha’s Fighter, Monk, Paladin, Ranger, and Rogue subclasses

Ten exact 2014-rule printings from [Tasha’s Cauldron of Everything](https://www.dndbeyond.com/sources/dnd/tcoe), pp. 42–65, have original Overviews alongside the existing level 1–20 Progression: Psi Warrior, Rune Knight, Way of Mercy, Way of the Astral Self, Oath of Glory, Oath of the Watchers, Fey Wanderer, Swarmkeeper, Phantom and Soulknife. These use the exact source and printing IDs from the earlier licensed rules-text review. Same-name 2024, Theros and other printings do not inherit the Tasha’s text. The update does not change availability, class choices, rule execution or spell grants.

## Every species row (2026-12-07)

Under the owner's book rule (`CLAUDE.md`, "Book content"), all **257** Species rows in the Compendium, across both editions and including playable species, lineages and book references, now open with an Overview tab. `npm run test:species-overviews` checks every row.

- **Overview tab:** what the people are like, what the option does for a character, and how they look, in our own words. Rules and numbers stay on the other tab. 88 entries were added in `src/app/07c2-species-looks.js`:
  - the Dungeon Master's Guide (2014) monster options on p. 282 and 286;
  - Eberron's dragonmarks, shifters, Bugbear, Changeling, Goblin, Hobgoblin, Kalashtar and Orc;
  - the Tome of Foes elves, duergar, deep gnomes, gith and nine tiefling bloodlines;
  - the Sword Coast duergar, svirfneblin, ghostwise halflings, half-elf variants and tiefling variants;
  - Theros, Ravenloft (2014), Fizban's dragonborn, Custom Lineage, Owlin, and the Elemental Evil aarakocra and genasi.

  The 19 Player's Handbook (2014) references, and the Mark of Shadow and Mark of Warding references, reuse the existing legacy Overviews with their own book and page. Standard Half-Orc had no Overview because it was missing from the legacy lineage list; that is fixed.
- **Book and page:** every playable species and lineage's Progression tab shows "Source: book, p. N" (`src/app/07c1-species-sources.js`), and the line changes with the chosen lineage. The SRD core species cite their Player's Handbook page and say the rules text comes from the free SRD. Overviews that cite the web Basic Rules also name the printed page.
- **Full rules:** all 160 species book references now carry each trait's full text from the book (`full: true` in `data/book-references.json`). 86 of them had only listed trait names ("Named features"), and the rest had our own summaries. Reprints use the text as changed for that book; for example, Theros's Centaur has its own Size and Alignment. Their source line says "Full rules text", and the short summary from `reference-summaries.json` is no longer shown above them. The Eberron, Ravnica and Theros API tests check the printed wording.
- **Page convention:** the page is where the rules (traits) are printed. The Elemental Evil Player's Companion was checked against Wizards of the Coast's free PDF.
- **Gaps:**
  - The six Lorwyn: First Light species have no recorded page. They show "page not yet recorded", and the check lists them by name.
  - Nine existing references are a page or two from the book's own data: Elemental Evil Aarakocra (p. 3 here, rules on p. 5), Volo's Goliath, Kenku, Lizardfolk, Tabaxi and Triton, and Ravenloft's Dhampir, Hexblood and Reborn. These were left as they were until someone can check the printed books.


## Every background and feat row (2026-12-07)

Under the same rule, every Background row (198, both editions) and every Feat row (415) opens with an Overview tab. `npm run test:background-overviews` and `npm run test:feat-overviews` check every row.

- **Backgrounds** (`src/app/07h-background-sources.js`):
  - The Overview quotes the book's own description of who the character was, then "What it gives you" (skills, tools, languages, the origin feat or feature). The source line reads "Book, p. N: Name".
  - The 54 legacy (2014) references now hold the book's full text: the feature, the suggested characteristics tables (one entry per line, `.ref-row` keeps the line breaks) and the description. The Player's Handbook and Sword Coast variants say which background they are printed in.
  - 67 new 2024 references: the 16 Player's Handbook (2024) backgrounds, and 51 from Heroes of Faerûn, Forge of the Artificer, Arcana Unleashed, Ravenloft: The Horrors Within and Lorwyn.
  - Playable backgrounds show the reference's book, page and full text in their dialog (`openBackgroundReference`); the reference catalogue loads on first use, so the dialog opens at once and fills in the book's text when it arrives.
- **Feats** (`src/app/07i-feat-sources.js`):
  - The Overview is what the feat does, in the book's words (its opening line and first benefits), then "Who can take it": the category, prerequisite and the benefits' names.
  - The Rules tab shows "Source: Book, p. N". Built-in feats, which the app words in a short form, show the book's full text below it. So do the 2024 Dragonmarks, whose app wording replaces the book's.
  - The 88 legacy feat references now hold the book's full text, and the 77 Player's Handbook (2024) feats are new references, in the 2024 layout (Prerequisite "Level 4+; Strength or Dexterity 13+", Ability Score Increase first).
  - The 131 feats from the 2024 extra books (Heroes of Faerûn, Forge of the Artificer, Arcana Unleashed, Ravenloft, Lorwyn, World of Warcraft and the Player's Handbook) carry their full book text in `data/extra-options.json`.
  - Fey Touched and Shadow Touched, which the app also offers with the 2024 rules, cite Tasha's Cauldron (pp. 79 and 80); the 2024 Player's Handbook doesn't print them.
  - Summaries in `reference-summaries.json` for feats that now exist in both editions are keyed `Name|phb-2014`.
- **Tome of Heroes and Tal'Dorei pages (2026-12-07):** 220 pages (129 species, subclasses, feats and backgrounds; 91 Tome of Heroes spells) are in `data/extra-pages.json`, from the 5etools homebrew collection's conversions of both books. The 11 Tome of Heroes species match the pages already in `07c-species.js`. Five entries carry Open5e's names for what the books print as Circle of the Wind, Way of the Wild Cat, Way of the Cobalt Soul, Clasp Member and Ashari. `tools/extra-pages.mjs` joins the file at build time, after the subclass checksums; a key that matches nothing stops the build. Subclass dialogs don't show a page for any book yet; that's for the subclass pass.
- **Online-only books (owner, 2026-12-07):** Lorwyn: First Light (D&D Beyond) and Open5e Originals (open5e.com) have no page numbers. Their entries name the chapter or section with a link instead (`ONLINE_BOOK_PLACES` in `src/app/01-core.js`): Lorwyn's Chapter 1 (backgrounds, feats, species) and Chapter 3 (monsters) link to those chapters; Open5e's backgrounds link to its Backgrounds page, and its subclasses to their class's page, which lists the subclasses (open5e.com answers every address, so a link to each entry couldn't be checked). No entry says "page not yet recorded" any more; the three census checks fail if one does.
- **Class and subclass pages (2026-12-07):** every class and subclass window (the Compendium and the Level 1–20 preview) has a source line, "Source: Book, p. N" (`src/app/07j-class-pages.js`). The 34 class and 224 subclass pages were matched from the books' tables of contents (5etools' class files), by book, class and name. Tome of Heroes and Tal'Dorei subclasses take theirs from `data/extra-pages.json`; Open5e's name their class page online. The World of Warcraft book prints Oath of the Ebon Blade under the Death Knight (p. 12) and Demon Hunter as its own class (p. 18); the app also offers them under Paladin and Ranger, with the same page. 2014 book subclasses offered with 2024 rules keep their 2014 book. `npm run test:class-pages` opens all 47 class and 511 subclass rows. The books' full feature text came next (below).
- **Class and subclass full text (2026-12-07):** the 114 class and subclass book references from the 2014 Player's Handbook, Xanathar's and Tasha's (`data/book-references.json`) now carry `full: true` and the book's text: a class's hit points, proficiencies, starting equipment and every feature by level; a subclass's sections by level, with the features each one names written out. It comes from 5etools' class files, rendered by the scratch converter used for feats (optional features from other books, like Tasha's additions to a 2014 class, are left out). The level lists stay above the text. 58 of those references are hidden behind the playable subclass of the same name, so the playable subclass's progression window adds "The book's full text" under its table when the reference catalogue loads (`subclassBookRef`). Still summaries: the 2019 Eberron: Rising from the Last War Artificer and its three specialists (not in the source the text came from). The other books followed the same day:
- **Full text for the other books (2026-12-07):** `data/subclass-text.json` holds the book's full text of the 135 playable classes and subclasses from printed books with no full reference: the 2024 Player's Handbook (classes and subclasses), the Sword Coast, Heroes of Faerûn, Arcana Unleashed, Ravenloft: The Horrors Within, Eberron: Forge of the Artificer, World of Warcraft (its classes are reskins of 2024 classes: the base class's numbers with the book's own features), Fizban's, Bigby's, Ravnica, Theros, Van Richten's and the 2014 Dungeon Master's Guide. Subclasses first printed in one book and reprinted in a later one (Sword Coast → Xanathar's, Ravnica and Theros → Tasha's) use the reprint's text. The build emits it as a catalogue (`forge-subclass-text`, about 150 KB compressed) that the progression window loads on first use (`bookFullText`), so it isn't part of the offline core. Not covered: nine World of Warcraft subclasses that are core subclasses the book reuses for its classes without printing their text, and the extra books, whose progression already shows their own open text.
- **Subclass Overviews (2026-12-07):** every class and subclass row (558) now opens on an Overview. The subclasses that had none quote the book's opening description of the subclass (`SUBCLASS_INTROS` in `src/app/07k-subclass-intros.js`): 217 from the printed books' subclass sections (5etools' class files, the opening section named after the subclass; the 2024 books' tagline starts the quote), and 97 from the extra books' own text in `data/extra-options.json`. They're copied into the table because the build replaces some extra-book descriptions with short summaries. Quotes stop at about 600 characters, at a sentence. Below the quote, "What it gives" lists the subclass's features by level from the progression. Ten World of Warcraft subclasses are reprints of core subclasses with no opening of their own; they show the app's summary. The earlier hand-written Overviews keep their words and gain "(printed in Book, p. N)". The table adds about 50 KB to the compressed app.

## C5 Player's Handbook (2014) spell Overviews

The twelve 2014 Player's Handbook spells that C5 gave full rules (Arcane Gate, Beast Sense, Blade Ward, Circle of Power, Cloud of Daggers, Elemental Weapon, Feign Death, Phantasmal Force, Power Word Heal, Telepathy, Thorn Whip, Tsunami) have an Overview in the Compendium. **Spells open on their Rules tab, with Overview second (owner, 2026-12-07)**: `bookOverviewTabs(..., { rulesFirst: true })`, used for every spell, including the revised core spell Overviews above. Other kinds still open on Overview. The Overviews live in `src/app/08c-spell-overviews.js`, keyed by edition, book and name (`c5SpellBookOverview`), and only apply to a row carrying its C5 recovery ID, so same-named printings from other books or editions don't borrow them. Each Overview says what the spell does or looks like in plain words, with no dice; every number, limit and exception stays on the Rules tab with the book and page. Checked by `npm run test:c5-spells`.

The same applies to the 93 Xanathar's Guide to Everything spells and the 20 Tasha's Cauldron of Everything spells C5 promoted in its second and third batches, and the 16 Fizban's Treasury of Dragons, Strixhaven and Sword Coast Adventurer's Guide spells of its fourth (same file, keys `2014|xge|<name>`, `2014|tce|<name>`, `2014|ftd|<name>`, `2014|scc|<name>` and `2014|scag|<name>`), Encode Thoughts (`2014|ggr|Encode Thoughts`), the 27 summary-only 2024 Player's Handbook spells of its fifth (`2024|phb-2024|<name>`), and the 53 Arcana Unleashed, Heroes of Faerûn and Forge of the Artificer spells of its sixth (`2024|au|<name>`, `2024|hof|<name>`, `2024|efota|<name>`). An Overview gives no advice or tactics either (checked). An Overview must not name another spell, even as an example; the check looks for any other spell name of seven letters or more.

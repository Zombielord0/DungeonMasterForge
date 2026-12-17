# Characters: how a sheet is built, its fields, the sheet checks, spell cards

Code: `src/app/07e-generator.js` (generateCharacter; its tables are in `07a`–`07c`), `09-character-sheets.js`, `12-level-homebrew-feats.js` and `13a`–`13e` (My Characters). **Read this before changing sheet maths**, and run `npm run test:sheet` after.

Moved here from `CLAUDE.md` on 2026-11-17, unchanged except that `public/index.html` now means the files in `src/app/` (see "How the page is built" in `CLAUDE.md`).

## How a character is built (read this before changing sheet maths)

- `generateCharacter(o)` builds the whole sheet from options with a seeded RNG (`makeRng`), so the same inputs give the same sheet.
- Level changes never patch numbers directly. They go through `pcLevelTo(c, lv)`, which regenerates the character with `subclass`, `asiPicks` and `bonusFeats` and copies the derived fields back (level, scores, mods, saves, skills, hp, ac, attacks, spell, feats, traits, res/imm/vul/cimm/sadv, hbSig and so on).
- `pcLevelTo`, `lvBuild` and `pcRebuild` also pass `pcKeep(c)`: the character's base scores, rolls, skill picks, expertise order and Skilled picks. That way a rebuild never re-rolls them. Don't remove it.
- If you add a derived field to the character, add it to the copy list in `pcLevelTo`, or levelling up will drop it.
- Order inside the generator:
  1. Pick the subclass, before rolling scores.
  2. The ability increase: the background's in 2024 (`bgAbilityBonus`, unless `bgAsiLegacy`), otherwise the species' or a flexible +2/+1. Then ASI picks, bonus feats and homebrew ability bonuses.
  3. Skills and expertise: background, species, class and Skilled picks. Kept skills and expertise come first on a rebuild.
  4. HP. Tough gives +2 per level (including Tough as a 2024 Origin feat); Boon of Fortitude gives +40. Draconic sorcerers add their subclass HP.
  5. Saves.
  6. AC.
  7. Attack and initiative bonuses. Alert adds proficiency in 2024 and +5 in 2014.
  8. Spell bonus.
  9. Speed.
  10. Defences.
- Loading an older save goes through `pcEnsure`, which runs migrations such as `withTraitRes`, `raceLvUpgrade` and the background version (`bgV`). New data fields need a migration there too.
- On **My Characters**, a sheet with an inventory (`kitMoved`) gets its AC, speed and attacks from `pcACApply`, `pcSpeedApply` and `pcAttacks` (equipment, active effects and spell toggles), not from the generator's values.

## Legacy species and senses

- Choose **Genasi (Elemental Evil)** for the original printings. The Genasi choice from *Monsters of the Multiverse* has its own lineages and casting. Find either in the Compendium by lineage or book name. A Companion App file can specify `EEPC` or `MPMM` to select the printing.
- My Characters lists darkvision in Senses. For a legacy Drow or Duergar, set **Direct sunlight** for the current attack. The setting also blocks starting Duergar Magic if the caster is in direct sunlight. Use **Roll a conditional species check** for a sight-based Perception check in direct sunlight or a Sword Coast Deep Gnome’s Stealth check to hide in rocky terrain.
- Source and test coverage for each trait are recorded in [the Phase 3 checklist](../phase-3-trait-checklist.json).

## Character fields worth knowing

`subclass`, `asiPicks`, `bonusFeats`, `res`, `imm`, `vul`, `cimm`, `sadv`, `hbSig` (homebrew signature used to detect stale sheets), `initBonus`, `atkBonus`, `spell.bonus`, `raceLv`, `hpCur`.

From PR #5:
- **Derived**, so they're in the `pcLevelTo` copy list:
  - `hbAc` and `hbSpeed`: the homebrew AC and speed bonuses, kept apart so equipment AC and calculated speed can add them.
  - `subHp` and `subSpd`: subclass bonuses already applied.
- **Stored on the sheet:** `inv[].eq`, `kitMoved`, `used`, `active`, `fx`, `fightStyles`, `acManual`, `speedManual`, `formHp`.
- **Backgrounds:** `bgV`, `bgAsiLegacy`, `startGold` / `goldAdded`, `skilled`, `expertOrder`. `skilled` and `expertOrder` are also in the `pcLevelTo` copy list.
- **In the browser:** `dmforge.newsSeen` (What's new entries already seen).
- **Items 18 to 25:** `gender`, `multi`, `mcSkills`, `totalLevel`, `hdList` (the last three are in the copy list), `choices`, `conds`, `exh`, `conc`, `concCheck`, `death`, `rollLog`, `bgGold50`, `langs`, `toolsChosen`, `varEnc`, `xp`. On encounters: `xpAwarded`. On loot: `givenTo`.

## Sheet maths checks and rules fixes (2026-11-15)

- **The checks.** `npm run test:sheet` (`test/e2e/sheet-maths.cjs`) generates 432 sheets: both rule sets, all 12 classes, 9 levels and 2 seeds each. It checks them against rules written out independently of the app:
  - proficiency bonus, ability modifiers and the 3 to 20 score range
  - class saving throws, allowing for Gloom Stalker, Monk 14+, Rogue 15+ and Resilient
  - average HP, leaving out Tough, Boon of Fortitude, dwarves and Draconic, which is checked separately
  - skills, including expertise, Jack of All Trades and 2014 Remarkable Athlete
  - initiative (`initBonus` already includes Alert)
  - passive Perception and spell DC and attack
  - spell slots for full, half (2024 from level 1) and pact casters
  - `pcLevelTo` keeping base scores and skills
- **Bugs fixed:**
  - Removed `hpBonus: 1` from `CLASS_DATA.Sorcerer`. Draconic HP comes only from `subBonuses`.
  - `athleteBonus` and the initiative lines now round Remarkable Athlete up.
  - 2014 Jack of All Trades now adds to initiative, in the generator and in the `pcRecompute` init line.
  - 2024 half casters now get slots at level 1.
- **When you change sheet maths, run `npm run test:sheet`.**

## Spell cards (2026-11-15)

- **How it works.** `openSpellCards(c)` makes one card per prepared spell (`spellCardHTML`) in the item-card style (`ITEMCARD_CSS`), opened through `openOverlay` with a downloadable HTML file. The `data-ra="cards"` button is on My Characters.
- **The `.ds` clash.** `.icard .ds` resets the death-save dot style that shares the `.ds` class name. Before this fix, card text was squeezed into a 13 px column, in item cards too.
- **Tests:** `npm run test:cards` (`test/e2e/spell-cards.cjs`).

## One Characters tab (2026-11-19)

The owner chose one tab over two (Characters and My Characters).
- **Page:** `#view-roster` holds the side panel (`#pcSide`: `#rosterList`, the `<details id="forgeBox">` with `#pcForm`, Import) and the main column (`.pc-main`: `#pcOut` for the step-by-step builder, `#rosterMain` for the sheet). The nav has one link, `data-view="roster"`, labelled Characters. `route()` maps `#character` (old links, news `go:`, a player's `Portal.home`) to `roster`, opening the forge form when there are no characters.
- **Drafts:** forging sets `currentPC` and `RC.id`, and `renderPC()` shows it on the shared sheet. `rosterCur()` returns the draft when selected; `pcIsDraft(c)` is true for `currentPC` while it isn't in `PCS.roster`. `draftBarHTML` (13e) shows Save (`keepPC`), Reroll (`window.pcReroll`, the forge form's `run`; not for custom builds) and Discard (`discardPC`). The sheet's Delete on a draft discards it.
- **Saving:** a draft is never sent to a campaign. Offline (or signed in without a campaign) it is kept in `PCS.cur` in the browser and survives a reload; signed in to a campaign, `pcPersist` hands off to the portal, which only syncs `PCS.roster`, so a draft is lost on reload there (as before the merge). `keepPC` puts it in `PCS.roster`. Rerolls never reach the campaign or its activity feed.
- **The address:** `route()` rewrites `#character` (and a player's landing page) to `#roster` with `history.replaceState`, because refreshes after level-up (`pcRefresh`), dialogs (`actClose`), homebrew changes and boot check `location.hash === "#roster"`.
- **Hidden page code in shared text (2026-11-19, security review).** Characters, homebrew and campaign text come from other people (a DM can also edit a player's sheet), and many templates write that text into the page.
  - **The page guard** (`src/app/00-guard.js`, the first code to run): a `MutationObserver` on the whole page strips, from anything the app adds, event-handler attributes (`on…`), `srcdoc`, `javascript:`/`vbscript:`/`data:text/html` links, and `iframe`, `object`, `embed`, `base`, `meta` elements. Its callback runs as a microtask, before images, toggles and the like can fire; `test:chartab` tries the usual payloads and shows they fire without it. The app never adds any of these itself. **It is not complete** (security review): events fired synchronously right after an insertion (the app calls `.focus()` on new elements in many places) run before it, and an inserted `<meta http-equiv=refresh>` still redirects. `esc()` in every template is the real protection.
  - **Arriving characters** (`incoming` in `portal.js` → `pcIncoming`): every character from the database, yours too, has its numbers fixed (`pcNums`) and its rules edition forced to 2014/2024 before it's remembered. Text is kept exactly as typed (an earlier version replaced `<`, `>` and `"` and was dropped: it silently rewrote players' notes when a DM saved their sheet).
  - Still escape with `esc()` in new templates; the guard is the safety net.
- **Keep mine:** the clash dialog's Keep mine sends `force` without a `baseVersion`. The API used to pass `NaN` to Postgres and answer 500; it now treats a missing version as -1 (force) and saves. `npm test` covers it.
- **Numbers are numbers:** `pcNums` (in `pcEnsure`) turns `level`, `scores`, `multi[].lv` and the fields in `PC_NUMS` into numbers. Other members' sheets arrive from the campaign database as any JSON, and the list and sheet write these fields into the page as they are.
- **Builder:** `renderCB` calls `pcShow("build")`; quitting, finishing, or picking a character in the list calls `pcShow("sheet")`.
- `sheetHTML` and the old `#pcOut` sheet handlers are gone. The spell window's `o.view` (rules only) is no longer used by any caller.
- Check: `npm run test:chartab`.

## Eldritch Knight and Arcane Trickster spellcasting (2026-11-19)

- Spellcasting can come from a subclass. `castOf(cls, subclass)` (07a) returns the class's own `cast` or, for `SUB_CASTERS` (Fighter|Eldritch Knight, Rogue|Arcane Trickster), `["third", "int"]`. `castListOf` gives the spell list ("Wizard"). Use these instead of `CLASS_DATA[cls].cast` anywhere casting is decided.
- Slots: `thirdSlots(lv)` = `FULL_SLOTS[ceil(lv / 3)]` from level 3 (2 at 3, up to 4/3/3/1 at 19). Multiclass caster level counts `floor(lv / 3)` (`casterLv(ed, cls, lv, subclass)`).
- Spells: `THIRD_KNOWN` (3 at level 3 up to 13 at 20), "known" in 2014 and "prepared" in 2024. Cantrips: Eldritch Knight 2, Arcane Trickster 3 (Mage Hand included), +1 at level 10.
- The spell block carries `list: "Wizard"` (also on `spell.others` entries), used by the Browse button, `pcSpellPool`, the "not on your list" warning and `spellCaster` (which DC a spell uses).
- The 2014 rule that most of their spells must be from two schools (abjuration/evocation, enchantment/illusion) isn't enforced; any wizard spell can be picked.
- **Older saves:** a character saved before this (no `c.spell`) whose class or a multiclass is an Eldritch Knight / Arcane Trickster at level 3+ is rebuilt with `pcLevelTo(c, c.level)` when its sheet opens (`renderRosterMain`), keeping current HP.
- **Level-up window:** `lvGains` builds the preview with the subclass being picked (`LV.pick`) and lists "Spellcasting (…): spell slots …, N spells known/prepared and N cantrips" when spellcasting starts.
- Check: `npm run test:third`.

## Feat grants

- `syncGrantedSpells` rebuilds feat spells from the feats and spell choices on the character. It removes the older Magic Initiate spell rows and combines feat, class, subclass, and species sources for each spell. These grants use no preparation allowance.
- The feat picker handles Magic Initiate, Fey Touched, Shadow Touched, Telekinetic, Telepathic, Ritual Caster, and the 2014 Spell Sniper cantrip. Pick spells under Feats and open them under Spells. The cast dialog tracks the free uses through the same rest rules as other resources.
- Feat rules appear in Abilities. Defined actions such as Telekinetic Shove and Guarded Mind also get their own entries. Feat entries with rules text alone remain playable as references.
- Check: `npm run test:cast`.

## Eldritch Invocations section and inventory order (requests, 2026-11-29)

- **Invocations** (`13d-choices.js`): `invocationsSecHTML(c)` is the sheet's own section (`#sec-invocations`, in the jump bar when `hasInvocations(c)`). It shows `choiceHTML(c, "Eldritch Invocations")` (the picker, chosen ones and what they do), a count (`.inv-count`) and "Not available yet" (`.inv-later`, from `invocationWhyNot`: warlock level, the pact boon or 2024 pact invocation, Eldritch Blast or a damaging Warlock cantrip). The Eldritch Invocations feature text only links to the section (`featureChoiceHTML`). Added to `INVOCATIONS`: Book of Ancient Secrets and Voice of the Chain Master (2014, need Pact of the Tome / Chain), Minions of Chaos (2014, level 9) and Lessons of the First Ones (2024; the feat itself is added on the Feats tab). Checks: the "REQ" lines in `test:qabrowser`.
- **Inventory order:** ↑ ↓ on each row (`data-rmove`) move the item in `c.inv`; the ends are disabled. Thin grey arrows on purpose, so they don't look like the gold ▼ that folds a section. On phones `.foes.rc-inv` and `.foes.aoe-res` have their own box labels (they used to show the fight table's AC, HP, Init…).

## Rearranging the sheet (owner, 2026-11-29)

Design: `docs/superpowers/specs/2026-11-29-sheet-reorder-design.md`. Code: `src/app/13i-reorder.js`.
- **Boxes:** `renderRosterMain` calls `sheetBoxesApply(main)` after drawing: every top-level box with a `.sec-h` (and the two `.grid2.rc-two` pairs, which become `.box-half`) moves into one `.sheet-boxes` grid in the order saved in `dmforge.sheetLayout.v1` (each person's own, per browser; a display choice, not in backups). Keys are the box id without `sec-`, or its title (`boxKeyOf`). Boxes a sheet doesn't have keep their place in the saved list. Title bars get ↑ ↓ (`data-boxmove`) and a drag grip (`data-boxgrip`, hidden on touch screens); Reset box order clears the saved list.
- **Lists:** `orderList(c, list, items, keyOf)` sorts entries by `c.order[list]` (names, with `#2`… for repeats); `orderBtns` draws ↑ ↓ (‹ › for spell bubbles) and a grip. Used in `rcAttacksHTML` (keeps each attack's original index for the roll buttons), `rcAbilitiesHTML`, `featuresListHTML(c, true)` and `preparedHTML(c, true)` (within a spell level: `data-oscope`). `c.order` is saved with the character; `pcLevelTo` leaves it alone.
- The arrows are thin and grey and the grips are ⠿, so they don't look like the gold ▼ fold button. On phones the title bars wrap.
- Checks: the "REQ" lines in `test:qabrowser`.

## Prepared spells by source (request, 2026-11-29)

`spellLimits(c)` also returns `parts` (each casting class's own `n`, `cantrips` and whether it "knows" spells). `prepBreakdown(c)` gives each chosen spell to a class whose list has it (`spellClassListEligible`; spells on one list first, then the class with room left), counts spells no list has, and groups spells features grant by their first source (`Feat · Magic Initiate`, `Species · Tiefling`, or the old `src` text). `prepCountsHTML` shows a line for each (with All classes under them) when there are two classes or any granted spells; otherwise the old single line. Asked after a player saw "14" where they expected 11: with a second casting class, the single line added both classes' limits. Check: "REQ: prepared spells…" in `test:qabrowser`.

## Rules comparison fixes, batch 3 (2026-12-08)

- **2014 Way of the Four Elements:** `FOUR_ELEMENTS_DISCIPLINES` in `13d-choices.js` (name, Monk level, ki, spell or null, effect). `CHOICES["Disciple of the Elements"]` gives 1/2/3/4 picks at Monk 3/6/11/17 (`fourElementsCount`, 2014 rules only), and `fourElementsKnown(c)` keeps only picks the character qualifies for. The `ACT["Disciple of the Elements"]` entry charges the discipline's base ki; extra ki for upcasting is spent by hand from Ki. Legacy Elemental Attunement isn't listed under Abilities (it's a free trick; the 2024 one is the ki switch).
- **Level 1–20 species preview** (`progressionRows`, `07f-progression.js`): spells a 2014 lineage gains **after level 1** come from the same tables the sheet uses (`LEGACY_SPECIES_SPELL_GRANTS`, `GENASI_SPELL_GRANTS`, `ELEMENTAL_EVIL_SPELL_GRANTS`). Level-1 spells are left out because the level-1 trait text already names them, and lineages whose feature has its own `RACE_LV` rows (Tiefling, Drow) are skipped so nothing shows twice. Level 3 powers with no spell (Eladrin seasons, Shadar-kai resistance, the Aasimar transformations) are in `LEGACY_LINEAGE_LEVEL_ROWS`; the 2014 Dragonborn breath dice are added there too. `RACE_LV` also adds sheet features, so don't add preview-only rows to it.
- **Extra-book species languages:** `bookSpeciesLanguages(entry)` (`07c-species.js`) reads the book's "Languages." line into fixed languages and one "A or B" pick (`CHOICES["Book species language"]`, 2014 rules).
- **Imports:** when a file names a species' source book the Forge doesn't have, `compImport` won't use a same-named species from a different extra book; the species is made as homebrew. A vague source such as "Homebrew" counts as a book we don't have.
- Checks: `npm run test:rules-fixes-3`.

## Magic items on the sheet (C7 QA pass, 2026-12-08)

`src/app/13j-item-rules.js` holds the item rules the sheet works out for itself. `itemRuleOf(i, ref)` reads the built-in SRD item (never extra-book, custom or reference-only rows) and returns what it does:
- **Scores:** set to a number (Gauntlets of Ogre Power, Headband of Intellect, Amulet of Health, the Belts of Giant Strength) or add up to a cap (Belt of Dwarvenkind, the Ioun Stones). The 2024 Belt of Giant Strength and Ioun Stone have a Kind picker in Item details (`i.variant`, `ITEM_VARIANTS`); until one is picked the AC box warns. `effScore(c, a)` is the score after items (the higher of the item's and your own); `pcRecompute` builds `c.mods` from it, and the score box shows "16 with Ioun Stone". Hit points follow a Constitution item on and off (`itemHpApply`, `c.hpItemAdj`, cleared by `pcLevelTo`).
- **AC and spells:** Robe of the Archmagi (base AC 15 + DEX, +2 spell DC and attack), Staff of Power (+2 AC), the staffs' and Wand of the War Mage's spell attack bonus (`itemSpellBonus`).
- **Armor:** Elven Chain counts as trained; Mithral has no Strength need and no Stealth disadvantage. Barding is a mount's armor and never counts.
- **Weapons:** Sun Blade (finesse, radiant, +1d8 vs undead), Flame Tongue (+2d6 fire while lit: the Ablaze box in Item details, `i.lit`), Frost Brand, Mace of Disruption. +N ammunition adds its own attack rows ("Longbow with Arrows, +1", `itemAmmoRows`).
- **Winged Boots:** 2014 fly speed; 2024 a note (it costs a charge).
- **Weight:** a magic weapon or armor with no weight of its own uses its base item's (`invRowWeight`).
- **2014 Shield, +1/+2/+3:** missing from the SRD 5.1 data; `addLegacySrdShields` in `tools/ref-srd-items.mjs` adds them at build time with stable keys (`srd14_shield-N`). `data/items.json` is fingerprinted, so don't edit it.
- **Labels:** AC lines and attacks name the base item ("Armor, +1 (Chain Mail)"; `gearLabel`).
- **2024 starting equipment:** `REVISED_CORE_KITS` in `07a-classes.js` (SRD 5.2.1 option A for each class, with its gold `kitGp`), merged by `classData`.
- **Companion App import:** magic items in the gear list become catalog magic items (`impMagic`), keeping attuned and equipped.
- **Tracker loot:** only plain gear stacks when given to a character; magic, custom and charged items stay one row each.
- **Shops:** buy several at once (the number box on rows with more than one in stock; `itBuy(x, n)`).
- **Spells from items (IDEA-1):** wands, staffs and other items whose charge rules list spells (`spellChargeCosts`) show under Spells → From magic items (`itemSpellsHTML`, `itemSpellList`), even for characters who can't cast. Cast spends the charges through `itemChargeUse` (the same as Item details), never a spell slot. Set the item's charges in Item details first.
- Not done: Rod of the Pact Keeper (not in the SRD data), Ioun Stone of Mastery, Boots of Striding and Springing.
Tests: `npm run test:c7-items`, `test/item-rules.test.mjs`.

### Magic item QA pass (2026-12-08, `npm run test:item-qa`)

- **Attunement needs:** `inventoryAttunementRule(requirement)` turns an item's `att` text into a check (class, spellcaster, Dwarf or a Belt of Dwarvenkind wearer, good or evil, nonlawful, Moonblade's alignment and Elf/Half-Elf); `inventoryAttunementIssue` blocks, `inventoryAttunementNote` only warns ("Ask your DM") for needs the sheet can't judge (a deity, a sword's alignment). `characterAlignment` reads the free-text alignment ("LG", "neutral-good", "Good"). The 22 2024 SRD items that name a class, spellcaster or Dwarf carry the SRD 5.2.1 wording in `data/items.json`.
- **2014 passive effects:** item text is read for advantage, resistances and the like only when `rulesSource` is SRD 5.1. `SRD_PASSIVE_ITEMS` in `tools/ref-srd-items.mjs` adds the items checked against the SRD 5.1 text (Robe of the Archmagi, Staff of the Magi, Mantle of Spell Resistance, Spellguard Shield, Rod of Alertness, Cloak of the Bat, Holy Avenger, the Rings of X Resistance). Conditional benefits stay manual (Elemental Command rings, Boots and Cloak of Elvenkind); the item's ability box then says to apply them by hand. The 2014 Belt of Dwarvenkind's poison resistance for non-dwarves is in `itemResistanceTypes`.
- **Item spells:** the line shows the item's own save DC, or the character's DC and attack only when the item's spells use them. A character with no spellcasting uses 8 + proficiency bonus and +proficiency bonus (the SRD rule).
- **New dawn:** `itemDawnTargets`, `itemDawnAll` and `itemDawnAsk`. After a long rest the sheet asks whether a dawn has come (dawn is not a rest); the Inventory has a 🌅 New dawn button.
- **Starting charges:** a charged item given from the Items tab or Tracker loot starts full (`itemChargeStartFull`), or with its rolled amount (`chargeStart`: Necklace of Fireballs 1d6 + 3, Ring of Spell Storing 1d6 − 1). ⚡ Fill charges does the same for items with none tracked. Imported and hand-typed items wait, since they may be part used.
- **Necklace of Fireballs, Ring of Spell Storing, Pearl of Power:** `addSrdTrackedPoolContracts` in `tools/ref-srd-item-charges.mjs` (beads, stored spell levels refilled by hand, a once-per-dawn use).
- **Attuned count:** beside the Inventory heading (`inventoryAttunementHead`), a warning over the limit (`inventoryAttunementWarning`), and a toast naming any item unattuned on load and why.

## Origin feats for older backgrounds (C4 QA, 2026-12-09)

Under the 2024 rules, an older book's background that has no Origin feat of its own (Sentry, Court Servant, Con Artist and 21 others; `legacyOriginFeatBackground`) gets an "Origin feat" background choice (`legacyOriginFeatRules` in `13d-choices.js`). It lists the 2024 Origin feats the campaign's books allow, and is flagged on the sheet until it's picked. The pick goes through `backgroundChosenFeat` to `generateCharacter`'s background feat, so it stays through level-ups. Gestalt sheets don't offer this choice yet.

## Customized companions (player request, 2026-12-16)

`src/app/13l-companion-custom.js` lets a player change an artificer's Steel Defender (2014 `steel`, 2024 `steel24`) or Homunculus (2014 infusion `homunculus`, 2024 Homunculus Servant spell `homunculus24`) to the version their DM allows.

- **Where:** a Customize button on the companion's card on the sheet, and in the Homunculus Servant spell window. A 2024 character with the spell prepared gets its own homunculus card (`ccHomunculusCardHTML`), shown at spell level 2.
- **What can change:** name, size, AC, speed, a set HP maximum and/or extra HP, the six scores, a description, up to 10 effects (each with optional dice to roll as damage or healing) and one small picture.
- **How it's stored:** `c.companionCustom[key]`. `companionStats` is `companionRulesStats` with `ccApply` on top, so the fight window, rests and HP tracking all see the custom numbers. `ccGet` cleans the saved object on read (cached per object), and `pcIncoming` drops unknown keys and anything that fails the checks (`ccIncoming`).
- **HP:** when the maximum changes, a companion at full HP stays full; otherwise its HP is kept within the new maximum (`ccFitHP`).
- **Size:** pictures are shrunk to 192 px and must be under `CC_PIC_MAX`; a save that would take the sheet over `CC_SHEET_MAX` (below the server's 300 KB limit) is refused with a message.
- **Reset:** needs two presses and puts the rules stat block back.

Check: `npm run test:companion-custom`.

## The roll animation (2026-12-16)

`13c1-fx.js` (shared with the fight and spell animations; see below). `rollLog(c, e, fx)` calls `rollFx(e, fx)` after the roll is logged, the dock redrawn and the roll shared, so the animation can never hold a roll up. `rollFxPlan` turns the log entry into what to show: d20 tests use `e.d` and `e.mode` (both dice for advantage or disadvantage, the unused one dimmed; a natural 20 gets `nat20`, a natural 1 `nat1`; the total pops beside the die when it differs from the face). Damage passes `{ die }` from the weapon's dice as the `fx` hint (flat damage with no die doesn't animate); other numeric entries animate only when their label or note names a die (`2d10`). Those dice land blank and their total pops beside them. A wider critical range (`e.crit`) glows gold like a natural 20. Entries that aren't rolls (`"✦"`, `"↶"`, automatic failures) don't animate. The `fx` hint is never saved in `c.rollLog` or sent by `Portal.rolled`.

- Motion: a d20 is a real 3D icosahedron (20 CSS triangles, `d20Build`/`d20HTML`, opposite faces add to 21) thrown in from the left that tumbles to the middle of the screen and comes to rest on its rolled face (`d20Final`, `rollFxThrow`, Web Animations keyframes, about 0.9 s); other dice are still flat shapes, then a 220 ms pop, gold glow or red shake (`ROLL_FX_TIMES`; the shake runs on `.roll-fx` because the die's transform belongs to the throw). The result then rests about a second and fades. The picture is `aria-hidden` (the toast already says the result) and ignores the pointer.
- Only the screen that rolled shows it: nothing goes to the TV, the live table or other players.
- On or off: `fxOn()`, one switch for rolls, fights and spells. Reduced motion always turns it off. Otherwise `dmforge.fx.v1` ("on"/"off", set by "Animations" in the open roll dock or the fight window, `fxToggleHTML`), and with no choice it's on for laptops and off for phones (`FX_PHONE`, the same phone test as the sheet's).
- Check: `npm run test:rollfx`.

## Fight and spell animations (2026-12-16)

Also `13c1-fx.js`. One helper, `fx(kind, el, o)`, restarts a short class on an element and, for some kinds, floats an `aria-hidden` piece over it: `hit` (red flash and shake, `o.text` "−N"), `heal` (green, "+N"), `down` (a fading ☠), `turn` (a gold glow) and `spell` (the cast moment drawn by `fxBurst`). Everything but the spell and the roll is gone after 600 ms.

- Fights: `fightRender` ends with `fxFightRows(e, box, all, turnKey)`. It keeps each row's HP and the turn from the last drawing (`FX_FIGHT`) and animates only what changed, so every path (damage buttons, area spells, healing, undo, a hero's sheet) gets the same effect without hooking each one. The first drawing of a window (just opened, or reopened) and a minimized window only remember. Rows are found by `data-fkey`. The HP bar slides from its old width (`fxDrain`).
- Spells: `castGo` calls `fxSpell(school, ed, name)` once the cast went through (the character changed). For about 1.4 s it takes the middle of the screen (2026-12-17, owner: "more upfront"): a veil dims the page, a magic circle with the school's sign spins up, flashes and throws sparks, and the spell's name shows under it, all in the school's colour (`FX_SCHOOLS`: evocation orange burst, abjuration blue ripples, necromancy green, enchantment pink, conjuration gold swirl, divination pale ripples, illusion violet swirl, transmutation teal swirl).
- Nothing is saved with the encounter or the character, and nothing is sent to the TV, the live table or players' phones.
- Check: `npm run test:fightfx`.

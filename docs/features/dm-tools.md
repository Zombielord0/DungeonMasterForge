# DM tools: shops, random encounters, calendar, recaps, backup

Code: shops in `src/app/11-items-shops.js`; random encounters, the calendar and recaps in `05-tracker.js`; backup in `04-storage.js`.

Moved here from `CLAUDE.md` on 2026-11-17, unchanged except that `public/index.html` now means the files in `src/app/` (see "How the page is built" in `CLAUDE.md`).

## Shops (2026-11-15)

- **Making a shop.** `shopMake({type, size, level, seed, ed, rar?, amount?, moodIx?})` builds a shop from `IT.data`, and the same seed always gives the same shop. It returns `{seed, type, size, level, ed, name, label, keeper, mood, moodIx, stock, rar?, amount?}`, with each stock item as `{id, n, cat, g, kind, rk, r, att, w, gp, c, qty}` (`gp` is after the shopkeeper's manner).
  - **Shop kinds** are in `SHOPS` (`general`, `smith`, `bowyer`, `alchemist`, `magic`, `temple`). Each has a `gear` filter, a `magic` filter, and stock counts for village, town and city.
  - **Magic rarity (Automatic)** is capped by settlement and level: villages sell up to uncommon; towns up to rare from level 5; cities up to very rare from level 11.
  - **Options (2026-11-17):** `rar` (rarity ranks 0 to 4) stocks only those rarities and at least 2 magic items, for kinds with a `magic` filter. `amount` (`SHOP_AMOUNT`: small ×0.5, normal, large ×1.5). `moodIx` picks a `SHOP_MOODS` entry.
  - **Old shops stay the same:** with none of the options set, the random calls and the `makeRng` key are as before. The options join the key only when set. Don't change that order.
  - **Prices:** the shopkeeper's manner (`SHOP_MOODS`) scales them, and `shopNiceGp` rounds them.
- **Made in the World builder (2026-11-17).** `#itShopBtn` opens the World tab's builder on Shop (`wbStart("shop")`). It's hidden when `Portal.views` has no `world` (signed-in players). See `npcs-world.md` for the builder.
- **Saved shops.** A World place keeps the whole shop in `p.shop`: the `shopMake` result plus `markup` (percent, −90 to 500), `sale` (the last "For sale" text written) and, per stock item, `own` (the DM's own price).
  - `shopEnsure(p)` fills an older `p.shop` (params only) from `shopMake` on first open. The same seed gives the stock it always had. It marks the matching "For sale" section `auto`.
  - `shopPrice(s, x)` = `own`, else `shopNiceGp(gp × (1 + markup/100))`. `shopSaleText(s)` is the "For sale" list (in stock only, first 24).
  - `shopOpen(p)` sets `IT.shop = p.shop` (the same object) and `IT.shopPlace`, then shows the Items tab. `shopSave()` rewrites the `auto` "For sale" section only while it still equals `sale` (hand edits are kept), then `worldSave()` and `wpSyncOut(p)`. It does nothing if the place is gone.
  - The panel (`shopRender`): `#shopMarkup` (updates prices in place on input, saved 300 ms later), price inputs `[data-shopown=i]` (saved on change; ≤ 0 or empty clears `own`; `.shop-own` ✎ marks one), `#shopRestock` (`shopRestock`: new stock and seed, keeping name, keeper, manner, markup and `own` prices by id), `#shopWorld`, Buy `[data-shopbuy=i]`.
  - Buy calls `itBuy` with the shown price, and lowers `qty` only if the coins actually changed.
- **Tests:** `npm run test:shop` (`test/e2e/shop.cjs`).

## Random encounters (2026-11-15)

- **Building a fight.** `randomEncounter(rng, env, level, party, diff)` picks monsters from the 2014 Monster Manual data (`randMonsters()`, which reads `#monsterData`), filtered by their `env` tags. It sizes the group against `partyThr` with the usual `mult` multiplier, capped at 1.5× the target. It returns `{groups, hook}`.
  - When nothing fits, it falls back to the weakest monster that lives there.
- **On the page.** `randHTML()` draws the controls at the top of the Encounters tab: `#randEnv`, `#randDiff` and `#randRoll`, with the current choices kept in `RAND`.
  - `randRoll(c)` creates the encounter with `kind:"random"` and the hook in its notes, and takes AC and HP from the Monster Manual.
- **Places** are listed in `RAND_ENVS`; the hooks in `RAND_HOOKS`.
- **Tests:** `npm run test:random` (`test/e2e/random-enc.cjs`).
- **Since 2026-12-08 (C6 QA pass):** `randomEncounter(rng, env, level, party, diff, pool, ed)` aims inside a window: for 2014, at or above the asked line and under the next one (with `mult(n, party)`); for 2024, within the asked XP budget (`partyBudget`) and above the one below, with no multiplier. The difficulty picker shows Low / Moderate / High in 2024 campaigns (`randDiffs`, `randDiffNow`).

## Encounter difficulty by rules edition (2026-12-08, C6)

- `encMath(c, e)` rates 2014 campaigns, and campaigns with no rules chosen, with the DMG multiplier; `mult(n, party)` moves one step up for parties under 3 and one step down for 6 or more (DMG p. 83).
- 2024 campaigns (`normalizeSourceRules(c.sourceRules).edition === "2024"`) use the SRD 5.2.1 XP budget (`BUDGET_2024`, `rateXP2024`): `adj` equals `raw`, the rating is Low, Moderate, High or Beyond High, and `revised: true` changes the wording to "2024 XP budget".
- `makeEnemies` takes AC, HP, CR and XP from the campaign edition's stat block (`editionFoe`) and sets `statEdition` and `statRef`. `foeAC` reads "15 with mage armor" as 15.
- `monByName(pool, name)` finds a stat block by exact name, or by a unique case-insensitive name among SRD rows, so the generator's "Mummy lord" opens the Mummy Lord.
- Fight-window damage: `fightDefenseParse` reads a defense line clause by clause. Plain damage types apply; a type named in a qualified clause ("…from nonmagical attacks") is left to the DM; a clause with no damage type leaves everything to the DM. Summoned allies' lists work too.
- **2024 monster data:** defenses, condition immunities and "Medium or Small" sizes were checked against SRD 5.2.1. The corrections are in `tools/srd-2024-monster-fixes.json`, which `tools/convert-srd-monsters.py` applies, so a re-run keeps them.
- **Which rules:** `campaignEdition(c)` is the campaign's chosen rules, else "2024" when every party character with a sheet uses 2024, else "2014". `encMath`, `editionFoe` and random encounters (`randRoll`, `randEd`) use it.
- **Gestalt ratings** (`gbEncMath`, through `encMath(c, e, { classic: true })`) use the 2014 maths in 2024 campaigns too; the line says so (`gbStdLabel`: "Standard rating Hard (2014 rules)").
- **The Adventure generator** still plans with the 2014 maths (saved plans are rebuilt from their seed, so its picks can't change). `buildEncounter` and `buildClimax` now return `xp` and `party`, and `encHTML`/`encLine` add the 2024 budget rating (`encRating2024`); older saved plans without `party` show only the 2014 one. One-shot scenes now pass the campaign to `newEncounter`.
- **Random encounters** mix in a second kind about 40% of the tries (a stronger leader or a weaker follower from the same place). `randomEncounter` returns `groups` (strongest first), `monster` (the main kind) and `mons` (name → stat block).
- **C6.4 (2026-12-08): lair actions and 2024 names.** The Boss & Lair box's "Add suggested lair actions" (`bossAddSuggested`) fills an empty kit with three lair actions written for the Forge (`LAIR_SUGGEST`, by creature type: dragon, undead, fiend, aberration, fey, elemental, else generic; `bossLairSuggest` sets the DC from `CR_REC_TABLE` and damage from the CR). In 2024 campaigns `editionFoe` uses the 2024 stat block when the free 2024 rules renamed a monster (`RENAMED_2024`: Goblin → Goblin Warrior, Thug → Tough, Veteran → Warrior Veteran…); the encounter keeps the old name. `fightEditionNote` tells the DM when a foe still uses 2014 stats (no 2024 version, such as the Orc, or an encounter made earlier). `fightMonster` now prefers `campaignEdition(c)`.
- **C6.3 (2026-12-08): summoned creatures in fights.** `10g-summon-creatures.js`. Casting Animate Dead, Create Undead, Find Familiar, 2014 Find Steed, or the 2014 Conjure Animals / Woodland Beings / Minor Elementals / Elemental / Fey / Celestial from the sheet (`castGo`) shows an "Add to the fight" card (`summonCreatureHTML`, `[data-summon-creatures]`): pick the encounter (Active only), the creature (`summonCreatureOptions`, SRD stat blocks within the spell's CR limit) and how many (the slot's maximum). `summonCreatureRecords` adds real foe records with `summoned.creature: true`, so they keep their stat block (`allyStatic(m)` is true only for summons *without* one: spell spirits and tracked allies). They're allies (no XP). With `summoned.ownInit` they take their own place in the turn order (familiars, animated dead, 2014 conjured groups, one roll per group); steeds act during their owner's turn. A cast joins once (`castId`). 2024 Conjure spells are area effects and only get a note (`summonCreatureNote`). Companion cards (`10-monsters.js`) have "⚔ Add to fight" (`compFightAdd`, `compFightRecord`): one record per card; HP isn't copied back to the sheet. Not done: several creature kinds from one cast (add the rest by hand) and book-specific scaling.
- **C6.2 (2026-12-08): conditional defenses.** The fight window's Mixed damage box asks for the damage source (Other / unconfirmed, attack hit with magic not known, nonmagical weapon hit, magical hit, a spell) and the weapon's metal (`#fightMaterial`: silvered, adamantine, cold iron). `fightClauseRule` reads each qualified clause of a defense line ("from nonmagical attacks not made with silvered weapons", "from attacks not made with cold iron weapons", "from magical weapons", "damage from spells") and `fightClauseApplies` decides it for that hit: true, false or null (the DM decides; "Other / unconfirmed" always leaves qualified clauses to the DM). "Cold iron" is a metal, not cold damage. `fightSeeTraits` follows a "see Swarm Resilience" line to the named trait and uses the damage defenses it states, unless the trait depends on circumstances or a choice. Of the 554 monsters with such lines, 530 are now worked out; 24 still need the DM (who wields the weapon, the moon, a choice). Heavy Armor Master counts a magical attack hit in the 2024 rules. Tests: `test/c6-qualified-defenses.test.mjs`.
- **C6.2 (2026-12-08): each foe's turn.** `05d-foe-turns.js`. The fight window's Turn tracker shows Action, Bonus action and Reaction (used or ready) and the foe's limited powers from its stat block (`foePowers`: `bossResourceSeed`'s Recharge, X/Day and spellcasting uses, plus "Recharge after a Short or Long Rest"). A used-up power's Use button is disabled and `foePowerUse` refuses it. At the start of the foe's own turn (`fightOnTurn` → `foeTurnStart`) its three actions come back and each spent Recharge power rolls a d6. State: `m.econ` (in `COMBAT_FIELDS`, so Undo covers it; cleared by Reset). A boss's own powers stay in the Boss & Lair box.
- **C6.3b (2026-12-08): several kinds per cast, and book summoning spells.** A cast can be split across kinds from the same "up to N" group (`summoned.cap`): 4 Wolves and 4 Giant Badgers from Conjure Animals, 2 Skeletons and 3 Zombies from Animate Dead. Later batches share the first initiative roll and go to the same fight; the card counts down what's left. `SUMMON_EXTRA_SPELLS` (checked against the spell's `src`) covers 14 open-licensed summoning spells whose creatures are in the Forge's lists, with each spell's own scaling: Animate Ghoul, Animate Greater Undead, Conjure Beast Pack (one kind only), Conjure Construct, Conjure Fey Hound, Conjure Greater Spectral Dead, Conjure Minor Voidborn, Conjure Scarab Swarm, Conjure Shadow Titan, Conjure Spectral Dead, Conjure Undead, Conjure Voidborn, Create Ring Servant and Summon Eldritch Servitor. `prefer` picks a creature's book when two lists share a name (the Nightgaunt). Book creatures come with the extra monsters, so the card loads them first (`dmLoadExtraMonsters`). Not covered: spells whose creature isn't in the lists (Conjure Forest Defender), spells with their own stat block in the text (Conjure Minor Fiends) and the Manabane swarm's reduced HP.
- **C6.1 (2026-12-08): the legacy monster book references (1,008, now 1,136).** They are Wizards of the Coast books outside the SRD (Mordenkainen's, Volo's, Fizban's and others). On 2026-12-16 the owner added the 128 monsters from the 2014 Monster Manual that aren't in SRD 5.1 (Beholder, Mind Flayer, Displacer Beast and the rest) the same way: book `mm-2014` in `data/extra-books.json`, the book page, numbers-only details like the 1,008 (no rules text), and a description under `mm-2014` in `data/reference-monster-notes.json`. The owner chose no stand-in for these ( `NO_STANDIN_BOOKS` in `tools/ref-standins.mjs`); the Compendium shows "A short summary. See the sourcebook for the full rules." Each shows its exact book and page in the Compendium (the `refLocators` check in `test:c6-monsters`), with its numbers-only details, and stays reference only. Their stat blocks and text can't be published here, so there is nothing more to recover; the 17 reference-only rows without descriptions stay as the owner chose.
- **Descriptions and free stand-ins (owner, 2026-12-08).** The owner asked for the book stat blocks; that was declined (Wizards content outside the SRD can't be published, whatever the owner allows) and the owner chose instead: (1) a short description in our own words for each of them, and (3) a free stand-in. Descriptions are in `data/reference-monster-notes.json` (book code → name; written for the Forge, never copied or closely paraphrased), joined as `sum` by `tools/ref-monster-notes.mjs`; a creature reprinted in Monsters of the Multiverse is written once under `mpmm` and the older book's row uses it. Stand-ins come from `tools/ref-standins.mjs`: for each 2014 monster reference with a challenge rating, the closest playable SRD 5.1 or open-licensed extra-book monster by creature type, CR, size and a shared name word (fixed, repeatable), joined as `standIn: {n, src}`; rows with no CR get a name match only (Medusa, Simic Merfolk, the dracolich), and scaling spirits and class companions get none. The Compendium shows it under the reference (`compendiumStandInHTML` in `13g-compendium.js`), loading the extra monsters when the stand-in is from a book. Checks: `test/ref-standins.test.mjs` (all 1,136 described, every reference with a CR outside the 2014 Monster Manual has a stand-in that exists) and the `standIns` line in `test:c6-monsters`.
- **Mage armor:** the guide line shows "AC 15 (12 without mage armor)" when `foeAC` differs from the stat block's base AC.
- **Companions:** `compKinds` gives the beast list only to a 2014 Beast Master. 2024 Find Steed is a summon card (`SUMMON_SPIRITS["Find Steed"]`, `singleAttack`), tracked with "Track summoned ally". Pact of the Chain adds `CHAIN_FAMILIARS`. The companion picker opens on the character's edition.
- **Tests:** `npm run test:c6-monsters`.

## Calendar and weather (2026-11-15)

- **Data.** `c.cal = {day, min, climate, season, weather, log}`. `calEnsure(c)` creates it, `calAdvance(c, minutes, note)` moves the clock and rolls each new day's weather, and `calLog` keeps the 200 most recent entries.
- **Weather.** `calWeather(seed, day, climate, season)` follows the usual d20 tables for temperature, wind and precipitation, seeded by campaign and day. It returns `{day, f, sky, text, effects}`.
  - `effects` holds the rules text for strong wind, heavy rain or snow, extreme cold and extreme heat.
  - Climates are in `CAL_CLIMATES`; the season changes every 91 days (`calSeason`).
- **On the page.** The Campaign Tracker has a "Calendar" sub-tab (`calHTML`), with `data-cal` buttons and the `#calClimate`, `#calSeason` and `#calDay` fields.
- **Tests:** `npm run test:calendar` (`test/e2e/calendar.cjs`).

## Session recaps (2026-11-15)

- **What goes in.** `recapMake(c)` collects everything since `c.recapAt`, and returns `{text, empty, mark()}`:
  - fights with status Done or with XP awarded, unless they have `e.recapped`
  - quests that are Completed or Failed, unless `q.recappedAs` already matches their status
  - chapters that are done, unless they have `ch.recapped`
  - loot with `givenTo`, unless it has `l.recapped`
  - calendar log entries newer than `c.recapAt`
- **Marking.** `mark()` sets those flags plus `c.recapAt` and `c.recapDay`, so the next recap only has what's new.
- **On the page.** `recapWrite(c)` adds `{title:"Session N", num, date, summary}` to `c.sessions` (newest first). `recapBarHTML()` adds the `#recapBtn` bar to the top of the Sessions tab.
- **Tests:** `npm run test:recap` (`test/e2e/recap.cjs`).

## Backup and restore (2026-11-15)

- **💾 Backup** (`#backupBtn`, beside the storage badge) appears only in browser-only mode; `setBadge` hides it when `Store.mode === "db"`. It opens `#backupModal`.
- **The file format:** `{app:"dmforge-backup", v:1, made, data:{key: raw localStorage string}}`, holding the keys in `BACKUP_KEYS`.
  - **When you add a new kind of saved data, add its key to `BACKUP_KEYS`.**
  - Settings are left out on purpose: offline mode, the header, What's new, and the portal's keys.
- **Functions:** `backupMake`, `backupSummary`, `backupInfo`, `backupOpen`/`backupClose` and `backupRestore(file)`.
  - Restoring checks the `app` marker, asks with `confirmBox`, writes every key in `BACKUP_KEYS` (removing ones the backup doesn't have) and reloads.
  - The last download time is kept in `dmforge.lastBackup`.
- **Downloads:** `saveFile` now falls back to a normal browser download (Blob and `<a download>`) when the Claude `downloads` helper isn't there. Before this, Download PNG and Export JSON did nothing on the website.
- **Tests:** `npm run test:backup` (`test/e2e/backup.cjs`).
- **Pictures (2026-11-17):** backups are `v: 2` with `images: {key: data URL}` for every picture in `MAPIMG` (imported maps and NPC pictures; `MAPIMG.all()` and `MAPIMG.clear()`). `backupMake` is async. The window counts pictures and their size. Restoring a v2 backup clears the picture store and puts the backup's pictures back; a v1 backup keeps the pictures that are there (and says so).

## Treasure hoards (2026-11-19)

- `src/app/11b-hoard.js`. `hoardRoll(tier, seed, ed)` gives `{tier, seed, ed, coins:{cp,sp,gp,pp}, groups:[{kind:"gem"|"art", name, each, qty}], items:[magic item records from IT.data]}`. Tiers are challenge bands 0–4, 5–10, 11–16, 17+ (`tierOf(level)` for a campaign).
- The numbers and lists (`HOARD_COINS`, `HOARD_TREASURE`, `HOARD_MAGIC`, `HOARD_GEMS`, `HOARD_ART_*`) are the Forge's own, not the DMG tables (not in the SRD). Magic items come from the chosen edition's rules data, weighted by rarity per band; with too few items of a rarity (the SRD has very few commons) it steps up a rarity, then down. No item twice in one hoard. Artifacts and unpriced items are left out.
- `hoardToLoot(c, H)` adds one Loot entry for the coins, one per gem or art group and one per magic item (`{id, item, holder, value, notes}`), so Give on the Loot tab hands them out.
- **Items tab:** `#itHoardBtn` opens `#itHoard` (`HOARD.H`, campaign picker `HOARD.camp`). **Campaign Tracker → Loot:** `[data-hoardopen]` rolls `HOARD.T` for the campaign's level, shown above the list, and adds to that campaign.
- **Encounters (2026-11-19, owner's request):** a hoard can be for an encounter (`H.enc`). The panel's Encounter menu (Items tab: of the chosen campaign; Loot tab: of this campaign) and each encounter card's **💰 Hoard** button (`data-ea="hoard"`) set it; `hoardEncTier(e)` picks the band from the encounter's toughest monster (or its level). `hoardToLoot` then adds `encId` and "From <encounter>" to each Loot entry and appends a one-line summary to `e.treasure`, which the encounter card shows.
- **Layout:** `.hoard-top` (title and ✕), `.hoard-ctl` (band and Roll again, wrapping on phones), `.hoard-dest` (campaign and encounter), `.hoard-acts`. `test:hoard` checks everything fits a 360px phone.
- Check: `npm run test:hoard`.

## The fight window (2026-11-25)

The owner asked for condition drop-downs for foes and heroes in a fight, and reminders for concentration and spells' saves. They then chose a full-screen fight window. Design: `docs/superpowers/specs/2026-11-25-fight-window-design.md`. Code: `src/app/05b-fight.js`. Check: `npm run test:fight`.
- **Opening:** **▶ Run fight** on an encounter card (`data-fopen`). The window (`#fightWin`) sits on `<body>` and runs the encounter's own handlers (`encClick`, `onEncField`), so `data-ea` (roll, next, dmg, heal, tv, undo) and `data-ef` (heroes' initiative) work in it over any tab. `renderTracker` and `rerenderEnc` redraw it. Close it with ✕ or Esc.
- **Animations (2026-12-16):** hits, healing, a foe dropping and the new turn get short effects on the DM's screen only (`fxFightRows` in `13c1-fx.js`, called at the end of `fightRender`; rows carry `data-fkey`). The "Animations" switch sits beside Group by monster. See `docs/features/characters.md`, Fight and spell animations.
- **Creatures** are keyed `foe:<enemy id>` and `pc:<party id>` (`fightWho`, `fightAll`).
- **Conditions:**
  - foes keep `m.conds` (`{id, k, ends, save {ab, dc}, src {by, name, spell}, castId, untilRound, seenStart}`);
  - heroes' conditions go on their sheet (`c.conds[k]`, or `c.exh` for Exhaustion) through `pcPersist`, with the details in `e.pcConds[partyId]`;
  - the old free-text `m.cond` shows as a note chip.
- **Reminders** (`e.prompts`), answered one at a time with Saved / Failed or Kept / Lost:
  - `fightOnTurn` (called from both Next turn paths) asks for end-of-turn and start-of-turn saves, ends "next turn" conditions, and ends conditions whose rounds have run out;
  - `fightOnFoeDamage` asks a concentrating foe for a CON save (DC max(10, half the damage)), and ends its cast at 0 HP;
  - a hero's `concCheck`, set by the sheet when damaged, shows as a reminder too.
- **Casts** (`e.casts`): adding a condition with a caster, a spell and Concentration records `{by, spell}`. A foe gets `m.conc`; a hero gets `concStart` on their sheet. A new concentration spell ends the caster's last one. `fightEndCast` removes every condition from that cast. `fightSync` ends casts whose hero stopped concentrating anywhere, or whose foe is down.
- **Filled in for you:**
  - `fightCasterDC`: a hero's `c.spell.dc`, or "spell save DC N" or "DC N" in the monster's stat block;
  - `fightSpellInfo`: the save from `sv` or the wording, the first condition named in the text, end or start saves from "end/start of each of its turns", concentration from `co`, and rounds from the duration;
  - `fightCasterSpells`: a hero's prepared spells, or the spells named in the monster's stat block.
- **Undo** (`combatSnapshot`) now covers foes' `conds` and `conc`, and the encounter's `prompts` and `casts`. Heroes' sheet conditions aren't undone.
- **Unchanged:** the TV and players' phones still get only names, whose turn, and Bloodied or Down.
- **The TV's turn order** (2026-11-25, owner's request) shows each creature's condition names: `tvInitRows(c, e, { conds: true })`, with foes' from `m.conds` and heroes' from `e.pcConds` and their sheet. It never shows a foe's free-text note. Players' phones (`turnsNow`) don't get conditions.
- **Closing the TV window** (noticed within 2 seconds), or Stop, calls `hostOffReset`. That clears `HOST.enc` and `HOST.atlas`, returns a handout to the map, and redraws the Tracker or World, so every TV button reads Show on TV again.
- **From the Dungeon Map** (2026-11-25, owner's report): a room's **Run this fight** (`mapRunEncounter`)
  - reuses that room's unfinished fight (same map name and room), or adds one;
  - rolls the monsters' initiative if nobody has any (round 1, turn set, `fightOnTurn`);
  - puts it on the TV whenever hosting, replacing any other fight;
  - opens the fight window over the map.

  The window is attached to `<body>` (z-index 62, above the map's Run at 60) and runs the encounter's own handlers itself: `encClick` (the Tracker's `data-ea` handler, now a named function) and `onEncField`. That way it works over any tab. Esc closes the fight window before the map's Run.

## Area effects and heroes' turns (combat C8, 2026-12-08)

Tracker issue #34's ChatGPT scorecard, C8.1 to C8.4. Code: `src/app/05e-area-effects.js`, `src/app/13k-cast-undo.js`. Checks: `npm run test:c8-combat`, `test/c8-combat.test.mjs`, and the "C8.4" API test.

- **💥 Area effect** (fight window top bar, `data-farea="open"`): name, damage (dice or a number), damage type, source (a spell, or something else for conditional defenses), save and DC, half or none on a success, one shared roll (rules as written) or one each, and who's in the area (foes ticked, heroes not). The panel replaces the details column while open; its state is `FIGHT.area` (this window only, never shared). `areaReadForm` keeps typed values across redraws.
  - Saves use `fightSaveTargetSpec`/`fightSavePreview` (conditions, exhaustion, item bonuses). A target whose save bonus can't be read waits for the DM's pick. Every result can be changed by the DM.
  - **Order:** the save halves (rounding down) or zeroes the damage, then **Evasion** (DEX saves for half only: none on a success, half on a failure; `areaEvasionPC` reads the Evasion feature, a species trait or Superior Hunter's Defense; `areaEvasionFoe` an "Evasion" trait; never while incapacitated), then defenses: `fightTypedFoeDamage` for foes, `pcTypedDamageDefenses` for heroes (applied for real by `actApply`, with Arcane Ward). A defense the Forge can't read asks the DM for a final amount; a typed final amount always wins.
  - **Legendary Resistance** on a foe's failed save (`fightLegendaryResistance`), marked on the row and spent at Apply, in the same undo step as the foes' damage. **2024 Lucky** rows wait so the player can roll with advantage; **2014 Lucky** (`fightResourceSave(…, "lucky14")`) rolls another d20 after the save and keeps the better die (also on the fight's save reminders); **Indomitable** rerolls a failure. Resource spends go in the undo history.
  - **Apply** puts all ordinary foes in one undo step, and each companion and hero in their own.
- **Sheet area spells** (`actAoeDialog`/`aoeApply`) now pass the damage type, so foes' resistance, immunity and vulnerability apply (`actApply` foe path, Elemental Adept skips resistance with `bypassType`), and heroes and foes with Evasion get it (`aoeTargetEvasion`).
- **Heroes' turns:** Action, Bonus action and Reaction chips in a hero's details (`pcTurnHTML`), saved as `e.pcEcon[partyId]` (an `ENCOUNTER_STATE_FIELDS` entry, so Undo covers it), cleared at the start of that hero's turn (`fightOnTurn`) and on Reset.
- **Concentration:** heroes concentrating from their sheet (not through the fight's condition form) show in the Concentration box as "(cast from the sheet)" (`fightSheetConcentration`).
- **Undo a cast:** `castGo` records which top-level character fields the cast changed (`castUndoTake`; not the roll log). **↶ Undo <spell>** on the Spells box and in the spell's result window puts them back, only while each still holds the cast's value (`castUndoReady`). Damage already applied to others stays; the fight's Undo covers that.
- **Permissions (C8.4):** `fightCanChangePC` (and `Portal.canChangeSheet` in `src/portal.js`): signed in, the DM may change party sheets and their own, a player only their own. `actApply` refuses other sheets, and the area form greys those heroes out. The server already refuses such saves; the API test pins that, and that the phones' turn order drops anything but names, whose turn and Bloodied or Down.


## The campaign outline (2026-12-17)

From a player's feature request ("Campaign Outline"): each chapter on the Tracker's Overview has an **Outline**, a tree of entries under it (`src/app/05e-outline.js`, check `npm run test:outline`).

- Saved on the chapter: `ch.outline = [{ id, kind, title, done, note, fold, kids: [...] }]`. Older chapters have none; `outlineList` treats a missing or odd list as empty, so no migration is needed. It travels with the campaign (account saves, backups, campaign files).
- Kinds are `OUTLINE_KINDS` (Story beat, Objective, Side quest, Sub-plot, Active thread, Clue, Event, NPC moment, Note), each with an icon. Unknown kinds show as Story beat.
- Row: fold arrow, done box, the kind's icon (opens the details: type, Move out / Move in, notes), title, then ▲ ▼ + Child ✕ (shown on hover or focus on laptops, always on touch screens; on screens 600 px wide or less they show under the selected or focused row). Clicking a row's empty space also opens its details.
- Keyboard, in a title: Enter adds the next entry, Shift+Enter one underneath, Alt+↑/↓ moves it, Alt+←/→ moves it out or in.
- At most `OUTLINE_MAX_DEPTH` (6) levels under a chapter. Removing an entry with a title, notes or entries under it asks first.
- Done entries with a title join the next **session recap** under Story ("Side quest done: …"), flagged `recapped`; unticking clears the flag.
- DM only: the outline never goes to the players' Journal, phones or the TV. The one way out is the recap: titles of done entries go into the recap text, which players see once it's saved unless the session is hidden from them (notes never do).

## Hiding enemies (2026-12-18)

An enemy can be hidden from players until the DM reveals it. `m.hidden` on the encounter's enemy; `e.hideNew` makes enemies added later start hidden. Buttons (`data-ea="hide" | "hideAll" | "revealAll"`, `foeHideBtn`, `foeHideBarHTML`) are in the Tracker's encounter and in the fight window; `foeHideApply(e, list, on)` sets the flag and hides or shows the enemies' tokens on the open map. `tvInitRows` leaves hidden enemies out, which covers the TV, players' phones, the presentation window and the live table's fight; `tokenView` marks a hidden enemy's token hidden on any map, so `tokenPublic` and `liveSceneFor` never send it. The DM sees everything, tagged "Hidden from players". Check: `test:hidefoes`. A hidden boss's lair clocks and map markers are left off the players' pictures too (`bossPublicClocks`, `bossMapMarkers`).

## Encounters QA additions (2026-12-19)

- Actions (`encClick`, `data-ea`): `dupEnc` (Duplicate encounter, under More), `dupMon` (＋1), `prev` (Previous turn, `combatRecord` so Undo works), `partyLevel` (level from saved sheets), `revealOnTurn` (`m.revealOnTurn`, applied in `fightOnTurn`), `legres` and `legact` (`m.legLeft`, `fightLegendaryActionMax`, refilled in `fightOnTurn`).
- Hide, reveal, `legLeft` and `revealOnTurn` are in `COMBAT_FIELDS`, so Undo covers them.
- The open fight is remembered in `sessionStorage` `dmforge.fightOpen.v1` (`fightRemember`, `fightRestore`); this tab only, not in backups.
- Every way of adding an enemy late goes through `encLateJoin` (initiative, group roll, hidden) and `encNumberBase` (numbering). Check: `npm run test:encqa`.

## Items QA follow-up (2026-12-20)

- **Gestalt heroes get items.** `itemRoster()` and `itemPCById()` (`09-character-sheets.js`) list every saved sheet, Standard or Gestalt; the Items tab (`renderItTargets`, `itGive`, `itBuy`), shops, hoards (`hoardGive`) and the Tracker's Loot "Give to…" use them. Both kinds keep `c.inv` and `c.coins`.
- **Custom items that cast a spell** get a charge contract from `ciSpellContract` (`maxCharges`, `chargeRecharge`, `spellChargeCosts`, `spellSaveDC`), carried in `inventoryRulesSnapshot`. The spell name must match a known spell; scrolls and single-use items get none.
- **Magic item weights** are filled in at load by `itMagicWeight` (`11-items-shops.js`): "weighs N pounds" in the item's text, else the Player's Handbook weight of a wand (1), rod (2), staff (4) or potion (½ lb). Never invented for anything else.
- **Selling back** (`invSellGp`, `invSell`): the 🪙 button on a sheet row pays half the row's value into the purse and removes one.
- **Custom builder** has Weight and Price (gp) boxes (`d.w`, `d.price`).
- Check: `npm run test:item-qa3`.
- **Foe loot:** a Down foe's row in the fight window offers `data-ea="foeloot"`; it adds a "Loot from <foe>" entry to the campaign's Loot and sets `m.looted`.
- **Plain charges:** the builder's "Has charges" property (`k: "charges"`) gives `chargeActions` through `ciSpellContract`, with the same Uses choices as spells.
- **Item art on the sheet:** each inventory row has `data-invart`; `invArtFill` (`13g1-monster-art.js`) fills it from `itemArtForCard`.
- **Gestalt sell:** `data-gbsell` in `gestaltGearHTML` calls `invSell`.
- Check: `npm run test:item-qa4` (and `test:item-qa3`).

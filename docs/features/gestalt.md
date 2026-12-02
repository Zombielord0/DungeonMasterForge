# Gestalt characters

Gestalt is a house-rules option (2024 rules only): a character advances in two classes at once, Class A and Class B, with one character level. The rules source is the owner's `Gestalt_Campaign_Rules_2024.pdf`. The full specification and decisions are in `docs/gestalt/design.md`, and every task with its evidence is in `docs/gestalt/progress.md`. Phase 13 (multiclassing inside a track, with the DM's permission), Phase 14 (Gestalt villains in the monster builder) and 4.22 (the DM's rulings) are done.

## For players and DMs

- **Making one:** Characters → Build step by step → tick **Enable Gestalt Rules** (2024 only), choose a variant (Restrained, Balanced, Heroic), then Class A and Class B. Both need their multiclass prerequisite (13). Each class takes its subclass at level 3. Hit points use the larger Hit Die; saves, skills and feats follow the variant.
- **The sheet:** both tracks, features by source with how each is used and how it stacks, a Warlock's Eldritch Invocations section (✧ Invocations, the Standard sheet's `invocationsSecHTML` on the Gestalt view), resources by class, one Concentration, the turn tracker (one action, one spell slot a turn, Action Surge, Rage, Sneak Attack), attacks from equipment, spells by class with separate DCs, and slot pools by variant.
- **Levelling:** both tracks move together, one level at a time (subclasses at 3, Hit Die rolls, feat picks). With the DM's permission a track can take a new class when levelling (PDF §16.1): each class then goes by its own level.
- **Campaigns (DM, Tracker → Sources → Gestalt rules):** which characters are allowed (Standard, both, Gestalt only), which variants, approval for new Gestalt characters, gritty resting, encounter weights, homebrew classes allowed as Gestalt classes, whether 2014 subclasses are allowed, and the DM's rulings on interactions the rules leave to them (shown on players' Gestalt sheets). These apply to the party only: a player's character is their own until they add it to the party, so anyone signed in can build any Gestalt character. The server checks a character when it joins the party and while it's there.
- **Encounters:** cards show the rating for the actual party (a Gestalt character counts as ×1.25 to ×2 by its level, from the PDF's §12) beside the Standard rating, with suggestions. XP awards don't change.
- **Files:** ⬇ Save as file on any sheet; Import character reads it back (with its homebrew). A 2024 file from another app with two classes at the same level can be imported as Gestalt. ⇄ Convert to Gestalt on a Standard 2024 sheet makes a Gestalt version; the original stays.
- **Villains (DM):** Monsters → Build → Gestalt villain: two classes and a level, tick class abilities and Add to the stat block. The monster's own actions stay; Boss phases open in Run It as its hit points fall. ⬇ Save as file / Open a monster file move one monster between devices.
- **Rules reference:** Compendium → Other rules → "Gestalt …" entries.

## For developers

| Where | What |
| --- | --- |
| `src/character-progression.mjs` | The shared rules (browser as `GP` / `CharacterProgression`, and the campaign API): the record check (`gestaltRecordError`), build, levelling, slots, play state, campaign rules, encounters, homebrew class rules (`withClassDefs`, `classDefFromHomebrew`). |
| `src/app/07d1-gestalt-builder.js` | The builder's Gestalt mode (`CB.gestalt`, `gbRecord`, `gbCreate`, `gbEdit`), and `gestaltSheetHTML`. |
| `src/app/07d2`–`07dc` | Stats, features, stacking, spells, levelling, sheet, play, turn, fight window, gear, encounters. |
| `src/app/07dd-gestalt-homebrew.js` | Homebrew classes in tracks, the DM's approval list, the Compendium entries. |
| `src/app/16a-character-file.js` | Character files, Import as Gestalt, Convert to Gestalt. |
| `src/app/10c-gestalt-npc.js` | Gestalt villains in the monster builder (`GN_ABILITIES`, `gnApply`), boss phases, monster files (`monFileMake`, `monFileRead`). |
| `netlify/lib/api.mjs` | Saves run `gestaltRecordError`, `gestaltCampaignError` and `gestaltHomebrewError`; the journal carries `gestaltRules` and the server-written `gestaltLog`. |

The record: `ruleset: "gestalt"`, `rulesVersion: 1`, `gestaltVariant`, `characterLevel`, `classTracks` (A and B, one class each, subclass ids `2024|source|Class|Name`), `gestaltBuild` (abilities, saves, skills, hp, feats, expertise, AC base), `gestaltOptions`, optional `gestaltClasses` (homebrew class rules) and `gestaltConvertedFrom`, and play state (`gestaltUsed`, `conc`, `hpCur`, `hpTemp`, `gestaltTurn`, `gestaltRage`, `gbItemSpent`, `gestaltCreated`).

**Rules worth knowing:**
- Never use `c.level` or the sum of class levels for a Gestalt character; use `totalLv(c)` (the character level) and `gbTracks(c)`.
- A Gestalt character's ruleset can't change in place (the API refuses it); conversion makes a new character.
- Anything new on the record needs a check in `gestaltPlayError` (or the build check), because the server refuses records it can't validate and other players see them.

**Checks:** `npm run test:gestalt-…` (foundation, builder, stats, features, stacking, spells, level, sheet, play, turn, fight, gear, campaign, encounter, data, homebrew, transfer, matrix, multiclass, npc) and the `test/gestalt-*.test.mjs` unit tests in `npm test`.

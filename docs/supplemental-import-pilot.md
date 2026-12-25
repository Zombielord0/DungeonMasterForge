# Supplemental catalog import preview: spells

- Base: PR #48 at `b5483c86ca17f3674af7c10cef4e0a1620b50d50`. The prior pilot had ten entries and is included in the totals below.
- Input: owner-supplied `forge-missing-content.zip`, SHA-256 `50d4b656b72dddc16d0381bf5e76b8cc97b1c2b40c3c3aed30a588a31b49dae3`, member `missing-spells.json` and exact linked item/creature records. The archive, raw export and images are not shipped.
- **69 input = 20 native printings (10 pilot + 10 further) + 17 already-present legacy aliases + 17 revised alias holds + 15 setting-access holds.** All 20 are printings of the 2014 rules. Books: Astral Adventurer's Guide (2), Acquisitions Incorporated (7), Adventures in the Forgotten Realms: A Verdant Tomb (1), The Book of Many Things (3), Icewind Dale: Rime of the Frostmaiden (2), Lost Laboratory of Kwalish (3), Sigil and the Outlands (2).
- The 10 further printings are Create Spelljamming Helm, Linked Glyphs, Spirit of Death, Create Magen, Frost Fingers, Flock of Familiars, Galder's Speedy Courier, Galder's Tower, Gate Seal and Warp Sense. All existing SRD and Forge supplemental slots are retained. The ten pilot entries keep their pages and catalog identities; three received explicit manual royalty notes.
- The 17 named 2014 Player's Handbook records already direct users to an existing playable SRD spell. Their 17 revised counterparts each have an equivalent canonical SRD 5.2 spell, but require exact source-alias support to be added as named references without creating a second prepare or import result. No alias replacement or second playable row was added.
- All 15 Explorer's Guide to Wildemount entries are Dunamancy records with no class access data in the supplied export. The current standalone preparation control allows an off-list spell after warning, so a class-empty playable row is not sufficient isolation. Retain these for explicit setting-access work. Also review source-table integrity separately before enabling them.
- The three dependency spells include the supplied linked item or stat blocks as **manual references**: AAG p. 23 Spelljamming Helm, BMT p. 50 Reaper Spirit, and IDRotF pp. 300–301 Demos/Galvan/Hypnos Magen. The dynamic Reaper Spirit is not represented as a fixed-stat creature. This change neither grants inventory items nor generates or manages summoned creatures.
- Book/page, printed edition, timed casting details, standard D&D class access from the input, and source-stable catalog keys are retained. Cross-setting class aliases are not promoted to ordinary D&D class grants. Manual effects, royalty payments and special costs are not applied or deducted by the app. The three royalty amounts omitted from export fields were checked against Acquisitions Incorporated, chapter 3, p. 76.
- Run `npm run build`, `node --test test/supplemental-spell-batch.test.mjs`, then `node test/e2e/supplemental-spell-batch.cjs` with Playwright Chromium. Hosted acceptance and cumulative project checks are separate.

## Conflict ledger

The 17 names below each account for two input rows: existing 2014 alias plus held 2024 alias.

| PHB spell name | Existing canonical spell |
| --- | --- |
| Bigby's Hand | Arcane Hand |
| Drawmij's Instant Summons | Instant Summons |
| Evard's Black Tentacles | Black Tentacles |
| Leomund's Secret Chest | Secret Chest |
| Leomund's Tiny Hut | Tiny Hut |
| Melf's Acid Arrow | Acid Arrow |
| Mordenkainen's Faithful Hound | Faithful Hound |
| Mordenkainen's Magnificent Mansion | Magnificent Mansion |
| Mordenkainen's Private Sanctum | Private Sanctum |
| Mordenkainen's Sword | Arcane Sword |
| Nystul's Magic Aura | Arcanist's Magic Aura |
| Otiluke's Freezing Sphere | Freezing Sphere |
| Otiluke's Resilient Sphere | Resilient Sphere |
| Otto's Irresistible Dance | Irresistible Dance |
| Rary's Telepathic Bond | Telepathic Bond |
| Tasha's Hideous Laughter | Hideous Laughter |
| Tenser's Floating Disk | Floating Disk |

Dunamancy (hold: setting access missing): Dark Star, Fortune's Favor, Gift of Alacrity, Gravity Fissure, Gravity Sinkhole, Immovable Object, Magnify Gravity, Pulse Wave, Ravenous Void, Reality Break, Sapping Sting, Temporal Shunt, Tether Essence, Time Ravage, Wristpocket.

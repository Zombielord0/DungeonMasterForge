# Archive monster screen (PR #48 preview)

The supplied archive has 3,913 unique monster records in its two split arrays. The by-book files duplicate the split arrays and were not read for the build. This pass admits 441 legacy printings and holds 3,472. It changes no core record or existing supplemental position. There are no new source IDs and no 2024 promotions.

Each admitted record matches an existing named printing, source, rules edition and printed page. The build checks the embedded source line and text digest, then compares fixed stats and action headings with the existing catalog before compiling. It preserves the exact source/page in the Monster Manual, Compendium and saved campaign key. Damage qualifiers and special effects still need DM adjudication. This does not certify that every printed rule was independently checked against the publisher or that every rule is automated. Blank stats are not defaulted. Only existing source-specific descriptions are carried over. The source package itself is not embedded in the website.

| Included source | Printings |
| --- | ---: |
| Bigby Presents: Glory of the Giants | 41 |
| Eberron: Rising from the Last War | 19 |
| Fizban's Treasury of Dragons | 27 |
| Guildmasters' Guide to Ravnica | 39 |
| Mordenkainen Presents: Monsters of the Multiverse | 146 |
| Mordenkainen's Tome of Foes | 74 |
| Strixhaven: A Curriculum of Chaos | 13 |
| Volo's Guide to Monsters | 81 |
| Van Richten's Guide to Ravenloft | 1 |

The 2014 Monster Manual remains plain book references under its existing source policy. The batch does not change the existing free stand-ins, allowed sourcebook selection, random encounter pools, shape or companion choices, or old name-only lookup behavior. To use an archive printing in an encounter, select the specific book printing and add it to an allowed campaign. An old saved name alone or a forged/mismatched source-and-page key does not activate it. Archive blocks without a published tactical role remain unclassified.

The batch is split deterministically into individually size-checked JSON shards. The manifest fixes the order and the expected record count; compilation rechecks each record against the live catalog before export.

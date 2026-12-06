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

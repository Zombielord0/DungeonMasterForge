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

## Verification

Local build and 191 unit tests passed on the reconciled candidate. The focused browser test `node test/e2e/srd-monster-descriptions.cjs` passed at 1280px and 390px for Monster Manual description search, edition switching, Compendium detail, and a reference-only creature still blocked from campaign addition. Run It and full cumulative regression remain release checks.

## Work queue

The pinned build emits 4,497 edition-scoped stat-block rows (2,020 legacy and 2,477 revised). Of those, 451 revised rows are flagged reference-only or unapproved. Separately, the 1,008 book-reference rows have no exact source/page stat block match in that build. These are different inventories; do not add these counts to estimate unique missing monsters.

1. Extend the open-content pass by related families. Reconcile full attacks, saves, reactions, limited uses, tactics and lair exceptions against the exact SRD. Use edition-specific overrides instead of copying text across editions.
2. Pull the five exact candidates first from the 62-printing monster queue in the [recovery handoff](https://github.com/Zombielord0/DungeonMasterForge/pull/32). Check the corresponding private DND Markdown. Keep private prose and source extracts out of Git. Use licensed rules text where allowed and original descriptions and rules summaries otherwise. Keep any unresolved source, mechanic, dependency, distribution, or runtime blocker explicit.
3. Separately match the unresolved book references to exact printings. Do not clear an entry or substitute a same-name SRD version just because a name search returns a result. Keep reference-only content out of new encounters while preserving saved records.
4. For each eligible printing, check the Monster Manual and Compendium, campaign source filters, encounter creation and reloading, and the Run It stat block. Validate printed uses, saves, dependencies and scaling before certifying a creature. Check the full branch regression history and any concurrent work before publishing a consolidated preview batch. No production merge without owner approval.

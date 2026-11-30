# Phase 5 — Spells and spellcasting
Started 2026-11-29 on PR #30. Phase 3 and 4 certification remain open; no merge or production deployment. Follow CHATGPT.md; leave CLAUDE.md unchanged.

## Work packages
- 5.1 Engine: edition/printing identity, casting eligibility, source choice, independent grants and explicit manual adjudication.
- 5.2 Catalog: inventory core, supplemental and homebrew separately by edition, source and stable ID; review descriptions, casting time, range, components, duration, concentration, rituals, scaling, targeting, exceptions and source permissions. Track placeholders, duplicates and missing rules; never count them as complete.
- 5.3 Slots: preparation/known limits, multiclass progression, Pact Magic, cantrips, Mystic Arcanum, upcasting, rests and resource validation.
- 5.4 Grants: species, background, feats, subclass, class and item ownership; level gates, abilities, source-specific free uses, recharge and source removal.
- 5.5 Rituals and components: edition-specific eligibility, spellbook access, cost/consumption, casting duration, restrictions and DM overrides.
- 5.6 Concentration: edition DC, distinct damage events, incapacitation, recasting, expiry, linked encounter prompts, save resolution and undo.
- 5.7 Effects: damage, healing, scaling, attack/save mechanics and explicit unsupported effects; avoid treating text parsing as verified automation.
- 5.8 Targets: ranges, target choices, conditions, immunities, persistent areas and manual confirmation.
- 5.9 Compatibility: homebrew, pending approvals, item casts, imports, saved characters, sheet and campaign isolation.
- 5.10 Certification: source and runtime evidence per printing, local or CI checks, exact-head Netlify preview, desktop/phone and full cumulative regression. No release without explicit approval.

## Batch 1 — concentration DC boundaries
Implementation commit b50684420320ceaef5b8b1ef8b166debd732ff3c removes the arbitrary 2014 DC 99 ceiling; revised maximum remains 30. Browser assertions in 8649ff6ef964a302c9642cd09d785b5fd031f601 cover ten damage values in each edition using pcDamaged. Player-facing news in 5c0c9b2702f6b53ea63482ac232f7a0bc03bf438.
Sources: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting and https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary.
Status: implementation and test candidate committed; browser/full CI and preview verification pending. No certification credit yet.
Next: audit multiple incoming damage events (currently a scalar concCheck can overwrite the previous check); coordinate character sheet and encounter prompt resolution, save/reload and undo before implementation. Audit ritual entitlement and source selection separately. Do not confuse existing spell descriptions or regex-derived rolls with complete rules coverage.

# Default species portraits

The roster, character sheet (Standard and Gestalt), and NPC gallery show a painted default when an upload is not available. The matching code uses the exact species entry, not the character's name. Explicit imported sex takes precedence; otherwise the existing sheet Gender field supplies the male/female choice. An unknown species or unset/nonbinary choice uses the neutral tabletop crest. The artwork does not change a character's mechanical features or gender, and it is never written into character, campaign, or image storage. An uploaded portrait remains the selected art; removing it restores the default.

Asset names in `src/theme/` use `portrait-<species-slug>-male.webp` and `portrait-<species-slug>-female.webp`. The build checks for both halves of a pair and emits fingerprinted WebP files. Regenerate an asset pair by species; don't infer a sex from a name or pronouns. The sheet retains the separate import workflow.

These images are generic illustrations created for Realms Unbound, not the official art for a sourcebook or a claim that all members of a species look alike. Alternate printings share a generic species portrait where their underlying species is the same. Unsupported custom species fall back to the crest.

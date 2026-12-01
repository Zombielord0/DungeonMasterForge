# Boss and lair encounters
Open Campaign Tracker → Encounters → Run fight → Boss & lair → Configure. Choose the owner or Environmental encounter. The configuration is a visual form with an optional editable JSON object; import/export is local and does not overwrite other campaign data. A monster's named lair actions seed a new kit. Configure at the start of a fight for best results.

Initiative defaults to 20, losing ties. The Next turn button pauses at the boundary and requires choosing or skipping a lair action. A clock marked auto advances when combat wraps to the next round. Legendary actions reset on the owner's turn. Phases latch when the owner crosses an HP threshold; descriptions are reminders, not automatic stat changes. Objects are not combatants or XP. Damage threshold is checked on each entered damage instance; the DM adjudicates damage type/immunity. Use existing condition, save, spell and map tools for effects. Undo, save and encounter reset cover kit state. Editing configuration resets the kit, and exported JSON is configuration only. Player-facing map markers and clocks are opt-in; no private mechanics or HP are sent.

Example JSON:
```json
{
  "app": "dmforge-boss-kit",
  "v": 1,
  "name": "Ritual chamber",
  "initiative": 20,
  "repeat": false,
  "legendary": 2,
  "resistance": 1,
  "slots": [
    4,
    3,
    3,
    3,
    2,
    1,
    1,
    0,
    0
  ],
  "objects": [
    {
      "id": "crystal",
      "name": "Crystal",
      "ac": 17,
      "hp": 30,
      "threshold": 5,
      "dc": 17,
      "immunities": "poison, psychic",
      "text": "Disable with an action and successful Arcana check."
    }
  ],
  "actions": [
    {
      "id": "pulse",
      "name": "Pulse",
      "requires": "crystal",
      "text": "DC 16 Dexterity save or 2d8 force damage.",
      "uses": 0
    },
    {
      "id": "heal",
      "name": "Mend",
      "requires": "crystal",
      "text": "DM checks eligibility before use.",
      "uses": 1,
      "heal": 10
    }
  ],
  "clocks": [
    {
      "id": "ritual",
      "name": "Ritual",
      "max": 6,
      "auto": true,
      "text": "Stop by sabotage."
    }
  ],
  "phases": [
    {
      "id": "second",
      "name": "Second phase",
      "hp": 100,
      "text": "Speed increases to 40 ft."
    }
  ],
  "powers": [
    {
      "id": "breath",
      "name": "Breath (recharge 5–6)",
      "max": 1,
      "reset": "manual",
      "text": "Roll at start of turn; restore on success."
    }
  ],
  "regional": "The ice grows northward."
}
```

Current limits: no automated spell resolution, automatic area targeting, PC condition expiry tied to lair actions, regional simulation or player-phone overlays. This is a general encounter tool, not an automatic rules engine.

Monster Bulk Import JSON rows can include a structured `boss_kit` object and `legendary_actions_per_round`. The monster editor also accepts an optional boss-kit JSON and saves it with the monster. Open a fight, select the monster, and Configure seeds its kit. Encounter templates preserve configuration with the owner remapped to the copied enemy. A plain stat block can include a Lair Actions heading followed by named actions. Exported kits omit the encounter-local owner ID; choose the owner at import.

The encounter configuration dialog now has editable fields for all mechanic types. Advanced JSON remains available. Action `delay` and `duration` are measured in initiative-count occurrences; scheduled/expiring effects are displayed as reminders at the lair panel. Use existing tools to actually apply and remove conditions. Objects and completed counters can stop a clock automatically (`stopOnObjects`, `stopOnClocks` lists of IDs). Stopped clocks do not automatically resume.

## Map and TV
Open the relevant Dungeon Map, then Run fight and Link open map in the boss panel. In Edit / import, objects and timed actions have optional zero-based grid column/row fields; timed actions can use a radius in squares. Set explicit coordinates for markers and check Show marker to players only for known objects/effects. Markers paint beneath fog, and appear for the linked map when this encounter is selected for TV. For clocks, use Show clock to players and a short public label. Only the public label and progress are drawn on the TV, never private rules or HP. No automatic target selection or freehand placement; the DM can use existing map tools for unconfigured or multiple effect areas. The player phone feed is unchanged. Link and visibility are opt-in.


## Monster resource seeding (Phase 6)

For resolved non-reference monster stat blocks, a new kit proposes spell slots, explicit daily abilities, simple daily spell lists (separate counters for "each", shared counter otherwise), and standard recharge headings. It does not infer missing spell slots, actions or recharge rules from summaries. Ambiguous lists, sourcebook-summary printings and text-only fallback records require manual setup. Review every proposal before saving; the source determines eligibility, timing and effects. Alternate in-lair legendary/resistance budgets must be selected manually. Named legendary actions carry their printed action cost (one if no cost is listed) and use the existing legendary budget; only one named action can be recorded in another creature's turn window. Record it at the appropriate end-of-turn timing. A named action with a separate daily or recharge limit requires tracking that limit as well; spending the named action does not automatically decrement a different counter.

For a power with `recharge: 5`, the Roll recharge d6 button is available to the living owner during its turn only when the power has been spent. It records one roll in that turn window and restores the power on 5 or 6. `recharge: 6` restores on 6 only; `0` keeps the existing manual restore behavior. The DM initiates the roll at the rule-defined start-of-turn timing. Restore remains a DM override. Daily counters are not reset by round advancement; restore them when their actual recovery condition is met. Rerolling initiative clears turn-window markers but preserves resource expenditures. Encounter reset still creates a fresh kit. All changes use normal combat history/undo.

Existing kits without `legendaryActions` continue to use the generic Spend 1/Spend 2 controls. Named actions, recharge thresholds and regional notes are editable in the kit editor and portable JSON. The application does not automatically cast a spell, resolve its targets/effects, enforce every monster-specific exception, or certify the underlying source text.

## Preview TV and empty lairs (2026-12-01)

- **👁 Preview TV** (boss panel, `bossTvPreview`): draws the picture the TV would get for this fight with `tvPreviewCanvas(c, e)` in `03-dungeon-map.js`. It uses the same drawing as `hostFrameCanvas` (player view, the map's saved fog, `bossMapMarkers(d, e, true)`, the turn order and `bossDrawClocks`), without the TV on and without tokens. The linked map is drawn only while it is the open map. Below the picture: the public clock labels and marker labels, and a count of hidden ones (never their names or text).
- **Empty lairs** (`bossLairNote`): the SRD data has no lair actions, so a kit seeded from a legendary monster has none. The Lair section then explains that and points to Edit / import. Monsters with legendary actions, or "in Lair" in their traits, get the "full rules" wording.
- The fight window's damage-type pick (`.fight-dtype`) is at most 150 px wide; its blank choice reads "Final (manual)" (QA-1, 2026-12-01).

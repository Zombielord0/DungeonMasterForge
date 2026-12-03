// Reviewed core-class descriptions, keyed by rules edition and class.
// Sources: Player's Handbook (2014), chapter 3, and D&D Free Rules (2024), Character Classes.
const CLASS_PROGRESSION_RULES = {
  2014: {
    Barbarian: {
      Rage: "Enter a rage as a bonus action on your turn. While you wear no heavy armor, you have advantage on Strength checks and saves, resistance to bludgeoning, piercing, and slashing damage, and a damage bonus on melee weapon attacks that use Strength. The bonus is +2 at level 1, +3 at level 9, and +4 at level 16. You cannot cast or concentrate on spells while raging. A rage lasts 1 minute, ends if you fall unconscious, and normally ends if your turn finishes without attacking a hostile creature since your last turn or taking damage since then. You can end it as a bonus action. Uses per long rest: 2 at level 1, 3 at 3, 4 at 6, 5 at 12, 6 at 17, and unlimited at 20.",
      "Reckless Attack": "When making your first attack on your turn, you can give yourself advantage on Strength-based melee weapon attack rolls for the rest of that turn. Attacks against you then have advantage until your next turn.",
      "Danger Sense": "You have advantage on Dexterity saves against effects you can see, such as a trap or spell. You lose this benefit while blinded, deafened, or incapacitated.",
      "Feral Instinct": "You have advantage on initiative. If you are surprised at the start of combat and are not incapacitated, you can act normally on your first turn if you enter rage before doing anything else.",
      "Brutal Critical": "On a melee critical hit, roll an additional weapon damage die as part of the critical damage. Roll two additional weapon dice starting at Barbarian level 13 and three starting at level 17.",
      "Relentless Rage": "While raging, if you drop to 0 hit points without dying outright, you can make a Constitution save to drop to 1 hit point instead. The DC starts at 10 and rises by 5 after each use. A short or long rest resets it to 10.",
      "Persistent Rage": "Your rage runs for its full duration unless you fall unconscious or choose to end it. You no longer need to attack a hostile creature or take damage to maintain it.",
      "Indomitable Might": "If a Strength check total is lower than your Strength score, you can use your Strength score as the result.",
      "Primal Champion": "Increase Strength and Constitution by 4 each. Their maximum becomes 24.",
    },
    Fighter: {
      "Fighting Style": "Choose one style from Archery, Defense, Dueling, Great Weapon Fighting, Protection, or Two-Weapon Fighting. If another feature gives you a style choice, you cannot choose a style you already have.",
      "Second Wind": "On your turn, use a bonus action to regain 1d10 plus your Fighter level in hit points. You regain the use on a short or long rest.",
      "Action Surge": "Take one additional action on your turn. You regain the use on a short or long rest. At Fighter level 17 your limit rises to two uses between rests, with a maximum of one use per turn.",
      Indomitable: "When you fail a saving throw, you can reroll it and must use the new result. You recover all uses on a long rest. You have one use at Fighter level 9, two at level 13, and three at level 17.",
    },
    Rogue: {
      "Sneak Attack": "Once per turn, when you hit a creature with a finesse or ranged weapon, you can add Sneak Attack damage if you have advantage on the attack. You can also add it if an enemy of the target is within 5 feet of it, that enemy is not incapacitated, and you do not have disadvantage. The bonus starts at 1d6 and increases by 1d6 each odd Rogue level, reaching 10d6 at level 19.",
    },
    Warlock: {
      "Pact Magic": "Choose two Warlock cantrips and two 1st-level Warlock spells. Learn additional spells as your Warlock level increases. Choose spells of a level you can cast with your Pact Magic slots, and on gaining a Warlock level you may replace one known leveled spell with another eligible Warlock spell. Pact slots are all the same level and come back on a short or long rest. A lower-level spell cast using a Pact slot is cast at that slot's level. Charisma sets your spell save DC (8 + proficiency bonus + Charisma modifier) and spell attack modifier (proficiency bonus + Charisma modifier). You can use an arcane focus.",
      "Mystic Arcanum": "Choose a 6th-level Warlock spell at Warlock level 11. Choose additional Warlock spells at levels 13 (7th-level spell), 15 (8th-level spell), and 17 (9th-level spell). Each arcanum can be cast once without a spell slot, with its use restored by a long rest.",
      "Eldritch Master": "Spend 1 minute asking your patron for aid to recover all expended Pact Magic slots. Once you recover them this way, you must finish a long rest to do it again.",
    },
  },
  2024: {
    Barbarian: {
      Rage: "Enter Rage as a Bonus Action if you are not wearing Heavy armor. While raging, you resist Bludgeoning, Piercing, and Slashing damage, have Advantage on Strength checks and saves, and add Rage Damage when a weapon attack or Unarmed Strike using Strength deals damage. The bonus starts at +2, rises to +3 at level 9, and reaches +4 at level 16. During Rage you cannot cast spells or maintain Concentration. Rage runs through the end of your next turn. It ends early if you put on Heavy armor or become Incapacitated. On later turns, extend it through the end of the following turn by making an attack roll against an enemy, making an enemy attempt a save, or taking a Bonus Action. Rage lasts up to 10 minutes. Uses start at 2 and increase to 3 at level 3, 4 at 6, 5 at 12, and 6 at 17. Recover one use on a Short Rest and all on a Long Rest. Persistent Rage changes duration and recovery at level 15.",
      "Reckless Attack": "When making your first attack roll on your turn, you can give yourself Advantage on attack rolls using Strength until the start of your next turn. During the same period, attack rolls against you have Advantage.",
      "Danger Sense": "You have Advantage on Dexterity saving throws while you are not Incapacitated.",
      "Primal Knowledge": "Choose another proficiency from the Barbarian's starting skill list. While raging, you can use Strength for checks with Acrobatics, Intimidation, Perception, Stealth, or Survival.",
      "Instinctive Pounce": "When you enter Rage, you can move up to half your Speed as part of that Bonus Action.",
      "Brutal Strike": "After using Reckless Attack, you can give up Advantage on one Strength-based attack roll on your turn if that roll does not have Disadvantage. On a hit, add 1d10 damage of the attack's type and choose an effect. Forceful Blow pushes the target 15 feet directly away. You can then move up to half your Speed straight toward it without triggering Opportunity Attacks. Hamstring Blow lowers the target's Speed by 15 feet until your next turn starts. Only the latest Hamstring Blow applies to a target.",
      "Relentless Rage": "While raging, if you drop to 0 Hit Points without dying outright, you can make a Constitution save to have Hit Points equal to twice your Barbarian level instead. The DC starts at 10 and rises by 5 after each use. A Short or Long Rest resets it to 10.",
      "Improved Brutal Strike": "At level 13, add two effect choices. Staggering Blow gives the target Disadvantage on its next save and prevents its Opportunity Attacks until your next turn starts. Sundering Blow grants +5 to the next attack roll someone else makes against the target before your next turn. Multiple Sundering Blow bonuses cannot apply to the same roll. At level 17 the extra damage rises to 2d10, and you may apply two different effects on one Brutal Strike.",
      "Persistent Rage": "When you roll Initiative, you can recover all expended Rage uses. Once you do, this recovery is unavailable until you finish a Long Rest. Your Rage lasts 10 minutes without round-by-round upkeep and ends early if you become Unconscious or put on Heavy armor.",
      "Indomitable Might": "If a Strength check or Strength saving throw totals less than your Strength score, you can use that score as the result.",
      "Primal Champion": "Increase Strength and Constitution by 4 each, up to 25.",
    },
    Fighter: {
      "Fighting Style": "Choose a Fighting Style feat for which you qualify. Whenever you gain a Fighter level, you can replace that feat with a different Fighting Style feat.",
      "Second Wind": "Spend a use as a Bonus Action to heal yourself for 1d10 plus your Fighter level. You start with two uses, have three at level 4, and have four at level 10. Recover one use on a Short Rest and all on a Long Rest.",
      "Weapon Mastery": "Choose three kinds of Simple or Martial weapons whose mastery properties you can use. You can change one choice when you finish a Long Rest. You can select four weapons at Fighter level 4, five at level 10, and six at level 16.",
      "Action Surge": "Take an additional action on your turn. The additional action cannot be the Magic action. Recover all uses on a Short or Long Rest. You have one use until Fighter level 17, when your limit rises to two uses between rests. You can use it only once on any one turn.",
      "Tactical Mind": "When you fail an ability check, you can use Second Wind to add 1d10 to the result instead of healing. If the check still fails, you keep that use of Second Wind.",
      "Tactical Shift": "When you activate Second Wind as a Bonus Action, you can move up to half your Speed without triggering Opportunity Attacks.",
      Indomitable: "When you fail a saving throw, you can reroll it with a bonus equal to your Fighter level. You must use the new result. You have one use at level 9, two at level 13, and three at level 17, and recover them on a Long Rest.",
      "Tactical Master": "For an attack with a weapon whose mastery property you can use, you may use Push, Sap, or Slow instead of that weapon's ordinary mastery.",
      "Studied Attacks": "When you miss a creature with an attack roll, you have Advantage on your next attack roll against it if you make that attack before the end of your next turn.",
    },
    Rogue: {
      "Sneak Attack": "Once per turn, you can add the extra damage when you hit a creature with an attack roll using a Finesse or Ranged weapon. You qualify with Advantage on the roll, or if an ally is within 5 feet of the target, the ally is not Incapacitated, and you do not have Disadvantage. The extra damage has the weapon's damage type. It starts at 1d6 and rises by 1d6 each odd Rogue level, reaching 10d6 at level 19.",
    },
    Warlock: {
      "Pact Magic": "Start with two Warlock cantrips and two prepared level 1 Warlock spells. Learn additional cantrips at Warlock levels 4 and 10. On gaining a Warlock level, you can swap one cantrip and one prepared leveled spell for eligible Warlock spells. As your preparation limit rises, add Warlock spells no higher than your Pact Magic slot level. Always-prepared spells from other Warlock features do not use this limit. Pact slots have the same level as one another and recover on a Short or Long Rest. A spell cast using one is cast at the slot's level. Charisma sets your spell save DC (8 + Proficiency Bonus + Charisma modifier) and spell attack modifier (Proficiency Bonus + Charisma modifier). You can use an Arcane Focus.",
      "Magical Cunning": "Perform a 1-minute rite to recover expended Pact Magic slots, up to half your maximum slot count rounded up. You regain this ability on a Long Rest.",
      "Contact Patron": "You always have Contact Other Plane prepared. You can cast it without a slot to contact your patron and automatically pass its saving throw. Recover this free casting on a Long Rest.",
      "Mystic Arcanum": "Choose a level 6 Warlock spell at Warlock level 11. Choose additional Warlock spells at levels 13 (level 7 spell), 15 (level 8 spell), and 17 (level 9 spell). Each arcanum can be cast once without a slot and recovers on a Long Rest. Whenever you gain a Warlock level, you can replace one arcanum with a different Warlock spell of the same spell level.",
      "Eldritch Master": "Magical Cunning restores every expended Pact Magic slot instead of recovering only up to half your maximum.",
    },
  },
};

function classProgressionRules(ed, name, feature) {
  const features = CLASS_PROGRESSION_RULES[ed]?.[name];
  const label = feature.replace(/ \((?:(?:one|two|three) uses?|level [6-9] spell)\)$/, "");
  return features && Object.hasOwn(features, label) ? features[label] : "";
}

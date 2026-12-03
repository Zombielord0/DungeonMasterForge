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
    Paladin: {
      "Divine Health": "You are immune to disease.",
      Spellcasting: "At Paladin level 2, prepare spells from the Paladin list. Prepare a number equal to your Charisma modifier plus half your Paladin level rounded down, with a minimum of one. Choose spells of levels for which you have slots. You can change your list after a long rest by praying for at least 1 minute per spell level for each spell on the list. Long rests restore all expended spell slots. Charisma sets your save DC (8 + proficiency bonus + Charisma modifier) and spell attack bonus (proficiency bonus + Charisma modifier). You can use a holy symbol as a focus. Oath spells stay prepared and do not use your preparation limit.",
      "Lay on Hands": "Use an action to touch a creature and heal it from a pool equal to five times your Paladin level. The pool refills on a long rest. Spend 5 points per disease cured or poison neutralized, and you can remove multiple diseases or poisons with one use. This feature has no effect on undead or constructs.",
      "Divine Smite": "When you hit with a melee weapon attack, you can spend a spell slot for extra radiant damage. Add 2d8 for a 1st-level slot and another 1d8 per slot level above 1st, up to 5d8. Add a further 1d8 against an undead or fiend.",
      "Aura of Protection": "While conscious, you and friendly creatures within 10 feet add your Charisma modifier to saving throws, with a minimum bonus of +1. The range increases to 30 feet at Paladin level 18.",
      "Aura of Courage": "While conscious, you and friendly creatures within 10 feet cannot be frightened. The range increases to 30 feet at Paladin level 18.",
      "Improved Divine Smite": "A hit with a melee weapon adds 1d8 radiant damage. This damage is separate from any extra damage from Divine Smite.",
      "Cleansing Touch": "Use an action to end one spell on yourself or a willing creature you touch. Uses equal your Charisma modifier, with a minimum of one, and recover on a long rest.",
    },
    Ranger: {
      "Favored Enemy": "Choose aberrations, beasts, celestials, constructs, dragons, elementals, fey, fiends, giants, monstrosities, oozes, plants, or undead, or choose two humanoid peoples. You have advantage on Wisdom (Survival) checks to track those enemies and Intelligence checks to recall information about them. Learn a language spoken by those enemies if they speak one. Select an additional favored enemy and associated language at levels 6 and 14.",
      "Natural Explorer": "Choose arctic, coast, desert, forest, grassland, mountain, swamp, or Underdark as favored terrain. Double your proficiency bonus for Intelligence or Wisdom checks related to that terrain if you use a proficient skill. On journeys of at least 1 hour in that terrain, difficult terrain does not slow your group and only magic can cause the group to become lost. You stay alert even while doing another travel task, can travel stealthily at normal pace when alone, find twice as much food when foraging, and learn the number, sizes, and passage time of creatures you track. Choose another favored terrain at levels 6 and 10.",
      "Primeval Awareness": "Use an action and spend a Ranger spell slot to detect whether aberrations, celestials, dragons, elementals, fey, fiends, or undead are present within 1 mile, or up to 6 miles in your favored terrain. The detection lasts 1 minute per level of the slot and reveals neither location nor number.",
      "Foe Slayer": "Once on each of your turns, you can add your Wisdom modifier to an attack roll or damage roll against a favored enemy. Decide before or after rolling, but before the roll's effects are applied.",
    },
    Rogue: {
      "Sneak Attack": "Once per turn, when you hit a creature with a finesse or ranged weapon, you can add Sneak Attack damage if you have advantage on the attack. You can also add it if an enemy of the target is within 5 feet of it, that enemy is not incapacitated, and you do not have disadvantage. The bonus starts at 1d6 and increases by 1d6 each odd Rogue level, reaching 10d6 at level 19.",
    },
    Warlock: {
      "Pact Magic": "Choose two Warlock cantrips and two 1st-level Warlock spells. Learn additional spells as your Warlock level increases. Choose spells of a level you can cast with your Pact Magic slots, and on gaining a Warlock level you may replace one known leveled spell with another eligible Warlock spell. Pact slots are all the same level and come back on a short or long rest. A lower-level spell cast using a Pact slot is cast at that slot's level. Charisma sets your spell save DC (8 + proficiency bonus + Charisma modifier) and spell attack modifier (proficiency bonus + Charisma modifier). You can use an arcane focus.",
      "Mystic Arcanum": "Choose a 6th-level Warlock spell at Warlock level 11. Choose additional Warlock spells at levels 13 (7th-level spell), 15 (8th-level spell), and 17 (9th-level spell). Each arcanum can be cast once without a spell slot, with its use restored by a long rest.",
      "Eldritch Master": "Spend 1 minute asking your patron for aid to recover all expended Pact Magic slots. Once you recover them this way, you must finish a long rest to do it again.",
    },
    Wizard: {
      Spellcasting: "Start with three Wizard cantrips and six 1st-level Wizard spells in your spellbook. At each higher Wizard level, add two eligible Wizard spells to the book. Prepare spells from the book equal to your Intelligence modifier plus your Wizard level, minimum one, from levels for which you have slots. Change your list after a long rest by studying for at least 1 minute per spell level for each spell on the list. Long rests restore your slots. You may cast a ritual in the book without preparing it. Intelligence sets your save DC (8 + proficiency bonus + Intelligence modifier) and spell attack bonus (proficiency bonus + Intelligence modifier). You can use an arcane focus. Copying an eligible spell you find costs 2 hours and 50 GP per spell level.",
      "Arcane Recovery": "Once per day when you finish a short rest, you can recover spent spell slots whose combined levels are at most half your Wizard level, rounded up. You cannot recover a slot of 6th level or higher this way.",
      "Spell Mastery": "Choose one 1st-level and one 2nd-level Wizard spell in your spellbook. While prepared, each can be cast at its lowest level without a slot. Higher-level casting still costs a slot. After 8 hours of study, you can replace either or both choices with spells of the same respective levels.",
      "Signature Spells": "Choose two 3rd-level Wizard spells from your spellbook. Both stay prepared and do not count toward your preparation limit. Each can be cast once at 3rd level without a slot, with its free use restored on a short or long rest. Higher-level casting spends a slot.",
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
    Paladin: {
      Spellcasting: "At Paladin level 1, prepare two level 1 Paladin spells. As your class's preparation limit increases, choose more Paladin spells of levels for which you have slots. Always-prepared spells from other Paladin features do not use that limit. On a Long Rest you recover expended slots and can replace one prepared Paladin spell with another eligible Paladin spell. Charisma sets your save DC (8 + Proficiency Bonus + Charisma modifier) and spell attack bonus (Proficiency Bonus + Charisma modifier). You can use a Holy Symbol as a focus.",
      "Lay On Hands": "Use a Bonus Action to touch a creature, including yourself, and heal it from a pool equal to five times your Paladin level. The pool refills on a Long Rest. You may also spend 5 points to remove the Poisoned condition. Points used to remove a condition provide no healing.",
      "Paladin’s Smite": "Divine Smite is always prepared. Once per Long Rest you can cast it without a spell slot. It still uses the spell's Bonus Action casting time immediately after a qualifying hit.",
      "Faithful Steed": "Find Steed is always prepared. You can cast it once without a spell slot and recover that free casting on a Long Rest.",
      "Aura of Protection": "You and your allies within your 10-foot Emanation add your Charisma modifier to saving throws, with a minimum bonus of +1. It is inactive while you are Incapacitated. A creature in overlapping Auras of Protection chooses one to benefit from. The range becomes 30 feet at level 18.",
      "Aura of Courage": "You and your allies are immune to Frightened while inside your Aura of Protection. A frightened ally who enters the aura suppresses the condition's effects while inside it.",
      "Abjure Foes": "Use a Magic action and spend one Paladin Channel Divinity use. Present your Holy Symbol or weapon and choose creatures you can see within 60 feet, up to your Charisma modifier with a minimum of one target. Each makes a Wisdom save. On a failure the target is Frightened for up to 1 minute, ending early if it takes damage. On each turn while affected it can do only one of the following: move, take an action, or take a Bonus Action.",
      "Radiant Strikes": "When you hit with an attack roll using a Melee weapon or an Unarmed Strike, add 1d8 Radiant damage.",
      "Restoring Touch": "When using Lay On Hands, spend 5 points per condition you remove from the target. You may remove Blinded, Charmed, Deafened, Frightened, Paralyzed, or Stunned. Those points provide no healing.",
    },
    Ranger: {
      "Favored Enemy": "Hunter’s Mark is always prepared. You can cast it without a slot twice per Long Rest at level 1, three times starting at level 5, four at level 9, five at level 13, and six at level 17.",
      "Deft Explorer": "Gain Expertise in one skill you are proficient in that does not already have Expertise. Learn two languages of your choice from the character creation language tables.",
      "Fighting Style": "Choose a Fighting Style feat or take Druidic Warrior. Druidic Warrior grants two Druid cantrips that count as Ranger spells for you and use Wisdom. On gaining a Ranger level, you can replace one with another Druid cantrip.",
      Roving: "Increase your Speed by 10 feet while you are not wearing Heavy armor. Your Climb Speed and Swim Speed equal your Speed.",
      Expertise: "Choose two skills you are proficient in that do not already have Expertise and gain Expertise in them.",
      Tireless: "Use a Magic action to give yourself Temporary Hit Points equal to 1d8 plus your Wisdom modifier, minimum 1. Uses equal your Wisdom modifier, minimum one, and recover on a Long Rest. You also reduce your Exhaustion level by one whenever you finish a Short Rest.",
      "Relentless Hunter": "Taking damage cannot break your Concentration on Hunter’s Mark. Other ways of losing Concentration still apply.",
      "Nature’s Veil": "Use a Bonus Action to become Invisible until the end of your next turn. Uses equal your Wisdom modifier, minimum one, and recover on a Long Rest.",
      "Precise Hunter": "You have Advantage on attack rolls against the creature currently marked by your Hunter’s Mark.",
      "Feral Senses": "You have Blindsight out to 30 feet.",
      "Foe Slayer": "Roll a d10 instead of a d6 for Hunter’s Mark damage.",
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
    Wizard: {
      Spellcasting: "Start with three Wizard cantrips and six level 1 Wizard spells in your spellbook. Add two eligible Wizard spells to the book at each higher Wizard level. Prepare four level 1 spells from the book at level 1. As your preparation limit increases, add spells from your book of levels for which you have slots. On a Long Rest you recover expended slots and can revise your prepared list. When you gain a Wizard level, you can replace one Wizard cantrip you chose with this feature. Intelligence sets your save DC (8 + Proficiency Bonus + Intelligence modifier) and spell attack bonus (Proficiency Bonus + Intelligence modifier). You can use an Arcane Focus or your spellbook as a focus. Copying an eligible spell you find costs 2 hours and 50 GP per spell level.",
      "Ritual Adept": "You can cast a Ritual-tagged spell as a Ritual by reading it from your spellbook, even if you do not have the spell prepared.",
      "Arcane Recovery": "When you finish a Short Rest, you can recover spent spell slots whose combined levels are at most half your Wizard level, rounded up. None can be level 6 or higher. You regain this feature on a Long Rest.",
      Scholar: "Gain Expertise in one skill you already have proficiency in. Choose Arcana, History, Investigation, Medicine, Nature, or Religion.",
      "Memorize Spell": "After a Short Rest, you can replace one prepared Wizard spell of level 1 or higher with another such spell from your spellbook.",
      "Spell Mastery": "Choose one level 1 and one level 2 Wizard spell in your spellbook, each with an action casting time. Both stay prepared and can be cast at their lowest level without a slot. Higher-level casting still costs a slot. When you finish a Long Rest, you can replace one of the choices with an eligible spell of the same level.",
      "Signature Spells": "Choose two level 3 Wizard spells from your spellbook. Both stay prepared. Cast each once at level 3 without a spell slot, with each free use restored on a Short or Long Rest. Higher-level casting spends a slot.",
    },
  },
};

function classProgressionRules(ed, name, feature) {
  const features = CLASS_PROGRESSION_RULES[ed]?.[name];
  const label = feature.replace(/ \((?:(?:one|two|three) uses?|level [6-9] spell)\)$/, "");
  return features && Object.hasOwn(features, label) ? features[label] : "";
}

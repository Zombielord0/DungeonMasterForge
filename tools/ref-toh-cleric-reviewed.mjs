// Original Tome of Heroes (5e), printed pp. 67–73. Only publisher-designated
// Open Game Content. Unchanged spell tables and errata survive the overlay.
// null reuses the pinned, checked row; "" requires an existing erratum.
export const TOH_CLERIC_REVIEW = {
  hunt: ["66–67","Guide a hunt through forested lands with tracking blessings, well-timed strikes, and teamwork.",[
    [1,"Blessing of the Hunter","Gain Survival proficiency. As an action, touch a willing creature other than yourself to give it Advantage on Wisdom (Survival) checks for 1 hour or until you use this blessing again."],
    [1,"Bonus Proficiency (Hunt Domain)","Gain proficiency with martial weapons."],
    [1,"Hunt Domain Spells",`| Cleric level | Domain spells |
|---|---|
| 1st | *bloodhound*, *illuminate spoor* |
| 3rd | *instant snare*, *mark prey* |
| 5th | *going in circles*, *tracer* |
| 7th | *heart-seeking arrow*, *hunting stand* |
| 9th | *harrying hounds*, *maim* |`],
    [2,"Channel Divinity: Heart Strike","When your weapon attack hits, you may use Channel Divinity to add 5 damage, or 10 damage instead if the hit is a Critical Hit."],
    [6,"Pack Hunter","When an ally within 30 feet makes a weapon attack against a creature you attacked this round, you may use your Reaction to give the ally Advantage on that attack roll."],
    [8,"Divine Strike (Hunt Domain)","Once on each of your turns on a weapon hit, you may add 1d8 damage of the weapon’s type. At Cleric level 14 the extra damage becomes 2d8."],
    [17,"Deadly Stalker","As an action, name or describe a creature familiar to you or visible within 120 feet. For 24 hours or until it dies, gain Advantage on Wisdom (Survival) checks to track it, Wisdom (Perception) checks to detect it, and weapon attacks against it. Recover this use after a Short or Long Rest."],
  ]],
  mercy: ["67–68","Heal the injured or turn harm dealt to wounded foes into relief for an ally.",[
    [1,"Bonus Proficiencies (Mercy Domain)","Gain Medicine, poisoner’s kit, heavy armor, and martial weapon proficiencies."],
    [1,"Mercy Domain Spells",null],
    [1,"Threshold Guardian","On a melee weapon hit against a creature that has lost hit points, deal additional Radiant or Necrotic damage (your choice) equal to half your proficiency bonus."],
    [2,"Channel Divinity: Involuntary Aid","As an action, present your holy symbol to one visible wounded creature within 30 feet. On a failed Wisdom save it takes three times your Cleric level in Radiant or Necrotic damage, your choice, or half on success. One visible friendly creature within 30 feet regains HP equal to the damage actually dealt."],
    [6,"Bolster the Living","When a creature you see dies within 30 feet, React to grant a visible friendly creature within 30 feet a bonus to attack and damage rolls equal to half your proficiency bonus through the end of its next turn."],
    [8,"Divine Strike of Mercy","Once on each of your turns, add 1d6 Radiant or Necrotic damage to a weapon hit, increasing to 2d6 at Cleric level 14. If that attack kills the target, a visible friendly creature within 5 feet regains HP equal to half the damage dealt. If no friendly creature is within 5 feet, you get the healing instead."],
    [17,"Hand of Grace and Execution","Once per turn on your turn, add your proficiency bonus to the damage or healing of a spell you cast that damages or heals one creature."],
  ]],
  portal: ["68–70","Move a bonded companion, cast touch spells through a temporary portal, or divert teleportation.",[
    [1,"Bonus Proficiencies (Portal Domain)","Gain heavy armor and Arcana proficiencies, and choose cartographer’s or navigator’s tools proficiency."],
    [1,"Domain Spells",null],
    [1,"Portal Bond","At the end of a Short or Long Rest, touch a willing creature to form a bond. Know its direction, not its exact location, while on the same plane. As an action, bring the bonded creature next to you (within 5 feet or nearest free space) if it is willing and within a number of miles equal to your proficiency bonus, or teleport yourself into a free space within 5 feet of it. Recover after a Long Rest. Only one bond at a time; it ends when replaced, when you die, or when you dismiss it as an action."],
    [1,"Portal Magic","Spells tagged Liminal count as Cleric spells you may prepare normally, not as always prepared: Bardo, Devouring Darkness, Door of the Far Traveler, Ethereal Stairs, Hypnagogia, Hypnic Jerk, Mind Maze, Mirror Realm, Pierce the Veil, Reciprocating Portal, Rive, Subliminal Aversion, and Threshold Slip."],
    [2,"Channel Divinity: Dimensional Shift","As an action, teleport a visible willing target other than yourself to a visible free space within 30 feet of you. At Cleric level 10 you may choose an unwilling target, which avoids the effect on a successful Wisdom save."],
    [6,"Portal Touch","As a Bonus Action, open a non-obstructing portal at a visible spot within 30 feet for 1 minute. Your touch spells may reach either a creature you can normally touch or one within 5 feet of the portal. As a Bonus Action on a turn, move the portal up to 30 feet, keeping it within 30 feet of you. It ends if you exceed that distance or create another. Uses equal your proficiency bonus, restored on a Long Rest."],
    [8,"Transpositional Divine Strike","Once on your turn on a weapon hit, deal normal damage and add 1d8 of the weapon’s damage type to the struck target or to another creature you can see within 30 feet. At level 14 either deal 1d8 each to two eligible creatures or 2d8 to one."],
    [17,"Portal Mastery","React when you see a creature use a magical gateway, teleport, or cast a spell that would teleport anyone. Replace its destination with a visible unoccupied space within 100 feet of you. Recover after a Long Rest or spend a spell slot of at least 5th level to use it again."],
  ]],
  serpent: ["70–71","Speak mind-to-mind with reptiles, conceal companions, and shed a magical disguise to heal.",[
    [1,"Envenomed","Learn Poison Spray and gain Deception, poisoner’s kit, and Finesse martial weapon proficiencies. As a Bonus Action, apply a game poison to a melee weapon or up to three pieces of ammunition."],
    [1,"Ophidian Tongue","Communicate telepathically with serpents and other reptiles within 100 feet. Their replies are limited by their intelligence and generally describe a present or recent state."],
    [1,"Serpent Domain Spells",null],
    [2,"Channel Divinity: Serpent Stealth","As an action, choose up to five visible creatures within 30 feet. They and you gain Advantage on Dexterity (Stealth) checks for 10 minutes."],
    [6,"Serpent's Blood","You have Resistance to Poison damage and immunity to the Poisoned condition."],
    [8,"Divine Strike (Serpent Domain)","Once each of your turns, add 1d8 Poison damage to a weapon hit. Increase to 2d8 at Cleric level 14."],
    [17,"Transformative Molt","At a Short or Long Rest, change appearance as with Alter Self’s appearance option until you finish a Short or Long Rest. When reduced below half your maximum HP, React to end the transformation and regain three times your Cleric level in HP. After healing this way, recover the ability to change form on a Long Rest."],
  ]],
  shadow: ["71","Use shadows to hide, reach with touch spells, and restrain enemies.",[
    [1,"Cover of Night","Proficiency in Stealth, Darkvision to 60 feet (or add 30 feet to existing Darkvision), and Hide as a Bonus Action in dim light or darkness."],
    [1,"Lengthen Shadow","Your shadow can deliver a touch-range Cleric spell to a target you see within 15 feet, even where you cast no shadow. Range becomes 30 feet at Cleric level 10."],
    [1,"Shadow Domain Spells",null],
    [2,"Channel Divinity: Shadow Grasp","As an action, choose a visible creature within 30 feet. It makes a Strength save, becoming Restrained on failure or Grappled on success until the end of your next turn. A visible shadow is not required."],
    [6,"Fade to Black","Become Invisible for up to 1 minute as a Bonus Action in dim light or darkness, ending early when you attack or cast a spell. Uses equal your proficiency bonus, restored on a Long Rest."],
    [8,"Potent Spellcasting (Shadow Domain)","Add your Wisdom modifier to your Cleric cantrip damage."],
    [17,"Army of Shadow","Shadow Grasp can now affect a number of targets equal to your proficiency bonus."],
  ]],
  vermin: ["71–72","Speak with small pests, escape as a temporary swarm, and call spectral vermin to harass a foe.",[
    [1,"The Unseen","Proficiency with shortswords and hand crossbows and in Stealth and Survival. Convey simple ideas telepathically to vermin within 100 feet; any replies reflect their intelligence and generally describe an immediate or recent state."],
    [1,"Vermin Domain Spells",null],
    [2,"Channel Divinity: Swarm Step","As a Bonus Action, or React when attacked, briefly become a swarm and move up to 30 feet to a visible free space without provoking Opportunity Attacks. Return to your normal form on arrival."],
    [6,"Legion of Bites","As an action choose one visible creature within 30 feet. If it fails a Constitution save versus your spell DC, spectral vermin cover it for 1 minute. Each ally’s weapon hit against it adds 1d4 Poison damage. Disease-immune targets are immune to this feature. Uses equal your Wisdom modifier (minimum one), restored on a Long Rest."],
    [8,"Divine Strike (Vermin Domain)","Once each of your turns, add 1d8 Poison damage to a weapon hit. Increase to 2d8 at Cleric level 14."],
    [17,"Verminform Blessing","Become a natural lycanthrope using the statistics of a wererat; insectlike traits can replace ratlike appearance. Your alignment stays the same and you cannot transmit lycanthropy."],
  ]],
  wind: ["72–73","Guide winds, slip free of grapples, and call a brief tornado.",[
    [1,"Wind Domain Spells",null],
    [1,"Wind's Chosen","Learn Mage Hand and gain Nature proficiency. You may make the hand Invisible when casting and control it with a Bonus Action."],
    [2,"Channel Divinity: Grasp Not the Wind",""],
    [6,"Stormshield","React when taking Lightning or Thunder damage to gain Resistance to both until your next turn starts, including against the triggering damage. Uses equal your Wisdom modifier (minimum one), restored on a Long Rest."],
    [8,"Divine Strike (Wind Domain)","Once each of your turns, add 1d8 Thunder damage to a weapon hit. Increase to 2d8 at Cleric level 14."],
    [17,"Dire Tempest",""],
  ]],
};

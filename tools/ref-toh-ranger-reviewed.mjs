// Original Tome of Heroes (5e), pp. 107–116. Original summaries of OGC mechanics.
// The licensed archetype spell tables and source identities remain unchanged.
export const TOH_RANGER_REVIEW = {
  "book-toh_beast-trainer":["107–109","Teach beasts to fight at your side and coordinate their attacks.",[
    [3,"Beast Whisperer","Gain Animal Handling proficiency, or double your proficiency bonus on its checks if you already have it."],
    [3,"Trained Animals","Start with one friendly Medium or smaller Beast of CR 1/4 or less. It acts immediately after you on your initiative. It moves and Reacts on its own and otherwise Dodges unless you spend a Bonus Action to command Attack, Dash, Disengage, Help, Hide, Search, or a stat-block action. If you cannot command it, an ally can do so as a Bonus Action with a DC 10 Wisdom (Animal Handling) check. From Ranger 7, train multiple Beasts up to a combined CR of one-quarter of your Ranger level, rounded down; CR 0 counts as 1/8. Give all the same command as a Bonus Action or different commands as an action. Spend 1 hour daily training, including during a Long Rest. Touch a dead trained animal as an action and spend a spell slot of level 1 or higher to restore it at full HP after 1 minute."],
    [7,"Bestial Flanker","On hitting a creature, pick one trained animal you see within 30 feet. It has Advantage on its first attack against that creature before your next turn. Uses equal proficiency bonus per Long Rest."],
    [11,"Bred for Battle","Add half your proficiency bonus to trained animals’ AC, attack rolls, damage rolls, saves, and proficient skills. Add twice your proficiency bonus to their maximum HP. You may now select Large or smaller Beasts."],
    [15,"Primal Whirlwind","When you command your animals to Attack, pick one animal to attack each creature within 5 feet once. Uses equal proficiency bonus per Long Rest."],
  ]],
  "book-toh_grove-warden":["109","Use a forest’s awareness, terrain, and hidden defenses to protect it.",[
    [3,"Forest's Will","As a Bonus Action pick a visible creature within 60 feet. Your next weapon attack against it has Advantage; on a hit reduce its speed by 10 feet through the start of your next turn. From Ranger 11 a hit halves its speed instead."],
    [3,"Grove Warden Magic",null],
    [3,"Whispers of the Forest","Using Primeval Awareness inside a forest also senses Humanoids and gives their approximate direction and group size: one, up to five, or more than five."],
    [7,"Intruder's Bane","As a Bonus Action pick a visible spot on the ground within 60 feet. Each creature within 15 feet of it makes a Dexterity save against your spell save DC or is pushed up to 15 feet in a direction you choose and knocked Prone. Once per Short or Long Rest."],
    [11,"Wrath of the Forest","When you take the Attack action, use a Bonus Action to attack a creature within 30 feet with a small natural object. Add proficiency to the attack and Dexterity modifier to attack and damage. The hit deals 1d8 damage of an appropriate type plus Dexterity modifier. It counts as magical against defenses against nonmagical attacks and damage."],
    [15,"Living Bulwark","When a visible creature targets you with an attack, React to add 1d8 to AC against that attack."],
  ]],
  "book-toh_haunted-warden":["111–113","Partner with an undead spirit and cross the boundary between planes.",[
    [3,"Beyond the Pale","As a Bonus Action see into the Ethereal Plane for 1 minute; its objects and creatures look ghostly. Uses equal proficiency bonus per Long Rest."],
    [3,"Haunted Warden Magic",null],
    [3,"Spirit Usher","Your friendly bonded spirit acts after you on your initiative. It moves and Reacts independently and normally Dodges unless you use a Bonus Action to direct Attack, Dash, Disengage, Help, Hide, Search, or its own stat-block action; it chooses freely if you are Incapacitated. Pick one cantrip each from chill touch, ray of frost, sacred flame, or vicious mockery (use Ranger level to scale damage); druidcraft, prestidigitation, or thaumaturgy; dancing lights, message, or minor illusion. You can change the picks on a Long Rest. The spirit is immune to turning and destruction from effects such as Turn Undead. If slain, it restores itself on the Ethereal Plane and reappears in an empty space within 5 feet when you finish a Long Rest. If it died within the past hour, spend an action and a level 1 or higher spell slot to restore it at full HP after 1 minute."],
    [7,"Merge Spirit","Use an action to merge for 1 minute. Gain the spirit’s Ethereal Sight, damage resistances and damage immunities, and interact with creatures and objects on both the Ethereal and Material Planes. Repeating this before a Short or Long Rest gives one level of Exhaustion each time."],
    [11,"Guardian Geist","When damage would reduce you to 0 HP, React to bring your spirit to an empty space within 5 feet. It takes half of the damage instead. When your spirit dies, you attack with Advantage until your next turn ends."],
    [15,"True Psychopomp","Merge Spirit can use a Bonus Action. While merged, also gain Incorporeal Movement and the Etherealness action. You count as Undead when determining which magic can affect you."],
  ]],
  "book-toh_snake-speaker":["113–114","Change your serpentine traits, take snake form, and leave an animated decoy.",[
    [3,"Scaly Transition","After a Long Rest choose one trait until your next Long Rest, or two starting at Ranger 11. Bite: after a weapon attack in your Attack action, use a Bonus Action for a proficient bite against a target within 5 feet; 1d4 + Strength or Dexterity modifier Piercing plus 1d8 Poison. Keen Smell: Advantage on scent-based Perception and Insight. Poison Resistance: resist Poison damage. Scales: unarmored AC 13 + Dexterity modifier. Serpentine Movement: climb 30 feet."],
    [3,"Snake Speaker Magic",null],
    [3,"Speak with Snakes","Speak to and understand snakes. Their information is limited by their Intelligence and what they noticed in the past day; you may persuade them to perform small favors."],
    [7,"Serpent Shape","As an action cast Polymorph on yourself as a Giant Constrictor Snake, Flying Snake, or Giant Poisonous Snake, retaining Intelligence, Wisdom, and Charisma. Once per Long Rest; at Ranger 15 recover two uses per Long Rest and keep Scaly Transition’s benefits in snake form."],
    [11,"Sinuous Dance","You may use Dexterity for your spellcasting instead of Wisdom. When you cast a spell, you may instead add the two modifiers together for that spell’s save DC or attack modifier once per Short or Long Rest."],
    [15,"Decoy Skin","As an action create a copy within 10 feet for up to 10 minutes or until it hits 0 HP. It uses your AC and save bonuses, and has HP equal to 3 × your Ranger level. As a Bonus Action move it at your speed using your movement modes; it must stay within 120 feet and cannot take actions or use your class features. While within 5 feet of you, an attack that can reach both you and the copy has a 50% chance to hit the copy instead. An Intelligence (Investigation) check against your spell save DC can identify it. Once per Long Rest."],
  ]],
  "book-toh_spear-of-the-weald":["114–115","Use a returning fey spear to switch between melee, ranged attacks, and repositioning.",[
    [3,"Restriction: Alseid","Only an Alseid may choose this archetype in this printing."],
    [3,"Touch of the Fey Land","Choose an appearance when summoning the spear: Aflame gives light when you are happiest (5 feet bright plus 5 feet dim), Entwined points toward your home forest, Everblooming grows fragrant flowers, and Moonlit trails faint motes."],
    [3,"Weald Spear","As a Bonus Action summon a wooden spear into an empty hand. You are proficient while wielding it. It has Finesse and Reach, throws at 20/60 feet, and returns after a throw. It vanishes after 1 minute more than 5 feet away, when resummoned or freely dismissed, or when you die. Its die is d8, increasing to d10 at Ranger 7 and d12 at 11. At level 7 it overcomes defenses against nonmagical attacks and damage."],
    [7,"Canopy","When a ranged weapon attack targets a creature within 30 feet, including you, React to grant it Resistance to that attack’s damage. One use per Short or Long Rest; two from Ranger 11 and three from Ranger 18."],
    [11,"Steps of the Forest God","After a ranged hit with your Weald Spear, use a Bonus Action to teleport to an empty space within 10 feet of that target."],
    [15,"Overwhelm","After a melee hit with the spear, use a Bonus Action for a ranged spear attack against a different creature. Being within 5 feet of the first target does not impose Disadvantage on the throw; other adjacent creatures can still impose it."],
  ]],
  "book-toh_wasteland-strider":["115–116 + p. 116 errata","Channel unpredictable damage and call short-lived otherworldly allies.",[
    [3,"Chaotic Strikes","As a Bonus Action imbue a weapon for 1 minute. Each hit with it adds 1d4 damage in the type rolled on a d8: 1 Fire, 2 Cold, 3 Lightning, 4 Psychic, 5 Necrotic, 6 Poison, 7 Radiant, 8 Force. Ends early if you stop holding or carrying it, or become Unconscious."],
    [3,"Wasteland Strider Magic",null],
    [7,"Stalwart Psyche","Advantage on saves against Charmed or Frightened, and on checks and saves to discern illusions."],
    [11,"Call the Otherworldly",""],
    [15,"Dimensional Step","Cast Dimension Door without spending a spell slot. Uses equal proficiency bonus per Long Rest."],
  ]],
};

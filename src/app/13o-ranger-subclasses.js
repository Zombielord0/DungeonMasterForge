/* 13o-ranger-subclasses.js: Ranger subclass features for the Abilities box (2026-12-17).
   Entries join SUB_ABL (07a), keyed by feature name. Where no text is given the book's own rules text for the
   subclass is shown (subFeatDesc); `text` is used where a live number (DC, dice, uses) matters. Check: test:c1-ranger. */
const rgLv = c => c.level || classFeatureLevel(c, "Ranger");
const rgDC = c => 8 + c.prof + (c.mods?.wis || 0);
const rgWis = c => Math.max(1, c.mods?.wis || 0);
const rgPB = () => c => Math.max(1, c.prof);
const rg24 = c => edOf(c) === "2024";
Object.assign(SUB_ABL, {
  /* ---- Hunter, Beast Master ---- */
  "Hunter's Lore": { when: "While a creature is marked", text: () => "While a creature is marked by your Hunter's Mark, you know whether it has any damage immunities, resistances or vulnerabilities, and which ones." },
  "Defensive Tactics": { when: "Passive", text: c => rg24(c)
    ? "Choose one, and change it after a Short or Long Rest. Escape the Horde: Opportunity Attacks against you have Disadvantage. Multiattack Defense: after a creature hits you with an attack roll, it has Disadvantage on all further attack rolls against you this turn."
    : "Choose one: Escape the Horde (Opportunity Attacks against you have Disadvantage), Multiattack Defense (after a creature hits you, you get +4 AC against all of its later attacks this turn) or Steel Will (Advantage on saves against being Frightened)." },
  "Exceptional Training": { when: "Bonus action", text: c => rg24(c)
    ? "When you command your beast with a Bonus Action, it can also take the Dash, Disengage, Dodge or Help action as part of that command, and its attacks count as magical."
    : "On your turn, a Bonus Action commands your beast to take the Dash, Disengage, Dodge or Help action. Its attacks count as magical." },
  "Share Spells": { when: "When you cast a spell on yourself", text: () => "When you cast a spell targeting only yourself, it also affects your beast companion if it is within 30 feet of you." },
  /* ---- Gloom Stalker ---- */
  "Umbral Sight": { book: true, when: "Passive", text: c => `You gain Darkvision 60 ft (or +30 ft if you already have it). In darkness you are invisible to any creature that relies on Darkvision to see you there.` },
  "Stalker's Flurry": { book: true, when: "Once per turn", text: () => "Once on each of your turns, when you miss with a weapon attack, you can make another weapon attack as part of the same action." },
  "Shadowy Dodge": { book: true, when: "Reaction", text: () => "When a creature makes an attack roll against you and doesn't have Advantage, use your Reaction to impose Disadvantage on it. You then move up to your speed away from it." },
  "Iron Mind": { book: true, when: "Passive", text: () => "You are proficient in Wisdom saving throws (or Intelligence or Charisma, if you are already proficient in Wisdom)." },
  /* ---- Horizon Walker ---- */
  "Detect Portal": { book: true, when: "Action", res: ["Detect Portal", () => 1, "short"], text: () => "Sense the distance and direction to the nearest planar portal within 1 mile. Once per Short or Long Rest." },
  "Planar Warrior": { book: true, when: "Bonus action", text: c => `Choose a creature you can see within 30 ft. Until the end of your turn, all damage you deal to it becomes force damage, and the first hit on it this turn deals +${rgLv(c) >= 11 ? 2 : 1}d8 force.` },
  "Distant Strike": { book: true, when: "Attack action", text: () => "When you take the Attack action, teleport up to 10 ft to an unoccupied space you can see before each attack. If you attack two different creatures this way, you can make a third attack against a third creature." },
  "Spectral Defense": { book: true, when: "Reaction", text: () => "When you take damage from an attack, use your Reaction to gain Resistance to all of that attack's damage." },
  /* ---- Monster Slayer ---- */
  "Hunter's Sense": { book: true, when: "Action", res: ["Hunter's Sense", c => rgWis(c), "long"], text: () => "Choose a creature you can see within 60 ft. You learn whether it has any damage immunities, resistances or vulnerabilities, and which ones." },
  "Slayer's Prey": { book: true, when: "Bonus action", text: () => "Choose a creature you can see within 60 ft. The first time you hit it on each of your turns, it takes an extra 1d6 damage. The mark lasts until you finish a Short or Long Rest or choose a new target." },
  "Supernatural Defense": { book: true, when: "Passive", text: () => "When your Slayer's Prey target forces you to make a saving throw or makes a grapple check against you, add 1d6 to your roll." },
  "Slayer's Counter": { book: true, when: "Reaction", text: () => "When your Slayer's Prey target forces you to make a saving throw, make a weapon attack against it as a Reaction. If the attack hits, you succeed on the save as well as dealing damage." },
  /* ---- Fey Wanderer ---- */
  "Dreadful Strikes": { book: true, when: "Once per turn", text: c => `Once on each of your turns, when you hit with a weapon attack, deal an extra ${rgLv(c) >= 11 ? "1d6" : "1d4"} psychic damage.` },
  "Otherworldly Glamour": { book: true, when: "Passive", text: c => `Add your Wisdom modifier (+${rgWis(c)}, at least +1) to your Charisma ability checks. You also gain proficiency in Deception, Performance or Persuasion.` },
  "Beguiling Twist": { book: true, when: "Reaction", text: c => `You have Advantage on saves against being Charmed or Frightened. When you or a creature within 120 ft succeeds on a save against Charmed or Frightened, use your Reaction to force a different creature you can see within 120 ft to make a Wisdom save (DC ${rgDC(c)}) or be Charmed or Frightened (your choice) for 1 minute. It repeats the save at the end of each of its turns.` },
  /* ---- Swarmkeeper ---- */
  "Gathered Swarm": { book: true, when: "Once per turn, on a hit", text: c => `Once on each of your turns when you hit a creature with an attack, choose one: it takes an extra ${rgLv(c) >= 11 ? "1d8" : "1d6"} piercing damage; it makes a Strength save (DC ${rgDC(c)}) or you move it up to 15 ft horizontally; or you move yourself 5 ft without provoking Opportunity Attacks.` },
  "Writhing Tide": { book: true, when: "Bonus action", res: ["Writhing Tide", rgPB(), "long"], text: () => "For 1 minute you gain a Fly speed of 10 ft and can hover, as the swarm lifts you." },
  "Mighty Swarm": { book: true, when: "Passive", text: () => "Gathered Swarm's damage becomes 1d8. A creature that fails the Strength save is also knocked Prone, and when the swarm moves you, you gain half cover until the start of your next turn." },
  /* ---- Drakewarden (the drake itself is on the companion card) ---- */
  "Draconic Gift": { book: true, when: "Passive", text: () => "You learn the Thaumaturgy cantrip and the Draconic language." },
  "Drake Companion": { book: true, when: "See the companion card", text: () => "Summon your drake with the Drake companion card (once per Long Rest, or with a spell slot). It acts on your initiative and you command it with a Bonus Action." },
  "Bond of Fang and Scale": { book: true, when: "Passive", text: () => "Your bond with your drake grows: see the Drake companion card for its new size, speed and your resistance." },
  "Drake's Breath": { book: true, when: "See the companion card", text: () => "Your drake can exhale its breath weapon, as shown on the Drake companion card." },
  "Perfected Bond": { book: true, when: "Passive", text: () => "Your drake's attacks and breath grow stronger, as shown on the Drake companion card." },
  /* ---- Tome of Heroes ---- */
  "Beast Whisperer": { book: true, when: "Passive" },
  "Bred for Battle": { book: true, when: "Passive" },
  "Touch of the Fey Land": { book: true, when: "When you summon the spear" },
  "Whispers of the Forest": { book: true, when: "When you use Primeval Awareness" },
  "True Psychopomp": { book: true, when: "While merged" },
  "Speak with Snakes": { book: true, when: "Passive" },
  "Stalwart Psyche": { book: true, when: "Passive" },
  "Bestial Flanker": { book: true, when: "On a hit", res: ["Bestial Flanker", rgPB(), "long"] },
  "Primal Whirlwind": { book: true, when: "When you command an Attack", res: ["Primal Whirlwind", rgPB(), "long"] },
  "Intruder's Bane": { book: true, when: "Bonus action", res: ["Intruder's Bane", () => 1, "short"] },
  "Forest's Will": { book: true, when: "Bonus action" },
  "Living Bulwark": { book: true, when: "Reaction" },
  "Wrath of the Forest": { book: true, when: "Bonus action" },
  "Beyond the Pale": { book: true, when: "Bonus action", res: ["Beyond the Pale", rgPB(), "long"] },
  "Merge Spirit": { book: true, when: "Action" },
  "Guardian Geist": { book: true, when: "Reaction" },
  "Serpent Shape": { book: true, when: "Action", res: ["Serpent Shape", c => rgLv(c) >= 15 ? 2 : 1, "long"] },
  "Sinuous Dance": { book: true, when: "When you cast a spell", res: ["Sinuous Dance", () => 1, "short"] },
  "Decoy Skin": { book: true, when: "Action" },
  "Weald Spear": { book: true, when: "Bonus action" },
  "Canopy": { book: true, when: "Reaction", res: ["Canopy", c => rgLv(c) >= 18 ? 3 : rgLv(c) >= 11 ? 2 : 1, "short"] },
  "Steps of the Forest God": { book: true, when: "Bonus action" },
  "Overwhelm": { book: true, when: "Bonus action" },
  "Chaotic Strikes": { book: true, when: "Bonus action" },
  "Call the Otherworldly": { book: true, when: "Action" },
  "Dimensional Step": { book: true, when: "Action", res: ["Dimensional Step", rgPB(), "long"] },
  "Scaly Transition": { book: true, when: "After a Long Rest" },
  "Trained Animals": { book: true, when: "Bonus action" },
  "Spirit Usher": { book: true, when: "Bonus action" },
  /* ---- 2024: Winter Walker, Hollow Warden, Demon Hunter ---- */
  "Frigid Explorer": { book: true, when: "On a weapon hit", text: c => `You resist Cold damage, and your weapon attacks, Ranger spells and Ranger features ignore Cold Resistance. When a weapon attack hits, you can add ${rgLv(c) >= 11 ? "1d6" : "1d4"} Cold damage (once per target per turn).` },
  "Hunter's Rime": { book: true, when: "When you cast Hunter's Mark", text: c => `Casting Hunter's Mark gives you 1d10 + ${rgLv(c)} temporary hit points. A creature marked by it can't take the Disengage action.` },
  "Fortifying Soul": { book: true, when: "Magic action", res: ["Fortifying Soul", () => 1, "long"], text: c => `Choose up to ${rgWis(c)} visible creatures. Each regains 1d10 + ${rgLv(c)} hit points and has Advantage on saves against being Frightened for 1 hour.` },
  "Chilling Retribution": { book: true, when: "Reaction", res: ["Chilling Retribution", c => rgWis(c), "long"], text: c => `When an attack roll hits you, the attacker makes a Wisdom save (DC ${rgDC(c)}) or is Stunned until the end of your next turn, with its Speed 0.` },
  "Frozen Haunt": { book: true, when: "When you cast Hunter's Mark", res: ["Frozen Haunt", () => 1, "long"] },
  "Wrath of the Wild": { book: true, when: "Bonus action" },
  "Hungering Might": { book: true, when: "Passive", text: c => `Add your Wisdom modifier (+${rgWis(c)}) to your Constitution saves. Once per turn while transformed, when you hit while Bloodied, you regain 1d10 + ${rgWis(c)} hit points.` },
  "Rot and Violence": { book: true, when: "While transformed" },
  "Ancient Might": { book: true, when: "Passive", res: ["Ancient Might", () => 1, "long"], text: c => `Your attacks against Frightened creatures deal +${rgWis(c)} damage. Once per Long Rest, if transformed and reduced to 0 hit points without dying outright, set your hit points to ${2 * rgLv(c)} instead. You are immune to Exhaustion.` },
  "Double Jump": { book: true, when: "Spend a soul fragment" },
  "Spectral Sight": { book: true, when: "Passive" },
  "Regain Soul Fragment": { book: true, when: "Reaction" },
  "Torment": { book: true, when: "Passive" },
  "Disrupt": { book: true, when: "Reaction" },
  "Warglaive Mastery": { book: true, when: "Bonus action" },
  "Illidari Knowledge": { book: true, when: "Passive" },
  "Soul Shatter": { book: true, when: "Passive" },
});

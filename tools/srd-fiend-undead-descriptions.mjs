/* Original DM-facing lore for canonical SRD fiends and undead.
   Use only details consistent with both versions unless keyed below by edition.
   These descriptions add no rules and never authorize a reference printing. */
const fiends = {
  "Barbed Devil": "A spined devil that can guard a doorway with its own body and sling flame past those who won't approach. In a narrow chamber, its reach matters even when it appears to be standing aside.",
  "Bearded Devil": "A glaive-bearing devil with a beard as dangerous as its weapon. It makes an effective sentry at a threshold where an intruder has to come close to get past.",
  "Bone Devil": "A gaunt devil with a hooked frame and a long stinging tail. Look for it above a barricade or behind other defenders, where its long limbs can reach into a fight from an unexpected angle.",
  "Chain Devil": "A devil wrapped in lengths of iron that turn a room full of chains into more than decoration. Describe the sound of the links moving before the party sees which of them the devil is holding.",
  "Dretch": "A squat demon that crowds a passage and leaves a foul cloud behind it. A narrow tunnel makes a few dretches much harder to ignore than an open field would.",
  "Erinyes": "An armed, winged devil whose disciplined bearing is more striking than its wings. It can hold its position and watch an escape route rather than fly straight at the first creature that challenges it.",
  "Glabrezu": "A huge demon with powerful pincers and a smaller set of arms below them. While it holds an enemy in a pincer, its other arms still have room to work.",
  "Gnoll Warrior": "A hyena-headed raider that can press an opening at close range or fire from a distance. The bone bow gives the party a clue not to count on open ground for safety.",
  "Hell Hound": "An infernal hound that hunts alongside its pack and can breathe fire. It is most threatening when the other hounds make the party bunch up in front of it.",
  "Hezrou": "A heavy demon with a foul stench that makes standing next to it a hazard in its own right. The party can smell the encounter before seeing what is coming.",
  "Horned Devil": "A winged devil armed with a fork and a dangerous tail. It can throw fire while watching from above, so a balcony or high ledge need not be an escape.",
  "Ice Devil": "A many-limbed devil that can raise a barrier of ice. A room with several exits lets the wall change the fight without making the encounter depend on a single entrance.",
  "Imp": "A small devil that can hide in plain sight by becoming invisible or changing shape. It makes a better spy than its size suggests, especially around private conversations.",
  "Incubus": "A fiend whose influence is felt in sleep. A dream repeated several nights in a row can give the party a warning well before it puts a face to the intruder.",
  "Lamia": "A fiend with the upper body of a person and the lower body of a great cat. It can make a welcome sound convincing while closing to a distance where its touch becomes dangerous.",
  "Lemure": "A low, misshapen devil that looks barely able to hold itself upright. A mass of them can make a route through the Hells difficult even when no single lemure seems imposing.",
  "Marilith": "A serpent-bodied demon with six sword arms and a tail capable of pinning prey. On a crowded floor it can threaten one opponent while turning to meet another.",
  "Nalfeshnee": "A hulking demon that can suddenly appear where it wasn't a moment earlier. Its unnerving presence can make the room feel unsafe even before it lays a claw on anyone.",
  "Night Hag": "A hag who makes sleep dangerous. A string of inexplicably bad nights offers a clue the party can investigate before it ever sees her in the flesh.",
  "Nightmare": "A fiery horse that can carry a rider between the material world and the Ethereal Plane. In an escape or pursuit, an ordinary wall is less reassuring than it looks.",
  "Oni": "A shapeshifting fiend that can pass for someone less threatening until it has an opportunity to strike. Its knack for disappearing makes a sighting a lead, not proof that the party has it cornered.",
  "Pit Fiend": "A towering devil whose presence can shake enemies before its first blow. It suits a room with other devils already at work, where its entrance changes who is giving the orders.",
  "Quasit": "A small demon that can switch shapes or vanish instead of fighting openly. It is useful as a lookout that leaves the party unsure whether its first glimpse was of anything dangerous.",
  "Rakshasa": "A fiend that can hide its nature behind a false appearance and resist much of the magic brought against it. A conversation may reveal more about it than a spell cast the moment it walks into the room.",
  "Sahuagin Warrior": "An amphibious raider at home among sharks. An encounter at the waterline lets the party see evidence of the attack before it sees all the creatures taking part.",
  "Spirit Naga": "A serpent-bodied spellcaster whose defeat may not put a permanent end to it. Its lair can show signs of more than one previous attempt to clear the place.",
  "Succubus": "A shapeshifting fiend that can turn a welcome embrace into a life-draining attack. A former ally quietly shielding it from suspicion can be more revealing than an obvious disguise.",
  "Succubus/Incubus": "A shapeshifting fiend that can tempt a victim, maintain a bond at a distance, and drain life with a kiss. Its most useful foothold in a settlement may be a single person who insists there is nothing to investigate.",
  "Vrock": "A vulture-like demon that makes the air around it hazardous with spores and can stun nearby creatures with a screech. A torn roof or open gallery gives it room to descend into a clustered party."
};

const undead = {
  "Ghast": "A corpse-eater whose reek can make a close fight difficult before its claws ever land. In a burial site, the smell can carry around a bend farther than the light of a lantern.",
  "Ghost": "A dead person whose spirit can pass through solid barriers and take control of the living. A lingering habit or gesture is a way to show who the ghost was before anyone knows what it can do.",
  "Ghoul": "A ravenous undead that bites and claws its prey. Uneaten grave goods or food beside a disturbed corpse can help distinguish a ghoul's feeding site from an ordinary theft.",
  "Lich": "An undead spellcaster that has anchored its existence to a vessel. An encounter with the body can be a battle of spells, but learning where the vessel is hidden is a separate adventure.",
  "Minotaur Skeleton": "The towering bones of a horned creature that still has enough force to gore a living opponent. Its silhouette looks particularly imposing at the far end of a straight stone passage.",
  "Mummy": "A wrapped corpse whose gaze can stop intruders short and whose touch can leave a lingering rot. Defeating the guardian can be easier than dealing with what it leaves behind.",
  "Mummy Lord": "An undead ruler whose body is only one part of the danger. Its burial chamber may bear the marks of previous intruders, while the object tied to its return remains hidden elsewhere.",
  "Ogre Zombie": "A reanimated ogre that brings its former bulk to a slow, stubborn fight. It can keep advancing after a blow that would have dropped something living.",
  "Shadow": "A patch of darkness with a reach of its own. It can lurk where the light falls unevenly and weaken a creature without looking solid enough to be dangerous.",
  "Skeleton": "Animated bones capable of wielding weapons rather than simply grasping at the living. Old equipment can tell the party who these bones once served or why they still guard this place.",
  "Specter": "An incorporeal remnant that passes through obstructions and drains life at close range. A closed door or locked coffin might mark where it was found without containing it.",
  "Swarm of Crawling Claws": "A writhing mass of severed hands that fights by climbing and grasping as a group. Scratching from several points along the same floor can be the first clue that the party is hearing one threat, not several.",
  "Vampire": "An undead predator that can climb walls, influence the living, and seek refuge in mist. Its resting place and the people protecting it matter as much to a hunt as the room where the party first meets it.",
  "Vampire Spawn": "A lesser vampire that can pursue victims across walls and ceilings. It can lurk above the obvious entrance to a room rather than wait at floor level.",
  "Warhorse Skeleton": "An animated mount whose bare bones do nothing to soften the impact of its hooves. The sound of an approaching riderless horse can precede the first sight of it in the dark.",
  "Wight": "An armed undead that retains the will to choose its ground. Sunlit approaches and shaded exits make a difference to a creature that can drain life up close or attack from range.",
  "Will-o'-Wisp": "A roaming light that can vanish and feed on those near death. At a marsh crossing or ruin, it can be mistaken for someone else's lamp until it moves where a person could not go.",
  "Wraith": "A mobile, insubstantial undead that drains life and can raise a specter from a victim. What it leaves behind can be evidence of the threat as well as a danger in its own right.",
  "Zombie": "A shambling corpse difficult to put down for good. Clothes and belongings are clues to who it used to be, even when none of that person's habits remain."
};

const descriptionByType = {fiend:fiends, undead};
const legacyOnly = new Set(["Succubus/Incubus"]);
const revisedOnly = new Set(["Gnoll Warrior","Incubus","Lamia","Oni","Sahuagin Warrior","Spirit Naga","Succubus","Swarm of Crawling Claws"]);

export function describeSrdFiendsAndUndead(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([edition,rows]) => [
    edition, ["2014","2024"].includes(edition) ? rows.map(row => {
      if (!Object.hasOwn(descriptionByType,row.type) || row.src || row.recoveryId || row.ref ||
          row.referenceOnly || row.referenceSummary || row.rulesSummary || row.pend || row.hb ||
          row.shadow || row.monsterContentStatus === "reference_only" || row.desc?.trim() ||
          (edition === "2024" && legacyOnly.has(row.n)) || (edition === "2014" && revisedOnly.has(row.n))) return row;
      const descriptions=descriptionByType[row.type];
      return Object.hasOwn(descriptions,row.n) ? {...row,desc:descriptions[row.n]} : row;
    }) : rows
  ]));
}

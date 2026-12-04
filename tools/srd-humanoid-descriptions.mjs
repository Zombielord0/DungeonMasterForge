/* Original encounter descriptions for the humanoid entries in the two SRDs. */
const descriptions = {
  Acolyte: "An apprentice attendant trained to assist with rites and basic magic. Their choices in an emergency can show which parts of their training they trust when their mentor is not present.",
  Archmage: "A veteran spellcaster with magic for more than a straight fight. A library, workshop, or prepared escape route tells a party something about what the archmage expects visitors to try.",
  Assassin: "A trained killer who chooses when and how to put a target in danger. A party may first encounter the aftermath of an assignment rather than see the assassin waiting at its destination.",
  Bandit: "An outlaw who relies on a weapon and a demand to make travelers surrender what they have. Not every bandit standing in a road wants a fight once the odds turn.",
  "Bandit Captain": "A capable outlaw who can keep others together once intimidation fails. A bandit crew's reaction to an interrupted plan says as much about its captain as its leader's first threat.",
  Berserker: "A fighter who commits to a dangerous approach instead of waiting for the safest opening. A party can see that commitment in the way the fighter closes even when backing away would be sensible.",
  Bugbear: "A long-limbed fighter able to bring a surprising amount of force out of concealment. Someone scanning only the obvious places a guard could hide may not see where it is waiting.",
  Commoner: "A person equipped for ordinary work rather than adventuring. What they know about nearby people and places can make them far more important to a scene than their ability to fight.",
  "Cult Fanatic": "A devoted follower willing to use magic to enforce a cause. Their daily work or the people they protect can reveal what winning their loyalty would require, if it is possible at all.",
  Cultist: "A follower whose commitment changes what they are prepared to do when challenged. Give them a duty, an obligation, or someone they fear disappointing rather than assuming every member serves for the same reason.",
  "Cultist Fanatic": "A spellcasting devotee who commits to a cause long after others might retreat. Its group's routine and chain of authority can show the party what it would take to disrupt more than one gathering.",
  "Deep Gnome (Svirfneblin)": "A gnome at home in stone halls and natural underground passages. A stranger may learn more by asking about a branching route than by trying to corner one underground.",
  Drow: "An underground elf trained to fight in dim places and able to use innate magic. Bright open approaches and deep cover give this encounter very different rhythms.",
  Druid: "A spellcaster devoted to the natural world who can use its forces in a fight. Look at what they tend, warn away, or repair to learn what actually brought them to a place.",
  Duergar: "A deep-dwelling dwarf with magic useful for vanishing or growing to a greater size. A watch post can look undermanned until those watching it decide to act.",
  "Elf, Drow": "A drow patrol member whose magic and practiced sight favor underground terrain. On the surface, the hour and quality of the light can change which route looks like the safe one.",
  Gladiator: "A seasoned arena fighter used to opponents who can see exactly where the next blow may come from. With footing and room to move, the gladiator can make a small space feel like their arena.",
  Gnoll: "A hyena-headed hunter dangerous when an enemy falls or a group loses its shape. A wary party should notice how the hunters react to weakness before separating to pursue them.",
  "Gnome, Deep (Svirfneblin)": "A deep gnome suited to rocky ground and the hidden routes between underground settlements. Where an outsider sees a dead end, a local guide may see a choice of exits.",
  Goblin: "A small fighter quick to break contact and slip out of sight. Cover at several heights can turn a simple chase into repeated trouble keeping the goblin in view.",
  Grimlock: "An underground humanoid able to hunt without sight. Quiet movement and intervening terrain can matter more around one than how bright or dim the passage is.",
  Guard: "A sentry trained to hold a post and raise an alarm. Whether the guard is checking travelers, protecting people, or standing watch alone matters more than the badge they wear.",
  "Guard Captain": "A watch officer responsible for making guards act together. The captain is a useful person to bargain with when orders need to change, and a danger when those orders are already clear.",
  "Half-Red Dragon Veteran": "A battle-tested fighter whose red dragon ancestry is apparent when they breathe fire. They can combine that threat with the judgement of someone who has fought in cramped or crowded places before.",
  Hobgoblin: "An armored soldier who can capitalize on an ally's position. A lone soldier may be the visible part of a formation rather than a combatant cut off from support.",
  Knight: "A heavily armed fighter trained to hold a line and fight beside others. The oath or employer that brought the knight here helps distinguish a dangerous opponent from a defender with reason to negotiate.",
  Kobold: "A small fighter that makes better use of allies and favorable footing than strength. Being larger than a kobold is little comfort if the route forces the party to move where it is expected.",
  Lizardfolk: "An amphibious hunter that can fight on land without giving up the option to return to water. Quiet banks and reeds can hide a crossing that looks like an obstacle to a traveler.",
  Mage: "A practiced arcane spellcaster with ways to defend themselves as well as strike. Whether they are expecting interruption can change how much time there is to interrupt their opening move.",
  Merfolk: "An aquatic humanoid at ease below the surface. A party accustomed to speaking and fighting on land may need to find a place where a meeting works for both sides.",
  Noble: "A person used to exercising authority and receiving deference. Whose help they can call on, and whether anyone answers, can make a larger difference than their own weapon.",
  Orc: "A strong fighter able to close on a foe with determination. Give an orc patrol a purpose of its own so the party can decide whether its approach calls for a challenge, a trade, or a fight.",
  Pirate: "A raider accustomed to fighting where rails, rigging, and shifting footing limit movement. The water need not be the only risk in an encounter aboard a crowded ship.",
  "Pirate Captain": "A leader who can direct a boarding action while still fighting. Watching where the captain sends the crew can reveal whether they want the ship, the cargo, or a particular person.",
  Priest: "A divine spellcaster trained to serve a congregation or a higher power. A meeting can begin with a duty of care before turning on whom the priest thinks is doing harm.",
  "Priest Acolyte": "A junior religious attendant with basic spellcasting. Their presence can show where a larger institution leaves routine care, prayer, or safe passage to people still learning its customs.",
  Sahuagin: "An amphibious raider able to coordinate with sharks and press an attack on wounded prey. A victim struggling in water is a clue that the other movement below the surface may not be random.",
  Scout: "A practiced observer who can range ahead of a larger group. A scout who slips away may be going to report where the party is rather than simply giving up the ground.",
  Spy: "An infiltrator who can gather information without wearing the role openly. A caller who asks small questions about routine can learn more than someone who arrives with an obvious accusation.",
  Thug: "An enforcer more dangerous when allies can help. Their demands give a party a chance to learn what the employer wanted before the group commits to a fight.",
  Tough: "A hard-hitting enforcer comfortable taking orders and making threats. Obstacles and accomplices can help them hold a place the party could otherwise pass without a fight.",
  "Tough Boss": "The leader of an outfit built around force and intimidation. It may be easier to tell who is in charge when several associates stop to see what the boss will do next.",
  "Tribal Warrior": "A warrior trained to act beside companions in defense of a community. The ground they choose to hold may show what they are protecting and whether visitors can avoid a fight.",
  "Vampire Familiar": "A living agent in service to a vampire. What they are willing to do in daylight can reveal the reach of a threat the party has so far met only at night.",
  Veteran: "An experienced combatant who knows what happens when a position is untenable. Their judgement may show first in where they choose not to stand.",
  "Warrior Infantry": "A trained foot soldier most at home in a unit or on a guarded route. The soldier's first response can show whether the group was expecting a warning, a retreat, or a fight.",
  "Warrior Veteran": "A practiced soldier who can handle close combat and threats at range. Their equipment may be ordinary, but the routes they keep open show they have done this before.",
  Werebear: "A humanoid shapeshifter able to take bear or hybrid form. A traveler with a reason to keep others at a distance may be trying to prevent trouble, not lead them toward it.",
  Wereboar: "A humanoid shapeshifter who can turn into a boar or a hybrid. Heavy tracks can lead somewhere the party would normally expect a person rather than an animal.",
  Wererat: "A humanoid shapeshifter whose rat form makes ordinary hiding places useful escape routes. Two sightings on opposite sides of a door can be evidence of one person, not two.",
  Weretiger: "A humanoid shapeshifter able to hunt in tiger form. An abandoned camp or a trail that changes shape can give away a hunter that would rather follow unseen.",
  Werewolf: "A humanoid shapeshifter that can also take wolf or hybrid form. The party can investigate the person's movements without every encounter turning immediately into a hunt for an animal."
};

export function describeSrdHumanoids(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([edition,rows])=>[
    edition, ["2014","2024"].includes(edition) ? rows.map(row=>{
      if (row.type!=="humanoid" || row.src || row.recoveryId || row.ref || row.referenceOnly ||
          row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
          row.monsterContentStatus==="reference_only" || row.desc?.trim() ||
          !Object.hasOwn(descriptions,row.n)) return row;
      return {...row,desc:descriptions[row.n]};
    }) : rows
  ]));
}

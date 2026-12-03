/* Original encounter lore for canonical SRD fey, giants, dragons and monstrosities. */
const byType = {
  fey: {
    "Blink Dog": "A quick, watchful hound that can vanish and reappear nearby. A group relying on one narrow barricade to protect it may discover the hound was already watching from the other side.",
    "Dryad": "A woodland fey whose connection to trees can make the forest seem to be hiding her. She can approach as a guardian with a grievance rather than as a stranger looking for a fight.",
    "Green Hag": "A hag who can conceal herself and imitate sounds. Give the party a reason to listen carefully when someone familiar calls for help from a place the caller should not be.",
    "Satyr": "A horned, goat-legged fey who carries an air of revelry wherever he goes. At a tense forest crossing, a joke or invitation can be a genuine welcome without an assurance of safe passage.",
    "Sea Hag": "A hideous fey whose look can be deadly to someone already frightened. Figures at the edge of a wreck who refuse to turn toward an approaching woman provide a hint before the party gets a clear look at her.",
    "Sprite": "A tiny winged fey that can vanish while observing intruders. The sprite may know more about the party's conduct than someone its size ought to have witnessed.",
    "Bugbear Stalker": "A long-armed hunter skilled at remaining out of sight. Strange gaps between fresh tracks and glimpses of movement can put a party on notice that it is being followed.",
    "Bugbear Warrior": "A strong, long-limbed fighter that can use concealment as readily as force. Give it a place to hold, and a place from which to see trouble coming.",
    "Centaur Trooper": "A centaur trained to drive through open ground. Scored turf or broad turning space can make its preferred route readable before it lowers its weapon.",
    "Goblin Boss": "A goblin leader whose control of nearby allies is more important than physical size. Watching who gets sent into danger can tell the party how the group really works.",
    "Goblin Minion": "A junior goblin pressed into fighting for someone with more authority. The quickest clue to its orders is often the direction in which it keeps looking when trouble starts.",
    "Goblin Warrior": "A goblin fighter good at slipping into cover and choosing a new angle. Track where it can move after the first strike rather than treating its starting position as fixed.",
    "Hobgoblin Captain": "A hobgoblin officer whose presence can make scattered fighters act as a unit. An orderly retreat or a group that refuses an obvious pursuit can betray that someone is directing it.",
    "Hobgoblin Warrior": "An armored hobgoblin whose training shows in the way it fights beside allies. Its formation may be stronger than any one member looks alone.",
    "Worg": "A large, intelligent fey wolf that can organize a pursuit instead of simply giving chase. Signs of a watch shifting positions may matter as much as signs of teeth."
  },
  giant: {
    "Cloud Giant": "A towering giant who can use wind and magic to treat a high place as a comfortable home. Its visitors may care more about how to get back down than how to get in.",
    "Ettin": "A giant with two independently attentive heads. Let the heads disagree about what to do with visitors; their argument is no assurance either has stopped keeping watch.",
    "Fire Giant": "An armored giant suited to a forge, fortress, or other place built around punishing heat. The scale of the machinery can tell a party whose hall it is before the giant walks in.",
    "Frost Giant": "A powerful giant that crosses deep cold as if it were ordinary ground. An apparently impassable glacier can be its usual road rather than a natural barrier to its approach.",
    "Hill Giant": "An enormous giant who can do a great deal of damage without sophisticated weapons. Missing livestock or a wall broken above the reach of a horse makes a better sign than a tiny footprint.",
    "Ogre": "A big, heavy-handed brute whose size makes an encounter feel cramped quickly. Whether there is room to get around it can matter more than what it happens to be carrying.",
    "Oni": "A spellcasting giant that can take a less imposing form and vanish. It can enter a place as a guest before anyone realizes the space was large enough for an attacker of its true size.",
    "Stone Giant": "A lanky giant built for rocky places where stillness and stone can obscure its outline. An unexpected sound high on a cliff may give away a watcher long before the party sees it.",
    "Storm Giant": "A towering giant associated with deep water and storms. A meeting is more imposing when rough weather is an inconvenience only for the visitors.",
    "Troll": "A lanky giant that can recover from terrible wounds. A battle against it becomes more interesting when the party has time to notice which attacks actually interrupt its recovery.",
    "Troll Limb": "A severed piece of a troll that is not yet done fighting. Something mistaken for debris near a wounded troll can become an encounter of its own."
  },
  dragon: {
    "Dragon Turtle": "A colossal shell-backed dragon that moves through water and exhales steam. A crew can mistake it for part of the seafloor until the water around the ship begins to change.",
    "Half-Dragon": "A dragon-blooded creature recognizable by the traces of its draconic nature. Its breath and bearing can make that ancestry relevant before anyone knows its history.",
    "Kobold Warrior": "A small draconic fighter built to make use of nearby allies. A group of them can hold an awkward route even when none looks imposing alone.",
    "Pseudodragon": "A tiny dragon with a dangerous stinger and a watchful temperament. It can notice more than a traveler expects from something that first appears to be an unusually large lizard.",
    "Wyvern": "A flying dragon whose long, venomous stinger makes the space beneath its tail dangerous. A bare trail along a cliff face gives an approaching wyvern options a traveler on foot does not have."
  }
};

byType.monstrosity = {
  "Androsphinx": "A winged sphinx whose roar can turn an audience into a contest of resolve. Its guarded place should give a party reasons to speak before trying to get past it.",
  "Ankheg": "A burrowing creature that can grip prey and use acid. Mounded earth that appears where no one has been digging gives a party a warning that the ground beneath the road is not quiet.",
  "Axe Beak": "A tall running bird whose heavy beak supplies the name. Out in the open it can cover ground quickly, so a distant shape on the road is not always going to stay distant.",
  "Basilisk": "A low, many-legged creature that can turn someone to stone with its gaze. A trail of lifelike figures facing the same direction makes the danger legible without telling the party exactly where it is.",
  "Behir": "A long, many-legged predator that can climb around obstacles and breathe lightning. A path through a high cavern may put a party below its hunting route without showing it directly.",
  "Bulette": "A heavily armored burrower that can surge out of the ground in the middle of a group. Trembling earth can be an alarm before a traveler realizes the threat is coming from below.",
  "Centaur": "A swift, horse-bodied creature with the reach of a mounted fighter. On a familiar plain it can control how a meeting begins simply by choosing where to stop.",
  "Chimera": "A winged monster with several heads that bring different dangers to the same fight. Watching which head is turned toward the party can warn of a threat without making the creature easy to read.",
  "Cockatrice": "A squat, winged creature with a bite that can stiffen flesh into stone. A strange cluster of half-turned victims can warn against treating it as ordinary poultry.",
  "Death Dog": "A two-headed canine that can leave a dangerous illness behind after its bite. A lone scout may first notice that the growls from what looks like one animal do not quite come from the same place.",
  "Doppelganger": "A shapechanger that can imitate people and probe thoughts. Details that an impostor knows too easily can be as suspicious as anything it gets wrong.",
  "Ettercap": "A spiderlike creature that hunts around webs and often shares ground with spiders. A neatly cleared path through silk can be part of the trap rather than evidence that the place is safe.",
  "Flying Snake": "A small winged serpent that can cross gaps its ground-bound prey cannot. Its nest can be somewhere a traveler would not ordinarily look for a snake.",
  "Giant Vulture": "An immense carrion bird that may make its interest known before coming within reach. The direction in which it keeps circling can reveal a body or battlefield the party has not yet seen.",
  "Gorgon": "A bull-like monstrosity with a hard metallic hide and a breath capable of petrifying prey. Trampled ground and lifelike figures can point to different dangers from the same creature.",
  "Grick": "A tentacled predator whose coloring makes it difficult to pick out against rock. A creature moving through a narrow passage can walk beneath it without ever crossing an obvious trail.",
  "Griffon": "A winged predator with the foreparts of an eagle and a lion's powerful build. Its prey may disappear over a ridge rather than leave tracks leading to a kill.",
  "Guardian Naga": "A serpent-shaped guardian with a long memory and magic to protect its charge. The simplest route to what it guards might be learning why it agreed to stand watch.",
  "Gynosphinx": "A winged sphinx with a mind for questions and mysteries. What it has been asked to protect can set the stakes for a conversation before anyone discovers what happens if that conversation fails.",
  "Harpy": "A winged predator whose song can draw victims toward danger. A ledge or rough shoreline makes the route to the singer as important as reaching the singer itself.",
  "Hippogriff": "A flying creature with a raptor's head and forelegs and a horse's hindquarters. A place accessible from the air can be its ordinary resting spot even if getting there on foot looks impossible.",
  "Hydra": "A many-headed creature that can keep striking while individual heads are damaged. The party should have a chance to notice how it responds to a lost head before assuming they are winning by attrition.",
  "Kraken": "An immense sea monster that can threaten a vessel from more than one side at once. A change in water, weather, or what is visible below the hull can announce it before the crew sees its whole shape.",
  "Lamia": "A lion-bodied creature with a humanlike upper body, able to make a ruin look more welcoming than it should. A meeting that begins with a request or invitation can put visitors close to its corrupting influence.",
  "Manticore": "A winged predator with a humanlike face and a tail that can launch spikes. An exposed traveler may be in danger while the creature is still circling beyond a leap.",
  "Medusa": "A serpent-haired creature whose gaze can petrify. The positions and expressions of the figures around her can help the party understand the danger without stepping into it.",
  "Merrow": "A hulking aquatic hunter that can drag prey from a position it thought was safe. A jetty or wreck gives it angles of approach hidden from those standing above the water.",
  "Minotaur": "A bull-headed monster that can turn a clear corridor into a charging lane. A maze is more useful to it as familiar terrain than as a place it must puzzle out.",
  "Minotaur of Baphomet": "A horned, bull-headed monster built to drive into enemy lines. Give its lair stretches where the party can see the charge coming and bends where it can lose sight of the creature again.",
  "Remorhaz": "A long, many-legged predator that brings intense heat into freezing ground. A patch of thaw where everything around it is frozen can reveal its passage without showing which way it will surface.",
  "Roc": "A bird enormous enough to carry away prey that smaller hunters could not move. A broad shadow or a distant nest filled with objects much too large for an ordinary bird can establish its scale.",
  "Spirit Naga": "A serpent-bodied monster that uses magic and can return after being killed. A foe that remembers the party's previous victory gives that return more weight than a surprise rematch.",
  "Stirge": "A small flying creature that feeds by attaching to a victim. An apparently harmless flutter near a low ceiling can become a problem once several find their way onto the party.",
  "Tarrasque": "A colossal land monster whose arrival changes the problem from winning a fight to keeping a place from being destroyed. Which walls, roads, and evacuation paths it reaches first can give the party decisions before it reaches them.",
  "Werebear": "A shapeshifter whose bear and hybrid forms make an ordinary-looking traveler difficult to judge by appearance. Signs of different kinds of movement may still point to the same creature.",
  "Wereboar": "A shapeshifter that can take boar or hybrid form and fight with considerable stubbornness. Ground torn up by tusks does not tell the party whether its next meeting will look like a hunt or a conversation.",
  "Wererat": "A shapeshifter capable of passing through a town in one form and slipping away as a rat in another. Seemingly unrelated sightings can point to the same person when the routes line up.",
  "Weretiger": "A shapeshifter that can use tiger form to stalk and close on a target. A lone trail between human tracks and animal prints can invite investigation rather than immediately identify the hunter.",
  "Werewolf": "A shapeshifter that can look like a person or hunt in a wolf-like form. Knowing who was near an attack can be as important as knowing which way the wolf ran.",
  "Winter Wolf": "An intelligent wolf that can breathe bitter cold. A party following its trail should not assume that a tight group around one source of heat is automatically the safest formation.",
  "Worg": "A large, sharp-witted wolf-like monster whose pursuit can be more deliberate than that of a wild animal. A party that spots one might not yet have spotted everyone it is working with."
};

export function describeSrdFeyGiantDragonMonstrosities(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([edition,rows])=>[
    edition, ["2014","2024"].includes(edition) ? rows.map(row=>{
      if (!Object.hasOwn(byType,row.type) || row.src || row.recoveryId || row.ref || row.referenceOnly ||
          row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
          row.monsterContentStatus==="reference_only" || row.desc?.trim()) return row;
      const descriptions=byType[row.type];
      return Object.hasOwn(descriptions,row.n) ? {...row,desc:descriptions[row.n]} : row;
    }) : rows
  ]));
}

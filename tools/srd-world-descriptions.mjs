/* Original encounter descriptions; no rules changes or same-name book substitutions. */
const byType = {
  elemental: {
    "Air Elemental": "A gathering of wind with enough force to lift and scatter creatures in its path. Dust, banners, or the sudden tilt of a hanging lantern can reveal where it is moving.",
    "Azer": "A compact, fire-wreathed figure whose heat reaches beyond the weapon it carries. A workshop or narrow inspection chamber gives it reason to approach someone without an immediate fight.",
    "Azer Sentinel": "A fiery watcher well suited to a crossing where guests must pass close enough to feel its heat. It can stand its ground without conceding that an intruder has any right to pass.",
    "Djinni": "An air genie that can call up a whirlwind and fight with a curved blade. An audience on a high terrace reflects how casually it treats an open drop.",
    "Dust Mephit": "A small elemental that clouds the air with choking grit. What seems like disturbed dust in a neglected room may be watching the party as closely as the party watches it.",
    "Earth Elemental": "A moving weight of rock that can travel through earth or stone. A set of walls may be a useful defense against other threats and almost irrelevant against this one.",
    "Efreeti": "A fire genie whose power makes even a formal meeting hard to separate from a threat. A chamber built to tolerate intense heat tells the party something about who normally sits in judgment there.",
    "Fire Elemental": "A moving blaze that can reach places too small for many creatures, leaving what it passes through burning. Water and bare stone change the shape of the encounter more than a wooden barricade does.",
    "Gargoyle": "A stony, winged ambusher that can wait among architectural carvings until a visitor passes underneath. A ledge trusted as part of the building becomes its first perch.",
    "Ice Mephit": "A small elemental that carries a blast of cold and can break apart dangerously when destroyed. A little ice on an otherwise warm threshold can give away where it waited.",
    "Invisible Stalker": "An unseen elemental that can track a quarry. Dust, loose curtains, and the movement of shallow water can give a party indirect evidence it has caught up.",
    "Magma Mephit": "A small elemental associated with molten rock and a burst of heat on defeat. An apparent trail of cooling splashes can mark where several are lying in wait.",
    "Magmin": "A fire creature whose touch and final burst can leave things burning. A room full of oil, paper, or dry beams can remain dangerous after the creature is gone.",
    "Merfolk Skirmisher": "A fighter at home under water who can use a shoreline or channel to choose how closely to engage. A surface observer may see no swimmer until something breaks the water.",
    "Salamander": "A serpentine elemental whose searing body is dangerous at close quarters. It can occupy a forge or furnace chamber without treating its heat as an obstacle.",
    "Steam Mephit": "A small elemental whose billowing vapor can announce it without giving away its outline. A leaking pipe in an already noisy place is a plausible cover for its approach.",
    "Water Elemental": "A moving body of water that can wrap itself around a creature rather than merely batter it. A guardrail beside a pool is no protection if the pool can cross it."
  },
  construct: {
    "Animated Armor": "A suit that moves without anyone inside it. In a hall of matching armor, the first hint of trouble might be a shift in weight where only a display should stand.",
    "Animated Flying Sword": "A blade that lifts and strikes without a wielder. It can pursue between display stands and over low obstacles better than an intruder might expect from an object pulled off a wall.",
    "Animated Rug of Smothering": "A floor covering that wraps itself around anyone who draws near. A conspicuously clear route across the room can be the bait rather than the safe option.",
    "Clay Golem": "A hulking figure shaped from clay and animated to carry out its orders. Cracks and rough repairs suggest how long it has been standing watch without anyone coming to relieve it.",
    "Flesh Golem": "A heavy, human-shaped construct assembled from mismatched remains. Its maker's tools or spare materials can tell the party what kind of room it has entered before the golem moves.",
    "Flying Sword": "An unattended weapon capable of moving and fighting on its own. An empty guard post is less reassuring when the weapon rack is still occupied.",
    "Gorgon": "A metal-plated construct with the shape and weight of a bull. Its petrifying breath can account for a group of lifelike figures found where no sculptor could reasonably have worked.",
    "Homunculus": "A small construct capable of watching a place or carrying out tasks for its creator. Leaving it behind unchecked may mean the party has been observed even when the room had no other occupant.",
    "Iron Golem": "A looming figure of worked iron that can fill the space around it with poisonous fumes. Its heavy imprint or scraped threshold can reveal a route it has used before.",
    "Rug of Smothering": "An animated rug that seizes and wraps a creature. A scuff mark that stops at its edge is the kind of mundane clue a careless room search can miss.",
    "Shield Guardian": "A construct linked to the bearer of an amulet it is made to protect. Seeing whom it moves to defend can tell the party more than seeing where it was initially standing.",
    "Stone Golem": "A massive moving figure that can sap an opponent's ability to move freely. A statue positioned to watch a stair or narrow landing gives that power somewhere to matter."
  },
  celestial: {
    "Couatl": "A feathered serpent with the power to change its appearance. It can approach as an unremarkable traveler to judge whether a group is trustworthy before showing its true form.",
    "Deva": "A winged celestial able to take another shape. A modest stranger whose attention immediately goes to the hurt or vulnerable can introduce a deva without starting with a revelation.",
    "Giant Eagle": "A giant bird with keen attention to what passes beneath it. A distant figure riding a rising current can give a party warning that its route has been seen.",
    "Giant Elk": "An enormous antlered creature that can close the distance with a charge. It makes sense as the watchful presence at a woodland boundary rather than just a large animal to fight.",
    "Giant Owl": "A large night flyer that can appear above an unlit path with little warning. A few signs of an ally moving overhead can turn a dark forest crossing into a conversation rather than an ambush.",
    "Guardian Naga": "A serpent-bodied watcher that can bring magic to the defense of a place. Its long tenure makes it a natural witness to why the place was built and what rules it still belongs to.",
    "Pegasus": "A winged horse able to land where an ordinary mount would never reach. A safe approach or a passenger it trusts can matter more than physical access to its perch.",
    "Planetar": "A winged celestial that arrives with the weight of a serious charge. A party meeting one might learn it is here to stop a particular wrong, not to settle every quarrel in the room.",
    "Solar": "A powerful celestial armed to act at a distance as well as at close quarters. The most telling detail on its arrival can be which of the other powerful creatures in the room stops speaking.",
    "Sphinx of Lore": "A sphinx suited to guarding dangerous knowledge rather than simply hiding it. What a visitor already knows can be more interesting to it than the answer the visitor arrived seeking.",
    "Sphinx of Valor": "A sphinx that makes a fitting guardian for a trial of resolve. A visitor who stands fast for another creature gives it something more useful to judge than a boast.",
    "Sphinx of Wonder": "A small sphinx that makes a good guardian or guide at the edge of a larger mystery. A question asked with genuine curiosity could start an encounter that a demand would end.",
    "Unicorn": "A horned celestial whose arrival can turn a desperate retreat into a moment of respite. A quiet glade with traces of tended wounds can show the party what kind of watcher lives there."
  },
  plant: {
    "Awakened Shrub": "A small bush with the ability to move and speak. It can be a witness no one ever thought to question because it looked like part of the garden.",
    "Awakened Tree": "A full-grown tree given the ability to move and think. Roots torn out of familiar ground can be the first clue that something in the grove has gone elsewhere.",
    "Shambling Mound": "A moving tangle of wet vegetation that can pull a creature into its bulk. Drifted leaves concealing a moving border are a better clue than a clean outline in the dark.",
    "Shrieker": "A fungus that warns the rest of a cavern by making a shrill noise when disturbed. The consequence of stumbling on one often arrives from somewhere else.",
    "Shrieker Fungus": "A fungus that turns a quiet approach into a loud alarm. A patch near a crossing matters most if something nearby can hear it.",
    "Treant": "A walking tree that can bring other trees into a fight. The easiest way to understand what it is protecting may be to see which trees it has chosen to stand among.",
    "Violet Fungus": "A stationary-looking fungus that can strike with rotting tendrils. A clear edge to the unsafe patch is not guaranteed just because the tallest growths are easy to see."
  },
  ooze: {
    "Gelatinous Cube": "A clear mass that can take up the width of a passage and engulf what it touches. Objects seemingly suspended at different heights are a warning that the air ahead is not empty.",
    "Gray Ooze": "A low, stone-colored mass capable of corroding equipment. A patch of floor surrounded by damaged metal is a clue worth investigating from a distance.",
    "Ochre Jelly": "A crawling ooze that can split under certain kinds of damage. Getting it into a confined route is not useful if the party accidentally gives itself more than one thing to contain."
  },
  aberration: {
    "Grick": "A rock-colored, tentacled ambusher that can wait in a crag before striking. A party concentrating on the path below may miss the space directly overhead.",
    "Grimlock": "A sightless underground predator that can navigate without a torch. Moving quietly may matter more than hiding a light when it is already nearby."
  }
};

const legacyOnly = new Set(["Azer","Flying Sword","Rug of Smothering","Shrieker"]);
const revisedOnly = new Set(["Animated Flying Sword","Animated Rug of Smothering","Azer Sentinel",
  "Giant Eagle","Giant Elk","Giant Owl","Gorgon","Grick","Grimlock","Guardian Naga","Merfolk Skirmisher",
  "Shrieker Fungus","Sphinx of Lore","Sphinx of Valor","Sphinx of Wonder"]);

export function describeSrdWorldCreatures(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([edition, rows]) => [
    edition, ["2014","2024"].includes(edition) ? rows.map(row => {
      if (!Object.hasOwn(byType,row.type) || row.src || row.recoveryId || row.ref || row.referenceOnly ||
          row.referenceSummary || row.rulesSummary || row.pend || row.hb || row.shadow ||
          row.monsterContentStatus === "reference_only" || row.desc?.trim() ||
          (edition === "2024" && legacyOnly.has(row.n)) || (edition === "2014" && revisedOnly.has(row.n))) return row;
      const descriptions=byType[row.type];
      return Object.hasOwn(descriptions,row.n) ? {...row,desc:descriptions[row.n]} : row;
    }) : rows
  ]));
}

// Original Forge descriptions. The rules corrections below are checked against
// Wizards of the Coast's SRD 5.2.1, CC BY 4.0, monster chapters. The exact pages are listed by creature below.
// https://www.dndbeyond.com/srd
const descriptions = {
  "Balor": "A towering winged demon that brings heat into the space around it. Its long whip can pull a foe into reach of its sword. Even a winning party has reason to back away when the demon is about to fall.",
  "Black Pudding": "A dark mass of corrosive ooze that can spread over ceilings and through narrow gaps. Metal gear is vulnerable on contact. Cutting it or striking it with lightning can leave the party facing two oozes instead of one.",
  "Chuul": "A heavily armored, amphibious hunter that can sense magic. Its claws hold prey while its tentacles can paralyze a captive, making an ally who has already been grabbed the most urgent problem.",
  "Cloaker": "A cave predator that resembles discarded clothing while motionless. It can bring fear into the fight, and attacking it recklessly after it fastens onto someone risks hurting the victim as well.",
  "Darkmantle": "A ceiling hunter that drops over a victim's head and can darken the surrounding space. Disturbing a shape on the ceiling from a distance can keep that surprise from becoming a close-quarters struggle.",
  "Drider": "A spider-bodied spellcaster capable of approaching along walls and ceilings. Web-filled vertical spaces give it a way to choose the distance of a fight and leave intruders struggling to reach it.",
  "Gibbering Mouther": "A shifting mass of mouths and eyes that can turn nearby ground into a hazard. Its clamor disrupts anyone who lingers too close, so holding a position beside it can be worse than giving ground.",
  "Mimic": "An ambush predator that uses the shape of an ordinary object as bait. Once something sticks to it, the disguise has done its job; the party now has to free the victim as well as subdue the creature.",
  "Otyugh": "A sewer or refuse-pit scavenger that can snatch creatures with its tentacles. It can communicate telepathically, so an unlikely bargain is possible if the group recognizes it before stumbling into reach.",
  "Phase Spider": "A giant spider that can slip between the Material Plane and the Ethereal Plane. A closed door does not necessarily stop its approach, and it can retreat out of reach between attacks.",
  "Purple Worm": "A burrowing monster large enough to swallow someone whole. The ground can be the first warning of its arrival; once it breaches, rescuing someone from the worm may take priority over standing clear of its tail.",
  "Roper": "A cave ambusher that passes for rock until its long tendrils move. It can drag several victims at once toward its mouth. Breaking its hold can matter more than landing another blow on its body.",
  "Rust Monster": "A scavenger that seeks iron and steel instead of hunting to eat adventurers. Its antennae can ruin metal gear, so a group that notices it in time can change equipment or divert it with scrap.",
  "Xorn": "An elemental that moves through earth and stone and seeks gems or precious metal as food. A group carrying the right offering may be able to negotiate rather than fight something that can disappear into the floor.",
  "Brass Dragon Wyrmling": "A young desert dragon that can disappear under the sand. It can use fire against a threat or try to put intruders to sleep without killing them.",
  "Young Brass Dragon": "A brass dragon large enough to watch over a stretch of desert. It can approach under sand or from the air; a parley at a watering hole gives it a reason to meet travelers above ground.",
  "Adult Brass Dragon": "A huge dragon that can take a different shape to meet travelers on equal footing. It can stop an intrusion with sleep or drive a determined attacker from cover with fire.",
  "Ancient Brass Dragon": "A gargantuan brass dragon whose first response to an interruption need not be violence. With room to fly or burrow, and magic to assume a less imposing form, it can hear out a visitor before deciding how to respond.",
  "Bronze Dragon Wyrmling": "A young lightning-breathing dragon that can move between sea and shore. Its second breath can push a threat away, an especially useful option around slippery rocks or a boat’s edge.",
  "Young Bronze Dragon": "A large dragon that can patrol both a coastline and the water beneath it. It can use repulsion to clear a landing without destroying it, or lightning when that restraint is no longer useful.",
  "Adult Bronze Dragon": "A huge amphibious dragon that can intervene in a fight on land, at sea, or in the air. A landing party should not assume it has cover simply because the dragon dives out of sight.",
  "Ancient Bronze Dragon": "A gargantuan sea-going dragon with the strength to defend an entire harbor. It can use magic and another form to investigate before revealing itself; once it fights openly, lightning and repulsion give it very different ways to control a landing.",
  "Copper Dragon Wyrmling": "A small dragon that can climb around a rocky den and spit acid. Its slowing breath offers a way to hinder a pursuer before slipping away along a harder route.",
  "Young Copper Dragon": "A large dragon at ease on a cliff or cavern wall. It can slow pursuers before taking a route they cannot follow quickly, then decide whether to reappear or let them pass.",
  "Adult Copper Dragon": "A huge dragon that can move from an apparently friendly conversation to a very uneven chase. Illusions can distract while its slowing breath makes climbing back to safety much harder.",
  "Ancient Copper Dragon": "An ancient copper dragon can make a canyon encounter as much about reading the terrain as finding the dragon. It can project a distant image, take another form, or delay a group long enough to choose where the real encounter starts.",
  "Gold Dragon Wyrmling": "A young gold dragon with one breath that burns and another that weakens. That choice lets it protect itself without always resorting to fire.",
  "Young Gold Dragon": "A large dragon able to approach by air or water. It can weaken an opponent that need not be killed, or use fire when facing a threat it cannot leave standing.",
  "Adult Gold Dragon": "A huge dragon capable of questioning intruders in another form before revealing itself. It can slow a confrontation by weakening its opposition, and its magic gives it ways to test what someone says.",
  "Ancient Gold Dragon": "A gargantuan dragon that can turn a hearing into a confrontation without ever giving up control of the encounter. It can take another form, use magic to judge testimony, and respond with weakening breath rather than fire when that will suffice.",
  "Silver Dragon Wyrmling": "A young silver dragon can breathe cold or halt a threat with its paralyzing breath. The second option gives it room to escape or protect someone without surrounding them in ice.",
  "Young Silver Dragon": "A large dragon whose cold makes a narrow approach dangerous. Its alternate breath can incapacitate or paralyze, giving it time to decide whether an intruder needs aid or restraint.",
  "Adult Silver Dragon": "A huge silver dragon can meet visitors in another form and respond differently to fear, hostility, or a plea for help. In a fight, cold and paralysis let it choose between hurting intruders and stopping them from advancing.",
  "Ancient Silver Dragon": "A gargantuan dragon whose weather magic and travel spells let it intervene far from its lair. Its cold is dangerous, but it can restrain a threat, change shape to negotiate, or leave quickly when staying would endanger others.",
  "Black Dragon Wyrmling": "A small acid-breathing dragon that can slip from a murky pool to dry ground without slowing its pursuit. Look for pitted stones where it practices breathing acid.",
  "Young Black Dragon": "A black dragon large enough to hunt from beneath flooded ruins. It can wait out of sight underwater and send a narrow line of acid down a walkway before taking to the air.",
  "Adult Black Dragon": "A huge amphibious dragon that can turn a flooded hall or bog into a trap. Expect acid, fear, and sudden movement between water and air rather than a stand-up fight in the open.",
  "Ancient Black Dragon": "A gargantuan dragon at home under dark water and above it. Its long line of acid makes a causeway a dangerous approach, and its magic gives it ways to keep bargaining or fighting once the terrain stops favoring it.",
  "Blue Dragon Wyrmling": "A young dragon that can burrow through loose ground and breathe lightning. The line of its breath makes a file of travelers on a narrow path an inviting target.",
  "Young Blue Dragon": "A lightning-breathing dragon that can begin a hunt below the sand and finish it in the air. Open ground gives it room to line up a strike, but also gives travelers room to spread out.",
  "Adult Blue Dragon": "A huge dragon that can attack from underground, from the air, or from magical concealment. It controls the approach with lightning and thunder rather than staying put to defend a single doorway.",
  "Ancient Blue Dragon": "A gargantuan dragon that moves freely between the desert floor and the sky. Its lightning can travel well past the first creature it hits, and its illusion of safety is often more dangerous than an obvious flyover.",
  "Green Dragon Wyrmling": "A small poison-breathing dragon able to slip between air and water. A stream or a pool can hide its approach while it closes to breathing distance.",
  "Young Green Dragon": "A large amphibious dragon with a cone of poisonous breath. A flooded woodland or a narrow crossing gives it places to appear and makes it harder for a group to scatter.",
  "Adult Green Dragon": "A huge dragon that mixes poison with magic that can injure or expose a target's mind. Water can serve as a retreat, a hiding place, or the quickest route behind an intruder.",
  "Ancient Green Dragon": "A gargantuan green dragon that can pursue prey through water as readily as over land. Poison is only one threat; its magic can pry at a creature's mind or leave it doubting what it remembers.",
  "White Dragon Wyrmling": "A young cold-breathing dragon that can follow prey across ice without slowing down. Fresh scrapes in a snowbank can be the only warning before it emerges.",
  "Young White Dragon": "A dragon built to hunt across frozen slopes and ice tunnels. It can take paths that are slow or dangerous for its prey and breathe cold when they bunch together.",
  "Adult White Dragon": "A huge hunter that can pursue through snow, ice, or open air. Its cold breath and sudden bursts of frost make a sheltered ledge less safe than it looks.",
  "Ancient White Dragon": "A gargantuan dragon that treats an ice wall as another route to its prey. Its breath threatens a broad approach, and it can keep moving and attacking while intruders struggle for footing.",
  Aboleth: "An aboleth is a huge presence in a dark pool even before its tentacles break the surface. It probes the minds of creatures it can see, learning which desire might draw an intruder closer. An aboleth makes an encounter about more than reaching the monster: someone who goes into the water may return changed or no longer free to act.",
  Owlbear: "The hooked beak and broad, feathered face of an owl sit above a heavy bear-like body. An owlbear closes fast and fights at claw's reach. In the wild, a gouged trunk, a nest of torn branches, or a sudden silence can give travelers a chance to turn aside before it charges.",
  "Red Dragon Wyrmling": "A young, fire-breathing dragon with red scales and a hoard small enough to defend alone. A wyrmling can already climb or fly out of reach, and a short burst of flame makes bunching up in a doorway dangerous.",
  "Young Red Dragon": "A large red dragon that can already claim a stretch of mountain as its own. It can climb a cliff face or sweep down from above, then use fire to split a group before closing on isolated prey.",
  "Adult Red Dragon": "A huge, fire-breathing dragon capable of ruling a lair and intimidating the communities around it. It combines the reach of a much larger creature with the ability to climb and fly; high ledges and wide chambers give it room to choose when to close in.",
  "Ancient Red Dragon": "A gargantuan red dragon whose fire can engulf much of a battlefield. Its size and reach make even the approach dangerous. A party that survives the first blast still has to decide whether to fight under its wings or draw it out of terrain it knows better than they do."
};
const revised = {
  "Balor": { page: "261–262" },
  "Black Pudding": { page: "265–266" },
  "Chuul": { page: "273–274" },
  "Cloaker": { page: "274" },
  "Darkmantle": { page: "278" },
  "Drider": { page: "281" },
  "Gibbering Mouther": { page: "288–289" },
  "Mimic": { page: "308" },
  "Otyugh": { page: "313" },
  "Phase Spider": { page: "313" },
  "Purple Worm": { page: "316" },
  "Roper": { page: "320" },
  "Rust Monster": { page: "320–321" },
  "Xorn": { page: "343" },
  "Brass Dragon Wyrmling": { attack: "Rend", page: "268" },
  "Young Brass Dragon": { attack: "Rend", page: "268" },
  "Adult Brass Dragon": { attack: "Rend", page: "268–269", legLair: 4, xpLair: 11500, shapechange: true },
  "Ancient Brass Dragon": { attack: "Rend", page: "269", legLair: 4, xpLair: 33000, shapechange: true, spells: [["Scorching Ray", 3]] },
  "Bronze Dragon Wyrmling": { attack: "Rend", page: "269–270" },
  "Young Bronze Dragon": { attack: "Rend", page: "270" },
  "Adult Bronze Dragon": { attack: "Rend", page: "270–271", legLair: 4, xpLair: 15000, shapechange: true, spells: [["Guiding Bolt", 2]] },
  "Ancient Bronze Dragon": { attack: "Rend", page: "271", legLair: 4, xpLair: 50000, shapechange: true, spells: [["Guiding Bolt", 2]] },
  "Copper Dragon Wyrmling": { attack: "Rend", page: "275–276" },
  "Young Copper Dragon": { attack: "Rend", page: "276" },
  "Adult Copper Dragon": { attack: "Rend", page: "276–277", legLair: 4, xpLair: 13000, shapechange: true, spells: [["Mind Spike", 4]] },
  "Ancient Copper Dragon": { attack: "Rend", page: "277", legLair: 4, xpLair: 41000, shapechange: true, spells: [["Mind Spike", 5]] },
  "Gold Dragon Wyrmling": { attack: "Rend", page: "290–291" },
  "Young Gold Dragon": { attack: "Rend", page: "291" },
  "Adult Gold Dragon": { attack: "Rend", page: "291–292", legLair: 4, xpLair: 20000, shapechange: true, spells: [["Guiding Bolt", 2]] },
  "Ancient Gold Dragon": { attack: "Rend", page: "292", legLair: 4, xpLair: 75000, shapechange: true, spells: [["Guiding Bolt", 4], ["Flame Strike", 6]] },
  "Silver Dragon Wyrmling": { attack: "Rend", page: "324" },
  "Young Silver Dragon": { attack: "Rend", page: "324" },
  "Adult Silver Dragon": { attack: "Rend", page: "324–325", legLair: 4, xpLair: 18000, shapechange: true, spells: [["Ice Storm", 5]] },
  "Ancient Silver Dragon": { attack: "Rend", page: "325", legLair: 4, xpLair: 62000, shapechange: true, spells: [["Ice Knife", 2], ["Ice Storm", 7]] },
  "Black Dragon Wyrmling": { attack: "Rend", page: "263–264" },
  "Young Black Dragon": { attack: "Rend", page: "264" },
  "Adult Black Dragon": { attack: "Rend", page: "264–265", legLair: 4, xpLair: 13000, spells: [["Acid Arrow", 3]] },
  "Ancient Black Dragon": { attack: "Rend", page: "265", legLair: 4, xpLair: 41000, spells: [["Acid Arrow", 4]] },
  "Blue Dragon Wyrmling": { attack: "Rend", page: "266" },
  "Young Blue Dragon": { attack: "Rend", page: "266" },
  "Adult Blue Dragon": { attack: "Rend", page: "266–267", legLair: 4, xpLair: 18000 },
  "Ancient Blue Dragon": { attack: "Rend", page: "267", legLair: 4, xpLair: 62000 },
  "Green Dragon Wyrmling": { attack: "Rend", page: "293" },
  "Young Green Dragon": { attack: "Rend", page: "293–294" },
  "Adult Green Dragon": { attack: "Rend", page: "294", legLair: 4, xpLair: 15000, spells: [["Mind Spike", 3]] },
  "Ancient Green Dragon": { attack: "Rend", page: "294–295", legLair: 4, xpLair: 50000, spells: [["Mind Spike", 5]] },
  "White Dragon Wyrmling": { attack: "Rend", page: "339–340" },
  "Young White Dragon": { attack: "Rend", page: "340" },
  "Adult White Dragon": { attack: "Rend", page: "340–341", legLair: 4, xpLair: 11500 },
  "Ancient White Dragon": { attack: "Rend", page: "341", legLair: 4, xpLair: 33000 },
  Aboleth: { attack: "Tentacle", page: "258", legLair: 4, xpLair: 7200 },
  Owlbear: { attack: "Rend", page: "313" },
  "Red Dragon Wyrmling": { attack: "Rend", page: "318" },
  "Young Red Dragon": { attack: "Rend", page: "318" },
  "Adult Red Dragon": { attack: "Rend", page: "318–319", legLair: 4, xpLair: 20000, spells: [["Command", 2]] },
  "Ancient Red Dragon": { attack: "Rend", page: "319", legLair: 4, xpLair: 75000, spells: [["Command", 2], ["Scorching Ray", 3], ["Fireball", 6]] }
};

function updateAction([name, text], rules) {
  if (name === rules.attack) {
    // Restore the printed attack boundary without changing its roll, range or damage.
    text = text.replace(/^(Melee Attack Roll: \+\d+(?: to hit)?, reach \d+ ft\. )(\d+ \()/, "$1Hit: $2");
  }
  if (name === "Spellcasting") {
    if (rules.shapechange) {
      text = text.replace(/\bShapechange\b(?! \()/g,
        "Shapechange (Beast or Humanoid only; the spell grants no Temporary Hit Points and requires neither Concentration nor Temporary Hit Points to maintain)");
    }
    for (const [spell, level] of rules.spells || []) {
      const name = new RegExp(`\\b${spell}(?! \\(level \\d+ version\\))`, "g");
      text = text.replace(name, `${spell} (level ${level} version)`);
    }
  }
  return [name, text];
}

export function enrichSrdMonsters(catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([edition, rows]) => [
    edition, rows.map(row => {
      // Never use the SRD as a substitute for a book printing or a recovered record.
      if (row.src || row.recoveryId || row.ref || row.referenceOnly || row.referenceSummary ||
          row.rulesSummary || row.pend || row.hb || row.shadow || row.monsterContentStatus === "reference_only" ||
          !["2014", "2024"].includes(edition) || !Object.hasOwn(descriptions, row.n)) return row;
      const withDescription = { ...row, desc: row.desc?.trim() ? row.desc : descriptions[row.n] };
      if (edition !== "2024") return withDescription;
      const { page, legLair, xpLair } = revised[row.n];
      return { ...withDescription, srdRulesPage: page,
        ...(legLair === undefined ? {} : { legN: 3, legLair, xpLair }),
        actions: row.actions.map(action => updateAction(action, revised[row.n])) };
    })
  ]));
}

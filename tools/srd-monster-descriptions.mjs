// Original Forge descriptions. The rules corrections below are checked against
// Wizards of the Coast's SRD 5.2.1, CC BY 4.0, pp. 258, 263–267, 293–295, 313, 318–319, 339–341.
// https://www.dndbeyond.com/srd
const descriptions = {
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
    text = text.replace(/^(Melee Attack Roll: \+\d+, reach \d+ ft\. )(\d+ \()/, "$1Hit: $2");
  }
  if (name === "Spellcasting") {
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

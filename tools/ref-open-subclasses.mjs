import { createHash } from "node:crypto";

// These hashes cover the normalized subclass records reproduced by
// tools/convert-open5e-extras.py from the pinned Open5e fixture revision.
const REVISION = "7d21c969d9290259a04ab678addc6c758f4ffa03";
const SNAPSHOTS = {
  toh: ["kobold-press/toh", 76, "a89d98e85539cecd104cea804d34a91bb600cdd98fdeaba325132a2900837637"],
  tdcs: ["green-ronin/tdcs", 4, "cdb7cb808b0ddecc6df0dd51e998c2b5d3654b39688a0e34ee2733cad0ccbc79"],
  open5e: ["open5e/open5e", 16, "9d28f0aeb2059f1a8a6f68a48acaa92d5794bc2ef23cdbba955131e0d79aa071"],
  "open5e-2024": ["open5e/open5e-2024", 1, "11d06504c2572a9a20d7ab594e1695c4d7057858f0a42b999b22ac8a2e3a879b"],
};

// Publisher errata is layered over the unmodified, checksum-verified snapshot.
const TOH_ERRATA_URL = "https://koboldpress.com/errata/#tome-of-heroes";
const TOH_ERRATA_TEXT = {
  "book-toh_college-of-tactics": {
    "Ablative Inspiration": "At level 14, when a spell or another area effect (such as a dragon's breath) damages you, you can spend one use of Bardic Inspiration as a reaction. Add the result of rolling your Bardic Inspiration die to your saving throw against that spell or effect. If you succeed, every friendly creature within 10 feet of you counts as having succeeded on its save too."
  },
  "book-toh_hunter-in-darkness": {
    "Step Into Shadow": "From level 6, while in dim light or darkness, use a bonus action to vanish in dark smoke. Choose a creature within 30 feet and reappear in an unoccupied space within 5 feet of it that is also in dim light or darkness. If the creature is frightened, you have advantage on your next attack roll against it before your next turn starts. You regain this feature after a short or long rest."
  },
  "book-toh_oath-of-the-hearth": {
    "Roaring Fire": "At level 20, you can use an action to take on the warmth and light of a well-tended fire. For 1 minute, you gain the following benefits: \n* You shed bright light in a 20-foot radius and dim light for an additional 20 feet. \n* Whenever a cold creature starts its turn within 20 feet of you, the creature takes 2d8 fire damage, which ignores resistance and immunity to fire damage. \n* Whenever you cast a paladin spell that deals fire damage and has a casting time of 1 action, you can cast it as a bonus action instead. \n* Your weapon attacks deal an extra 1d6 fire damage on a hit. If you deal fire damage to a cold creature, it must succeed on a Wisdom saving throw or become frightened of you for 1 minute, or until it takes any damage.\nOnce you use this feature, you can't use it again until you finish a long rest."
  },
  "book-toh_pugilist": {
    "Opportunistic Brawler": "Starting at 18th level, you might not look for a fight around every corner, but you're ready in case one happens. You have advantage on initiative rolls.\n  When a creature moves into a space within 5 feet of you, you can use a special reaction to make one unarmed strike against it. This is not an opportunity attack. You can use this reaction once per creature that moves into such a space. You have uses equal to your proficiency bonus and recover all spent uses at the start of each of your turns."
  },
  "book-toh_wasteland-strider": {
    "Call the Otherworldly": "At 11th level, you've gained some control over otherworldly beings. You can use an action to summon a fiend or aberration with a challenge rating of 2 or lower, which appears in an unoccupied space you can see within 30 feet. It disappears after 1 hour, when you are incapacitated, or when it is reduced to 0 hit points.\n  The otherworldly being is friendly to you and your companions. In combat, roll initiative for the creature, which has its own turns. It obeys any verbal commands that you issue to it (no action required by you). If you don't issue any commands to the otherworldly being, it attacks the creature you are attacking, or defends itself from hostile creatures if you aren't attacking a creature, but otherwise takes no actions.\n  Once you use this feature, you can't use it again until you finish a short or long rest. When you reach 17th level in this class, you can summon a fiend or aberration with a challenge rating of 5 or lower with this feature."
  },
  "book-toh_wind-domain": {
    "Channel Divinity: Grasp Not the Wind": "At level 2, spend your Channel Divinity as a bonus action to end Grappled on yourself. Until this turn ends, your flying speed equals your walking speed. You don't provoke opportunity attacks while flying in this way.",
    "Dire Tempest": "At level 17, use an action to raise a 20-foot-radius tornado of wind and debris at a point you can see within 120 feet. The storm lasts until the start of your next turn. All Huge or smaller creatures within the area must make a Strength saving throw against your spell save DC. On a failure, a creature takes 8d6 bludgeoning damage and is thrown 1d4 *x* 10 feet into the air. On a success, a creature takes half the damage and isn't thrown into the air. Creatures thrown into the air take falling damage as normal and land prone.\n  In addition, each creature that starts its turn within 15 feet of the tornado must succeed on a Strength saving throw against your spell save DC or be dragged into the tornado's area. A creature that enters the tornado's area is thrown 1d4 *x* 10 feet into the air, taking falling damage as normal and landing prone.\nOnce you use this feature, you can't use it again until you finish a long rest."
  }
};

// Additional OGL reference facts. The companion statistics are not present in the subclass provider snapshots.
const TOH_COMPANION_TEXT = {
  "book-toh_circle-of-the-green": {
    feature: "Summon Green Spirit",
    reference: "https://5esrd.old.opengamingnetwork.com/database/classoption/circle-of-the-green/",
    detail: `Green Spirit (companion reference): Tiny plant. AC 13 (natural armor); HP 5 + five times your Druid level. Walking and climbing speeds are each 30 feet.

Ability scores: Str 12 (+1), Dex 12 (+1), Con 14 (+2), Int 13 (+1), Wis 15 (+2), Cha 11 (+0). It has darkvision to 60 feet and passive Perception 12, understands your languages, and uses your proficiency bonus (PB). It has no challenge rating and is immune to Charmed, Frightened, and Poisoned.

Plant Camouflage gives it advantage on Dexterity (Stealth) checks to hide among abundant plants. Part of the Green lets it ignore extra movement costs from magical or ordinary plant-based difficult terrain. Ordinary plants also do not slow it or damage it with thorns, spines, or similar natural hazards.

Thorn Attack: against one creature it can see within 30 feet, make a ranged weapon attack using your spell attack modifier. A hit deals 1d8 + PB piercing damage.`
  },
  "book-toh_haunted-warden": {
    feature: "Spirit Usher",
    reference: "https://www.5esrd.com/database/creature/spirit-usher/",
    detail: `Spirit Usher (companion reference): Small or Medium undead. AC 10 + your PB (natural armor); HP 3 + three times your Ranger level. It has a number of d8 Hit Dice equal to your Ranger level. Walking speed 0 feet; fly speed 30 feet with hover.

Ability scores: Str 5 (−3), Dex 10 (+0), Con 10 (+0), Int 11 (+0), Wis 13 (+1), Cha 14 (+2). It has darkvision to 60 feet and passive Perception 11, understands your languages, has no challenge rating, and uses your proficiency bonus (PB).

It resists nonmagical bludgeoning, piercing, and slashing attacks. It ignores cold, necrotic, and poison damage and cannot be Charmed, Frightened, Grappled, Paralyzed, Petrified, Poisoned, Prone, or Restrained, or suffer Exhaustion.

Ethereal Sight reaches 60 feet into the matching other plane while on the Material or Ethereal Plane. Incorporeal Movement treats creatures and objects as difficult terrain; ending a turn within an object deals it 1d10 force damage (average 5). Spirit Tether allows telepathy between you on the same plane.

Innate Spellcasting uses Charisma, with save DC 10 + your PB and your spell attack modifier. It can use Mage Hand and its chosen cantrips without material components. Etherealness (action) moves it between the Material Plane and Border Ethereal. It remains visible across the boundary but cannot affect or be affected by creatures or things on the other plane.`
  }
};

// Cantrips that the source grants in the feature text outside the tables.
const BONUS_CANTRIPS = {
  "book-toh_animal-lords": ["Natural Blessing", "Druidcraft"],
  "book-toh_circle-of-bees": ["Circle Spells (Circle of Bees)", "True Strike"],
  "book-toh_circle-of-the-shapeless": ["Circle Spells (Circle of the Shapeless)", "Acid Splash"],
  "book-toh_circle-of-wind": ["Bonus Cantrip", "Message"],
};

const spellName = name => name.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/'S\b/g, "'s");

function tableCells(text) {
  return text.split(/\r?\n/).flatMap(line => {
    const cells = line.trim().replace(/^\|\s*|\s*\|$/g, "").split("|").map(cell => cell.trim());
    const level = cells.shift().match(/^(\d+)(?:st|nd|rd|th)?$/i);
    return level && cells.length ? [[Number(level[1]), cells]] : [];
  });
}

function spellCells(cell, level) {
  // Normal prose is deliberately excluded. A table spell may be italicized
  // and followed by a source restriction such as "(snakes only)".
  return cell.replace(/[\*_]/g, "").split(",").flatMap(value => {
    const read = value.trim().match(/^([\p{L}][\p{L}'’ /-]*?)(?:\s*\(([^()]+)\))?$/u);
    if (!value.trim()) return [];
    if (!read) throw new Error(`Invalid subclass spell table cell: ${value}`);
    const [, name, restriction] = read;
    return [{ name: spellName(name), level, ...(restriction ? { restriction } : {}) }];
  });
}

function openSpellTrack(option, feature) {
  const rows = tableCells(feature.d);
  if (rows.length === 0) return undefined;
  const { cls } = option;
  const prepared = (cls === "Cleric" && /Domain Spells\b/.test(feature.n)) ||
    (cls === "Druid" && /^Circle Spells\b/.test(feature.n)) ||
    (cls === "Paladin" && /^Oath Spells\b/.test(feature.n));
  const expanded = cls === "Warlock" && /^Expanded Spell List\b/.test(feature.n);
  const known = cls === "Ranger" && / Magic$/.test(feature.n);
  if (!prepared && !expanded && !known) return undefined;
  const mode = prepared ? "prepared" : expanded ? "expanded" : "known";
  const affinity = option.id === "book-toh_animal-lords" ? [null, "Air", "Earth", "Water"] : [null];
  const halfCaster = cls === "Paladin" || cls === "Ranger";
  const spells = rows.flatMap(([gate, cells]) => {
    if (cells.length !== affinity.length || gate < 1 || gate > 20) throw new Error(`Invalid spell table layout in ${option.id}`);
    const spellLevel = expanded ? gate : Math.ceil(gate / (halfCaster ? 4 : 2));
    return cells.flatMap((cell, i) => spellCells(cell, spellLevel).map(spell => ({
      ...spell, ...(expanded ? {} : { gate }), ...(affinity[i] ? { affinity: affinity[i] } : {}),
    })));
  });
  return { mode, feature: feature.n, spells };
}

export function recoverOpenSubclasses(options) {
  const checked = new Set();
  for (const [code, [, count, hash]] of Object.entries(SNAPSHOTS)) {
    const rows = options.filter(option => option.kind === "subclass" && option.src === code);
    const actual = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
    if (rows.length !== count || actual !== hash) throw new Error(`Review changes to the Open5e subclass snapshot for ${code} before updating its checksum.`);
    rows.forEach(row => checked.add(row.id));
  }
  const foundErrata = new Set(), foundCompanions = new Set();
  const recovered = options.map(option => {
    if (!checked.has(option.id)) return option;
    const [folder] = SNAPSHOTS[option.src];
    const features = option.id === "book-toh_circle-of-wind"
      ? option.features.map(feature => feature.n.startsWith("Circle Spells") ? { ...feature, l: 3 } : feature)
      : option.features;
    const spellTracks = features.map(feature => openSpellTrack(option, feature)).filter(Boolean);
    const bonus = BONUS_CANTRIPS[option.id];
    if (bonus) {
      const [feature, name] = bonus;
      const gate = features.find(row => row.n === feature)?.l;
      if (!gate) throw new Error(`Unmatched cantrip feature in ${option.id}`);
      spellTracks.push({ mode: "known", feature, spells: [{ name, level: 0, gate }] });
    }
    const errata = option.src === "toh" ? TOH_ERRATA_TEXT[option.id] : undefined;
    if (errata) {
      foundErrata.add(option.id);
      for (const name of Object.keys(errata)) {
        if (features.filter(feature => feature.n === name).length !== 1) throw new Error(`Unmatched Tome of Heroes erratum: ${option.id}/${name}`);
      }
    }
    const companion = option.src === "toh" ? TOH_COMPANION_TEXT[option.id] : undefined;
    if (companion) {
      if (features.filter(feature => feature.n === companion.feature).length !== 1) throw new Error(`Unmatched Tome of Heroes companion: ${option.id}/${companion.feature}`);
      foundCompanions.add(option.id);
    }
    const referenceFeatures = errata || companion ? features.map(feature => {
      if (companion && feature.n === companion.feature) return { ...feature, d: feature.d + "\n\n" + companion.detail };
      if (errata && Object.hasOwn(errata, feature.n)) return { ...feature, d: errata[feature.n] };
      return feature;
    }) : features;
    return {
      ...option,
      // Remove the protected setting name from the displayed overview without changing the pinned provider snapshot.
      ...(option.id === "book-toh_hunt-domain" ? { desc: option.desc.replace(/^[^.]+\./, "Dangerous creatures stalk settlements and roadside inns in forested lands.") } : {}),
      features: referenceFeatures, sourceEdition: option.src === "open5e-2024" ? "2024" : "2014",
      ...(spellTracks.length ? { openSpellTracks: spellTracks } : {}),
      featureSourceReview: {
        status: errata ? "provider_snapshot_with_publisher_errata" : companion ? "provider_snapshot_with_companion_reference" : "provider_snapshot_matched",
        reference: `https://github.com/open5e/open5e-api/tree/${REVISION}/data/v2/${folder}`,
        primaryVerified: false, runtimeVerified: false,
        ...(errata ? { errataReference: TOH_ERRATA_URL, correctedFeatures: Object.keys(errata) } : {}),
        ...(companion ? { companionReference: companion.reference } : {}),
        note: errata
          ? "The pinned provider match is retained for identity and raw data. Only the named feature descriptions were corrected from publisher errata; full source and runtime reviews are pending."
          : companion
          ? "The provider subclass text is unchanged. Companion statistics are separately summarized from the attributed Tome of Heroes OGL entry; not a full printing or runtime review."
          : "Matched catalog identity, progression records, and feature wording to the pinned Open5e fixtures. Printed source, rule coverage, and individual license review are pending.",
      },
    };
  });
  if (foundErrata.size !== Object.keys(TOH_ERRATA_TEXT).length) throw new Error("Unmatched Tome of Heroes subclass in publisher errata.");
  if (foundCompanions.size !== Object.keys(TOH_COMPANION_TEXT).length) throw new Error("Unmatched Tome of Heroes companion subclass.");
  return recovered;
}

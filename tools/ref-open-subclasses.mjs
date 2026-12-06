import { TDCS_ORIGINAL_REVIEW } from "./ref-tdcs-original-reviewed.mjs";
import {TOH_WIZARD_REVIEW} from "./ref-toh-wizard-reviewed.mjs";
import {TOH_WARLOCK_REVIEW} from "./ref-toh-warlock-reviewed.mjs";
import {TOH_SORCERER_REVIEW} from "./ref-toh-sorcerer-reviewed.mjs";
import { TOH_ROGUE_REVIEW } from "./ref-toh-rogue-reviewed.mjs";
import { TOH_RANGER_REVIEW } from "./ref-toh-ranger-reviewed.mjs";
import { createHash } from "node:crypto";
import { TOH_PALADIN_REVIEW } from "./ref-toh-paladin-reviewed.mjs";
import { TOH_MONK_REVIEW } from "./ref-toh-monk-reviewed.mjs";
import { TOH_FIGHTER_REVIEW } from "./ref-toh-fighter-reviewed.mjs";
import { TOH_DRUID_REVIEW } from "./ref-toh-druid-reviewed.mjs";
import { TOH_CLERIC_REVIEW } from "./ref-toh-cleric-reviewed.mjs";
import { TOH_BARD_REVIEW } from "./ref-toh-bard-reviewed.mjs";
import { TOH_BARBARIAN_REVIEW } from "./ref-toh-barbarian-reviewed.mjs";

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
  "book-toh_wyrdweaver": {
    "Favored Soul": "React when a visible creature within 60 feet makes an attack, check, or save with Advantage. It makes a Charisma save against your spell save DC. On failure it loses Advantage and rolls with Disadvantage; you gain Advantage on one d20 roll of your choice in the next minute. Once per Short or Long Rest."
  },
  "book-toh_hunter-in-darkness": {
    "Step Into Shadow": "From level 6, while in dim light or darkness, use a bonus action to vanish in dark smoke. Choose a creature within 30 feet and reappear in an unoccupied space within 5 feet of it that is also in dim light or darkness. If the creature is frightened, you have advantage on your next attack roll against it before your next turn starts. You regain this feature after a short or long rest."
  },
  "book-toh_oath-of-the-hearth": {
    "Roaring Fire": "At level 20, use an action to transform for 1 minute. You give off bright light to 20 feet and dim light for 20 feet beyond that. A cold creature that starts its turn within 20 feet takes 2d8 Fire damage, ignoring Resistance and Immunity. You may cast an action-time Paladin spell that deals Fire damage as a Bonus Action. Your weapon hits deal an extra 1d6 Fire damage. A cold creature you damage with Fire must make a Wisdom save or become Frightened of you for 1 minute or until it takes damage. Recover after a Long Rest."
  },
  "book-toh_pugilist": {
    "Opportunistic Brawler": "Gain Advantage on initiative rolls. When a creature moves into a space within 5 feet, a special Reaction can make one Unarmed Strike against it. This is not an Opportunity Attack. You may use the special Reaction for each entrant, at most once per creature that moves into such a space."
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

const ANIMAL_LORDS_EXPANDED = "Expanded Spell List (Animal Lords)";
function correctAnimalLordsSpellTable(features) {
  // Tome of Heroes p. 139: correct the Earth row transcription and apply publisher errata.
  if (features.filter(feature => feature.n === ANIMAL_LORDS_EXPANDED).length !== 1)
    throw new Error("Missing Animal Lords expanded spell table.");
  return features.map(feature => {
    if (feature.n !== ANIMAL_LORDS_EXPANDED) return feature;
    const rows = feature.d.split("\n");
    const matches = rows.map((row, index) => /^\|\s*5th\s*\|/i.test(row) ? index : -1).filter(index => index >= 0);
    if (matches.length !== 1) throw new Error("Ambiguous Animal Lords fifth-level row.");
    const index = matches[0], cells = rows[index].split("|");
    if (cells.length !== 7 || cells[4].trim().toLowerCase() !== "*hold monster*")
      throw new Error("Animal Lords Earth affinity no longer matches its pinned source.");
    cells[4] = cells[4].replace(/hold monster/i, "tree stride");
    rows[index] = cells.join("|");
    const third = rows.findIndex(row => /^\|\s*3rd\s*\|/i.test(row));
    if (third < 0 || !/\|\s*\*phantom seed\*\s*\|/i.test(rows[third]))
      throw new Error("Animal Lords third-level row no longer matches its pinned source.");
    rows[third] = rows[third].replace(/phantom seed/i, "phantom steed");
    return { ...feature, d: rows.join("\n") };
  });
}

export function recoverOpenSubclasses(options) {
  const checked = new Set();
  for (const [code, [, count, hash]] of Object.entries(SNAPSHOTS)) {
    const rows = options.filter(option => option.kind === "subclass" && option.src === code);
    const actual = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
    if (rows.length !== count || actual !== hash) throw new Error(`Review changes to the Open5e subclass snapshot for ${code} before updating its checksum.`);
    rows.forEach(row => checked.add(row.id));
  }
  const foundErrata = new Set(), foundCompanions = new Set(), foundBarbarians = new Set(), foundBards = new Set(), foundClerics = new Set(), foundDruids = new Set(), foundFighters = new Set(), foundMonks = new Set(), foundPaladins = new Set(), foundRangers = new Set(), foundRogues = new Set(), foundSorcerers = new Set(), foundWarlocks = new Set(), foundWizards = new Set();
  const recovered = options.map(option => {
    if (!checked.has(option.id)) return option;
    const [folder] = SNAPSHOTS[option.src];
    const animalLordsErratum = option.id === "book-toh_animal-lords";
    const barbKey = option.id.replace(/^book-toh_path-of-/, "");
    const barb = option.src === "toh" && option.cls === "Barbarian" && Object.hasOwn(TOH_BARBARIAN_REVIEW, barbKey) ? TOH_BARBARIAN_REVIEW[barbKey] : undefined;
    if (barb) {
      foundBarbarians.add(barbKey);
      const expected = barb[2].map(([l,n])=>l+":"+n);
      const actual = option.features.map(({l,n})=>l+":"+n);
      if (barbKey === "hellfire" ? actual.length !== 0 : JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Barbarian progression mismatch: ${option.id}`);
    }
    const bardKey = option.id.replace(/^book-toh_college-of-/, "");
    const bard = option.src === "toh" && option.cls === "Bard" && Object.hasOwn(TOH_BARD_REVIEW, bardKey) ? TOH_BARD_REVIEW[bardKey] : undefined;
    if (bard) {
      foundBards.add(bardKey);
      const expected = bard[2].map(([l,n])=>l+":"+n);
      const actual = option.features.map(({l,n})=>l+":"+n);
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Bard progression mismatch: ${option.id}`);
      if (bardKey === "tactics" && !TOH_ERRATA_TEXT[option.id]?.["Ablative Inspiration"])
        throw new Error("Missing College of Tactics publisher erratum.");
    }
    const clericKey = option.id.replace(/^book-toh_/, "").replace(/-domain$/, "");
    const cleric = option.src === "toh" && option.cls === "Cleric" && Object.hasOwn(TOH_CLERIC_REVIEW, clericKey) ? TOH_CLERIC_REVIEW[clericKey] : undefined;
    if (cleric) {
      foundClerics.add(clericKey);
      const expected = cleric[2].map(([l,n])=>l+":"+n);
      const actual = option.features.map(({l,n})=>l+":"+n);
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Cleric progression mismatch: ${option.id}`);
      for (const [,n,d] of cleric[2]) if (d === "" && !TOH_ERRATA_TEXT[option.id]?.[n])
        throw new Error(`Missing Tome of Heroes Cleric publisher erratum: ${option.id}/${n}`);
    }
    const druidKey = option.id.replace(/^book-toh_circle-of-/, "");
    const druid = option.src === "toh" && option.cls === "Druid" && Object.hasOwn(TOH_DRUID_REVIEW, druidKey) ? TOH_DRUID_REVIEW[druidKey] : undefined;
    const existingFeatures = option.id === "book-toh_circle-of-wind"
      ? option.features.map(feature => feature.n.startsWith("Circle Spells") ? { ...feature, l: 3 } : feature)
      : option.features;
    if (druid) {
      foundDruids.add(druidKey);
      const expected = druid[2].filter(([,n])=>druidKey!=="ash"||n!=="Covered in Ash").map(([l,n])=>l+":"+n);
      const actual = existingFeatures.map(({l,n})=>l+":"+n);
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Druid progression mismatch: ${option.id}`);
    }
    const fighterKey = option.id.replace(/^book-toh_/, "");
    const fighter = option.src === "toh" && option.cls === "Fighter" && Object.hasOwn(TOH_FIGHTER_REVIEW, fighterKey) ? TOH_FIGHTER_REVIEW[fighterKey] : undefined;
    if (fighter) {
      foundFighters.add(fighterKey);
      const expected = fighter[2].map(([l,n])=>l+":"+n);
      const actual = existingFeatures.map(({l,n})=>l+":"+n);
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Fighter progression mismatch: ${option.id}`);
      for (const [,n,d] of fighter[2]) if (d === "" && !TOH_ERRATA_TEXT[option.id]?.[n])
        throw new Error(`Missing Tome of Heroes Fighter publisher erratum: ${option.id}/${n}`);
    }
    const monkKey = option.id.replace(/^book-toh_way-of-/, "");
    const monk = option.src === "toh" && option.cls === "Monk" && Object.hasOwn(TOH_MONK_REVIEW, monkKey) ? TOH_MONK_REVIEW[monkKey] : undefined;
    if (monk) {
      foundMonks.add(monkKey);
      const expected = monk[2].map(([l,n])=>l+":"+n);
      const actual = existingFeatures.map(({l,n})=>l+":"+n);
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Tome of Heroes Monk progression mismatch: ${option.id}`);
    }
    const paladin = option.src === "toh" && option.cls === "Paladin" && Object.hasOwn(TOH_PALADIN_REVIEW, option.id)
      ? TOH_PALADIN_REVIEW[option.id] : undefined;
    if (paladin) {
      foundPaladins.add(option.id);
      const signature = rows => rows.map(({l,n})=>l+":"+n);
      const identityRows = paladin[2].filter(([,n])=>n!=="Printed Oath Spells (reference only)");
      if (JSON.stringify(signature(existingFeatures)) !== JSON.stringify(signature(identityRows.map(([l,n])=>({l,n})))))
        throw new Error(`Tome of Heroes Paladin progression mismatch: ${option.id}`);
      for (const [,n,d] of paladin[2]) if (d === "" && !TOH_ERRATA_TEXT[option.id]?.[n])
        throw new Error(`Missing Tome of Heroes Paladin publisher erratum: ${option.id}/${n}`);
    }
    const ranger = option.src === "toh" && option.cls === "Ranger" && Object.hasOwn(TOH_RANGER_REVIEW, option.id)
      ? TOH_RANGER_REVIEW[option.id] : undefined;
    if (ranger) {
      foundRangers.add(option.id);
      if (JSON.stringify(existingFeatures.map(({l,n})=>[l,n])) !== JSON.stringify(ranger[2].map(([l,n])=>[l,n])))
        throw new Error(`Tome of Heroes Ranger progression mismatch: ${option.id}`);
      for (const [,n,d] of ranger[2]) if (d === "" && !TOH_ERRATA_TEXT[option.id]?.[n])
        throw new Error(`Missing Tome of Heroes Ranger publisher erratum: ${option.id}/${n}`);
    }
    const rogue = option.src === "toh" && option.cls === "Rogue" && Object.hasOwn(TOH_ROGUE_REVIEW, option.id)
      ? TOH_ROGUE_REVIEW[option.id] : undefined;
    if (rogue) {
      foundRogues.add(option.id);
      // The provider attached these two clauses to level 1, even though the printed spellcasting begins at Rogue 3.
      const rawProgression = existingFeatures.map(({l,n})=>[
        option.id==="book-toh_underfoot" && l===1 && ["Spell Slots","Spells Known of 1st-Level and Higher"].includes(n) ? 3 : l,n
      ]);
      if (JSON.stringify(rawProgression) !== JSON.stringify(rogue[2].map(([l,n])=>[l,n])))
        throw new Error(`Tome of Heroes Rogue progression mismatch: ${option.id}`);
    }
    const sorcerer=option.src==="toh" && option.cls==="Sorcerer" && Object.hasOwn(TOH_SORCERER_REVIEW,option.id)
      ? TOH_SORCERER_REVIEW[option.id] : undefined;
    if(sorcerer){
      foundSorcerers.add(option.id);
      if(JSON.stringify(existingFeatures.map(({l,n})=>[l,n]))!==JSON.stringify(sorcerer[2].map(([l,n])=>[l,n])))
        throw new Error(`Tome of Heroes Sorcerer progression mismatch: ${option.id}`);
    }
    const warlock=option.src==="toh" && option.cls==="Warlock" && Object.hasOwn(TOH_WARLOCK_REVIEW,option.id)
      ? TOH_WARLOCK_REVIEW[option.id] : undefined;
    if(warlock){
      foundWarlocks.add(option.id);
      if(JSON.stringify(existingFeatures.map(({l,n})=>[l,n]))!== JSON.stringify(warlock[2].map(([l,n])=>[l,n])))
        throw new Error(`Tome of Heroes Warlock progression mismatch: ${option.id}`);
      for(const [,n,d] of warlock[2])if(d===""&&!TOH_ERRATA_TEXT[option.id]?.[n])
        throw new Error(`Missing Warlock erratum: ${option.id}/${n}`);
    }
    const wizard=option.src==="toh"&&option.cls==="Wizard"&&Object.hasOwn(TOH_WIZARD_REVIEW,option.id)
      ? TOH_WIZARD_REVIEW[option.id] : undefined;
    if(wizard){
      foundWizards.add(option.id);
      if(JSON.stringify(existingFeatures.map(({l,n})=>[l,n]))!==JSON.stringify(wizard[2].map(([l,n])=>[l,n])))
        throw new Error(`Tome of Heroes Wizard progression mismatch: ${option.id}`);
    }
    const reviewed = barb || bard || cleric || druid || fighter || monk || paladin || ranger || rogue || sorcerer || warlock || wizard;
    const existingByName = new Map(existingFeatures.map(row=>[row.n,row]));
    const reconstructed = reviewed ? reviewed[2].map(([l,n,d])=>({l,n,d:d ?? existingByName.get(n).d})) : existingFeatures;
    const features = animalLordsErratum ? correctAnimalLordsSpellTable(reconstructed) : reconstructed;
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
    const correctedFeatures = [...Object.keys(errata || {}), ...(animalLordsErratum ? [ANIMAL_LORDS_EXPANDED] : [])];
    const hasErrata = correctedFeatures.length > 0;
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
    const necroticArts = option.id === "book-open5e_school-of-necrotic-arts" && option.src === "open5e";
    const tdcs = option.src === "tdcs" && Object.hasOwn(TDCS_ORIGINAL_REVIEW, option.id) ? TDCS_ORIGINAL_REVIEW[option.id] : null;
    if (option.src === "tdcs" && (!tdcs || option.cls!==tdcs.className ||
        JSON.stringify(referenceFeatures.map(({l,n})=>[l,n]))!==JSON.stringify(tdcs.levels.map(([l,n])=>[l,n]))))
      throw new Error(`Original Tal’Dorei progression mismatch: ${option.id}`);
    const displayedFeatures = tdcs ? referenceFeatures.map((f,i)=>({...f,d:tdcs.levels[i][2]}))
      : necroticArts ? referenceFeatures.map(feature => feature.n === "Expert Necromancer"
      ? { ...feature, d: feature.d + "\n\nSource note: Open5e lists Abjuration for this discount despite the feature’s name. The published rule is shown as written. Ask your DM which school to use; the app does not apply this discount." }
      : feature) : referenceFeatures;
    return {
      ...option,
      // Remove the protected setting name from the displayed overview without changing the pinned provider snapshot.
      ...(option.id === "book-toh_hunt-domain" ? { desc: option.desc.replace(/^[^.]+\./, "Dangerous creatures stalk settlements and roadside inns in forested lands.") } : {}),
      ...(reviewed ? { desc: reviewed[1] } : {}),
      ...(tdcs ? { desc: tdcs.overview } : {}),
      features: displayedFeatures, sourceEdition: option.src === "open5e-2024" ? "2024" : "2014",
      ...(spellTracks.length ? { openSpellTracks: spellTracks } : {}),
      featureSourceReview: reviewed ? {
        status: "published_source_text_reviewed",
        reference: `Tome of Heroes, pp. ${reviewed[0]} (original 5e printing)`,
        primaryVerified: true, runtimeVerified: false,
        note: "First rules-text pass against the printed Open Game Content; this is not automation.",
        ...(hasErrata ? { errataReference: TOH_ERRATA_URL, correctedFeatures } : barbKey === "booming-magnificence" ? { errataReference: TOH_ERRATA_URL } : {}),
        ...(druidKey === "sand" && druid ? { errataReference: TOH_ERRATA_URL, correctedFeatures: ["Sand Form","Sand Dervish"] } : {}),
        ...(option.id==="book-toh_underfoot" && rogue ? { errataReference: TOH_ERRATA_URL, correctedFeatures: ["Spellcasting Ability"] } : {}),
        ...(fighterKey === "legionary" && fighter ? { errataReference: TOH_ERRATA_URL, correctedFeatures: ["Vigilance"] } : {}),
        ...(companion ? { companionReference: companion.reference } : {}),
      } : tdcs ? {
        status:"published_source_text_reviewed",
        reference:"Tal’Dorei Campaign Setting, 2017 Green Ronin original, pp. 101–104",
        primaryVerified:true, runtimeVerified:false,
        note:"Original summary; this is not a grant, automation, or a Reborn printing."
      } : necroticArts ? {
        status: "published_source_text_reviewed",
        reference: "https://api.open5e.com/v2/classes/open5e_school-of-necrotic-arts/",
        primaryVerified: true, runtimeVerified: false,
        note: "Open5e Originals digital rules reviewed as written. Expert Necromancer’s spell school remains a table ruling."
      } : {
        status: hasErrata ? "provider_snapshot_with_publisher_errata" : companion ? "provider_snapshot_with_companion_reference" : "provider_snapshot_matched",
        reference: `https://github.com/open5e/open5e-api/tree/${REVISION}/data/v2/${folder}`,
        primaryVerified: false, runtimeVerified: false,
        ...(hasErrata ? { errataReference: TOH_ERRATA_URL, correctedFeatures } : {}),
        ...(companion ? { companionReference: companion.reference } : {}),
        note: hasErrata
          ? "The pinned provider match is retained for identity and raw data. Only the named features were corrected from publisher errata; full source and runtime reviews are pending."
          : companion
          ? "The provider subclass text is unchanged. Companion statistics are separately summarized from the attributed Tome of Heroes OGL entry; not a full printing or runtime review."
          : "Matched catalog identity, progression records, and feature wording to the pinned Open5e fixtures. Printed source, rule coverage, and individual license review are pending.",
      },
    };
  });
  if (foundErrata.size !== Object.keys(TOH_ERRATA_TEXT).length) throw new Error("Unmatched Tome of Heroes subclass in publisher errata.");
  if (foundCompanions.size !== Object.keys(TOH_COMPANION_TEXT).length) throw new Error("Unmatched Tome of Heroes companion subclass.");
  if (foundBarbarians.size !== Object.keys(TOH_BARBARIAN_REVIEW).length) throw new Error("Missing Tome of Heroes Barbarian review target.");
  if (foundBards.size !== Object.keys(TOH_BARD_REVIEW).length) throw new Error("Missing Tome of Heroes Bard review target.");
  if (foundClerics.size !== Object.keys(TOH_CLERIC_REVIEW).length) throw new Error("Missing Tome of Heroes Cleric review target.");
  if (foundDruids.size !== Object.keys(TOH_DRUID_REVIEW).length) throw new Error("Missing Tome of Heroes Druid review target.");
  if (foundFighters.size !== Object.keys(TOH_FIGHTER_REVIEW).length) throw new Error("Missing Tome of Heroes Fighter review target.");
  if (foundMonks.size !== Object.keys(TOH_MONK_REVIEW).length) throw new Error("Missing Tome of Heroes Monk review target.");
  if (foundPaladins.size !== Object.keys(TOH_PALADIN_REVIEW).length) throw new Error("Missing Tome of Heroes Paladin review target.");
  if (foundRangers.size !== Object.keys(TOH_RANGER_REVIEW).length) throw new Error("Missing Tome of Heroes Ranger review target.");
  if (foundRogues.size !== Object.keys(TOH_ROGUE_REVIEW).length) throw new Error("Missing Tome of Heroes Rogue review target.");
  if(foundSorcerers.size!==Object.keys(TOH_SORCERER_REVIEW).length)throw new Error("Missing Tome of Heroes Sorcerer review target.");
  if(foundWarlocks.size!==Object.keys(TOH_WARLOCK_REVIEW).length)throw new Error("Missing Tome of Heroes Warlock review target.");
  if(foundWizards.size!==Object.keys(TOH_WIZARD_REVIEW).length)throw new Error("Missing Tome of Heroes Wizard review target.");
  return recovered;
}

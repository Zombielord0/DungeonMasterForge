// Original rules summaries of the 2017 Green Ronin printing, pp. 101–104.
export const TDCS_ORIGINAL_REVIEW = {
  "book-tdcs_blood-domain": {
    "className": "Cleric",
    "overview": "This cleric treats vitality as a resource. The original 2017 domain can direct a creature through its blood, use a sample to find its source, or trade the cleric’s own health for spell slots. These are the original 2017 rules, not the Reborn revision.",
    "levels": [
      [
        1,
        "Blood Domain Spells (table)",
        "Always prepared at these cleric levels: 1, Sleep and Ray of Sickness; 3, Ray of Enfeeblement and Crown of Madness; 5, Haste and Slow; 7, Blight and Stoneskin; 9, Dominate Person and Hold Monster."
      ],
      [
        1,
        "Bloodletting Focus",
        "When a spell of level 1 or higher damages a creature with blood, that creature also takes necrotic damage equal to 2 plus the spell’s level."
      ],
      [
        1,
        "Bonus Proficiencies (Blood Domain)",
        "You gain martial weapon proficiency."
      ],
      [
        2,
        "Channel Divinity: Blood Puppet",
        "Use an action and Channel Divinity on a Large or smaller creature with blood within 60 feet. Against your spell save DC, it makes a Constitution save; a dead or unconscious target fails automatically. On failure, direct it to move up to half its speed in any direction and make one weapon attack against a creature you pick within its reach or range. At cleric level 8 the maximum target size is Huge."
      ],
      [
        6,
        "Channel Divinity: Crimson Bond",
        "As an action, use Channel Divinity on at least 2 ounces of blood spilled within the past week. For up to 1 hour with concentration, while the source is within 10 miles, you learn its approximate direction, distance and overall health. Spend an action during the bond to try to see or hear through it. Its Constitution save uses your spell save DC; success ends the bond and deals 2d6 necrotic damage to you. On failure, choose sight or hearing for a number of rounds equal to your Wisdom modifier, minimum 1; you lose the corresponding sense of your own surroundings. When that connection finishes, the bond ends."
      ],
      [
        8,
        "Sanguine Recall",
        "Use an action once per Long Rest to recover expended slots with combined levels no greater than half your cleric level, rounded up. No restored slot can be level 6 or higher. You immediately take 1d6 damage for each slot level recovered."
      ],
      [
        17,
        "Vascular Corruption Aura",
        "As an action once per Long Rest, emit a 30-foot aura for 1 minute. An enemy with blood takes 2d6 necrotic damage if it starts its turn inside or first enters during its turn. While inside, enemies with blood recover only half their usual hit points, rounded up."
      ]
    ]
  },
  "book-tdcs_path-of-the-juggernaut": {
    "className": "Barbarian",
    "overview": "The original Juggernaut turns rage into control of the front line. Its strikes can clear a space, follow the target’s movement, or tear through objects and constructs.",
    "levels": [
      [
        3,
        "Stance of the Mountain",
        "While raging you cannot be knocked prone unless you are unconscious."
      ],
      [
        3,
        "Thunderous Blows",
        "Once each turn while raging, after a melee attack damages a creature, you can ask for a Strength save (DC 8 + your proficiency bonus + Strength modifier). On failure, push the creature 5 feet away; you can immediately advance 5 feet into the space it left."
      ],
      [
        6,
        "Demolishing Might",
        "Melee attacks deal double damage to objects and structures. Against a Construct, your melee attack adds 1d8 damage of the weapon’s type."
      ],
      [
        10,
        "Overwhelming Cleave",
        "When you make a weapon attack while raging, you can use a Bonus Action for one attack with the same weapon. Choose a different creature both within 5 feet of the first target and within the weapon’s range."
      ],
      [
        14,
        "Unstoppable",
        "When you enter a rage, you can choose to become unstoppable for that rage. Your speed cannot be reduced, and you ignore Frightened, Paralyzed and Stunned. You can still use the Bonus Action to start this rage while under one of those conditions, suspending it. You gain one level of exhaustion when the rage ends."
      ]
    ]
  },
  "book-tdcs_runechild": {
    "className": "Sorcerer",
    "overview": "A 2017 Runechild converts sorcery points into charged marks. Spending those marks can blunt a hit, reveal hidden enchantments or push a spell through a defense. This is not the later Reborn version.",
    "levels": [
      [
        1,
        "Essence Runes",
        "You start with one inert rune and gain one per sorcerer level thereafter. At the end of a turn in which you spent sorcery points on class features, charge that many available inert runes. You can also spend points as a Bonus Action to charge an equal number. If you have neither points nor charged runes, use an action to charge one. Spent runes become inert; a Long Rest discharges the rest. At five or more charged runes, you shed bright light 5 feet and dim light 5 farther."
      ],
      [
        1,
        "Glyphs of Aegis",
        "When an attack, hazard or spell damages you, spend any number of charged runes as a Reaction to reduce that damage by 1d6 per rune. From level 6, spend one rune as an action to give a creature you touch one glyph; it lasts 1 hour or until the first such damage, then reduces it by 1d6 and disappears."
      ],
      [
        6,
        "Manifest Inscriptions",
        "Use an action and one charged rune to reveal hidden magical marks, runes, wards and glyphs within 15 feet for 1 round. Each revealed mark sheds dim light for 5 feet."
      ],
      [
        6,
        "Sigilic Augmentation",
        "As a Bonus Action, spend one charged rune to gain advantage on ability checks using your choice of Strength, Dexterity or Constitution until your next turn starts. You can extend it by spending another charged rune at the start of each following turn."
      ],
      [
        14,
        "Runic Torrent",
        "When you cast a spell, you can spend charged runes equal to its level so that the spell ignores targets’ resistance and immunity to its damage type."
      ],
      [
        18,
        "Arcane Exemplar Form",
        "Use a Bonus Action once per Long Rest and spend at least six charged runes. The form lasts 3 rounds, plus one per extra rune spent. While transformed, fly at 40 feet, increase your spell save DC by 2, resist spell damage, and heal hit points equal to the level of each level 1+ spell you cast. When the form ends you cannot move or take actions until after your next turn."
      ]
    ]
  },
  "book-tdcs_way-of-the-cerulean-spirit": {
    "className": "Monk",
    "overview": "The 2017 book prints this tradition as Way of the Cobalt Soul. Forge keeps its existing Cerulean Spirit entry name for saved characters. This original version spends ki to read a foe, draw out the truth or capitalize on a missed attack.",
    "levels": [
      [
        3,
        "Extract Aspects",
        "After at least two hits against one creature in a round, spend 1 ki to force a Constitution save. On failure, learn one of its creature type, AC, senses, best or worst save modifier, damage vulnerabilities, resistances or immunities, or condition immunities. The number of details is two at monk level 6, three at 11 and four at 17."
      ],
      [
        3,
        "Mystical Erudition",
        "Spend 1 ki to gain advantage on an Intelligence check using Arcana, History or Religion. Learn a language at monk levels 3, 11 and 17."
      ],
      [
        6,
        "Extort Truth",
        "After two or more hits on one creature during a round, you may forgo damage from those attacks and spend 2 ki to force a Charisma save. On failure it cannot deliberately lie for 1 minute, but can be evasive. You know the save result; the creature knows it is affected."
      ],
      [
        6,
        "Mind of Mercury",
        "Each round you can spend 1 ki per additional Reaction, up to a number of extra Reactions equal to your Intelligence modifier, minimum one. Only one Reaction can respond to a given trigger. You can also spend 1 ki for advantage on an Intelligence (Investigation) check."
      ],
      [
        11,
        "Preternatural Counter",
        "When a creature misses you with an attack, you can immediately make a melee attack against it as a Reaction."
      ],
      [
        17,
        "Debilitating Barrage",
        "After you hit one creature at least three times in a round, spend 3 ki to give it disadvantage on attack rolls until your next turn ends and force a Constitution save. On failure it becomes vulnerable for 1 minute or until it takes that damage type once. Choose acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing or thunder. Existing resistance or immunity prevents the vulnerability; you learn of it after choosing."
      ]
    ]
  }
};

/* Fixed spell grants by the level that unlocks them. Choice-dependent book grants
   use the same track format in spell-grants.json and extra-options.json. Core tracks follow the 2014 and 2024 Player’s Handbooks and
   the corresponding System Reference Documents. */
const CLASS_SPELL_GRANTS = {
  Artificer: [[1, "Tinker’s Magic", "Mending"]],
  Bard: [[20, "Words of Creation", "Power Word Heal"], [20, "Words of Creation", "Power Word Kill"]],
  Druid: [[1, "Druidic", "Speak with Animals"]],
  Warlock:[[9,"Contact Patron","Contact Other Plane","freeContactPatron"]],
  Ranger: [[1, "Favored Enemy", "Hunter's Mark", "hmark"]],
  Paladin: [[2, "Paladin's Smite", "Divine Smite", "freeDivineSmite"], [5, "Faithful Steed", "Find Steed", "freePaladinSteed"]],
};

const SUBCLASS_SPELL_GRANTS = {
  "2014": {
    "Cleric|Life Domain": {
      1: ["Bless", "Cure Wounds"], 3: ["Lesser Restoration", "Spiritual Weapon"],
      5: ["Beacon of Hope", "Revivify"], 7: ["Death Ward", "Guardian of Faith"],
      9: ["Mass Cure Wounds", "Raise Dead"],
    },
    "Cleric|Knowledge Domain": {
      1: ["Command", "Identify"], 3: ["Augury", "Suggestion"], 5: ["Nondetection", "Speak with Dead"],
      7: ["Arcane Eye", "Confusion"], 9: ["Legend Lore", "Scrying"],
    },
    "Cleric|Light Domain": {
      1: ["Burning Hands", "Faerie Fire", "Light"], 3: ["Flaming Sphere", "Scorching Ray"],
      5: ["Daylight", "Fireball"], 7: ["Guardian of Faith", "Wall of Fire"], 9: ["Flame Strike", "Scrying"],
    },
    "Cleric|Nature Domain": {
      1: ["Animal Friendship", "Speak with Animals"], 3: ["Barkskin", "Spike Growth"],
      5: ["Plant Growth", "Wind Wall"], 7: ["Dominate Beast", "Grasping Vine"], 9: ["Insect Plague", "Tree Stride"],
    },
    "Cleric|Tempest Domain": {
      1: ["Fog Cloud", "Thunderwave"], 3: ["Gust of Wind", "Shatter"], 5: ["Call Lightning", "Sleet Storm"],
      7: ["Control Water", "Ice Storm"], 9: ["Destructive Wave", "Insect Plague"],
    },
    "Cleric|Trickery Domain": {
      1: ["Charm Person", "Disguise Self"], 3: ["Mirror Image", "Pass without Trace"],
      5: ["Blink", "Dispel Magic"], 7: ["Dimension Door", "Polymorph"], 9: ["Dominate Person", "Modify Memory"],
    },
    "Cleric|War Domain": {
      1: ["Divine Favor", "Shield of Faith"], 3: ["Magic Weapon", "Spiritual Weapon"],
      5: ["Crusader's Mantle", "Spirit Guardians"], 7: ["Freedom of Movement", "Stoneskin"], 9: ["Flame Strike", "Hold Monster"],
    },
    "Paladin|Oath of the Ancients": {
      3: ["Ensnaring Strike", "Speak with Animals"], 5: ["Moonbeam", "Misty Step"], 9: ["Plant Growth", "Protection from Energy"],
      13: ["Ice Storm", "Stoneskin"], 17: ["Commune with Nature", "Tree Stride"],
    },
    "Paladin|Oath of Vengeance": {
      3: ["Bane", "Hunter's Mark"], 5: ["Hold Person", "Misty Step"], 9: ["Haste", "Protection from Energy"],
      13: ["Banishment", "Dimension Door"], 17: ["Hold Monster", "Scrying"],
    },
    "Paladin|Oath of Devotion": {
      3: ["Protection from Evil and Good", "Sanctuary"], 5: ["Lesser Restoration", "Zone of Truth"],
      9: ["Beacon of Hope", "Dispel Magic"], 13: ["Freedom of Movement", "Guardian of Faith"],
      17: ["Commune", "Flame Strike"],
    },
  },
  "2024": {
    "Cleric|Life Domain": {
      3: ["Aid", "Bless", "Cure Wounds", "Lesser Restoration"], 5: ["Mass Healing Word", "Revivify"],
      7: ["Aura of Life", "Death Ward"], 9: ["Greater Restoration", "Mass Cure Wounds"],
    },
    "Cleric|Light Domain": {
      3: ["Burning Hands", "Faerie Fire", "Scorching Ray", "See Invisibility"], 5: ["Daylight", "Fireball"],
      7: ["Arcane Eye", "Wall of Fire"], 9: ["Flame Strike", "Scrying"],
    },
    "Cleric|Trickery Domain": {
      3: ["Charm Person", "Disguise Self", "Invisibility", "Pass without Trace"], 5: ["Hypnotic Pattern", "Nondetection"],
      7: ["Confusion", "Dimension Door"], 9: ["Dominate Person", "Modify Memory"],
    },
    "Cleric|War Domain": {
      3: ["Guiding Bolt", "Magic Weapon", "Shield of Faith", "Spiritual Weapon"], 5: ["Crusader's Mantle", "Spirit Guardians"],
      7: ["Fire Shield", "Freedom of Movement"], 9: ["Hold Monster", "Steel Wind Strike"],
    },
    "Paladin|Oath of Devotion": {
      3: ["Protection from Evil and Good", "Shield of Faith"], 5: ["Aid", "Zone of Truth"],
      9: ["Beacon of Hope", "Dispel Magic"], 13: ["Freedom of Movement", "Guardian of Faith"],
      17: ["Commune", "Flame Strike"],
    },
    "Paladin|Oath of the Ancients": {
      3: ["Ensnaring Strike", "Speak with Animals"], 5: ["Misty Step", "Moonbeam"], 9: ["Plant Growth", "Protection from Energy"],
      13: ["Ice Storm", "Stoneskin"], 17: ["Commune with Nature", "Tree Stride"],
    },
    "Paladin|Oath of Vengeance": {
      3: ["Bane", "Hunter's Mark"], 5: ["Hold Person", "Misty Step"], 9: ["Haste", "Protection from Energy"],
      13: ["Banishment", "Dimension Door"], 17: ["Hold Monster", "Scrying"],
    },
    "Paladin|Oath of Glory": {
      3: ["Guiding Bolt", "Heroism"], 5: ["Enhance Ability", "Magic Weapon"], 9: ["Haste", "Protection from Energy"],
      13: ["Compulsion", "Freedom of Movement"], 17: ["Legend Lore", "Yolande's Regal Presence"],
    },
    "Ranger|Fey Wanderer": { 3: ["Charm Person"], 5: ["Misty Step"], 9: ["Summon Fey"], 13: ["Dimension Door"], 17: ["Mislead"] },
    "Ranger|Gloom Stalker": { 3: ["Disguise Self"], 5: ["Rope Trick"], 9: ["Fear"], 13: ["Greater Invisibility"], 17: ["Seeming"] },
    "Sorcerer|Aberrant Sorcery": {
      3: ["Arms of Hadar", "Calm Emotions", "Detect Thoughts", "Dissonant Whispers", "Mind Sliver"],
      5: ["Hunger of Hadar", "Sending"], 7: ["Black Tentacles", "Summon Aberration"], 9: ["Telepathic Bond", "Telekinesis"],
    },
    "Sorcerer|Clockwork Sorcery": {
      3: ["Aid", "Alarm", "Lesser Restoration", "Protection from Evil and Good"], 5: ["Dispel Magic", "Protection from Energy"],
      7: ["Freedom of Movement", "Summon Construct"], 9: ["Greater Restoration", "Wall of Force"],
    },
    "Sorcerer|Draconic Sorcery": {
      3: ["Alter Self", "Chromatic Orb", "Command", "Dragon's Breath"], 5: ["Fear", "Fly"],
      7: ["Arcane Eye", "Charm Monster"], 9: ["Legend Lore", "Summon Dragon"],
    },
    "Warlock|Archfey Patron": {
      3: ["Calm Emotions", "Faerie Fire", "Misty Step", "Phantasmal Force", "Sleep"], 5: ["Blink", "Plant Growth"],
      7: ["Dominate Beast", "Greater Invisibility"], 9: ["Dominate Person", "Seeming"],
    },
    "Warlock|Celestial Patron": {
      3: ["Aid", "Cure Wounds", "Guiding Bolt", "Lesser Restoration", "Light", "Sacred Flame"], 5: ["Daylight", "Revivify"],
      7: ["Guardian of Faith", "Wall of Fire"], 9: ["Greater Restoration", "Summon Celestial"],
    },
    "Warlock|Great Old One Patron": {
      3: ["Detect Thoughts", "Dissonant Whispers", "Phantasmal Force", "Hideous Laughter"], 5: ["Clairvoyance", "Hunger of Hadar"],
      7: ["Confusion", "Summon Aberration"], 9: ["Modify Memory", "Telekinesis"],
    },
    "Warlock|Fiend Patron": {
      3: ["Burning Hands", "Command", "Scorching Ray", "Suggestion"], 5: ["Fireball", "Stinking Cloud"],
      7: ["Fire Shield", "Wall of Fire"], 9: ["Geas", "Insect Plague"],
    },
    "Druid|Circle of the Moon": {
      3: ["Cure Wounds", "Moonbeam", "Starry Wisp"], 5: ["Conjure Animals"], 7: ["Fount of Moonlight"], 9: ["Mass Cure Wounds"],
    },
    "Druid|Circle of the Sea": {
      3: ["Fog Cloud", "Gust of Wind", "Ray of Frost", "Shatter", "Thunderwave"],
      5: ["Lightning Bolt", "Water Breathing"], 7: ["Control Water", "Ice Storm"], 9: ["Conjure Elemental", "Hold Monster"],
    },
  },
};

// Published legacy expanded lists are options, not additional known/prepared spells.
const LEGACY_PATRON_OPTIONS={
 "The Archfey":[["Faerie Fire","Sleep"],["Calm Emotions","Phantasmal Force"],["Blink","Plant Growth"],["Dominate Beast","Greater Invisibility"],["Dominate Person","Seeming"]],
 "The Fiend":[["Burning Hands","Command"],["Blindness/Deafness","Scorching Ray"],["Fireball","Stinking Cloud"],["Fire Shield","Wall of Fire"],["Flame Strike","Hallow"]],
 "The Great Old One":[["Dissonant Whispers","Hideous Laughter"],["Detect Thoughts","Phantasmal Force"],["Clairvoyance","Sending"],["Dominate Beast","Black Tentacles"],["Dominate Person","Telekinesis"]],
 "The Celestial":[["Cure Wounds","Guiding Bolt"],["Flaming Sphere","Lesser Restoration"],["Daylight","Revivify"],["Guardian of Faith","Wall of Fire"],["Flame Strike","Greater Restoration"]],
 "The Hexblade":[["Shield","Wrathful Smite"],["Blur","Branding Smite"],["Blink","Elemental Weapon"],["Phantasmal Killer","Staggering Smite"],["Banishing Smite","Cone of Cold"]],
 "The Fathomless":[["Create or Destroy Water","Thunderwave"],["Gust of Wind","Silence"],["Lightning Bolt","Sleet Storm"],["Control Water","Summon Elemental"],["Arcane Hand","Cone of Cold"]],
 "The Undying":[["False Life","Ray of Sickness"],["Blindness/Deafness","Silence"],["Feign Death","Speak with Dead"],["Aura of Life","Death Ward"],["Contagion","Legend Lore"]],
 "The Undead":[["Bane","False Life"],["Blindness/Deafness","Phantasmal Force"],["Phantom Steed","Speak with Dead"],["Death Ward","Greater Invisibility"],["Antilife Shell","Cloudkill"]],
 "The Genie":[["Detect Evil and Good"],["Phantasmal Force"],["Create Food and Water"],["Phantasmal Killer"],["Creation"]]
};
const LEGACY_GENIE_OPTIONS={
 Dao:["Sanctuary","Spike Growth","Meld into Stone","Stone Shape","Wall of Stone"],
 Djinni:["Thunderwave","Gust of Wind","Wind Wall","Greater Invisibility","Seeming"],
 Efreeti:["Burning Hands","Scorching Ray","Fireball","Fire Shield","Flame Strike"],
 Marid:["Fog Cloud","Blur","Sleet Storm","Control Water","Cone of Cold"]
};
const LEGACY_EXTRA_KNOWN={
 "Ranger|Gloom Stalker":{3:["Disguise Self"],5:["Rope Trick"],9:["Fear"],13:["Greater Invisibility"],17:["Seeming"]},
 "Ranger|Horizon Walker":{3:["Protection from Evil and Good"],5:["Misty Step"],9:["Haste"],13:["Banishment"],17:["Teleportation Circle"]},
 "Ranger|Monster Slayer":{3:["Protection from Evil and Good"],5:["Zone of Truth"],9:["Magic Circle"],13:["Banishment"],17:["Hold Monster"]},
 "Ranger|Fey Wanderer":{3:["Charm Person"],5:["Misty Step"],9:["Dispel Magic"],13:["Dimension Door"],17:["Mislead"]},
 "Ranger|Swarmkeeper":{3:["Mage Hand","Faerie Fire"],5:["Web"],9:["Gaseous Form"],13:["Arcane Eye"],17:["Insect Plague"]},
 "Sorcerer|Aberrant Mind":{1:["Arms of Hadar","Dissonant Whispers","Mind Sliver"],3:["Calm Emotions","Detect Thoughts"],5:["Hunger of Hadar","Sending"],7:["Black Tentacles","Summon Aberration"],9:["Telepathic Bond","Telekinesis"]},
 "Sorcerer|Clockwork Soul":{1:["Alarm","Protection from Evil and Good"],3:["Aid","Lesser Restoration"],5:["Dispel Magic","Protection from Energy"],7:["Freedom of Movement","Summon Construct"],9:["Greater Restoration","Wall of Force"]},
 "Sorcerer|Shadow Magic":{3:["Darkness"]},
 "Warlock|The Celestial":{1:["Light","Sacred Flame"]},
 "Warlock|The Undying":{1:["Spare the Dying"]},
 "Druid|Circle of Spores":{2:["Chill Touch"]},
};
const LEGACY_ADDITIONAL_PREPARED={
 "Cleric|Arcana Domain":{1:["Detect Magic","Magic Missile"],3:["Magic Weapon","Nystul's Magic Aura"],5:["Dispel Magic","Magic Circle"],7:["Arcane Eye","Leomund's Secret Chest"],9:["Planar Binding","Teleportation Circle"]},
 "Cleric|Forge Domain":{1:["Identify","Searing Smite"],3:["Heat Metal","Magic Weapon"],5:["Elemental Weapon","Protection from Energy"],7:["Fabricate","Wall of Fire"],9:["Animate Objects","Creation"]},
 "Cleric|Grave Domain":{1:["Bane","False Life"],3:["Gentle Repose","Ray of Enfeeblement"],5:["Revivify","Vampiric Touch"],7:["Blight","Death Ward"],9:["Antilife Shell","Raise Dead"]},
 "Cleric|Order Domain":{1:["Command","Heroism"],3:["Hold Person","Zone of Truth"],5:["Mass Healing Word","Slow"],7:["Compulsion","Locate Creature"],9:["Commune","Dominate Person"]},
 "Cleric|Peace Domain":{1:["Heroism","Sanctuary"],3:["Aid","Warding Bond"],5:["Beacon of Hope","Sending"],7:["Aura of Purity","Otiluke's Resilient Sphere"],9:["Greater Restoration","Rary's Telepathic Bond"]},
 "Cleric|Twilight Domain":{1:["Faerie Fire","Sleep"],3:["Moonbeam","See Invisibility"],5:["Aura of Vitality","Leomund's Tiny Hut"],7:["Aura of Life","Greater Invisibility"],9:["Circle of Power","Mislead"]},
 "Druid|Circle of Spores":{3:["Blindness/Deafness","Gentle Repose"],5:["Animate Dead","Gaseous Form"],7:["Blight","Confusion"],9:["Cloudkill","Contagion"]},
 "Druid|Circle of Wildfire":{2:["Burning Hands","Cure Wounds"],3:["Flaming Sphere","Scorching Ray"],5:["Plant Growth","Revivify"],7:["Aura of Life","Fire Shield"],9:["Flame Strike","Mass Cure Wounds"]},
 "Paladin|Oath of Conquest":{3:["Armor of Agathys","Command"],5:["Hold Person","Spiritual Weapon"],9:["Bestow Curse","Fear"],13:["Dominate Beast","Stoneskin"],17:["Cloudkill","Dominate Person"]},
 "Paladin|Oath of Redemption":{3:["Sanctuary","Sleep"],5:["Calm Emotions","Hold Person"],9:["Counterspell","Hypnotic Pattern"],13:["Otiluke's Resilient Sphere","Stoneskin"],17:["Hold Monster","Wall of Force"]},
 "Paladin|Oath of Glory":{3:["Guiding Bolt","Heroism"],5:["Enhance Ability","Magic Weapon"],9:["Haste","Protection from Energy"],13:["Compulsion","Freedom of Movement"],17:["Commune","Flame Strike"]},
 "Paladin|Oath of the Watchers":{3:["Alarm","Detect Magic"],5:["Moonbeam","See Invisibility"],9:["Counterspell","Nondetection"],13:["Aura of Purity","Banishment"],17:["Hold Monster","Scrying"]},
 "Paladin|Oath of the Crown":{3:["Command","Compelled Duel"],5:["Warding Bond","Zone of Truth"],9:["Aura of Vitality","Spirit Guardians"],13:["Banishment","Guardian of Faith"],17:["Circle of Power","Geas"]},
};
const SUBCLASS_SPELL_ALIASES={"Nystul's Magic Aura":"Magic Aura","Leomund's Secret Chest":"Secret Chest","Otiluke's Resilient Sphere":"Resilient Sphere","Rary's Telepathic Bond":"Telepathic Bond","Leomund's Tiny Hut":"Tiny Hut","Branding Smite":"Shining Smite"};
function subclassSpellName(ed,name){
 const exact=spellOf(ed,name);if(exact)return exact.n;
 const key=Object.keys(SUBCLASS_SPELL_ALIASES).find(candidate=>candidate.toLowerCase()===name.toLowerCase());
 const alias=SUBCLASS_SPELL_ALIASES[key];return alias&&spellOf(ed,alias)?.n||name;
}
function animalLordsEntry(c){
 const cls="Warlock",name="Animal Lords";
 if(!characterSubclassLevel(c,cls,name))return null;
 const entry=subclassEntry(edOf(c),cls,name,true,characterSubclassPrinting(c,cls));
 return entry?.id==="book-toh_animal-lords"?entry:null;
}
function legacySubclassOption(c,ed,cls,sp){
 if(edOf(c)!==ed||!sp||sp.hb||sp.pend||sp.referenceOnly||sp.rulesSummary||sp.ref||sp.shadow)return false;
 const row=[{cls:c.cls,lv:c.level,subclass:c.subclass},...(c.multi||[])].find(x=>x.cls===cls);
 if(!row||!row.subclass||+row.lv<subclassLevel(ed,cls))return false;
 const entry=subclassEntry(ed,cls,row.subclass,true,characterSubclassPrinting(c,cls));
 if(ed!=="2014"&&!entry?.compatibility)return false;
 if(cls==="Sorcerer"&&row.subclass==="Divine Soul")return (sp.c||[]).includes("Cleric");
 const affinity=entry?.id==="book-toh_animal-lords"?choiceOf(c,"Animal Lord Affinity")[0]:"";
 if(entry?.openSpellTracks?.some(track=>track.mode==="expanded"&&track.spells.some(option=>
   option.level===sp.l&&(!option.affinity||option.affinity===affinity)&&
   subclassSpellName(ed,option.name).toLowerCase()===sp.n.toLowerCase()
 )))return true;
 if(cls!=="Warlock"||!LEGACY_PATRON_OPTIONS[row.subclass])return false;
 if(row.subclass==="The Genie"&&sp.l===9&&sp.n==="Wish")return true;
 const names=LEGACY_PATRON_OPTIONS[row.subclass][sp.l-1]||[];
 const genie=row.subclass==="The Genie"?LEGACY_GENIE_OPTIONS[choiceOf(c,"Genie's Vessel")[0]]?.[sp.l-1]:null;
 return [...names,...(genie?[genie]:[])].some(n=>subclassSpellName(ed,n)===sp.n);
}
const ARTIFICER_SPELL_GRANTS = {
  Alchemist: {
    3: ["Healing Word", "Ray of Sickness"], 5: ["Flaming Sphere", "Acid Arrow"], 9: ["Gaseous Form", "Mass Healing Word"],
    13: ["Blight", "Death Ward"], 17: ["Cloudkill", "Raise Dead"],
  },
  Armorer: {
    3: ["Magic Missile", "Thunderwave"], 5: ["Mirror Image", "Shatter"], 9: ["Hypnotic Pattern", "Lightning Bolt"],
    13: ["Fire Shield", "Greater Invisibility"], 17: ["Passwall", "Wall of Force"],
  },
  Artillerist: {
    3: ["Shield", "Thunderwave"], 5: ["Scorching Ray", "Shatter"], 9: ["Fireball", "Wind Wall"],
    13: ["Ice Storm", "Wall of Fire"], 17: ["Cone of Cold", "Wall of Force"],
  },
  "Battle Smith": {
    3: ["Heroism", "Shield"], 5: ["Branding Smite", "Warding Bond"], 9: ["Aura of Vitality", "Conjure Barrage"],
    13: ["Aura of Purity", "Fire Shield"], 17: ["Banishing Smite", "Mass Cure Wounds"],
  },
};
const REVISED_ARTIFICER_SPELL_GRANTS = {
  ...ARTIFICER_SPELL_GRANTS,
  Alchemist: { ...ARTIFICER_SPELL_GRANTS.Alchemist, 13: ["Death Ward", "Vitriolic Sphere"] },
  "Battle Smith": { ...ARTIFICER_SPELL_GRANTS["Battle Smith"], 5: ["Shining Smite", "Warding Bond"] },
  Cartographer: {
    3: ["Faerie Fire", "Guiding Bolt", "Healing Word"], 5: ["Locate Object", "Mind Spike"],
    9: ["Call Lightning", "Clairvoyance"], 13: ["Banishment", "Locate Creature"], 17: ["Scrying", "Teleportation Circle"],
  },
};

const LAND_SPELL_GRANTS = {
  Arid: { 3: ["Blur", "Burning Hands", "Fire Bolt"], 5: ["Fireball"], 7: ["Blight"], 9: ["Wall of Stone"] },
  Polar: { 3: ["Fog Cloud", "Hold Person", "Ray of Frost"], 5: ["Sleet Storm"], 7: ["Ice Storm"], 9: ["Cone of Cold"] },
  Temperate: { 3: ["Misty Step", "Shocking Grasp", "Sleep"], 5: ["Lightning Bolt"], 7: ["Freedom of Movement"], 9: ["Tree Stride"] },
  Tropical: { 3: ["Acid Splash", "Ray of Sickness", "Web"], 5: ["Stinking Cloud"], 7: ["Polymorph"], 9: ["Insect Plague"] },
};

const SPECIES_SPELL_GRANTS = {
  "Elf|Drow": { 1: ["Dancing Lights"], 3: ["Faerie Fire"], 5: ["Darkness"] },
  "Elf|High Elf": { 1: ["Prestidigitation"], 3: ["Detect Magic"], 5: ["Misty Step"] },
  "Elf|Wood Elf": { 1: ["Druidcraft"], 3: ["Longstrider"], 5: ["Pass without Trace"] },
  "Gnome|Forest Gnome": { 1: ["Minor Illusion", "Speak with Animals"] },
  "Gnome|Rock Gnome": { 1: ["Mending", "Prestidigitation"] },
  "Tiefling|Abyssal": { 1: ["Poison Spray"], 3: ["Ray of Sickness"], 5: ["Hold Person"] },
  "Tiefling|Chthonic": { 1: ["Chill Touch"], 3: ["False Life"], 5: ["Ray of Enfeeblement"] },
  "Tiefling|Infernal": { 1: ["Fire Bolt"], 3: ["Hellish Rebuke"], 5: ["Darkness"] },
  "Tiefling": { 1: ["Thaumaturgy"] },
  "Aasimar": { 1: ["Light"] },
};

const LEGACY_LAND_SPELL_GRANTS = {
  Arctic: { 3: ["Hold Person", "Spike Growth"], 5: ["Sleet Storm", "Slow"], 7: ["Freedom of Movement", "Ice Storm"], 9: ["Commune with Nature", "Cone of Cold"] },
  Coast: { 3: ["Mirror Image", "Misty Step"], 5: ["Water Breathing", "Water Walk"], 7: ["Control Water", "Freedom of Movement"], 9: ["Conjure Elemental", "Scrying"] },
  Desert: { 3: ["Blur", "Silence"], 5: ["Create Food and Water", "Protection from Energy"], 7: ["Blight", "Hallucinatory Terrain"], 9: ["Insect Plague", "Wall of Stone"] },
  Forest: { 3: ["Barkskin", "Spider Climb"], 5: ["Call Lightning", "Plant Growth"], 7: ["Divination", "Freedom of Movement"], 9: ["Commune with Nature", "Tree Stride"] },
  Grassland: { 3: ["Invisibility", "Pass without Trace"], 5: ["Daylight", "Haste"], 7: ["Divination", "Freedom of Movement"], 9: ["Dream", "Insect Plague"] },
  Mountain: { 3: ["Spider Climb", "Spike Growth"], 5: ["Lightning Bolt", "Meld into Stone"], 7: ["Stone Shape", "Stoneskin"], 9: ["Passwall", "Wall of Stone"] },
  Swamp: { 3: ["Darkness", "Acid Arrow"], 5: ["Water Walk", "Stinking Cloud"], 7: ["Freedom of Movement", "Locate Creature"], 9: ["Insect Plague", "Scrying"] },
  Underdark: { 3: ["Spider Climb", "Web"], 5: ["Gaseous Form", "Stinking Cloud"], 7: ["Greater Invisibility", "Stone Shape"], 9: ["Cloudkill", "Insect Plague"] },
};

const LEGACY_SPECIES_SPELL_GRANTS = {
  Tiefling: ["Infernal Legacy", "cha", { 1: ["Thaumaturgy"], 3: ["Hellish Rebuke"], 5: ["Darkness"] }],
  Aasimar: ["Light Bearer", "cha", { 1: ["Light"] }],
  "Elf|High Elf": ["High Elf", "int", {}],
  "Elf|Drow": ["Drow Magic", "cha", { 1: ["Dancing Lights"], 3: ["Faerie Fire"], 5: ["Darkness"] }],
  "Gnome|Forest Gnome": ["Natural Illusionist", "int", { 1: ["Minor Illusion"] }],
  "Gith|Githyanki": ["Githyanki Psionics", "int", { 1: ["Mage Hand"], 3: ["Jump"], 5: ["Misty Step"] }],
  "Gith|Githzerai": ["Githzerai Psionics", "wis", { 1: ["Mage Hand"], 3: ["Shield"], 5: ["Detect Thoughts"] }],
  "Dwarf|Duergar": ["Duergar Magic", "int", { 3: ["Enlarge/Reduce"], 5: ["Invisibility"] }],
  "Dwarf|Mark of Warding": ["Wards and Seals", "int", { 1: ["Alarm", "Mage Armor"], 3: ["Arcane Lock"] }],
  "Elf|Mark of Shadow": ["Shape Shadows", "cha", { 1: ["Minor Illusion"], 3: ["Invisibility"] }],
  "Gnome|Mark of Scribing": ["Scribe’s Insight", "int", { 1: ["Message", "Comprehend Languages"], 3: ["Magic Mouth"] }],
  "Halfling|Mark of Healing": ["Healing Touch", "wis", { 1: ["Cure Wounds"], 3: ["Lesser Restoration"] }],
  "Halfling|Mark of Hospitality": ["Innkeeper’s Magic", "cha", { 1: ["Prestidigitation", "Purify Food and Drink", "Unseen Servant"] }],
  "Human|Mark of Finding": ["Finder's Magic", "wis", {1:["Hunter's Mark"],3:["Locate Object"]}],
  "Half-Orc|Mark of Finding": ["Finder's Magic", "wis", {1:["Hunter's Mark"],3:["Locate Object"]}],
  "Human|Mark of Sentinel": ["Guardian's Shield", "wis", {1:["Shield"]}],
  "Half-Elf|Mark of Storm": ["Headwinds", "cha", {1:["Gust"],3:["Gust of Wind"]}],
  "Half-Elf|Mark of Detection": ["Magical Detection", "wis", {1:["Detect Magic","Detect Poison and Disease"],3:["See Invisibility"]}],
  "Human|Mark of Handling": ["Primal Connection", "wis", {1:["Animal Friendship","Speak with Animals"]}],
  "Human|Mark of Making": ["Spellsmith", "int", {1:["Mending","Magic Weapon"]}],
  "Human|Mark of Passage": ["Magical Passage", "dex", {1:["Misty Step"]}],
};

const WIZARD_SPELL_CHOICES = [
  { choice: "Spell Mastery (1st level)", feature: "Spell Mastery", level: 18, uses: "atWill" },
  { choice: "Spell Mastery (2nd level)", feature: "Spell Mastery", level: 18, uses: "atWill" },
  { choice: "Signature Spells", feature: "Signature Spells", level: 20, uses: 1, recharge: "short" },
];

const GENASI_SPELL_GRANTS = {
  "Air Genasi": { feature: "Mingle with the Wind", track: { 1: ["Shocking Grasp"], 3: ["Feather Fall"], 5: ["Levitate"] }, noMaterial: ["Feather Fall", "Levitate"] },
  "Earth Genasi": { feature: "Merge with Stone", track: { 5: ["Pass without Trace"] }, noMaterial: ["Pass without Trace"] },
  "Fire Genasi": { feature: "Reach to the Blaze", track: { 1: ["Produce Flame"], 3: ["Burning Hands"], 5: ["Flame Blade"] }, noMaterial: ["Flame Blade"] },
  "Water Genasi": { feature: "Call to the Wave", track: { 1: ["Acid Splash"], 3: ["Create or Destroy Water"], 5: ["Water Walk"] }, noMaterial: ["Water Walk"] },
};
const GENASI_BLADE_WARD_BONUS = "genasiBladeWardBonus";
const ELEMENTAL_EVIL_SPELL_GRANTS = {
  "Air Genasi": { feature: "Mingle with the Wind", track: { 1: ["Levitate"] }, noMaterial: true },
  "Earth Genasi": { feature: "Merge with Stone", track: { 1: ["Pass without Trace"] }, noMaterial: true },
  "Fire Genasi": { feature: "Reach to the Blaze", track: { 1: ["Produce Flame"], 3: ["Burning Hands"] } },
  "Water Genasi": { feature: "Call to the Wave", track: { 1: ["Shape Water"], 3: ["Create or Destroy Water"] }, castLevel: 2 }
};
function publishedGenasiSpell(ed,name){
  spLoad();
  const matches=(SP.data[ed]||[]).filter(sp=>!sp.hb&&!sp.pend&&!sp.shadow&&[sp.n,...(sp.aliases||[])].some(n=>n.toLowerCase()===name.toLowerCase()));
  return matches.find(sp=>!sp.referenceOnly)||matches[0];
}

const SPELL_GRANT_REFERENCES = { bloodbound: { n: "Bloodbound", l: 1 } };

const FEAT_SPELLS = {
  "Fey Touched": { fixed: ["Misty Step"], schools: ["Divination", "Enchantment"] },
  "Shadow Touched": { fixed: ["Invisibility"], schools: ["Illusion", "Necromancy"] },
  Telekinetic: { fixed: ["Mage Hand"] },
  Telepathic: { fixed: ["Detect Thoughts"] },
  "Ritual Caster": {},
  "Spell Sniper": {},
};
const featSpellKey = name => name.replace(/^(Fey|Shadow)-Touched$/, "$1 Touched");
function activeCharacterFeats(c) {
  return [...new Set((c.feats || []).filter(f => f.f.startsWith("Feat: "))
    .map(f => f.f.slice(6).replace(/ \(\+.*\)$/, "")))];
}
function featCastingAbility(c, name) {
  const pick = Object.entries(c.asiPicks || {}).find(([level, feat]) => +level <= c.level && feat?.feat === name)?.[1];
  return (c.bonusFeats || []).find(feat => feat.n === name && feat.a)?.a
    || ["int", "wis", "cha"].find(ab => pick?.[ab])
    || ["int", "wis", "cha"].find(ab => choiceOf(c, "Feat casting ability: " + featSpellKey(name)).includes(ab))
    || "int";
}

const grantedSpellStatus = (level, sources) => !level ? "Granted cantrip"
  : sources.some(g => !g.innate && !g.known) ? "Always prepared"
  : sources.every(g => g.ritualOnly) ? "Ritual spell" : sources.some(g => g.known) ? "Granted spell" : "Innate spell";
const spellKey = (ed, name) => ed + "|" + name;
function spellPreparationSources(c, name, ed = edOf(c), sp) {
  // Legacy feature callers use display names, including SRD capitalization variants.
  // Casting callers supply the actual printing and remain strictly identity-filtered.
  const norm=n=>String(n).toLowerCase().replaceAll("’","'");
  return (c.prepared||[]).filter(p=>p.bookGrant&&p.ed===ed&&(sp?preparedMatchesSpell(p,sp,ed):norm(p.n)===norm(name))).flatMap(p=>p.sources||[]);
}
function spellGrantLabel(source) {
  const type = { class: "Class", subclass: "Subclass", species: "Species", feat: "Feat" }[source.kind];
  return type + " · " + source.name + (source.feature ? " (" + source.feature + ")" : "") + (source.book ? " · " + dmBook(source.book).name : "");
}

function speciesSpellAbility(c) {
  const selected = choiceOf(c, "Species Spellcasting")[0];
  return selected === "Wisdom" ? "wis" : selected === "Charisma" ? "cha" : "int";
}
const REVISED_HIGH_ELF_CANTRIP = "Elven Lineage Cantrip";
const isRevisedHighElf=c=>edOf(c)==="2024"&&c.race==="Elf"&&c.sub==="High Elf";
function highElfCantrip(c){
  const pick=choiceOf(c,REVISED_HIGH_ELF_CANTRIP)[0];
  return pick&&CHOICES[REVISED_HIGH_ELF_CANTRIP].opts(c).some(([name])=>name===pick)?pick:"Prestidigitation";
}
function highElfCantripChange(c,name){
  if(!isRevisedHighElf(c)||!c.highElfCantripSwap||name===highElfCantrip(c)||!CHOICES[REVISED_HIGH_ELF_CANTRIP].opts(c).some(([id])=>id===name))return false;
  c.choices={...c.choices,[REVISED_HIGH_ELF_CANTRIP]:[name]};
  delete c.highElfCantripSwap;
  syncGrantedSpells(c);
  return true;
}
function highElfCantripHTML(c){
  const current=highElfCantrip(c);
  return `<div class="choice"><span class="lbl">High Elf lineage cantrip</span><span class="tag gold">${esc(current)}</span>${c.highElfCantripSwap?
    `<select data-high-elf-cantrip aria-label="Replace your High Elf lineage cantrip"><option value="">Choose a replacement…</option>${CHOICES[REVISED_HIGH_ELF_CANTRIP].opts(c).filter(([name])=>name!==current).map(([name])=>`<option value="${esc(name)}">${esc(name)}</option>`).join("")}</select>`:
    '<p class="hint">You can replace this cantrip after a long rest.</p>'}</div>`;
}
function feyGiftCantrip(c){
  const pick=choiceOf(c,"Fey Gift Cantrip")[0];
  return pick&&CHOICES["Fey Gift Cantrip"].opts(c).some(([id])=>id===pick)?pick:"Friends";
}
function feyGiftCantripChange(c,name){
  if(!revisedEberronSpecies(c,"khoravar")||!c.efotaFeyGiftSwap||name===feyGiftCantrip(c)||!CHOICES["Fey Gift Cantrip"].opts(c).some(([id])=>id===name))return false;
  c.choices={...c.choices,"Fey Gift Cantrip":[name]};delete c.efotaFeyGiftSwap;syncGrantedSpells(c);return true;
}
function feyGiftCantripHTML(c){
  const current=feyGiftCantrip(c);
  return `<div class="choice"><span class="lbl">Fey Gift cantrip</span><span class="tag gold">${esc(current)}</span>${c.efotaFeyGiftSwap?
    `<select data-fey-gift-cantrip aria-label="Replace your Fey Gift cantrip"><option value="">Choose a replacement…</option>${CHOICES["Fey Gift Cantrip"].opts(c).filter(([name])=>name!==current).map(([name])=>`<option value="${esc(name)}">${esc(name)}</option>`).join("")}</select>`:
    '<p class="hint">You can replace this cantrip after a long rest.</p>'}</div>`;
}
function speciesSpellChoicesHTML(c) {
  if (edOf(c) === "2014") return c.race === "Elf" && c.sub === "High Elf" ? choiceHTML(c, "High Elf Cantrip") : "";
  if (!(c.prepared || []).some(p => p.bookGrant && p.sources?.some(g => g.kind === "species" && !g.ab && g.name !== "Aasimar"))) return "";
  const current = AB_FULL[speciesSpellAbility(c)];
  const cantripChoice = isRevisedHighElf(c) ? highElfCantripHTML(c)
    : revisedEberronSpecies(c,"khoravar") ? feyGiftCantripHTML(c) : "";
  return `<p class="hint">Species spellcasting ability · ${esc(current)}</p>${choiceHTML(c, "Species Spellcasting")}${cantripChoice}`;
}

// Group derived grants by resolved printing, never by spell name alone.
// Unresolved references must not merge with a playable printing.
function recordSpellGrant(grants, ed, spell, catalogSpell, source, details = {}) {
  const catalogKey = catalogSpell && !catalogSpell.hb ? spellCatalogKey(catalogSpell) : null;
  const key = JSON.stringify([ed, catalogKey ? "published" : catalogSpell ? "homebrew" : "reference", catalogKey || spell.n, spell.l]);
  if (!grants.has(key)) grants.set(key, {
    n: spell.n, l: spell.l, ed, src: source.name, bookGrant: true, sources: [],
    ...(catalogKey ? { catalogKey } : {}), ...(!catalogSpell ? { reference: true } : {}),
  });
  const sources = grants.get(key).sources;
  if (!sources.some(item => item.kind === source.kind && item.name === source.name && item.feature === source.feature && item.cls === source.cls && item.book === source.book)) {
    sources.push({ ...source, ...details });
  }
}

// Use only the declared spell level/source for verified grant tracks; incomplete
// matching records stay references, and conflicting printings require review.
function constrainedGrantSpell(ed,name,level,book,allowHomebrew=false){
  spLoad();
  const norm=x=>String(x).toLowerCase().replaceAll("’","'");
  const matches=(SP.data[ed]||[]).filter(s=>!s.pend&&!s.shadow&&!s.srdSpell&&
    (!s.ed||s.ed==="both"||s.ed===ed)&&s.l===level&&
    [s.n,...(s.aliases||[])].some(n=>norm(n)===norm(name)));
  const published=matches.filter(s=>!s.hb&&(!book||(s.src||"srd")===book));
  if(published.length)return published.length===1?published[0]:null;
  if(book||!allowHomebrew)return null;
  const custom=matches.filter(s=>s.hb);
  return custom.length===1?custom[0]:null;
}

// Fixed grants backed by the exact core SRD catalog in each supported edition.
// These levels are spell levels, not character-level unlock gates.
const FIXED_CORE_GRANT_LEVELS = Object.freeze({
  "Mending": 0,
  "Power Word Heal": 9,
  "Power Word Kill": 9,
  "Speak with Animals": 1,
  "Contact Other Plane": 5,
  "Hunter's Mark": 1,
  "Divine Smite": 1,
  "Find Steed": 2,
  "Find Familiar": 1,
  "Water Breathing": 3,
  "Disguise Self": 1,
  "Silent Image": 1,
  "Speak with Dead": 3,
  "Arcane Eye": 4,
  "Detect Magic": 1,
  "Alter Self": 2,
  "Mage Armor": 1,
  "False Life": 1,
  "Levitate": 2,
  "Jump": 1,
  "Invisibility": 2,
  "Shocking Grasp": 0,
  "Feather Fall": 1,
  "Pass without Trace": 2,
  "Produce Flame": 0,
  "Burning Hands": 1,
  "Flame Blade": 2,
  "Acid Splash": 0,
  "Create or Destroy Water": 1,
  "Water Walk": 3,
  "True Strike": 0
});

// Fixed track identity contracts derived from the repository core and book indexes.
// A reference-only record keeps its source/level and cannot be used to cast.
const FIXED_TRACK_PRINTINGS = Object.freeze({
  "2014": Object.freeze({
    "acid arrow":["Acid Arrow",2,"srd"],
    "acid splash":["Acid Splash",0,"srd"],
    "aid":["Aid",2,"srd"],
    "alarm":["Alarm",1,"srd"],
    "alter self":["Alter Self",2,"srd"],
    "animal friendship":["Animal Friendship",1,"srd"],
    "animate dead":["Animate Dead",3,"srd"],
    "animate objects":["Animate Objects",5,"srd"],
    "antilife shell":["Antilife Shell",5,"srd"],
    "arcane eye":["Arcane Eye",4,"srd"],
    "arcane lock":["Arcane Lock",2,"srd"],
    "armor of agathys":["Armor of Agathys",1,"phb-2014"],
    "arms of hadar":["Arms of Hadar",1,"phb-2014"],
    "augury":["Augury",2,"srd"],
    "aura of life":["Aura of Life",4,"phb-2014"],
    "aura of purity":["Aura of Purity",4,"phb-2014"],
    "aura of vitality":["Aura of Vitality",3,"phb-2014"],
    "bane":["Bane",1,"srd"],
    "banishing smite":["Banishing Smite",5,"phb-2014"],
    "banishment":["Banishment",4,"srd"],
    "barkskin":["Barkskin",2,"srd"],
    "beacon of hope":["Beacon of Hope",3,"srd"],
    "beast sense":["Beast Sense",2,"phb-2014"],
    "bestow curse":["Bestow Curse",3,"srd"],
    "black tentacles":["Black Tentacles",4,"srd"],
    "bless":["Bless",1,"srd"],
    "blight":["Blight",4,"srd"],
    "blindness/deafness":["Blindness/Deafness",2,"srd"],
    "blink":["Blink",3,"srd"],
    "blur":["Blur",2,"srd"],
    "branding smite":["Branding Smite",2,"srd"],
    "burning hands":["Burning Hands",1,"srd"],
    "call lightning":["Call Lightning",3,"srd"],
    "calm emotions":["Calm Emotions",2,"srd"],
    "charm monster":["Charm Monster",4,"xge"],
    "charm person":["Charm Person",1,"srd"],
    "chill touch":["Chill Touch",0,"srd"],
    "chromatic orb":["Chromatic Orb",1,"phb-2014"],
    "circle of power":["Circle of Power",5,"phb-2014"],
    "clairvoyance":["Clairvoyance",3,"srd"],
    "cloudkill":["Cloudkill",5,"srd"],
    "command":["Command",1,"srd"],
    "commune":["Commune",5,"srd"],
    "commune with nature":["Commune With Nature",5,"srd"],
    "compelled duel":["Compelled Duel",1,"phb-2014"],
    "comprehend languages":["Comprehend Languages",1,"srd"],
    "compulsion":["Compulsion",4,"srd"],
    "cone of cold":["Cone of Cold",5,"srd"],
    "confusion":["Confusion",4,"srd"],
    "conjure animals":["Conjure Animals",3,"srd"],
    "conjure barrage":["Conjure Barrage",3,"phb-2014"],
    "conjure elemental":["Conjure Elemental",5,"srd"],
    "contagion":["Contagion",5,"srd"],
    "control water":["Control Water",4,"srd"],
    "counterspell":["Counterspell",3,"srd"],
    "create food and water":["Create Food and Water",3,"srd"],
    "creation":["Creation",5,"srd"],
    "crusader's mantle":["Crusader's Mantle",3,"phb-2014"],
    "cure wounds":["Cure Wounds",1,"srd"],
    "dancing lights":["Dancing Lights",0,"srd"],
    "darkness":["Darkness",2,"srd"],
    "daylight":["Daylight",3,"srd"],
    "death ward":["Death Ward",4,"srd"],
    "destructive wave":["Destructive Wave",5,"phb-2014"],
    "detect magic":["Detect Magic",1,"srd"],
    "detect poison and disease":["Detect Poison and Disease",1,"srd"],
    "detect thoughts":["Detect Thoughts",2,"srd"],
    "dimension door":["Dimension Door",4,"srd"],
    "disguise self":["Disguise Self",1,"srd"],
    "dispel magic":["Dispel Magic",3,"srd"],
    "dissonant whispers":["Dissonant Whispers",1,"phb-2014"],
    "divination":["Divination",4,"srd"],
    "divine favor":["Divine Favor",1,"srd"],
    "dominate beast":["Dominate Beast",4,"srd"],
    "dominate person":["Dominate Person",5,"srd"],
    "dragon's breath":["Dragon's Breath",2,"xge"],
    "dream":["Dream",5,"srd"],
    "druidcraft":["Druidcraft",0,"srd"],
    "elemental weapon":["Elemental Weapon",3,"phb-2014"],
    "enhance ability":["Enhance Ability",2,"srd"],
    "enlarge/reduce":["Enlarge/Reduce",2,"srd"],
    "ensnaring strike":["Ensnaring Strike",1,"phb-2014"],
    "entangle":["Entangle",1,"srd"],
    "enthrall":["Enthrall",2,"srd"],
    "fabricate":["Fabricate",4,"srd"],
    "faerie fire":["Faerie Fire",1,"srd"],
    "false life":["False Life",1,"srd"],
    "fear":["Fear",3,"srd"],
    "feather fall":["Feather Fall",1,"srd"],
    "fire bolt":["Fire Bolt",0,"srd"],
    "fire shield":["Fire Shield",4,"srd"],
    "fireball":["Fireball",3,"srd"],
    "flame blade":["Flame Blade",2,"srd"],
    "flame strike":["Flame Strike",5,"srd"],
    "flaming sphere":["Flaming Sphere",2,"srd"],
    "fly":["Fly",3,"srd"],
    "fog cloud":["Fog Cloud",1,"srd"],
    "freedom of movement":["Freedom of Movement",4,"srd"],
    "gaseous form":["Gaseous Form",3,"srd"],
    "geas":["Geas",5,"srd"],
    "gentle repose":["Gentle Repose",2,"srd"],
    "grasping vine":["Grasping Vine",4,"phb-2014"],
    "greater invisibility":["Greater Invisibility",4,"srd"],
    "greater restoration":["Greater Restoration",5,"srd"],
    "guardian of faith":["Guardian of Faith",4,"srd"],
    "guidance":["Guidance",0,"srd"],
    "guiding bolt":["Guiding Bolt",1,"srd"],
    "gust":["Gust",0,"xge"],
    "gust of wind":["Gust of Wind",2,"srd"],
    "hallucinatory terrain":["Hallucinatory Terrain",4,"srd"],
    "haste":["Haste",3,"srd"],
    "healing word":["Healing Word",1,"srd"],
    "heat metal":["Heat Metal",2,"srd"],
    "hellish rebuke":["Hellish Rebuke",1,"srd"],
    "heroism":["Heroism",1,"srd"],
    "hex":["Hex",1,"phb-2014"],
    "hideous laughter":["Hideous Laughter",1,"srd"],
    "hold monster":["Hold Monster",5,"srd"],
    "hold person":["Hold Person",2,"srd"],
    "hunger of hadar":["Hunger of Hadar",3,"phb-2014"],
    "hunter's mark":["Hunter's Mark",1,"srd"],
    "hypnotic pattern":["Hypnotic Pattern",3,"srd"],
    "ice knife":["Ice Knife",1,"xge"],
    "ice storm":["Ice Storm",4,"srd"],
    "identify":["Identify",1,"srd"],
    "insect plague":["Insect Plague",5,"srd"],
    "invisibility":["Invisibility",2,"srd"],
    "jump":["Jump",1,"srd"],
    "legend lore":["Legend Lore",5,"srd"],
    "leomund's secret chest":["Secret Chest",4,"srd"],
    "leomund's tiny hut":["Tiny Hut",3,"srd"],
    "lesser restoration":["Lesser Restoration",2,"srd"],
    "light":["Light",0,"srd"],
    "lightning bolt":["Lightning Bolt",3,"srd"],
    "locate creature":["Locate Creature",4,"srd"],
    "locate object":["Locate Object",2,"srd"],
    "longstrider":["Longstrider",1,"srd"],
    "mage armor":["Mage Armor",1,"srd"],
    "mage hand":["Mage Hand",0,"srd"],
    "magic circle":["Magic Circle",3,"srd"],
    "magic missile":["Magic Missile",1,"srd"],
    "magic mouth":["Magic Mouth",2,"srd"],
    "magic weapon":["Magic Weapon",2,"srd"],
    "mass cure wounds":["Mass Cure Wounds",5,"srd"],
    "mass healing word":["Mass Healing Word",3,"srd"],
    "meld into stone":["Meld Into Stone",3,"srd"],
    "mending":["Mending",0,"srd"],
    "message":["Message",0,"srd"],
    "mind sliver":["Mind Sliver",0,"tce"],
    "mind spike":["Mind Spike",2,"xge"],
    "minor illusion":["Minor Illusion",0,"srd"],
    "mirror image":["Mirror Image",2,"srd"],
    "mislead":["Mislead",5,"srd"],
    "misty step":["Misty Step",2,"srd"],
    "modify memory":["Modify Memory",5,"srd"],
    "moonbeam":["Moonbeam",2,"srd"],
    "nondetection":["Nondetection",3,"srd"],
    "nystul's magic aura":["Arcanist's Magic Aura",2,"srd"],
    "otiluke's resilient sphere":["Resilient Sphere",4,"srd"],
    "pass without trace":["Pass Without Trace",2,"srd"],
    "passwall":["Passwall",5,"srd"],
    "phantasmal force":["Phantasmal Force",2,"phb-2014"],
    "planar binding":["Planar Binding",5,"srd"],
    "plant growth":["Plant Growth",3,"srd"],
    "poison spray":["Poison Spray",0,"srd"],
    "polymorph":["Polymorph",4,"srd"],
    "prestidigitation":["Prestidigitation",0,"srd"],
    "protection from energy":["Protection From Energy",3,"srd"],
    "protection from evil and good":["Protection from Evil and Good",1,"srd"],
    "purify food and drink":["Purify Food and Drink",1,"srd"],
    "raise dead":["Raise Dead",5,"srd"],
    "rary's telepathic bond":["Telepathic Bond",5,"srd"],
    "ray of enfeeblement":["Ray of Enfeeblement",2,"srd"],
    "ray of frost":["Ray of Frost",0,"srd"],
    "ray of sickness":["Ray of Sickness",1,"phb-2014"],
    "revivify":["Revivify",3,"srd"],
    "rope trick":["Rope Trick",2,"srd"],
    "sacred flame":["Sacred Flame",0,"srd"],
    "sanctuary":["Sanctuary",1,"srd"],
    "scorching ray":["Scorching Ray",2,"srd"],
    "scrying":["Scrying",5,"srd"],
    "searing smite":["Searing Smite",1,"phb-2014"],
    "see invisibility":["See Invisibility",2,"srd"],
    "seeming":["Seeming",5,"srd"],
    "sending":["Sending",3,"srd"],
    "shatter":["Shatter",2,"srd"],
    "shield":["Shield",1,"srd"],
    "shield of faith":["Shield of Faith",1,"srd"],
    "shocking grasp":["Shocking Grasp",0,"srd"],
    "silence":["Silence",2,"srd"],
    "sleep":["Sleep",1,"srd"],
    "sleet storm":["Sleet Storm",3,"srd"],
    "slow":["Slow",3,"srd"],
    "spare the dying":["Spare the Dying",0,"srd"],
    "speak with animals":["Speak with Animals",1,"srd"],
    "speak with dead":["Speak with Dead",3,"srd"],
    "spider climb":["Spider Climb",2,"srd"],
    "spike growth":["Spike Growth",2,"srd"],
    "spirit guardians":["Spirit Guardians",3,"srd"],
    "spiritual weapon":["Spiritual Weapon",2,"srd"],
    "steel wind strike":["Steel Wind Strike",5,"xge"],
    "stinking cloud":["Stinking Cloud",3,"srd"],
    "stone shape":["Stone Shape",4,"srd"],
    "stoneskin":["Stoneskin",4,"srd"],
    "suggestion":["Suggestion",2,"srd"],
    "summon aberration":["Summon Aberration",4,"tce"],
    "summon celestial":["Summon Celestial",5,"tce"],
    "summon construct":["Summon Construct",4,"tce"],
    "summon fey":["Summon Fey",3,"tce"],
    "telekinesis":["Telekinesis",5,"srd"],
    "telepathic bond":["Telepathic Bond",5,"srd"],
    "teleportation circle":["Teleportation Circle",5,"srd"],
    "thaumaturgy":["Thaumaturgy",0,"srd"],
    "thorn whip":["Thorn Whip",0,"phb-2014"],
    "thunderwave":["Thunderwave",1,"srd"],
    "tongues":["Tongues",3,"srd"],
    "tree stride":["Tree Stride",5,"srd"],
    "unseen servant":["Unseen Servant",1,"srd"],
    "vampiric touch":["Vampiric Touch",3,"srd"],
    "vicious mockery":["Vicious Mockery",0,"srd"],
    "vitriolic sphere":["Vitriolic Sphere",4,"xge"],
    "wall of fire":["Wall of Fire",4,"srd"],
    "wall of force":["Wall of Force",5,"srd"],
    "wall of stone":["Wall of Stone",5,"srd"],
    "warding bond":["Warding Bond",2,"srd"],
    "water breathing":["Water Breathing",3,"srd"],
    "water walk":["Water Walk",3,"srd"],
    "web":["Web",2,"srd"],
    "wind wall":["Wind Wall",3,"srd"],
    "zone of truth":["Zone of Truth",2,"srd"]
  }),
  "2024": Object.freeze({
    "prayer of healing":["Prayer of Healing",2,"srd"],
    "acid arrow":["Acid Arrow",2,"srd"],
    "acid splash":["Acid Splash",0,"srd"],
    "aid":["Aid",2,"srd"],
    "alarm":["Alarm",1,"srd"],
    "alter self":["Alter Self",2,"srd"],
    "animal friendship":["Animal Friendship",1,"srd"],
    "animate dead":["Animate Dead",3,"srd"],
    "animate objects":["Animate Objects",5,"srd"],
    "antilife shell":["Antilife Shell",5,"srd"],
    "arcane eye":["Arcane Eye",4,"srd"],
    "arcane lock":["Arcane Lock",2,"srd"],
    "armor of agathys":["Armor of Agathys",1,"phb-2024"],
    "arms of hadar":["Arms of Hadar",1,"phb-2024"],
    "augury":["Augury",2,"srd"],
    "aura of life":["Aura of Life",4,"srd"],
    "aura of purity":["Aura of Purity",4,"phb-2024"],
    "aura of vitality":["Aura of Vitality",3,"phb-2024"],
    "bane":["Bane",1,"srd"],
    "banishing smite":["Banishing Smite",5,"phb-2024"],
    "banishment":["Banishment",4,"srd"],
    "barkskin":["Barkskin",2,"srd"],
    "beacon of hope":["Beacon of Hope",3,"srd"],
    "beast sense":["Beast Sense",2,"phb-2024"],
    "bestow curse":["Bestow Curse",3,"srd"],
    "black tentacles":["Black Tentacles",4,"srd"],
    "bless":["Bless",1,"srd"],
    "blight":["Blight",4,"srd"],
    "blindness/deafness":["Blindness/Deafness",2,"srd"],
    "blink":["Blink",3,"srd"],
    "blur":["Blur",2,"srd"],
    "branding smite":["Shining Smite",2,"srd"],
    "burning hands":["Burning Hands",1,"srd"],
    "call lightning":["Call Lightning",3,"srd"],
    "calm emotions":["Calm Emotions",2,"srd"],
    "charm monster":["Charm Monster",4,"srd"],
    "charm person":["Charm Person",1,"srd"],
    "chill touch":["Chill Touch",0,"srd"],
    "chromatic orb":["Chromatic Orb",1,"srd"],
    "circle of power":["Circle of Power",5,"phb-2024"],
    "clairvoyance":["Clairvoyance",3,"srd"],
    "cloudkill":["Cloudkill",5,"srd"],
    "command":["Command",1,"srd"],
    "commune":["Commune",5,"srd"],
    "commune with nature":["Commune with Nature",5,"srd"],
    "compelled duel":["Compelled Duel",1,"phb-2024"],
    "comprehend languages":["Comprehend Languages",1,"srd"],
    "compulsion":["Compulsion",4,"srd"],
    "cone of cold":["Cone of Cold",5,"srd"],
    "confusion":["Confusion",4,"srd"],
    "conjure animals":["Conjure Animals",3,"srd"],
    "conjure barrage":["Conjure Barrage",3,"phb-2024"],
    "conjure elemental":["Conjure Elemental",5,"srd"],
    "contagion":["Contagion",5,"srd"],
    "control water":["Control Water",4,"srd"],
    "counterspell":["Counterspell",3,"srd"],
    "create food and water":["Create Food and Water",3,"srd"],
    "creation":["Creation",5,"srd"],
    "crusader's mantle":["Crusader's Mantle",3,"phb-2024"],
    "cure wounds":["Cure Wounds",1,"srd"],
    "dancing lights":["Dancing Lights",0,"srd"],
    "darkness":["Darkness",2,"srd"],
    "daylight":["Daylight",3,"srd"],
    "death ward":["Death Ward",4,"srd"],
    "destructive wave":["Destructive Wave",5,"phb-2024"],
    "detect magic":["Detect Magic",1,"srd"],
    "detect poison and disease":["Detect Poison and Disease",1,"srd"],
    "detect thoughts":["Detect Thoughts",2,"srd"],
    "dimension door":["Dimension Door",4,"srd"],
    "disguise self":["Disguise Self",1,"srd"],
    "dispel magic":["Dispel Magic",3,"srd"],
    "dissonant whispers":["Dissonant Whispers",1,"srd"],
    "divination":["Divination",4,"srd"],
    "divine favor":["Divine Favor",1,"srd"],
    "dominate beast":["Dominate Beast",4,"srd"],
    "dominate person":["Dominate Person",5,"srd"],
    "dragon's breath":["Dragon's Breath",2,"srd"],
    "dream":["Dream",5,"srd"],
    "druidcraft":["Druidcraft",0,"srd"],
    "elemental weapon":["Elemental Weapon",3,"phb-2024"],
    "enhance ability":["Enhance Ability",2,"srd"],
    "enlarge/reduce":["Enlarge/Reduce",2,"srd"],
    "ensnaring strike":["Ensnaring Strike",1,"srd"],
    "entangle":["Entangle",1,"srd"],
    "enthrall":["Enthrall",2,"srd"],
    "fabricate":["Fabricate",4,"srd"],
    "faerie fire":["Faerie Fire",1,"srd"],
    "false life":["False Life",1,"srd"],
    "fear":["Fear",3,"srd"],
    "feather fall":["Feather Fall",1,"srd"],
    "fire bolt":["Fire Bolt",0,"srd"],
    "fire shield":["Fire Shield",4,"srd"],
    "fireball":["Fireball",3,"srd"],
    "flame blade":["Flame Blade",2,"srd"],
    "flame strike":["Flame Strike",5,"srd"],
    "flaming sphere":["Flaming Sphere",2,"srd"],
    "fly":["Fly",3,"srd"],
    "fog cloud":["Fog Cloud",1,"srd"],
    "fount of moonlight":["Fount of Moonlight",4,"phb-2024"],
    "freedom of movement":["Freedom of Movement",4,"srd"],
    "gaseous form":["Gaseous Form",3,"srd"],
    "geas":["Geas",5,"srd"],
    "gentle repose":["Gentle Repose",2,"srd"],
    "grasping vine":["Grasping Vine",4,"phb-2024"],
    "greater invisibility":["Greater Invisibility",4,"srd"],
    "greater restoration":["Greater Restoration",5,"srd"],
    "guardian of faith":["Guardian of Faith",4,"srd"],
    "guidance":["Guidance",0,"srd"],
    "guiding bolt":["Guiding Bolt",1,"srd"],
    "gust of wind":["Gust of Wind",2,"srd"],
    "hallucinatory terrain":["Hallucinatory Terrain",4,"srd"],
    "haste":["Haste",3,"srd"],
    "healing word":["Healing Word",1,"srd"],
    "heat metal":["Heat Metal",2,"srd"],
    "hellish rebuke":["Hellish Rebuke",1,"srd"],
    "heroism":["Heroism",1,"srd"],
    "hex":["Hex",1,"srd"],
    "hideous laughter":["Hideous Laughter",1,"srd"],
    "hold monster":["Hold Monster",5,"srd"],
    "hold person":["Hold Person",2,"srd"],
    "hunger of hadar":["Hunger of Hadar",3,"phb-2024"],
    "hunter's mark":["Hunter's Mark",1,"srd"],
    "hypnotic pattern":["Hypnotic Pattern",3,"srd"],
    "ice knife":["Ice Knife",1,"srd"],
    "ice storm":["Ice Storm",4,"srd"],
    "identify":["Identify",1,"srd"],
    "insect plague":["Insect Plague",5,"srd"],
    "invisibility":["Invisibility",2,"srd"],
    "jump":["Jump",1,"srd"],
    "legend lore":["Legend Lore",5,"srd"],
    "leomund's secret chest":["Secret Chest",4,"srd"],
    "leomund's tiny hut":["Tiny Hut",3,"srd"],
    "lesser restoration":["Lesser Restoration",2,"srd"],
    "light":["Light",0,"srd"],
    "lightning bolt":["Lightning Bolt",3,"srd"],
    "locate creature":["Locate Creature",4,"srd"],
    "locate object":["Locate Object",2,"srd"],
    "longstrider":["Longstrider",1,"srd"],
    "mage armor":["Mage Armor",1,"srd"],
    "mage hand":["Mage Hand",0,"srd"],
    "magic circle":["Magic Circle",3,"srd"],
    "magic missile":["Magic Missile",1,"srd"],
    "magic mouth":["Magic Mouth",2,"srd"],
    "magic weapon":["Magic Weapon",2,"srd"],
    "mass cure wounds":["Mass Cure Wounds",5,"srd"],
    "mass healing word":["Mass Healing Word",3,"srd"],
    "meld into stone":["Meld into Stone",3,"srd"],
    "mending":["Mending",0,"srd"],
    "message":["Message",0,"srd"],
    "mind sliver":["Mind Sliver",0,"phb-2024"],
    "mind spike":["Mind Spike",2,"srd"],
    "minor illusion":["Minor Illusion",0,"srd"],
    "mirror image":["Mirror Image",2,"srd"],
    "mislead":["Mislead",5,"srd"],
    "misty step":["Misty Step",2,"srd"],
    "modify memory":["Modify Memory",5,"srd"],
    "moonbeam":["Moonbeam",2,"srd"],
    "nondetection":["Nondetection",3,"srd"],
    "nystul's magic aura":["Arcanist's Magic Aura",2,"srd"],
    "otiluke's resilient sphere":["Resilient Sphere",4,"srd"],
    "pass without trace":["Pass without Trace",2,"srd"],
    "passwall":["Passwall",5,"srd"],
    "phantasmal force":["Phantasmal Force",2,"srd"],
    "planar binding":["Planar Binding",5,"srd"],
    "plant growth":["Plant Growth",3,"srd"],
    "poison spray":["Poison Spray",0,"srd"],
    "polymorph":["Polymorph",4,"srd"],
    "prestidigitation":["Prestidigitation",0,"srd"],
    "protection from energy":["Protection from Energy",3,"srd"],
    "protection from evil and good":["Protection from Evil and Good",1,"srd"],
    "purify food and drink":["Purify Food and Drink",1,"srd"],
    "raise dead":["Raise Dead",5,"srd"],
    "rary's telepathic bond":["Telepathic Bond",5,"srd"],
    "ray of enfeeblement":["Ray of Enfeeblement",2,"srd"],
    "ray of frost":["Ray of Frost",0,"srd"],
    "ray of sickness":["Ray of Sickness",1,"srd"],
    "revivify":["Revivify",3,"srd"],
    "rope trick":["Rope Trick",2,"srd"],
    "sacred flame":["Sacred Flame",0,"srd"],
    "sanctuary":["Sanctuary",1,"srd"],
    "scorching ray":["Scorching Ray",2,"srd"],
    "scrying":["Scrying",5,"srd"],
    "searing smite":["Searing Smite",1,"srd"],
    "see invisibility":["See Invisibility",2,"srd"],
    "seeming":["Seeming",5,"srd"],
    "sending":["Sending",3,"srd"],
    "shatter":["Shatter",2,"srd"],
    "shield":["Shield",1,"srd"],
    "shield of faith":["Shield of Faith",1,"srd"],
    "shining smite":["Shining Smite",2,"srd"],
    "shocking grasp":["Shocking Grasp",0,"srd"],
    "silence":["Silence",2,"srd"],
    "sleep":["Sleep",1,"srd"],
    "sleet storm":["Sleet Storm",3,"srd"],
    "slow":["Slow",3,"srd"],
    "spare the dying":["Spare the Dying",0,"srd"],
    "speak with animals":["Speak with Animals",1,"srd"],
    "speak with dead":["Speak with Dead",3,"srd"],
    "spider climb":["Spider Climb",2,"srd"],
    "spike growth":["Spike Growth",2,"srd"],
    "spirit guardians":["Spirit Guardians",3,"srd"],
    "spiritual weapon":["Spiritual Weapon",2,"srd"],
    "starry wisp":["Starry Wisp",0,"srd"],
    "steel wind strike":["Steel Wind Strike",5,"phb-2024"],
    "stinking cloud":["Stinking Cloud",3,"srd"],
    "stone shape":["Stone Shape",4,"srd"],
    "stoneskin":["Stoneskin",4,"srd"],
    "suggestion":["Suggestion",2,"srd"],
    "summon aberration":["Summon Aberration",4,"phb-2024"],
    "summon celestial":["Summon Celestial",5,"phb-2024"],
    "summon construct":["Summon Construct",4,"phb-2024"],
    "summon dragon":["Summon Dragon",5,"srd"],
    "summon fey":["Summon Fey",3,"phb-2024"],
    "telekinesis":["Telekinesis",5,"srd"],
    "telepathic bond":["Telepathic Bond",5,"srd"],
    "teleportation circle":["Teleportation Circle",5,"srd"],
    "thaumaturgy":["Thaumaturgy",0,"srd"],
    "thorn whip":["Thorn Whip",0,"phb-2024"],
    "thunderwave":["Thunderwave",1,"srd"],
    "tongues":["Tongues",3,"srd"],
    "tree stride":["Tree Stride",5,"srd"],
    "unseen servant":["Unseen Servant",1,"srd"],
    "vampiric touch":["Vampiric Touch",3,"srd"],
    "vicious mockery":["Vicious Mockery",0,"srd"],
    "vitriolic sphere":["Vitriolic Sphere",4,"srd"],
    "wall of fire":["Wall of Fire",4,"srd"],
    "wall of force":["Wall of Force",5,"srd"],
    "wall of stone":["Wall of Stone",5,"srd"],
    "warding bond":["Warding Bond",2,"srd"],
    "water breathing":["Water Breathing",3,"srd"],
    "water walk":["Water Walk",3,"srd"],
    "web":["Web",2,"srd"],
    "wind wall":["Wind Wall",3,"srd"],
    "yolande's regal presence":["Yolande's Regal Presence",5,"phb-2024"],
    "zone of truth":["Zone of Truth",2,"srd"]
  })
});
function fixedTrackContract(ed,name){
  const key=String(name).toLowerCase().replaceAll("’","'");
  const table=FIXED_TRACK_PRINTINGS[ed];
  return table&&Object.hasOwn(table,key)?table[key]:null;
}

// A saved name-only choice may resolve only among records eligible for that feature.
// Never grant an ineligible homonym; ambiguous choices remain non-playable references.
function eligibleGrantChoice(ed,name,level,predicate){
  spLoad();
  const matches=(SP.data[ed]||[]).filter(s=>s.n===name&&!s.pend&&!s.shadow&&!s.srdSpell&&!spellRulesIncomplete(s)&&(!s.ed||s.ed==="both"||s.ed===ed)&&s.l===level&&predicate(s));
  return matches.length===1?matches[0]:null;
}

// Source/level identities of the revised Warcraft class and specialization tracks.
// Verified against the repository's current core and supplemental spell metadata.
// Unlock gate and spell level are separate; no new rules or completeness claims.
const WOW_DYNAMIC_GRANT_PRINTINGS = Object.freeze({
  "arcane eye":["Arcane Eye",4,"srd"],
  "azure strike":["Azure Strike",1,"wow"],
  "banishment":["Banishment",4,"srd"],
  "bestow curse":["Bestow Curse",3,"srd"],
  "blight":["Blight",4,"srd"],
  "blink":["Blink",3,"srd"],
  "blistering scales":["Blistering Scales",3,"wow"],
  "bonestorm":["Bonestorm",5,"wow"],
  "breath of eons":["Breath of Eons",4,"wow"],
  "chains of ice":["Chains of Ice",1,"wow"],
  "chaos nova":["Chaos Nova",4,"wow"],
  "chromatic orb":["Chromatic Orb",1,"srd"],
  "circle of power":["Circle of Power",5,"phb-2024"],
  "collapsing star":["Collapsing Star",4,"wow"],
  "cone of cold":["Cone of Cold",5,"srd"],
  "conjure volley":["Conjure Volley",5,"phb-2024"],
  "consume soul":["Consume Soul",1,"wow"],
  "contagion":["Contagion",5,"srd"],
  "death grip":["Death Grip",1,"wow"],
  "death and decay":["Death and Decay",2,"wow"],
  "demon spikes":["Demon Spikes",3,"wow"],
  "destructive wave":["Destructive Wave",5,"phb-2024"],
  "dragon's breath":["Dragon's Breath",2,"srd"],
  "dream breath":["Dream Breath",2,"wow"],
  "dream flight":["Dream Flight",5,"wow"],
  "ebon might":["Ebon Might",1,"wow"],
  "emberstorm":["Emberstorm",4,"wow"],
  "emerald blossom":["Emerald Blossom",3,"wow"],
  "eruption":["Eruption",2,"wow"],
  "evard's black tentacles":["Black Tentacles",4,"srd"],
  "eye beam":["Eye Beam",2,"wow"],
  "fel rush":["Fel Rush",1,"wow"],
  "fiery brand":["Fiery Brand",2,"wow"],
  "find steed":["Find Steed",2,"srd"],
  "fire shield":["Fire Shield",4,"srd"],
  "fireball":["Fireball",3,"srd"],
  "fly":["Fly",3,"srd"],
  "freedom of movement":["Freedom of Movement",4,"srd"],
  "frostscythe":["Frostscythe",2,"wow"],
  "ice storm":["Ice Storm",4,"srd"],
  "infernal strike":["Infernal Strike",1,"wow"],
  "leeching strike":["Leeching Strike",3,"wow"],
  "living flame":["Living Flame",1,"wow"],
  "metamorphosis":["Metamorphosis",3,"wow"],
  "misty step":["Misty Step",2,"srd"],
  "ray of enfeeblement":["Ray of Enfeeblement",2,"srd"],
  "remorseless winter":["Remorseless Winter",3,"wow"],
  "rune strike":["Rune Strike",1,"wow"],
  "scorching ray":["Scorching Ray",2,"srd"],
  "scourge strike":["Scourge Strike",1,"wow"],
  "shattering star":["Shattering Star",5,"wow"],
  "sigil of chains":["Sigil of Chains",5,"wow"],
  "sigil of flame":["Sigil of Flame",2,"wow"],
  "soul reap":["Soul Reap",3,"wow"],
  "spiritual weapon":["Spiritual Weapon",2,"srd"],
  "steel wind strike":["Steel Wind Strike",5,"phb-2024"],
  "summon dragon":["Summon Dragon",5,"srd"],
  "summon undead":["Summon Undead",3,"phb-2024"],
  "throw glaive":["Throw Glaive",1,"wow"],
  "time dilation":["Time Dilation",4,"wow"],
  "upheaval":["Upheaval",4,"wow"],
  "vampiric blood":["Vampiric Blood",1,"wow"]
});
function dynamicGrantContract(ed,ownerBook,name){
  if(ed!=="2024"||ownerBook!=="wow")return null;
  const key=String(name).toLowerCase().replaceAll("’","'");
  return Object.hasOwn(WOW_DYNAMIC_GRANT_PRINTINGS,key)?WOW_DYNAMIC_GRANT_PRINTINGS[key]:null;
}

// Provider-table metadata audit: owner book, original name, and declared spell level.
// The spell printing may belong to a different source. Unmatched rows remain references.
const OPEN_SUBCLASS_GRANT_PRINTINGS = Object.freeze({
  "2014":Object.freeze({
    "[\"toh\",\"druidcraft\",0]":["Druidcraft",0,"srd"],
    "[\"toh\",\"blur\",2]":["Blur",2,"srd"],
    "[\"toh\",\"bombardment of stings\",2]":["Bombardment of Stings",2,"wz"],
    "[\"toh\",\"fly\",3]":["Fly",3,"srd"],
    "[\"toh\",\"haste\",3]":["Haste",3,"srd"],
    "[\"toh\",\"giant insect\",4]":["Giant Insect",4,"srd"],
    "[\"toh\",\"locate creature\",4]":["Locate Creature",4,"srd"],
    "[\"toh\",\"insect plague\",5]":["Insect Plague",5,"srd"],
    "[\"toh\",\"telepathic bond\",5]":["Telepathic Bond",5,"srd"],
    "[\"toh\",\"true strike\",0]":["True Strike",0,"srd"],
    "[\"toh\",\"entangle\",1]":["Entangle",1,"srd"],
    "[\"toh\",\"goodberry\",1]":["Goodberry",1,"srd"],
    "[\"toh\",\"barkskin\",2]":["Barkskin",2,"srd"],
    "[\"toh\",\"spike growth\",2]":["Spike Growth",2,"srd"],
    "[\"toh\",\"speak with plants\",3]":["Speak with Plants",3,"srd"],
    "[\"toh\",\"vine carpet\",3]":["Vine Carpet",3,"toh"],
    "[\"toh\",\"dreamwine\",4]":["Dreamwine",4,"toh"],
    "[\"toh\",\"hallucinatory terrain\",4]":["Hallucinatory Terrain",4,"srd"],
    "[\"toh\",\"enchanted bloom\",5]":["Enchanted Bloom",5,"toh"],
    "[\"toh\",\"tree stride\",5]":["Tree Stride",5,"srd"],
    "[\"toh\",\"enlarge/reduce\",2]":["Enlarge/Reduce",2,"srd"],
    "[\"toh\",\"spider climb\",2]":["Spider Climb",2,"srd"],
    "[\"toh\",\"iron gut\",3]":["Iron Gut",3,"toh"],
    "[\"toh\",\"meld into stone\",3]":["Meld Into Stone",3,"srd"],
    "[\"toh\",\"blight\",4]":["Blight",4,"srd"],
    "[\"toh\",\"freedom of movement\",4]":["Freedom of Movement",4,"srd"],
    "[\"toh\",\"contagion\",5]":["Contagion",5,"srd"],
    "[\"toh\",\"seeming\",5]":["Seeming",5,"srd"],
    "[\"toh\",\"acid splash\",0]":["Acid Splash",0,"srd"],
    "[\"toh\",\"gust of wind\",2]":["Gust of Wind",2,"srd"],
    "[\"toh\",\"lightning bolt\",3]":["Lightning Bolt",3,"srd"],
    "[\"toh\",\"conjure minor elementals\",4]":["Conjure Minor Elementals",4,"srd"],
    "[\"toh\",\"cloudkill\",5]":["Cloudkill",5,"srd"],
    "[\"toh\",\"conjure elemental\",5]":["Conjure Elemental",5,"srd"],
    "[\"toh\",\"message\",0]":["Message",0,"srd"],
    "[\"toh\",\"branding smite\",2]":["Branding Smite",2,"srd"],
    "[\"toh\",\"animate objects\",5]":["Animate Objects",5,"srd"],
    "[\"toh\",\"false life\",1]":["False Life",1,"srd"],
    "[\"toh\",\"invisibility\",2]":["Invisibility",2,"srd"],
    "[\"toh\",\"speak with dead\",3]":["Speak with Dead",3,"srd"],
    "[\"toh\",\"death ward\",4]":["Death Ward",4,"srd"],
    "[\"toh\",\"dispel evil and good\",5]":["Dispel Evil and Good",5,"srd"],
    "[\"toh\",\"bloodbound\",1]":null,
    "[\"toh\",\"illuminate spoor\",1]":["Illuminate Spoor",1,"deepm"],
    "[\"toh\",\"instant snare\",2]":["Instant Snare",2,"deepm"],
    "[\"toh\",\"mark prey\",2]":["Mark Prey",2,"deepm"],
    "[\"toh\",\"going in circles\",3]":["Going in Circles",3,"deepm"],
    "[\"toh\",\"tracer\",3]":["Tracer",3,"deepm"],
    "[\"toh\",\"heart-seeking arrow\",4]":["Heart-Seeking Arrow",4,"deepm"],
    "[\"toh\",\"hunting stand\",4]":["Hunting Stand",4,"deepm"],
    "[\"toh\",\"harrying hounds\",5]":["Harrying Hounds",5,"deepm"],
    "[\"toh\",\"maim\",5]":["Maim",5,"deepm"],
    "[\"toh\",\"divine favor\",1]":["Divine Favor",1,"srd"],
    "[\"toh\",\"healing word\",1]":["Healing Word",1,"srd"],
    "[\"toh\",\"aid\",2]":["Aid",2,"srd"],
    "[\"toh\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"toh\",\"bardo\",3]":["Bardo",3,"wz"],
    "[\"toh\",\"revivify\",3]":["Revivify",3,"srd"],
    "[\"toh\",\"sacrificial healing\",4]":["Sacrificial Healing",4,"toh"],
    "[\"toh\",\"antilife shell\",5]":["Antilife Shell",5,"srd"],
    "[\"toh\",\"raise dead\",5]":["Raise Dead",5,"srd"],
    "[\"toh\",\"longstrider\",1]":["Longstrider",1,"srd"],
    "[\"toh\",\"shield of faith\",1]":["Shield of Faith",1,"srd"],
    "[\"toh\",\"hold person\",2]":["Hold Person",2,"srd"],
    "[\"toh\",\"beacon of hope\",3]":["Beacon of Hope",3,"srd"],
    "[\"toh\",\"spirit guardians\",3]":["Spirit Guardians",3,"srd"],
    "[\"toh\",\"dimension door\",4]":["Dimension Door",4,"srd"],
    "[\"toh\",\"stoneskin\",4]":["Stoneskin",4,"srd"],
    "[\"toh\",\"greater restoration\",5]":["Greater Restoration",5,"srd"],
    "[\"toh\",\"wall of stone\",5]":["Wall of Stone",5,"srd"],
    "[\"toh\",\"burning hands\",1]":["Burning Hands",1,"srd"],
    "[\"toh\",\"thunderwave\",1]":["Thunderwave",1,"srd"],
    "[\"toh\",\"acid arrow\",2]":["Acid Arrow",2,"srd"],
    "[\"toh\",\"flaming sphere\",2]":["Flaming Sphere",2,"srd"],
    "[\"toh\",\"call lightning\",3]":["Call Lightning",3,"srd"],
    "[\"toh\",\"protection from energy\",3]":["Protection From Energy",3,"srd"],
    "[\"toh\",\"ice storm\",4]":["Ice Storm",4,"srd"],
    "[\"toh\",\"litany of sure hands\",1]":["Litany of Sure Hands",1,"deepm"],
    "[\"toh\",\"mantle of the brave\",2]":["Mantle of the Brave",2,"toh"],
    "[\"toh\",\"spiritual weapon\",2]":["Spiritual Weapon",2,"srd"],
    "[\"toh\",\"invested champion\",3]":["Invested Champion",3,"toh"],
    "[\"toh\",\"banishment\",4]":["Banishment",4,"srd"],
    "[\"toh\",\"inspiring speech\",4]":["Inspiring Speech",4,"deepm"],
    "[\"toh\",\"creation\",5]":["Creation",5,"srd"],
    "[\"toh\",\"hallow\",5]":["Hallow",5,"srd"],
    "[\"toh\",\"sanctuary\",1]":["Sanctuary",1,"srd"],
    "[\"toh\",\"calm emotions\",2]":["Calm Emotions",2,"srd"],
    "[\"toh\",\"flame blade\",2]":["Flame Blade",2,"srd"],
    "[\"toh\",\"tiny hut\",3]":["Tiny Hut",3,"srd"],
    "[\"toh\",\"guardian of faith\",4]":["Guardian of Faith",4,"srd"],
    "[\"toh\",\"wall of fire\",4]":["Wall of Fire",4,"srd"],
    "[\"toh\",\"flame strike\",5]":["Flame Strike",5,"srd"],
    "[\"toh\",\"bane\",1]":["Bane",1,"srd"],
    "[\"toh\",\"protection from evil and good\",1]":["Protection from Evil and Good",1,"srd"],
    "[\"toh\",\"enhance ability\",2]":["Enhance Ability",2,"srd"],
    "[\"toh\",\"lesser restoration\",2]":["Lesser Restoration",2,"srd"],
    "[\"toh\",\"life from death\",3]":["Life from Death",3,"deepm"],
    "[\"toh\",\"remove curse\",3]":["Remove Curse",3,"srd"],
    "[\"toh\",\"hold monster\",5]":["Hold Monster",5,"srd"],
    "[\"toh\",\"adjust position\",1]":["Adjust Position",1,"deepm"],
    "[\"toh\",\"expeditious retreat\",1]":["Expeditious Retreat",1,"srd"],
    "[\"toh\",\"glyph of shifting\",2]":["Glyph of Shifting",2,"deepm"],
    "[\"toh\",\"misty step\",2]":["Misty Step",2,"srd"],
    "[\"toh\",\"dimensional shove\",3]":["Dimensional Shove",3,"deepm"],
    "[\"toh\",\"portal jaunt\",3]":["Portal Jaunt",3,"toh"],
    "[\"toh\",\"reposition\",4]":["Reposition",4,"deepm"],
    "[\"toh\",\"pierce the veil\",5]":["Pierce the Veil",5,"wz"],
    "[\"toh\",\"teleportation circle\",5]":["Teleportation Circle",5,"srd"],
    "[\"toh\",\"charm person\",1]":["Charm Person",1,"srd"],
    "[\"toh\",\"find familiar\",1]":["Find Familiar",1,"srd"],
    "[\"toh\",\"enthrall\",2]":["Enthrall",2,"srd"],
    "[\"toh\",\"protection from poison\",2]":["Protection from Poison",2,"srd"],
    "[\"toh\",\"conjure animals\",3]":["Conjure Animals",3,"srd"],
    "[\"toh\",\"hypnotic pattern\",3]":["Hypnotic Pattern",3,"srd"],
    "[\"toh\",\"polymorph\",4]":["Polymorph",4,"srd"],
    "[\"toh\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"toh\",\"mislead\",5]":["Mislead",5,"srd"],
    "[\"toh\",\"blindness/deafness\",2]":["Blindness/Deafness",2,"srd"],
    "[\"toh\",\"darkness\",2]":["Darkness",2,"srd"],
    "[\"toh\",\"blink\",3]":["Blink",3,"srd"],
    "[\"toh\",\"fear\",3]":["Fear",3,"srd"],
    "[\"toh\",\"black tentacles\",4]":["Black Tentacles",4,"srd"],
    "[\"toh\",\"greater invisibility\",4]":["Greater Invisibility",4,"srd"],
    "[\"toh\",\"cone of cold\",5]":["Cone of Cold",5,"srd"],
    "[\"toh\",\"dream\",5]":["Dream",5,"srd"],
    "[\"toh\",\"suggestion\",2]":["Suggestion",2,"srd"],
    "[\"toh\",\"tongues\",3]":["Tongues",3,"srd"],
    "[\"toh\",\"confusion\",4]":["Confusion",4,"srd"],
    "[\"toh\",\"detect poison and disease\",1]":["Detect Poison and Disease",1,"srd"],
    "[\"toh\",\"speak with animals\",1]":["Speak with Animals",1,"srd"],
    "[\"toh\",\"web\",2]":["Web",2,"srd"],
    "[\"toh\",\"dominate beast\",4]":["Dominate Beast",4,"srd"],
    "[\"toh\",\"protection from the void\",1]":["Protection from the Void",1,"deepm"],
    "[\"toh\",\"dispel magic\",3]":["Dispel Magic",3,"srd"],
    "[\"toh\",\"feather fall\",1]":["Feather Fall",1,"srd"],
    "[\"toh\",\"wind wall\",3]":["Wind Wall",3,"srd"],
    "[\"tdcs\",\"sleep\",1]":["Sleep",1,"srd"],
    "[\"tdcs\",\"ray of sickness\",1]":["Ray of Sickness",1,"phb-2014"],
    "[\"tdcs\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"tdcs\",\"crown of madness\",2]":["Crown of Madness",2,"phb-2014"],
    "[\"tdcs\",\"haste\",3]":["Haste",3,"srd"],
    "[\"tdcs\",\"slow\",3]":["Slow",3,"srd"],
    "[\"tdcs\",\"blight\",4]":["Blight",4,"srd"],
    "[\"tdcs\",\"stoneskin\",4]":["Stoneskin",4,"srd"],
    "[\"tdcs\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"tdcs\",\"hold monster\",5]":["Hold Monster",5,"srd"],
    "[\"open5e\",\"false life\",1]":["False Life",1,"srd"],
    "[\"open5e\",\"ray of sickness\",1]":["Ray of Sickness",1,"phb-2014"],
    "[\"open5e\",\"blindness/deafness\",2]":["Blindness/Deafness",2,"srd"],
    "[\"open5e\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"open5e\",\"animate dead\",3]":["Animate Dead",3,"srd"],
    "[\"open5e\",\"vampiric touch\",3]":["Vampiric Touch",3,"srd"],
    "[\"open5e\",\"blight\",4]":["Blight",4,"srd"],
    "[\"open5e\",\"death ward\",4]":["Death Ward",4,"srd"],
    "[\"open5e\",\"antilife shell\",5]":["Antilife Shell",5,"srd"],
    "[\"open5e\",\"cloudkill\",5]":["Cloudkill",5,"srd"],
    "[\"open5e\",\"charm person\",1]":["Charm Person",1,"srd"],
    "[\"open5e\",\"disguise self\",1]":["Disguise Self",1,"srd"],
    "[\"open5e\",\"mirror image\",2]":["Mirror Image",2,"srd"],
    "[\"open5e\",\"pass without trace\",2]":["Pass Without Trace",2,"srd"],
    "[\"open5e\",\"blink\",3]":["Blink",3,"srd"],
    "[\"open5e\",\"dispel magic\",3]":["Dispel Magic",3,"srd"],
    "[\"open5e\",\"dimension door\",4]":["Dimension Door",4,"srd"],
    "[\"open5e\",\"polymorph\",4]":["Polymorph",4,"srd"],
    "[\"open5e\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"open5e\",\"modify memory\",5]":["Modify Memory",5,"srd"],
    "[\"open5e\",\"hellish rebuke\",1]":["Hellish Rebuke",1,"srd"],
    "[\"open5e\",\"inflict wounds\",1]":["Inflict Wounds",1,"srd"],
    "[\"open5e\",\"crown of madness\",2]":["Crown of Madness",2,"phb-2014"],
    "[\"open5e\",\"darkness\",2]":["Darkness",2,"srd"],
    "[\"open5e\",\"bestow curse\",3]":["Bestow Curse",3,"srd"],
    "[\"open5e\",\"confusion\",4]":["Confusion",4,"srd"],
    "[\"open5e\",\"contagion\",5]":["Contagion",5,"srd"],
    "[\"open5e\",\"fog cloud\",1]":["Fog Cloud",1,"srd"],
    "[\"open5e\",\"thunderwave\",1]":["Thunderwave",1,"srd"],
    "[\"open5e\",\"gust of wind\",2]":["Gust of Wind",2,"srd"],
    "[\"open5e\",\"shatter\",2]":["Shatter",2,"srd"],
    "[\"open5e\",\"call lightning\",3]":["Call Lightning",3,"srd"],
    "[\"open5e\",\"sleet storm\",3]":["Sleet Storm",3,"srd"],
    "[\"open5e\",\"control water\",4]":["Control Water",4,"srd"],
    "[\"open5e\",\"ice storm\",4]":["Ice Storm",4,"srd"],
    "[\"open5e\",\"destructive wave\",5]":["Destructive Wave",5,"phb-2014"],
    "[\"open5e\",\"insect plague\",5]":["Insect Plague",5,"srd"]
  }),
  "2024":Object.freeze({
    "[\"toh\",\"druidcraft\",0]":["Druidcraft",0,"srd"],
    "[\"toh\",\"blur\",2]":["Blur",2,"srd"],
    "[\"toh\",\"bombardment of stings\",2]":["Bombardment of Stings",2,"wz"],
    "[\"toh\",\"fly\",3]":["Fly",3,"srd"],
    "[\"toh\",\"haste\",3]":["Haste",3,"srd"],
    "[\"toh\",\"giant insect\",4]":["Giant Insect",4,"srd"],
    "[\"toh\",\"locate creature\",4]":["Locate Creature",4,"srd"],
    "[\"toh\",\"insect plague\",5]":["Insect Plague",5,"srd"],
    "[\"toh\",\"telepathic bond\",5]":["Telepathic Bond",5,"srd"],
    "[\"toh\",\"true strike\",0]":["True Strike",0,"srd"],
    "[\"toh\",\"entangle\",1]":["Entangle",1,"srd"],
    "[\"toh\",\"goodberry\",1]":["Goodberry",1,"srd"],
    "[\"toh\",\"barkskin\",2]":["Barkskin",2,"srd"],
    "[\"toh\",\"spike growth\",2]":["Spike Growth",2,"srd"],
    "[\"toh\",\"speak with plants\",3]":["Speak with Plants",3,"srd"],
    "[\"toh\",\"vine carpet\",3]":["Vine Carpet",3,"toh"],
    "[\"toh\",\"dreamwine\",4]":["Dreamwine",4,"toh"],
    "[\"toh\",\"hallucinatory terrain\",4]":["Hallucinatory Terrain",4,"srd"],
    "[\"toh\",\"enchanted bloom\",5]":["Enchanted Bloom",5,"toh"],
    "[\"toh\",\"tree stride\",5]":["Tree Stride",5,"srd"],
    "[\"toh\",\"enlarge/reduce\",2]":["Enlarge/Reduce",2,"srd"],
    "[\"toh\",\"spider climb\",2]":["Spider Climb",2,"srd"],
    "[\"toh\",\"iron gut\",3]":["Iron Gut",3,"toh"],
    "[\"toh\",\"meld into stone\",3]":["Meld into Stone",3,"srd"],
    "[\"toh\",\"blight\",4]":["Blight",4,"srd"],
    "[\"toh\",\"freedom of movement\",4]":["Freedom of Movement",4,"srd"],
    "[\"toh\",\"contagion\",5]":["Contagion",5,"srd"],
    "[\"toh\",\"seeming\",5]":["Seeming",5,"srd"],
    "[\"toh\",\"acid splash\",0]":["Acid Splash",0,"srd"],
    "[\"toh\",\"gust of wind\",2]":["Gust of Wind",2,"srd"],
    "[\"toh\",\"lightning bolt\",3]":["Lightning Bolt",3,"srd"],
    "[\"toh\",\"conjure minor elementals\",4]":["Conjure Minor Elementals",4,"srd"],
    "[\"toh\",\"cloudkill\",5]":["Cloudkill",5,"srd"],
    "[\"toh\",\"conjure elemental\",5]":["Conjure Elemental",5,"srd"],
    "[\"toh\",\"message\",0]":["Message",0,"srd"],
    "[\"toh\",\"branding smite\",2]":["Shining Smite",2,"srd"],
    "[\"toh\",\"animate objects\",5]":["Animate Objects",5,"srd"],
    "[\"toh\",\"false life\",1]":["False Life",1,"srd"],
    "[\"toh\",\"invisibility\",2]":["Invisibility",2,"srd"],
    "[\"toh\",\"speak with dead\",3]":["Speak with Dead",3,"srd"],
    "[\"toh\",\"death ward\",4]":["Death Ward",4,"srd"],
    "[\"toh\",\"dispel evil and good\",5]":["Dispel Evil and Good",5,"srd"],
    "[\"toh\",\"bloodbound\",1]":null,
    "[\"toh\",\"illuminate spoor\",1]":["Illuminate Spoor",1,"deepm"],
    "[\"toh\",\"instant snare\",2]":["Instant Snare",2,"deepm"],
    "[\"toh\",\"mark prey\",2]":["Mark Prey",2,"deepm"],
    "[\"toh\",\"going in circles\",3]":["Going in Circles",3,"deepm"],
    "[\"toh\",\"tracer\",3]":["Tracer",3,"deepm"],
    "[\"toh\",\"heart-seeking arrow\",4]":["Heart-Seeking Arrow",4,"deepm"],
    "[\"toh\",\"hunting stand\",4]":["Hunting Stand",4,"deepm"],
    "[\"toh\",\"harrying hounds\",5]":["Harrying Hounds",5,"deepm"],
    "[\"toh\",\"maim\",5]":["Maim",5,"deepm"],
    "[\"toh\",\"divine favor\",1]":["Divine Favor",1,"srd"],
    "[\"toh\",\"healing word\",1]":["Healing Word",1,"srd"],
    "[\"toh\",\"aid\",2]":["Aid",2,"srd"],
    "[\"toh\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"toh\",\"bardo\",3]":["Bardo",3,"wz"],
    "[\"toh\",\"revivify\",3]":["Revivify",3,"srd"],
    "[\"toh\",\"sacrificial healing\",4]":["Sacrificial Healing",4,"toh"],
    "[\"toh\",\"antilife shell\",5]":["Antilife Shell",5,"srd"],
    "[\"toh\",\"raise dead\",5]":["Raise Dead",5,"srd"],
    "[\"toh\",\"longstrider\",1]":["Longstrider",1,"srd"],
    "[\"toh\",\"shield of faith\",1]":["Shield of Faith",1,"srd"],
    "[\"toh\",\"hold person\",2]":["Hold Person",2,"srd"],
    "[\"toh\",\"beacon of hope\",3]":["Beacon of Hope",3,"srd"],
    "[\"toh\",\"spirit guardians\",3]":["Spirit Guardians",3,"srd"],
    "[\"toh\",\"dimension door\",4]":["Dimension Door",4,"srd"],
    "[\"toh\",\"stoneskin\",4]":["Stoneskin",4,"srd"],
    "[\"toh\",\"greater restoration\",5]":["Greater Restoration",5,"srd"],
    "[\"toh\",\"wall of stone\",5]":["Wall of Stone",5,"srd"],
    "[\"toh\",\"burning hands\",1]":["Burning Hands",1,"srd"],
    "[\"toh\",\"thunderwave\",1]":["Thunderwave",1,"srd"],
    "[\"toh\",\"acid arrow\",2]":["Acid Arrow",2,"srd"],
    "[\"toh\",\"flaming sphere\",2]":["Flaming Sphere",2,"srd"],
    "[\"toh\",\"call lightning\",3]":["Call Lightning",3,"srd"],
    "[\"toh\",\"protection from energy\",3]":["Protection from Energy",3,"srd"],
    "[\"toh\",\"ice storm\",4]":["Ice Storm",4,"srd"],
    "[\"toh\",\"litany of sure hands\",1]":["Litany of Sure Hands",1,"deepm"],
    "[\"toh\",\"mantle of the brave\",2]":["Mantle of the Brave",2,"toh"],
    "[\"toh\",\"spiritual weapon\",2]":["Spiritual Weapon",2,"srd"],
    "[\"toh\",\"invested champion\",3]":["Invested Champion",3,"toh"],
    "[\"toh\",\"banishment\",4]":["Banishment",4,"srd"],
    "[\"toh\",\"inspiring speech\",4]":["Inspiring Speech",4,"deepm"],
    "[\"toh\",\"creation\",5]":["Creation",5,"srd"],
    "[\"toh\",\"hallow\",5]":["Hallow",5,"srd"],
    "[\"toh\",\"sanctuary\",1]":["Sanctuary",1,"srd"],
    "[\"toh\",\"calm emotions\",2]":["Calm Emotions",2,"srd"],
    "[\"toh\",\"flame blade\",2]":["Flame Blade",2,"srd"],
    "[\"toh\",\"tiny hut\",3]":["Tiny Hut",3,"srd"],
    "[\"toh\",\"guardian of faith\",4]":["Guardian of Faith",4,"srd"],
    "[\"toh\",\"wall of fire\",4]":["Wall of Fire",4,"srd"],
    "[\"toh\",\"flame strike\",5]":["Flame Strike",5,"srd"],
    "[\"toh\",\"bane\",1]":["Bane",1,"srd"],
    "[\"toh\",\"protection from evil and good\",1]":["Protection from Evil and Good",1,"srd"],
    "[\"toh\",\"enhance ability\",2]":["Enhance Ability",2,"srd"],
    "[\"toh\",\"lesser restoration\",2]":["Lesser Restoration",2,"srd"],
    "[\"toh\",\"life from death\",3]":["Life from Death",3,"deepm"],
    "[\"toh\",\"remove curse\",3]":["Remove Curse",3,"srd"],
    "[\"toh\",\"hold monster\",5]":["Hold Monster",5,"srd"],
    "[\"toh\",\"adjust position\",1]":["Adjust Position",1,"deepm"],
    "[\"toh\",\"expeditious retreat\",1]":["Expeditious Retreat",1,"srd"],
    "[\"toh\",\"glyph of shifting\",2]":["Glyph of Shifting",2,"deepm"],
    "[\"toh\",\"misty step\",2]":["Misty Step",2,"srd"],
    "[\"toh\",\"dimensional shove\",3]":["Dimensional Shove",3,"deepm"],
    "[\"toh\",\"portal jaunt\",3]":["Portal Jaunt",3,"toh"],
    "[\"toh\",\"reposition\",4]":["Reposition",4,"deepm"],
    "[\"toh\",\"pierce the veil\",5]":["Pierce the Veil",5,"wz"],
    "[\"toh\",\"teleportation circle\",5]":["Teleportation Circle",5,"srd"],
    "[\"toh\",\"charm person\",1]":["Charm Person",1,"srd"],
    "[\"toh\",\"find familiar\",1]":["Find Familiar",1,"srd"],
    "[\"toh\",\"enthrall\",2]":["Enthrall",2,"srd"],
    "[\"toh\",\"protection from poison\",2]":["Protection from Poison",2,"srd"],
    "[\"toh\",\"conjure animals\",3]":["Conjure Animals",3,"srd"],
    "[\"toh\",\"hypnotic pattern\",3]":["Hypnotic Pattern",3,"srd"],
    "[\"toh\",\"polymorph\",4]":["Polymorph",4,"srd"],
    "[\"toh\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"toh\",\"mislead\",5]":["Mislead",5,"srd"],
    "[\"toh\",\"blindness/deafness\",2]":["Blindness/Deafness",2,"srd"],
    "[\"toh\",\"darkness\",2]":["Darkness",2,"srd"],
    "[\"toh\",\"blink\",3]":["Blink",3,"srd"],
    "[\"toh\",\"fear\",3]":["Fear",3,"srd"],
    "[\"toh\",\"black tentacles\",4]":["Black Tentacles",4,"srd"],
    "[\"toh\",\"greater invisibility\",4]":["Greater Invisibility",4,"srd"],
    "[\"toh\",\"cone of cold\",5]":["Cone of Cold",5,"srd"],
    "[\"toh\",\"dream\",5]":["Dream",5,"srd"],
    "[\"toh\",\"suggestion\",2]":["Suggestion",2,"srd"],
    "[\"toh\",\"tongues\",3]":["Tongues",3,"srd"],
    "[\"toh\",\"confusion\",4]":["Confusion",4,"srd"],
    "[\"toh\",\"detect poison and disease\",1]":["Detect Poison and Disease",1,"srd"],
    "[\"toh\",\"speak with animals\",1]":["Speak with Animals",1,"srd"],
    "[\"toh\",\"web\",2]":["Web",2,"srd"],
    "[\"toh\",\"dominate beast\",4]":["Dominate Beast",4,"srd"],
    "[\"toh\",\"protection from the void\",1]":["Protection from the Void",1,"deepm"],
    "[\"toh\",\"dispel magic\",3]":["Dispel Magic",3,"srd"],
    "[\"toh\",\"feather fall\",1]":["Feather Fall",1,"srd"],
    "[\"toh\",\"wind wall\",3]":["Wind Wall",3,"srd"],
    "[\"tdcs\",\"sleep\",1]":["Sleep",1,"srd"],
    "[\"tdcs\",\"ray of sickness\",1]":["Ray of Sickness",1,"srd"],
    "[\"tdcs\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"tdcs\",\"crown of madness\",2]":["Crown of Madness",2,"phb-2024"],
    "[\"tdcs\",\"haste\",3]":["Haste",3,"srd"],
    "[\"tdcs\",\"slow\",3]":["Slow",3,"srd"],
    "[\"tdcs\",\"blight\",4]":["Blight",4,"srd"],
    "[\"tdcs\",\"stoneskin\",4]":["Stoneskin",4,"srd"],
    "[\"tdcs\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"tdcs\",\"hold monster\",5]":["Hold Monster",5,"srd"],
    "[\"open5e\",\"false life\",1]":["False Life",1,"srd"],
    "[\"open5e\",\"ray of sickness\",1]":["Ray of Sickness",1,"srd"],
    "[\"open5e\",\"blindness/deafness\",2]":["Blindness/Deafness",2,"srd"],
    "[\"open5e\",\"ray of enfeeblement\",2]":["Ray of Enfeeblement",2,"srd"],
    "[\"open5e\",\"animate dead\",3]":["Animate Dead",3,"srd"],
    "[\"open5e\",\"vampiric touch\",3]":["Vampiric Touch",3,"srd"],
    "[\"open5e\",\"blight\",4]":["Blight",4,"srd"],
    "[\"open5e\",\"death ward\",4]":["Death Ward",4,"srd"],
    "[\"open5e\",\"antilife shell\",5]":["Antilife Shell",5,"srd"],
    "[\"open5e\",\"cloudkill\",5]":["Cloudkill",5,"srd"],
    "[\"open5e\",\"charm person\",1]":["Charm Person",1,"srd"],
    "[\"open5e\",\"disguise self\",1]":["Disguise Self",1,"srd"],
    "[\"open5e\",\"mirror image\",2]":["Mirror Image",2,"srd"],
    "[\"open5e\",\"pass without trace\",2]":["Pass without Trace",2,"srd"],
    "[\"open5e\",\"blink\",3]":["Blink",3,"srd"],
    "[\"open5e\",\"dispel magic\",3]":["Dispel Magic",3,"srd"],
    "[\"open5e\",\"dimension door\",4]":["Dimension Door",4,"srd"],
    "[\"open5e\",\"polymorph\",4]":["Polymorph",4,"srd"],
    "[\"open5e\",\"dominate person\",5]":["Dominate Person",5,"srd"],
    "[\"open5e\",\"modify memory\",5]":["Modify Memory",5,"srd"],
    "[\"open5e\",\"hellish rebuke\",1]":["Hellish Rebuke",1,"srd"],
    "[\"open5e\",\"inflict wounds\",1]":["Inflict Wounds",1,"srd"],
    "[\"open5e\",\"crown of madness\",2]":["Crown of Madness",2,"phb-2024"],
    "[\"open5e\",\"darkness\",2]":["Darkness",2,"srd"],
    "[\"open5e\",\"bestow curse\",3]":["Bestow Curse",3,"srd"],
    "[\"open5e\",\"confusion\",4]":["Confusion",4,"srd"],
    "[\"open5e\",\"contagion\",5]":["Contagion",5,"srd"],
    "[\"open5e\",\"fog cloud\",1]":["Fog Cloud",1,"srd"],
    "[\"open5e\",\"thunderwave\",1]":["Thunderwave",1,"srd"],
    "[\"open5e\",\"gust of wind\",2]":["Gust of Wind",2,"srd"],
    "[\"open5e\",\"shatter\",2]":["Shatter",2,"srd"],
    "[\"open5e\",\"call lightning\",3]":["Call Lightning",3,"srd"],
    "[\"open5e\",\"sleet storm\",3]":["Sleet Storm",3,"srd"],
    "[\"open5e\",\"control water\",4]":["Control Water",4,"srd"],
    "[\"open5e\",\"ice storm\",4]":["Ice Storm",4,"srd"],
    "[\"open5e\",\"destructive wave\",5]":["Destructive Wave",5,"phb-2024"],
    "[\"open5e\",\"insect plague\",5]":["Insect Plague",5,"srd"]
  })
});
function openSubclassGrantContract(ed,book,name,level){
  const contracts=OPEN_SUBCLASS_GRANT_PRINTINGS[ed];
  const key=JSON.stringify([book,String(name).toLowerCase().replaceAll("’","'"),level]);
  return contracts&&Object.hasOwn(contracts,key)?contracts[key]:null;
}
function syncGrantedSpells(c) {
  syncWarlockLessonFeats(c);
  const ed = edOf(c), grants = new Map();
  if(c.highElfCantripSwap&&!isRevisedHighElf(c))delete c.highElfCantripSwap;
  if(!revisedEberronSpecies(c,"khoravar"))delete c.efotaFeyGiftSwap;
  const add = (track, level, source, details = () => ({}), referenceLevel, lookup = spellOf, referenceBook, allowHomebrew = false) => {
    for (const [minimum, names] of Object.entries(track || {})) {
      if (!Array.isArray(names) || +minimum > level) continue;
      for (const name of names) {
        const constrained = Number.isInteger(referenceLevel);
        const candidate = constrained ? constrainedGrantSpell(ed,name,referenceLevel,referenceBook,allowHomebrew) : lookup(ed,name);
        const catalogSpell = constrained && lookup !== spellOf && candidate && lookup(ed,name) !== candidate ? null : candidate;
        const spell = catalogSpell || (constrained ? {n:name,l:referenceLevel} : SPELL_GRANT_REFERENCES[name.toLowerCase()]);
        if (!spell) continue;
        recordSpellGrant(grants, ed, spell, catalogSpell, source, details(spell));
      }
    }
  };

  const addChoice = (names, spellLevel, source, details=()=>({}), predicate=()=>true) => {
    for(const name of names||[]){
      if(!name)continue;
      const row=eligibleGrantChoice(ed,name,spellLevel,predicate);
      const spell=row||{n:name,l:spellLevel};
      recordSpellGrant(grants,ed,spell,row,source,details(spell));
    }
  };
  const addInitiate = (cantrips, spells, list, source, details) => {
    const eligible=sp=>(sp.c||[]).includes(list);
    addChoice(cantrips,0,source,details,eligible);
    addChoice(spells,1,source,details,eligible);
  };

  // Copy selections are still stored by name; resolve only a unique eligible
  // ritual. If eligible printings disagree on level, retain the saved choice
  // without creating an incorrectly leveled grant.
  const addLegacyRitualBook = (kind,source,details) => {
    const list=kind==="ancient"?null:choiceOf(c,"Feat spell list: Ritual Caster")[0];
    const maximum=Math.ceil((kind==="ancient"?clsLv(c,"Warlock"):totalLv(c))/2);
    const eligible=sp=>!sp.hb&&!!sp.ri&&(sp.c||[]).length>0&&(!list||sp.c.includes(list));
    addChoice(ritualBookSelections(c,kind),1,source,details,eligible);
    for(const name of ritualBookSelections(c,kind,true)){
      const matches=(SP.data[ed]||[]).filter(sp=>sp.n===name&&!sp.pend&&!sp.shadow&&!sp.srdSpell&&!spellRulesIncomplete(sp)&&(!sp.ed||sp.ed==="both"||sp.ed===ed)&&sp.l>=1&&sp.l<=maximum&&eligible(sp));
      const levels=[...new Set(matches.map(sp=>sp.l))];
      if(levels.length===1)addChoice([name],levels[0],source,details,eligible);
    }
  };

  const addDynamicTrack = (track,level,source,details) => {
    for(const [gate,names] of Object.entries(track||{})){
      if(!Array.isArray(names)||+gate>level)continue;
      for(const name of names){
        const contract=dynamicGrantContract(ed,source.book,name);
        if(contract){
          const [canonical,spellLevel,book]=contract;
          add({[gate]:[canonical]},level,source,details,spellLevel,spellOf,book);
        }else if(ed!=="2024"||source.book!=="wow"){
          // Other published and homebrew definitions are not yet migrated.
          add({[gate]:[name]},level,source,details);
        }
        // Unindexed Warcraft grants require a new explicit contract, not a
        // name-only substitution from unrelated sources.
      }
    }
  };

  const addFixedCore = (track, level, source, details) => {
    for(const [gate,names] of Object.entries(track||{})){
      for(const name of names){
        if(!Object.hasOwn(FIXED_CORE_GRANT_LEVELS,name))continue;
        add({[gate]:[name]},level,source,details,FIXED_CORE_GRANT_LEVELS[name],spellOf,"srd");
      }
    }
  };

  const addBoundTrack = (track, level, source, details) => {
    for(const [gate,names] of Object.entries(track||{})){
      if(!Array.isArray(names)||+gate>level)continue;
      for(const name of names){
        const contract=fixedTrackContract(ed,name);
        if(contract){
          const [canonical,spellLevel,book]=contract;
          add({[gate]:[canonical]},level,source,details,spellLevel,spellOf,book);
        }else add({[gate]:[name]},level,source,details);
      }
    }
  };

  for (const { cls, lv, subclass } of [{ cls: c.cls, lv: c.level, subclass: c.subclass }, ...(c.multi || [])]) {
    const classSource = { kind: "class", name: cls, cls };
    if (ed === "2024" && Object.hasOwn(CLASS_SPELL_GRANTS, cls)) {
      for (const [level, feature, spell, free] of CLASS_SPELL_GRANTS[cls]) {
        addFixedCore({ [level]: [spell] }, lv, { ...classSource, feature }, () => free ? { free } : {});
      }
    }
    if(ed==="2024"&&["Cleric","Druid"].includes(baseClassOf(cls))){
      const feature=baseClassOf(cls)==="Cleric"?"Divine Order":"Primal Order",key=feature+" Cantrip",choice=CHOICES[key];
      if(choice.n(c)>0){
        const selected=choiceOf(c,key).filter(name=>choice.opts(c).some(([id])=>id===name)).slice(0,1);
        addChoice(selected,0,{...classSource,feature},()=>({known:true}),sp=>(sp.c||[]).includes(baseClassOf(cls)));
      }
    }
    if(ed==="2014"&&baseClassOf(cls)==="Cleric"&&characterSubclassLevel(c,"Cleric","Nature Domain")>=1){
      const key="Acolyte of Nature Cantrip",selected=choiceOf(c,key).filter(name=>CHOICES[key].opts(c).some(([id])=>id===name)).slice(0,1);
      addChoice(selected,0,{kind:"subclass",name:"Nature Domain",cls:"Cleric",feature:"Acolyte of Nature"},()=>({}),sp=>(sp.c||[]).includes("Druid"));
    }
    /* 2024 Blessed Warrior and Druidic Warrior: two cantrips that count as this class's spells */
    if(ed==="2024"&&styleAltChosen(c,baseClassOf(cls))){
      const [style,list]=STYLE_ALTS_2024[baseClassOf(cls)],key=style+" Cantrips";
      const selected=choiceOf(c,key).filter(name=>CHOICES[key].opts(c).some(([id])=>id===name)).slice(0,2);
      addChoice(selected,0,{...classSource,feature:style},()=>({known:true}),sp=>(sp.c||[]).includes(list));
    }
    if(cls==="Warlock"){
      if(warlockPact(c,"chain")){
        addFixedCore({1:["Find Familiar"]},lv,{...classSource,feature:"Pact of the Chain"},()=>ed==="2024"?{free:"pactChainFamiliar",uses:"atWill",innate:true}:{innate:true,ritualOnly:true,known:true});
      }
      if(warlockPact(c,"tome")){
        const cantrips=pactTomeSelections(c,0),rituals=ed==="2024"?pactTomeSelections(c,1):[];
        addChoice(cantrips,0,{...classSource,feature:"Pact of the Tome"},()=>({known:ed==="2014"}),sp=>!sp.hb&&(sp.c||[]).length>0);
        addChoice(rituals,1,{...classSource,feature:"Pact of the Tome"},()=>({known:ed==="2014"}),sp=>!sp.hb&&sp.ri&&(sp.c||[]).length>0);
      }
      if(ancientSecretsActive(c)){
        addLegacyRitualBook("ancient",{...classSource,feature:"Book of Ancient Secrets"},()=>({innate:true,ritualOnly:true,known:true,ab:"cha",ritualBook:true}));
      }
      // At-will spells without self-target or special-use caveats. Others remain manual.
      const atWill={mask:"Disguise Self",misty:"Silent Image",grave:"Speak with Dead",visions:"Arcane Eye",sight:"Detect Magic",beast:"Speak with Animals",myriad:"Alter Self",armor:"Mage Armor",vigor:"False Life",ascend:"Levitate",leap:"Jump",...(ed==="2014"?{shroudshadow:"Invisibility"}:{}),...(ed==="2024"?{shadows:"Invisibility"}:{})};
      if(hasChoice(c,"Eldritch Invocations","depths")){
        addFixedCore({1:["Water Breathing"]},lv,{...classSource,feature:"Gift of the Depths"},()=>({free:"invocation:depths",uses:1}));
      }
      for(const [id,name] of Object.entries(atWill))if(hasChoice(c,"Eldritch Invocations",id)){
        addFixedCore({1:[name]},lv,{...classSource,feature:INVOCATIONS.find(v=>v[0]===id)[1]},()=>({free:"invocation:"+id,uses:"atWill",innate:true}));
      }
    }
    if(cls==="Warlock")for(const level of [6,7,8,9]){
      const key="Mystic Arcanum "+level,choice=CHOICES[key];
      if(lv>=2*level-1&&choice.n(c)){
        const selected=choiceOf(c,key).filter(n=>choice.opts(c).some(([id])=>id===n)).slice(0,1);
        add({[2*level-1]:selected},lv,{...classSource,feature:"Mystic Arcanum"},()=>({free:"arcanum"+level,uses:1,recharge:"long",known:true,innate:true}),level,spellOf,undefined,true);
      }
    }
    if (baseClassOf(cls) === "Wizard") {
      for (const { choice, feature, level, uses, recharge } of WIZARD_SPELL_CHOICES) {
        if (lv < level || !choiceOf(c, choice).length || (feature === "Spell Mastery" && ed !== "2024"&&!wizardBookActive(c))) continue;
        const candidates = CHOICES[choice].opts(c);
        const tracked=wizardBookActive(c);
        const names = choiceOf(c, choice).filter(name => candidates.some(([id]) => id === name))
          .filter(name=>feature!=="Spell Mastery"||ed!=="2014"||(c.prepared||[]).some(p=>!p.src&&preparedMatchesSpell(p,wizardBookFeatureSpell(c,name),ed)))
          .slice(0, CHOICES[choice].n(c));
        const spellLevel=feature==="Signature Spells"?3:choice.includes("1st level")?1:2;
        const source={...classSource,feature};
        const details=spell=>({free:"wizardSpell:"+encodeURIComponent(feature+"|"+spell.n),uses,recharge});
        if(tracked){
          for(const name of names){
            const spell=wizardBookFeatureSpell(c,name);
            if(spell)recordSpellGrant(grants,ed,spell,spell,source,details(spell));
          }
        }else add({[level]:names},lv,source,details,spellLevel,spellOf,undefined,true);
      }
    }
    const data = classData(ed, cls)?.hbx;
    addDynamicTrack(data?.alwaysPrepared, lv, { ...classSource, book: data?.src });
    if (!subclass || lv < subclassLevel(ed, cls)) continue;
    const entry = subclassEntry(ed,cls,subclass,true,characterSubclassPrinting(c,cls));
    const source = { kind: "subclass", name: subclass, cls, book: entry?.src };
    const artificer = ed === "2024" ? REVISED_ARTIFICER_SPELL_GRANTS : ARTIFICER_SPELL_GRANTS;
    const legacy=ed==="2014"||entry?.compatibility===true,key=cls+"|"+subclass;
    const track=SUBCLASS_SPELL_GRANTS[legacy?"2014":ed]?.[key];
    if(cls==="Barbarian"&&((legacy&&subclass==="Path of the Totem Warrior")||(!legacy&&subclass==="Path of the Wild Heart"))){
      const details=()=>({innate:true,ritualOnly:true,ab:"wis",...(legacy?{legacyRitualAbilityUnspecified:true}:{})});
      addBoundTrack({3:["Beast Sense","Speak with Animals"]},lv,{...source,feature:legacy?"Spirit Seeker":"Animal Speaker"},details);
      addBoundTrack({10:["Commune with Nature"]},lv,{...source,feature:legacy?"Spirit Walker":"Nature Speaker"},details);
    }
    const normalize=t=>Object.fromEntries(Object.entries(t||{}).map(([l,names])=>[Math.max(+l,subclassLevel(ed,cls)),names.map(n=>fixedTrackContract(ed,n)?n:subclassSpellName(ed,n))]).reduce((rows,[l,names])=>{const x=rows.find(y=>y[0]===l);if(x)x[1].push(...names);else rows.push([l,names]);return rows;},[]));
    addBoundTrack(normalize(track),lv,source);
    if(legacy){
      addBoundTrack(normalize(LEGACY_EXTRA_KNOWN[key]),lv,{...source,known:true});
      addBoundTrack(normalize(LEGACY_ADDITIONAL_PREPARED[key]),lv,source);
    }
    if (cls === "Artificer" && Object.hasOwn(artificer, subclass)) addBoundTrack(artificer[subclass], lv, source);
    const openTracks=entry?.openSpellTracks||[];
    const verified=new Set(openTracks.filter(track=>track.mode!=="expanded").flatMap(track=>
      track.spells.map(spell=>subclassSpellName(ed,spell.name).toLowerCase())));
    const otherGrants=track=>verified.size?Object.fromEntries(Object.entries(track||{}).map(([level,names])=>
      [level,names.filter(name=>!verified.has(subclassSpellName(ed,name).toLowerCase()))])):track;
    add(otherGrants(entry?.alwaysPrepared), lv, source);
    add(otherGrants(entry?.bonusSpells), lv, { ...source, known: true });
    for(const track of openTracks){
      if(track.mode==="expanded")continue;
      for(const spell of track.spells){
        const gate=Math.max(spell.gate,subclassLevel(ed,cls));
        const grantSource={...source,feature:track.feature};
        const details=()=>({...(track.mode==="known"?{known:true}:{}),...(spell.restriction?{restriction:spell.restriction}:{})});
        if(["toh","tdcs","open5e","open5e-2024"].includes(entry?.src)){
          if(lv<gate)continue;
          const contract=openSubclassGrantContract(ed,entry.src,spell.name,spell.level);
          if(contract){const [name,level,book]=contract;add({[gate]:[name]},lv,grantSource,details,level,spellOf,book);}
          else recordSpellGrant(grants,ed,{n:spell.name,l:spell.level},null,grantSource,details());
        }else add({[gate]:[subclassSpellName(ed,spell.name)]},lv,grantSource,details,spell.level);
      }
    }
    const third=subCaster(cls,subclass,ed,characterSubclassPrinting(c,cls),c.race);
    if(third?.fixedCantrip)add({3:[third.fixedCantrip]},lv,{...source,feature:"Spellcasting",known:true});
    if(third?.id){
      add({3:openThirdKnownSpells(c,subclass)},lv,{...source,feature:`Spellcasting (${subclass})`,known:true});
    }
    if (cls === "Cleric" && subclass === "Arcana Domain" && choiceOf(c, "Arcane Initiate").length) {
      const candidates = CHOICES["Arcane Initiate"].opts(c);
      const choices = choiceOf(c, "Arcane Initiate").filter(name => candidates.some(([id]) => id === name)).slice(0, 2);
      add({ [subclassLevel(ed, cls)]: choices }, lv, { ...source, feature: "Arcane Initiate", known: true });
    }
    if (cls === "Cleric" && subclass === "Arcana Domain" && legacy && lv>=17) {
      for(const level of [6,7,8,9]){
        const key="Arcane Mastery "+level,rule=CHOICES[key],selected=choiceOf(c,key)[0];
        if(rule.n(c)&&rule.opts(c).some(([id])=>id===selected))add({17:[selected]},lv,{...source,feature:"Arcane Mastery"},undefined,level,spellOf,undefined,true);
      }
    }
    if(cls==="Fighter"&&subclass==="Arcane Archer"){
      const rule=CHOICES["Arcane Archer Lore"],selected=choiceOf(c,"Arcane Archer Lore")[0];
      if(rule.n(c)&&rule.opts(c).some(([id])=>id===selected))add({3:[selected]},lv,{...source,feature:"Arcane Archer Lore",known:true,innate:true,...(revisedArcaneArcher(c)?{ab:"int"}:{})});
    }
    if (cls === "Sorcerer" && subclass === "Divine Soul") {
      const affinity = CHOICES["Divine Magic"].opts(c).find(([id]) => id === choiceOf(c, "Divine Magic")[0]);
      if (affinity) add({ [subclassLevel(ed, cls)]: [affinity[2]] }, lv, { ...source, feature: "Divine Magic", known: true });
    }
    if (entry?.spellTracks) {
      const spellsSource=entry.spellTrackChoice==="Evoker specialization"?{...source,feature:"Evoker Spells"}:source;
      addDynamicTrack(entry.spellTracks.All, lv, spellsSource);
      const choice = choiceOf(c, entry.spellTrackChoice)[0];
      if (choice && choice !== "All" && Object.hasOwn(entry.spellTracks, choice)) addDynamicTrack(entry.spellTracks[choice], lv, {...spellsSource, feature: choice});
    }
    if(entry?.src==="wow"&&demonHunterOwner(c)?.cls===cls){
      addBoundTrack({3:["Feather Fall","Jump"]},lv,{...source,feature:"Double Jump",ab:"wis",innate:true,known:true});
      addBoundTrack({11:["Counterspell"]},lv,{...source,feature:"Disrupt",ab:"wis",innate:true,known:true});
    }
    if(entry?.src==="wow"&&spiritualGuardianOwner(c)?.cls===cls){
      addBoundTrack({10:["Augury","Clairvoyance"]},lv,{...source,feature:"Consult the Spirits",ab:"wis",innate:true,known:true},
        ()=>({free:"consultSpirits",uses:1,recharge:"short",sharedResource:"Consult the Spirits"}));
    }
    if(cls==="Ranger"&&subclass==="Fey Wanderer"){
      if(lv>=11)addBoundTrack({11:["Summon Fey"]},lv,{...source,feature:"Fey Reinforcements",known:legacy},()=>({free:subAblKey("Fey Reinforcements"),uses:1}));
      if(lv>=15)addBoundTrack({15:["Misty Step"]},lv,{...source,feature:"Misty Wanderer",known:legacy},()=>({free:subAblKey("Misty Wanderer"),uses:"wisdom"}));
    }
    if(ed==="2024"&&!legacy&&cls==="Warlock"&&subclass==="Archfey Patron"){
      addBoundTrack({3:["Misty Step"]},lv,{...source,feature:"Steps of the Fey"},()=>({free:subAblKey("Steps of the Fey"),uses:"charisma"}));
    }
    if (cls === "Druid" && starDruidLevel(c)) {
      const unlock=subclassLevel(ed,cls);
      addBoundTrack({[unlock]:["Guidance","Guiding Bolt"]},lv,{...source,feature:"Star Map",ab:"wis"},
        spell=>spell.l?{free:"starMapGuidingBolt",uses:ed==="2014"?"proficiency":"wisdom"}:{known:ed==="2014"});
    }
    if (cls === "Wizard" && ["School of Illusion", "Illusionist"].includes(subclass)) {
      addBoundTrack({ [subclassLevel(ed, cls)]: ["Minor Illusion"] }, lv, { ...source, feature: "Improved Illusions" });
    }
    if(cls==="Fighter"&&subclass==="Psi Warrior"&&lv>=18)addBoundTrack({18:["Telekinesis"]},lv,{...source,feature:"Telekinetic Master",ab:"int",innate:true},()=>({free:"psiMaster",uses:1}));
    if(cls==="Ranger"&&subclass==="Drakewarden")addBoundTrack({3:["Thaumaturgy"]},lv,{...source,feature:"Draconic Gift",ab:"wis",innate:true,known:true});
    if(cls==="Barbarian"&&subclass==="Path of the Giant"){
      const selected=choiceOf(c,"Giant Power")[0];
      if(["Thaumaturgy","Druidcraft"].includes(selected))add({3:[selected]},lv,{...source,feature:"Giant Power",ab:"wis",innate:true,known:true});
    }
    if(ed==="2024"&&!legacy&&cls==="Bard"&&subclass==="College of Glamour"){
      addBoundTrack({3:["Charm Person","Mirror Image"]},lv,{...source,feature:"Beguiling Magic"});
      addBoundTrack({6:["Command"]},lv,{...source,feature:"Mantle of Majesty"});
    }
    if(ed==="2024"&&!legacy&&cls==="Wizard"&&subclass==="Abjurer"&&lv>=10){
      addBoundTrack({10:["Counterspell","Dispel Magic"]},lv,{...source,feature:"Spell Breaker"});
    }
    if(ed==="2024"&&cls==="Bard"&&subclass==="College of Lore"&&lv>=6){
      const eligible=new Set(CHOICES["Magical Discoveries"].opts(c).map(x=>x[0]));
      const chosen=[...new Set(choiceOf(c,"Magical Discoveries"))].filter(n=>eligible.has(n)).slice(0,2);
      add({6:chosen},lv,{...source,feature:"Magical Discoveries"});
    }
    if(ed==="2024"&&cls==="Bard"&&subclass==="College of the Moon"&&lv>=3){
      const eligible=new Set(CHOICES["Primal Lore cantrip"].opts(c).map(x=>x[0]));
      const chosen=[...new Set(choiceOf(c,"Primal Lore cantrip"))].filter(n=>eligible.has(n)).slice(0,1);
      add({3:chosen},lv,{...source,feature:"Primal Lore"});
    }
    if(ed==="2014"&&cls==="Bard"&&subclass==="College of Lore"&&lv>=6){
      const eligible=new Set(CHOICES["Additional Magical Secrets"].opts(c).map(x=>x[0]));
      const chosen=[...new Set(choiceOf(c,"Additional Magical Secrets"))].filter(n=>eligible.has(n)).slice(0,2);
      add({6:chosen},lv,{...source,feature:"Additional Magical Secrets"});
    }
    if(lv>=18&&draconicSorceryOwner(c)?.cls===cls){
      addBoundTrack({18:["Summon Dragon"]},lv,{...source,feature:"Dragon Companion"},()=>({free:"dragonCompanion",uses:1}));
    }
    if (cls === "Druid" && subclass === "Circle of the Land") {
      const tracks = ed === "2024" ? LAND_SPELL_GRANTS : LEGACY_LAND_SPELL_GRANTS;
      const land = choiceOf(c, ed === "2024" ? "Circle of the Land Spells" : "Circle Spells")[0];
      if(land&&Object.hasOwn(tracks,land)){
        addBoundTrack(tracks[land],lv,{...source,feature:land});
        if(ed==="2024"&&lv>=6)addBoundTrack(tracks[land],lv,{...source,feature:"Natural Recovery"},spell=>spell.l>0?{free:"landFreeCast",uses:1,sharedResource:"Natural Recovery · free circle spell"}:{});
      }
    }
  }

  const race = PC_RACES[ed]?.[c.race], lineage = race?.subs?.[c.sub];
  const species = { kind: "species", name: race?.catalogEntry?.name || c.race, book: race?.src };
  const subSpecies = { ...species, feature: c.sub, book: lineage?.src || race?.src };
  const level = totalLv(c);
  const freeCast = (spell, uses = 1, key = c.sub || "") => spell.l ? {
    free: "speciesSpell:" + encodeURIComponent(c.race + "|" + key + "|" + spell.n), uses,
  } : {};

  if (ed === "2014") {
    for (const [key, source] of [[c.race, species], [c.race + "|" + c.sub, subSpecies]]) {
      const legacy = LEGACY_SPECIES_SPELL_GRANTS[key];
      if (!legacy) continue;
      const [feature, ab, track] = legacy;
      const cantrip = key === "Elf|High Elf" && choiceOf(c, "High Elf Cantrip")[0];
      const spells = cantrip && CHOICES["High Elf Cantrip"].opts(c).some(([id]) => id === cantrip) ? { 1: [cantrip] } : track;
      const legacyDetails=spell => {
        if (c.race === "Tiefling" && spell.l) return { free: "speciesSpell:2014:" + encodeURIComponent(spell.n), uses: 1, castLevel: 2 };
        if(legacyMarkChecks(c)){
          if(["Dwarf|Mark of Warding","Half-Elf|Mark of Detection"].includes(key))return {...freeCast(spell),noMaterial:true};
          if(key==="Human|Mark of Handling")return {...freeCast(spell),recharge:"short",noMaterial:true,restriction:level>=3?"Use normal targets, or a beast or monstrosity with Intelligence 3 or lower under The Bigger They Are; confirm eligibility":"Use normal spell targeting"};
          if(key==="Gnome|Mark of Scribing"&&spell.n==="Comprehend Languages")return {...freeCast(spell),recharge:"short"};
          if(key==="Human|Mark of Making"&&spell.n==="Magic Weapon")return {...freeCast(spell),noConcentration:true,duration:"1 hour"};
        }
        if (key === "Dwarf|Duergar") return { ...freeCast(spell), noMaterial: true, blockedInSunlight: true,
          restriction: spell.n === "Enlarge/Reduce" ? "Target yourself and use Enlarge" : "Target yourself" };
        return freeCast(spell);
      };
      const legacySource={ ...source, feature, ab, innate: true, ...(c.race==="Gith"?{psionic:true}:{}) };
      if(key==="Elf|High Elf")add(spells,level,legacySource,legacyDetails,0,spellOf,undefined,true);
      else addBoundTrack(spells,level,legacySource,legacyDetails);
    }
  } else {
    const baseFeature = c.race === "Tiefling" ? "Otherworldly Presence" : c.race === "Aasimar" ? "Light Bearer" : undefined;
    addBoundTrack(SPECIES_SPELL_GRANTS[c.race], level, baseFeature ? { ...species, feature: baseFeature } : species);
    const track = lineage && SPECIES_SPELL_GRANTS[c.race + "|" + c.sub];
    if(isRevisedHighElf(c)){
      add({1:[highElfCantrip(c)]},level,subSpecies,spell=>freeCast(spell),0,spellOf,undefined,true);
      addBoundTrack({...track,1:[]},level,subSpecies,spell=>freeCast(spell));
    }else addBoundTrack(track,level,subSpecies,spell=>freeCast(spell,c.race==="Gnome"?"proficiency":1));
  }
  if (isMultiverseGenasi(c) && Object.hasOwn(GENASI_SPELL_GRANTS, c.sub)) {
    const ability=choiceOf(c,c.sub)[0], {feature,track,noMaterial}=GENASI_SPELL_GRANTS[c.sub];
    const source={...subSpecies,feature,ab:ability==="Wisdom"?"wis":ability==="Charisma"?"cha":"int"};
    addFixedCore(track,level,source,spell=>({...freeCast(spell),noMaterial:noMaterial.some(name=>name.toLowerCase()===spell.n.toLowerCase())}));
    if(c.sub==="Earth Genasi")add({1:["Blade Ward"]},level,source,()=>({
      free:GENASI_BLADE_WARD_BONUS,uses:"proficiency",castingTime:"Bonus action",sharedResource:"Merge with Stone · Blade Ward (bonus action)"
    }),0,(edition,name)=>{
      const spell=publishedGenasiSpell(edition,name);
      return spell&&!spell.referenceOnly&&!spell.rulesSummary?spell:null;
    });
  }
  if (ed === "2014" && c.race === ELEMENTAL_EVIL_GENASI && Object.hasOwn(ELEMENTAL_EVIL_SPELL_GRANTS, c.sub)) {
    const { feature, track, noMaterial, castLevel } = ELEMENTAL_EVIL_SPELL_GRANTS[c.sub];
    const source={ ...subSpecies, name: "Genasi", feature, ab: "con", innate: true };
    const details=spell=>({ ...freeCast(spell), ...(spell.l && noMaterial ? { noMaterial } : {}), ...(spell.l && castLevel ? { castLevel } : {}) });
    for(const [gate,names] of Object.entries(track)){
      for(const name of names){
        // The repository indexes the equivalent legacy Shape Water printing in XGE.
        // Retain its reference if complete rules are absent; never substitute a homonym.
        if(name==="Shape Water")add({[gate]:[name]},level,source,()=>({restriction:"Legacy Shape Water · Xanathar’s catalog printing"}),0,spellOf,"xge");
        else addFixedCore({[gate]:[name]},level,source,details);
      }
    }
  }
  // Use the exact catalog printing, not a coincidentally named homebrew lineage.
  for(const [id,sub,feature,ab,track] of [
    ["derro","Far-Touched","Mad Fervor","cha",{1:["Vicious Mockery"],3:["Enthrall"],5:["Fear"]}],
    ["drow","Purified","Innate Spellcasting","int",{1:["Poison Spray"],3:["Suggestion"],5:["Tongues"]}],
    ["mushroomfolk","Favored","Blessed Help","cha",{1:["Spare the Dying"],3:["Bless"]}]
  ]){
    if(!tomeLineage(c,id,sub))continue;
    addBoundTrack(track,level,{...subSpecies,book:"toh",feature,ab,innate:true},spell=>{
      if(!spell.l)return {};
      // Mad Fervor's restriction is shared across its non-cantrip spells.
      if(id==="derro")return {free:"tomeMadFervor",uses:1,recharge:"long",sharedResource:"Mad Fervor"};
      return freeCast(spell);
    });
  }
  if(ed==="2014"&&tomeLineage(c,"darakhul","Derro Heritage")){
    const source={...subSpecies,book:"toh",feature:"Calculating Insanity",ab:"cha",innate:true};
    addFixedCore({1:["True Strike"]},level,source,()=>({}));
    addFixedCore({1:["True Strike"]},level,{...source,feature:"Calculating Insanity (bonus action)"},()=>({free:"tomeCalculatingInsanity",uses:"charisma",castingTime:"Bonus action",sharedResource:"Calculating Insanity · True Strike (bonus action)"}));
  }
  if(lorwynSpecies(c,"rimekin"))addBoundTrack({1:["Ray of Frost"],3:["Ice Knife"],5:["Flame Blade"]},level,{...species,book:"lfl",feature:"Cold Fire Magic"},spell=>freeCast(spell,1,"Cold Fire Magic"));
  if(lorwynSpecies(c,"faerie"))addBoundTrack({1:["Druidcraft"],3:["Faerie Fire"],5:["Enlarge/Reduce"]},level,{...species,book:"lfl",feature:"Fairy Magic"},spell=>freeCast(spell,1,"Fairy Magic"));
  if(lorwynSpecies(c,"flamekin"))addBoundTrack({1:["Produce Flame"],3:["Burning Hands"],5:["Flame Blade"]},level,{...species,book:"lfl",feature:"Reach to the Blaze"},spell=>freeCast(spell,1,"Reach to the Blaze"));
  if(azerothSpecies(c,"haranir"))addBoundTrack({1:["Druidcraft","Thorn Whip"],3:["Entangle"],5:["Spike Growth"]},level,{...species,book:"wow",feature:"Haranir Magic"},spell=>freeCast(spell,1,"Haranir Magic"));
  const eredar=eredarLineage(c);
  if(eredar)addBoundTrack(EREDAR_LINEAGES[eredar].track,level,{...species,book:"wow",feature:"Eredar Lineage"},spell=>freeCast(spell,1,"Eredar Lineage "+eredar));
  if(revisedRavenloftSpecies(c,"hexblood"))addBoundTrack({1:["Disguise Self","Hex"]},level,{...species,book:"rthw",feature:"Hex Magic"},spell=>freeCast(spell,1,"Hex Magic"));
  if(revisedEberronSpecies(c,"khoravar"))add({1:[feyGiftCantrip(c)]},level,{...species,feature:"Fey Gift"},()=>({}),0);
  else add(race?.alwaysPrepared, level, species);
  add(lineage?.alwaysPrepared, level, subSpecies);
  add(race?.innateSpells, level, { ...species, innate: !race?.spellSlots, ab: race?.spellAbility }, spell => freeCast(spell, 1, ""));
  add(lineage?.innateSpells, level, { ...subSpecies, innate: !lineage?.spellSlots, ab: lineage?.spellAbility }, freeCast);
  for (const name of activeCharacterFeats(c)) {
    if(name==="Aberrant Dragonmark"&&revisedAberrantMark(c)){
      const can=aberrantSpellChoice(c,0),one=aberrantSpellChoice(c,1);
      const source={kind:"feat",name,book:"efota",feature:"Aberrant Magic",ab:"con"};
      const details=spell=>spell.l?{free:"aberrantMagic",uses:1,recharge:"short"}:{};
      addInitiate([can],[one],"Sorcerer",source,details);
      continue;
    }
    if(name==="Potent Dragonmark"){
      /* Dragonmark Preparation: the mark's whole Spells of the Mark list (Aberrant Dragonmark has none); the Dragonmark slot
         casts only those of its level or lower (potentDragonmarkSource, 13c) */
      const markName=potentDragonmark(c)?potentDragonmarkMark(c):"",list=REVISED_DRAGONMARKS[markName]?.list,ab=list?revisedDragonmarkAbility(c,markName):"";
      if(list&&ab)addBoundTrack({1:Object.values(list).flat()},level,{kind:"feat",name,book:"efota",feature:"Dragonmark Preparation",ab},()=>({}));
      continue;
    }
    if(name==="Boon of Siberys"){
      const n=boonSiberys(c)?boonSiberysSpell(c):"",ab=choiceOf(c,"Boon of Siberys ability")[0];
      if(n&&["int","wis","cha"].includes(ab))add({1:[n]},level,{kind:"feat",name,book:"efota",feature:"Aberrant Magic",ab},spell=>spell.l?{free:"boonSiberys",uses:1,recharge:"short"}:{});
      continue;
    }
    const mark=revisedDragonmarkDefinition(c,name);
    if(mark){
      const ab=revisedDragonmarkAbility(c,name);
      if(ab)addBoundTrack(mark.track,level,{kind:"feat",name,book:"efota",feature:mark.feature,ab},spell=>spell.l?{free:"featSpell:"+encodeURIComponent(name+"|"+spell.n),uses:revisedMarkFreeUses(c,name,spell.n),...(revisedMarkCastLevel(c,name,spell.n)?{castLevel:revisedMarkCastLevel(c,name,spell.n)}:{})}:{});
      continue;
    }
    const key = featSpellKey(name);
    if (key !== "Magic Initiate" && !Object.hasOwn(FEAT_SPELLS, key)) continue;
    const source = { kind: "feat", name, book: featInfo(ed, name)?.[6] };
    const free = spell => spell.l ? { free: "featSpell:" + encodeURIComponent(name + "|" + spell.n), uses: 1 } : {};
    if (key === "Magic Initiate") {
      if(scopedHumanFeat(c,"Magic Initiate")){
        const h=humanMIState(c);
        if(h.list&&h.ab)addInitiate(h.can,h.one,h.list,{...source,feature:h.list+" · Human species",ab:h.ab},spell=>spell.l?{free:"featMagicInitiate:humanSpecies",uses:1}:{});
      }
      for(const g of repeatFeatEntries(c,"Magic Initiate")){
        const m=repeatMIState(c,g);
        if(m.list&&m.ab)addInitiate(m.can,m.one,m.list,{...source,feature:m.list+" · "+g.label+" · "+g.id,ab:m.ab},spell=>spell.l?{free:"featMagicInitiate:"+g.id,uses:1}:{});
      }
      if(!normalMagicInitiate(c))continue;
      const { list, can, one } = miState(c);
      if (!list) continue;
      const ability = miCastingAbility(c, list);
      addInitiate(can.slice(0,2),one.slice(0,1),list,{ ...source, feature: list, ab: ability,
        ...(ed === "2014" ? { known: true, slotClass: list } : {}),
      }, spell => spell.l ? { free: "featMagicInitiate", uses: 1 } : {});
      continue;
    }
    const { fixed = [] } = FEAT_SPELLS[key];
    const choice = "Feat spells: " + key;
    const rule = CHOICES[choice];
    const candidates = rule ? rule.opts(c) : [];
    const selected = key==="Ritual Caster"&&ed==="2014"?[...ritualBookSelections(c,"feat"),...ritualBookSelections(c,"feat",true)]:choiceOf(c, choice).filter(n => candidates.some(([id]) => id === n)).slice(0, rule?.n(c) || 0);
    const legacyRitual = key === "Ritual Caster" && ed === "2014";
    const innate = legacyRitual || (key === "Telepathic" && ed === "2014");
    const list = choiceOf(c, "Feat spell list: " + key)[0];
    const featSource={ ...source, innate, ritualOnly: legacyRitual,
      ab: ed === "2014" && list ? featListAbility(list) : featCastingAbility(c, name), ...(legacyRitual?{ritualBook:true}:{}),
    };
    const featDetails=key === "Ritual Caster" ? undefined : free;
    addBoundTrack({1:fixed},1,featSource,featDetails);
    if(key==="Spell Sniper")addChoice(selected,0,featSource,featDetails,sp=>!!sp.at&&(sp.c||[]).includes(list));
    else if(FEAT_SPELLS[key].schools)addChoice(selected,1,featSource,featDetails,sp=>FEAT_SPELLS[key].schools.includes(sp.s));
    else if(key==="Ritual Caster"&&!legacyRitual)addChoice(selected,1,featSource,featDetails,sp=>!!sp.ri);
    else if(legacyRitual)addLegacyRitualBook("feat",featSource,featDetails);
    else add({1:selected},1,featSource,featDetails);
  }
  c.prepared = c.prepared.filter(p => !p.bookGrant && p.src !== "Magic Initiate").concat([...grants.values()]);
}

/* a Circle of the Land Druid who hasn't picked a land gets no circle spells; the Spells box says so (QA, 2026-12-19) */
function landChoiceMissing(c) {
  if (!c || !(c.subclass === "Circle of the Land" || (c.multi || []).some(x => x.subclass === "Circle of the Land"))) return false;
  const ed = edOf(c);
  return !choiceOf(c, ed === "2024" ? "Circle of the Land Spells" : "Circle Spells")[0];
}

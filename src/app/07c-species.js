/* 07c-species.js: Species and races by rules edition (PC_RACES, raceInfo), their defences, and species features that arrive at later levels. */

/* ---- races / species by rules edition, with subraces and lineages ---- */
const REVISED_BREATH_SHAPES = { cone: "15 ft cone", line: "30 ft line, 5 ft wide" };
const DRAGON_SUBS = ed => Object.fromEntries(Object.entries(DRAGON_ANCESTRY).map(([k, A]) => [k, {
  label: `${k} Dragonborn`, d: `${cap1(A.type)} breath (${ed === "2024" ? "15 ft cone or 30 ft line, DEX save" : `${A.shape}, ${A.save} save`}) and ${A.type} resistance.`,
}]));
function dragonbornBreath(ed, ancestry, level, prof, con) {
  const dragon=Object.hasOwn(DRAGON_ANCESTRY,ancestry)&&DRAGON_ANCESTRY[ancestry];
  if(!dragon)return null;
  const revised=ed==="2024";
  const dice=revised?`${1+(level>=5)+(level>=11)+(level>=17)}d10`:`${2+(level>=6)+(level>=11)+(level>=16)}d6`;
  const save=revised?"DEX":dragon.save, dc=8+prof+con;
  const shape=revised?"15 ft cone or 30 ft line (5 ft wide)":dragon.shape;
  const when=revised?"Replaces an attack":"Action", max=revised?prof:1, recharge=revised?"long":"short";
  return {dice,save,dc,shape,when,max,recharge,type:dragon.type,
    text:`${shape} · ${dice} ${dragon.type} damage · ${save} save DC ${dc} for half`};
}
const characterDragonBreath=c=>c.race==="Dragonborn"?dragonbornBreath(edOf(c),c.ancestry||c.sub,totalLv(c),c.prof,mod(+c.scores?.con||10)):null;
function dragonbornBreathSummary(ed,ancestry,level,prof,con){
  const breath=dragonbornBreath(ed,ancestry,level,prof,con);
  return `Breath Weapon (${ancestry.toLowerCase()} dragon): ${breath.when.toLowerCase()} · ${breath.text} · ${ed==="2024"?`${breath.max} uses per long rest`:"once per short or long rest"}`;
}
function syncDragonbornBreath(c){
  if(c.race!=="Dragonborn")return;
  const valid=value=>Object.hasOwn(DRAGON_ANCESTRY,value);
  const ancestry=[c.sub,c.ancestry].find(valid)||makeRng("anc",c.seed||c.id).pick(Object.keys(DRAGON_ANCESTRY));
  c.sub=c.ancestry=ancestry;
  const text=dragonbornBreathSummary(edOf(c),ancestry,totalLv(c),c.prof,mod(+c.scores?.con||10));
  const extras=Array.isArray(c.extras)?c.extras:[],index=extras.findIndex(line=>typeof line==="string"&&line.startsWith("Breath Weapon"));
  if(index<0)c.extras=[...extras,text];
  else if(extras[index]!==text)extras[index]=text;
}
const PC_RACES = {
  "2014": {
    Dwarf: { ...RACE_DATA.Dwarf, term: "Subrace", subs: {
      "Hill Dwarf": { asi: { wis: 1 }, hpLv: 1, traits: ["Dwarven Toughness"], d: "+1 WIS. Hardy and perceptive: +1 hit point every level." },
      "Mountain Dwarf": { asi: { str: 2 }, traits: ["Dwarven Armor Training"], d: "+2 STR. Strong and rugged: trained in light and medium armor." } } },
    Elf: { ...RACE_DATA.Elf, term: "Subrace", subs: {
      "High Elf": { asi: { int: 1 }, traits: ["Elf Weapon Training", "High Elf Cantrip", "Extra language"], d: "+1 INT. Arcane heritage: a free wizard cantrip and elven weapon training." },
      "Wood Elf": { asi: { wis: 1 }, speed: 35, traits: ["Elf Weapon Training", "Fleet of Foot", "Mask of the Wild"], d: "+1 WIS. Swift and stealthy: 35 ft speed, hides in light natural cover." },
      "Drow": { label: "Drow", asi: { cha: 1 }, replace: { "Darkvision 60 ft": "Superior Darkvision 120 ft" }, traits: ["Sunlight Sensitivity", "Drow Magic", "Drow Weapon Training"], d: "+1 CHA. Dark elves of the Underdark: 120 ft darkvision and innate magic, but sunlight hurts." } } },
    Halfling: { ...RACE_DATA.Halfling, term: "Subrace", subs: {
      "Lightfoot Halfling": { asi: { cha: 1 }, traits: ["Naturally Stealthy"], d: "+1 CHA. Can hide behind larger creatures." },
      "Stout Halfling": { asi: { con: 1 }, traits: ["Stout Resilience"], d: "+1 CON. Poison resistance and advantage against poison." } } },
    Human: { ...RACE_DATA.Human, term: "Variant", subs: {
      "Standard Human": { label: "Human", d: "+1 to every ability score." },
      "Variant Human": { asiOverride: {}, plus1: 2, plus1Any: true, extraSkills: 1, traitsOverride: ["Variant: Bonus Skill", "Variant: Feat", "Extra language"], d: "+1 to two scores, one extra skill and a feat at level 1." } } },
    Dragonborn: { ...RACE_DATA.Dragonborn, term: "Draconic ancestry", subs: DRAGON_SUBS("2014") },
    Gnome: { ...RACE_DATA.Gnome, term: "Subrace", subs: {
      "Forest Gnome": { asi: { dex: 1 }, traits: ["Natural Illusionist", "Speak with Small Beasts"], d: "+1 DEX. Minor Illusion and a knack for talking to small animals." },
      "Rock Gnome": { asi: { con: 1 }, traits: ["Artificer's Lore", "Tinker"], d: "+1 CON. Inventors: expert lore on magic items and tiny clockwork gadgets." } } },
    "Half-Elf": { ...RACE_DATA["Half-Elf"] },
    "Half-Orc": { ...RACE_DATA["Half-Orc"] },
    Tiefling: { ...RACE_DATA.Tiefling }
  },
  // 2024: ability score increases come from the background, so species carry none
  "2024": {
    Aasimar: { asi: {}, speed: 30, traits: ["Celestial Resistance", "Darkvision 60 ft", "Healing Hands", "Light Bearer", "Celestial Revelation"] },
    Dragonborn: { asi: {}, speed: 30, term: "Draconic ancestry", traits: ["Draconic Ancestry", "Breath Weapon", "Damage Resistance", "Darkvision 60 ft", "Draconic Flight"], subs: DRAGON_SUBS("2024") },
    Dwarf: { asi: {}, speed: 30, hpLv: 1, traits: ["Darkvision 120 ft", "Dwarven Resilience", "Dwarven Toughness", "Stonecunning"] },
    Elf: { asi: {}, speed: 30, skillChoices: ["Perception", "Insight", "Survival"], term: "Elven lineage", traits: ["Darkvision 60 ft", "Fey Ancestry", "Keen Senses", "Trance"], subs: {
      "Drow": { label: "Drow", replace: { "Darkvision 60 ft": "Darkvision 120 ft" }, traits: ["Drow Lineage"], d: "Darkvision 120 ft; Dancing Lights, then Faerie Fire and Darkness." },
      "High Elf": { traits: ["High Elf Lineage"], d: "Prestidigitation, then Detect Magic and Misty Step." },
      "Wood Elf": { speed: 35, traits: ["Wood Elf Lineage"], d: "Speed 35 ft; Druidcraft, then Longstrider and Pass without Trace." } } },
    Gnome: { asi: {}, speed: 30, term: "Gnomish lineage", traits: ["Darkvision 60 ft", "Gnomish Cunning"], subs: {
      "Forest Gnome": { traits: ["Forest Gnome Lineage"], d: "Minor Illusion and Speak with Animals." },
      "Rock Gnome": { traits: ["Rock Gnome Lineage"], d: "Mending, Prestidigitation and tiny clockwork devices." } } },
    Goliath: { asi: {}, speed: 35, term: "Giant ancestry", traits: ["Giant Ancestry", "Large Form", "Powerful Build"], subs: {
      "Cloud Giant": { label: "Goliath (Cloud Giant)", traits: ["Cloud's Jaunt"], d: "Bonus action: teleport up to 30 ft to an unoccupied space you can see." },
      "Fire Giant": { label: "Goliath (Fire Giant)", traits: ["Fire's Burn"], d: "After dealing damage with a hit from an attack roll, you can add 1d10 fire damage to that target." },
      "Frost Giant": { label: "Goliath (Frost Giant)", traits: ["Frost's Chill"], d: "After a damaging attack hit, add 1d6 cold damage and reduce the target’s Speed by 10 ft until your next turn begins." },
      "Hill Giant": { label: "Goliath (Hill Giant)", traits: ["Hill's Tumble"], d: "After a damaging attack hit against a Large or smaller creature, you can knock it prone." },
      "Stone Giant": { label: "Goliath (Stone Giant)", traits: ["Stone's Endurance"], d: "When you take damage, use your reaction to reduce it by 1d12 plus your Constitution modifier." },
      "Storm Giant": { label: "Goliath (Storm Giant)", traits: ["Storm's Thunder"], d: "When a creature within 60 ft damages you, use your reaction to deal 1d8 thunder damage to it." } } },
    Halfling: { asi: {}, speed: 30, traits: ["Brave", "Halfling Nimbleness", "Luck", "Naturally Stealthy"] },
    Human: { asi: {}, speed: 30, extraSkills: 1, traits: ["Resourceful", "Skillful", "Versatile"] },
    Orc: { asi: {}, speed: 30, traits: ["Adrenaline Rush", "Darkvision 120 ft", "Relentless Endurance"] },
    Tiefling: { asi: {}, speed: 30, term: "Fiendish legacy", traits: ["Darkvision 60 ft", "Otherworldly Presence"], subs: {
      "Abyssal": { label: "Abyssal Tiefling", traits: ["Abyssal Legacy"], d: "Poison resistance; Poison Spray, Ray of Sickness, Hold Person." },
      "Chthonic": { label: "Chthonic Tiefling", traits: ["Chthonic Legacy"], d: "Necrotic resistance; Chill Touch, False Life, Ray of Enfeeblement." },
      "Infernal": { label: "Infernal Tiefling", traits: ["Infernal Legacy"], d: "Fire resistance; Fire Bolt, Hellish Rebuke, Darkness." } } }
  }
};
Object.assign(RACE_DESC, { Aasimar: "Touched by the heavens: healing hands and a radiant transformation.", Goliath: "Giant-blooded: a giant's boon, and grows Large in battle.", Orc: "Relentless and tireless: bursts of speed, hard to put down." });
// 2014 sourcebook lineages. Keep a separate trait description for each lineage.
const ELEMENTAL_EVIL_GENASI = "species-print:book-eepc-genasi";
const BOOK_LINEAGES_2014 = {
  Dwarf: [
    ["Duergar", "scag", { str: 1 }, "See in the dark out to 120 ft and speak Undercommon in addition to Common and Dwarvish. Resist poison damage and roll saving throws with advantage against poison, illusions, charm, and paralysis. At level 3, cast Enlarge/Reduce on yourself using Enlarge. At level 5, cast Invisibility on yourself. Each cast uses Intelligence, waives materials, and recovers after a long rest. Direct sunlight prevents you from starting either cast. Attacks and visual Perception checks have disadvantage if you or what you are targeting is in direct sunlight.", { languages: ["Undercommon"] }],
    ["Mark of Warding", "erlw", { int: 1 }, "Add 1d4 to Investigation checks and thieves’ tools checks. Cast Alarm and Mage Armor once each per long rest; at character level 3 add Arcane Lock with its own use. Intelligence governs these innate casts, which require no material components. Spells of the Mark expands each Spellcasting or Pact Magic class list, not automatically prepared spells."]
  ],
  Elf: [
    ["Eladrin", "mtf", { cha: 1 }, "Use Fey Step as a bonus action to teleport up to 30 ft to a visible vacant space once per short or long rest. Choose an initial season and optionally change it after a long rest. Starting at level 3, Autumn can charm up to two visible creatures within 10 ft of arrival. Winter can frighten one visible creature within 5 ft of departure. Both use a Wisdom save against 8 + proficiency bonus + Charisma modifier. Autumn lasts 1 minute or until you or an ally damages the creature. Winter lasts through the end of your next turn. Spring can send a willing creature you touch within 5 ft in your place. Summer deals fire damage equal to your Charisma modifier (minimum 1) to chosen visible creatures within 5 ft of arrival."],
    ["Sea Elf", "mtf", { con: 1 }, "Child of the Sea gives you a 30 ft swimming speed and lets you breathe air or water. With Friend of the Sea, you can use sounds and gestures to convey simple ideas to beasts with an innate swimming speed. You know Aquan and are proficient with spears, tridents, light crossbows, and nets."],
    ["Shadar-kai", "mtf", { con: 1 }, "You resist necrotic damage. Use Blessing of the Raven Queen as a bonus action to teleport up to 30 ft to a visible vacant space once per long rest. From level 3, the teleport makes you look ghostly and grants resistance to every damage type until your next turn begins."],
    ["Mark of Shadow", "erlw", { cha: 1 }, "Add 1d4 to Performance and Stealth checks. Know Minor Illusion; from character level 3, cast Invisibility once per long rest. Charisma governs these innate spells. Spells of the Mark adds options to each Spellcasting or Pact Magic class list."]
  ],
  Gnome: [
    ["Deep Gnome", "scag", { dex: 1 }, "Your darkvision reaches 120 ft. Stone Camouflage grants advantage on Dexterity (Stealth) checks to hide in rocky terrain. You know Undercommon alongside Common and Gnomish.", { languages: ["Undercommon"] }],
    ["Mark of Scribing", "erlw", { cha: 1 }, "Add 1d4 to History checks and calligrapher’s supplies checks. Know Message and cast Comprehend Languages once per short or long rest. At character level 3, add one Magic Mouth cast per long rest. Intelligence governs the innate spells. Spells of the Mark adds options to each Spellcasting or Pact Magic class list."]
  ],
  Halfling: [
    ["Ghostwise Halfling", "scag", { wis: 1 }, "Silent Speech lets you speak telepathically to one creature within 30 ft at a time. The creature understands your message if you share a language."],
    ["Mark of Healing", "erlw", { wis: 1 }, "Add 1d4 to Medicine and herbalism kit checks. Cast Cure Wounds once per long rest; at character level 3 add a separate Lesser Restoration cast per long rest. Wisdom governs these innate spells. Spells of the Mark expands each Spellcasting or Pact Magic class list."],
    ["Mark of Hospitality", "erlw", { cha: 1 }, "Add 1d4 to Persuasion, brewer’s supplies, and cook’s utensils checks. Know Prestidigitation and cast Purify Food and Drink and Unseen Servant once each per long rest. Charisma governs the innate spells. Spells of the Mark expands each Spellcasting or Pact Magic class list."]
  ]
};
Object.assign(PC_RACES["2014"], {
  Aasimar: { src: "vgm", asi: { cha: 2 }, speed: 30, term: "Subrace", subs: {}, languages:["Celestial"], traits: ["Darkvision 60 ft", "Celestial Resistance (2014)", "Healing Hands (2014)", "Light Bearer (2014)"] },
  Gith: { src: "mtf", asi: { int: 1 }, speed: 30, term: "Subrace", subs: {}, traits: [], languages:["Gith"] },
  Genasi: { src: "mpmm", asi: {}, speed: 30, term: "Elemental lineage", subs: {}, traits: ["Darkvision 60 ft"] },
  [ELEMENTAL_EVIL_GENASI]: { name: "Genasi", printingLabel: "Genasi (Elemental Evil)", src: "eepc", asi: { con: 2 },
    speed: 30, sizes: ["Medium"], term: "Elemental lineage", subs: {}, languages: ["Primordial"], traits: ["Genasi lifespan and alignment"] },
  Shifter: { src: "erlw", asi: {}, speed: 30, term: "Subrace", subs: {}, traits: ["Darkvision 60 ft", "Shifting (Eberron)"] }
});
Object.assign(BOOK_LINEAGES_2014, {
  Aasimar: [
    ["Protector Aasimar", "vgm", { wis: 1 }, "From level 3, use an action once per long rest to gain a 30 ft flying speed for 1 minute and deal extra radiant damage equal to your level once on each of your turns. End it early as a bonus action."],
    ["Scourge Aasimar", "vgm", { con: 1 }, "From level 3, use an action once per long rest to radiate damaging light for 1 minute. At the end of each of your turns, you and creatures within 10 ft take radiant damage equal to half your level rounded up. Once on each of your turns, add radiant damage equal to your level to a target damaged by your attack or spell. End it early as a bonus action."],
    ["Fallen Aasimar", "vgm", { str: 1 }, "From level 3, use an action once per long rest to transform for 1 minute. Other creatures within 10 ft that can see you make a Charisma save against DC 8 + proficiency bonus + Charisma modifier or become frightened of you until your next turn ends. Once on each of your turns, add necrotic damage equal to your level to a target damaged by your attack or spell. End it early as a bonus action."]
  ],
  Gith: [
    ["Githyanki", "mtf", { str: 2 }, "Gain light and medium armor and training with shortswords, longswords, and greatswords. Choose one skill or tool and a language. Cast invisible Mage Hand with Intelligence. From levels 3 and 5, you can respectively cast Jump and Misty Step once each per long rest. These psionics require no components."],
    ["Githzerai", "mtf", { wis: 2 }, "Gain advantage against being charmed or frightened. Cast invisible Mage Hand with Wisdom. From levels 3 and 5, you can respectively cast Shield and Detect Thoughts once each per long rest. These psionics require no components."]
  ],
  Genasi: [
    ["Air Genasi", "mpmm", {}, "Walk 35 ft, resist lightning, and hold your breath indefinitely while you aren't incapacitated. Mingle with the Wind gives Shocking Grasp and unlocks Feather Fall at level 3 and Levitate at level 5. Each unlocked spell is free once per long rest without its material component, and can also use spell slots. Choose Intelligence, Wisdom, or Charisma for these spells."],
    ["Earth Genasi", "mpmm", {}, "Earth Walk lets you use walking speed across difficult terrain on the ground or a floor at normal movement cost. Merge with Stone teaches Blade Ward, with proficiency-bonus uses of bonus-action casting per long rest in addition to normal casting. At level 5 you can cast Pass without Trace once per long rest without a slot or material component, or spend a spell slot of level 2 or higher. Choose Intelligence, Wisdom, or Charisma for these spells."],
    ["Fire Genasi", "mpmm", {}, "You resist fire. Reach to the Blaze teaches Produce Flame and unlocks Burning Hands at level 3 and Flame Blade at level 5. Cast each unlocked spell once per long rest without a slot, or use spell slots. The free Flame Blade cast waives its material component. Choose Intelligence, Wisdom, or Charisma for these spells."],
    ["Water Genasi", "mpmm", {}, "Your swim speed equals your walking speed. You can breathe air or water and resist acid. Call to the Wave teaches Acid Splash and unlocks Create or Destroy Water at level 3 and Water Walk at level 5. Cast each unlocked spell once per long rest without a slot, or use spell slots. The free Water Walk cast waives its material component. Choose Intelligence, Wisdom, or Charisma for these spells."]
  ],
  [ELEMENTAL_EVIL_GENASI]: [
    ["Air Genasi", "eepc", { dex: 1 }, "Unending Breath lets you hold your breath indefinitely while you aren't incapacitated. Mingle with the Wind lets you use Constitution to cast Levitate once per long rest, with its material component waived.", { traits: ["Unending Breath", "Mingle with the Wind"] }],
    ["Earth Genasi", "eepc", { str: 1 }, "Earth Walk removes the extra movement cost of difficult terrain made of earth or stone. Merge with Stone lets you use Constitution to cast Pass without Trace once per long rest, with its material component waived.", { traits: ["Earth Walk", "Merge with Stone"] }],
    ["Fire Genasi", "eepc", { int: 1 }, "You resist fire damage and have 60 ft of darkvision that shows darkness in red tones. Reach to the Blaze teaches Produce Flame. At level 3, you can cast Burning Hands as a 1st-level spell once per long rest. Both spells use Constitution.", { traits: ["Fire Genasi", "Darkvision 60 ft"], darkvisionTint: "red tones" }],
    ["Water Genasi", "eepc", { wis: 1 }, "You resist acid damage, breathe air or water, and have a 30 ft swimming speed. Call to the Wave teaches Shape Water. At level 3, you can cast Create or Destroy Water as a 2nd-level spell once per long rest. Both spells use Constitution.", { swim: 30 }]
  ],
  Shifter: [
    ["Beasthide Shifter", "erlw", { con: 2, str: 1 }, "Gain Athletics proficiency. While shifted, gain an extra 1d6 temporary HP and +1 AC."],
    ["Longtooth Shifter", "erlw", { str: 2, dex: 1 }, "Gain Intimidation proficiency. While shifted, you can bite as a bonus action for 1d6 + Strength modifier piercing damage."],
    ["Swiftstride Shifter", "erlw", { dex: 2, cha: 1 }, "Gain Acrobatics proficiency. While shifted, gain 10 ft speed and can use your reaction to move away without opportunity attacks when any creature ends its turn within 5 ft. You can move up to 10 ft."],
    ["Wildhunt Shifter", "erlw", { wis: 2, dex: 1 }, "Gain Survival proficiency. While shifted, gain advantage on Wisdom checks and prevent creatures within 30 ft from gaining advantage on attacks against you unless you are incapacitated."]
  ]
});
const EBERRON_SHIFTING = "Shifting (Eberron)";
const EBERRON_SHIFTER_SKILLS = {
  "Beasthide Shifter":"Athletics", "Longtooth Shifter":"Intimidation",
  "Swiftstride Shifter":"Acrobatics", "Wildhunt Shifter":"Survival"
};
const ELADRIN_SEASONS = ["Autumn", "Winter", "Spring", "Summer"];
const RAVEN_QUEEN_BLESSING = "Blessing of the Raven Queen";
const BOOK_LINEAGE_TRAITS = {
  "Genasi lifespan and alignment": "Genasi reach adulthood in their late teens and can live up to 120 years. They often favor a neutral alignment.",
  "Dwarven Combat Training":"You are proficient with the battleaxe, handaxe, light hammer, and warhammer.",
  "Dwarven Tool Proficiency":"Choose proficiency with one of smith's tools, brewer's supplies, or mason's tools.",
  "Celestial Resistance (2014)": "You resist necrotic and radiant damage.",
  "Healing Hands (2014)": "As an action once per long rest, touch a creature and restore hit points equal to your level.",
  "Light Bearer (2014)": "You know the Light cantrip. Charisma is your spellcasting ability for it.",
  "Shifting (Eberron)": "Once per short or long rest, use a bonus action to shift for up to one minute and gain temporary hit points equal to your level plus your Constitution modifier (minimum 1). End early as a bonus action."
};
const darkvisionRange=trait=>+(/\bdarkvision (\d+) ft\b/i.exec(trait)?.[1]||0);
for (const [race, lineages] of Object.entries(BOOK_LINEAGES_2014)) {
  for (const [name, src, asi, d, options] of lineages) {
    PC_RACES["2014"][race].subs[name] = {
      src, asi, d, traits: [name],
      ...(race === "Genasi" && name === "Air Genasi" ? { speed: 35 } : {}),
      ...(name === "Sea Elf" ? { swim: 30, languages: ["Aquan"] } : {}),
      ...(race === "Genasi" && name === "Water Genasi" ? { swim: "speed" } : {}),
      ...(race === "Genasi" ? { flexible: true } : {}),
      ...(["Duergar", "Deep Gnome"].includes(name) ? { replace: { "Darkvision 60 ft": "Superior Darkvision 120 ft" } } : {}),
      ...options
    };
  }
}
// ERLW (2019), dragonmark variants replace the specified base traits rather than stack with them.
const FINDING_VARIANT={src:"erlw",asiOverride:{wis:2,con:1},plus1Override:0,extraSkillsOverride:0,skillsOverride:[],
  traitsOverride:["Darkvision 60 ft"],traits:["Mark of Finding"],languagesOverride:["Common","Goblin"],languagePicks:0,
  d:"Perception and Survival checks gain 1d4. Cast Hunter's Mark once per long rest; from character level 3, also cast Locate Object with its own daily use. These innate spells use Wisdom. Learn Common and Goblin. The mark extends spellcasting class lists."};
Object.assign(PC_RACES["2014"].Human.subs,{
  "Mark of Finding":{...FINDING_VARIANT},
  "Mark of Sentinel":{src:"erlw",asiOverride:{con:2,wis:1},plus1Override:0,traitsOverride:[],traits:["Mark of Sentinel"],languagePicks:1,
    d:"Insight and Perception checks gain 1d4. Cast Shield using Wisdom once per long rest. Vigilant Guardian uses your reaction when a visible creature within 5 ft is hit: exchange positions and take the hit instead; once per long rest. The mark extends spellcasting class lists."}
});
PC_RACES["2014"]["Half-Orc"].term="Variant";
PC_RACES["2014"]["Half-Orc"].subs={
  "Standard Half-Orc":{label:"Half-Orc",d:"Original Player's Handbook traits."},
  "Mark of Finding":{...FINDING_VARIANT}
};
PC_RACES["2014"]["Half-Elf"].term="Variant";
PC_RACES["2014"]["Half-Elf"].subs={
  "Standard Half-Elf":{label:"Half-Elf",d:"Original Player's Handbook traits."},
  "Mark of Storm":{src:"erlw",asiOverride:{cha:2,dex:1},plus1Override:0,extraSkillsOverride:0,
    traitsOverride:["Darkvision 60 ft","Fey Ancestry"],traits:["Mark of Storm"],
    d:"Acrobatics and navigator's tools checks gain 1d4. Resist lightning damage. Know Gust; from character level 3, cast Gust of Wind once per long rest using Charisma. Keep normal half-elf languages, darkvision and Fey Ancestry. The mark extends spellcasting class lists."}
};
// Legacy dragonmarks with a fixed +2 and a player-selected +1 to a different score.
function legacyMarkVariant(ability,d,extra={}){
  return {src:"erlw",asiOverride:{[ability]:2},plus1Override:0,extraSkillsOverride:0,markPlus1:ability,traitsOverride:[],languagePicks:1,d,...extra};
}
Object.assign(PC_RACES["2014"].Human.subs,{
  "Mark of Handling":legacyMarkVariant("wis","Add 1d4 to Animal Handling and Nature checks with their normal abilities. Cast Animal Friendship and Speak with Animals using Wisdom, each once per short or long rest without materials. From level 3 the two spells can also affect monstrosities with Intelligence 3 or less; confirm eligible targets. Expand your class spell lists.",{traits:["Mark of Handling"]}),
  "Mark of Making":legacyMarkVariant("int","Add 1d4 to Intelligence (Arcana) and checks using artisan's tools. Choose one artisan's tool proficiency. Learn Mending; cast Magic Weapon with Intelligence once per long rest, lasting 1 hour without concentration for that cast. Expand your class spell lists.",{traits:["Mark of Making"]}),
  "Mark of Passage":legacyMarkVariant("dex","Walking speed is 35 ft. Add 1d4 to Dexterity (Acrobatics) and checks operating or maintaining land vehicles. Cast Misty Step using Dexterity once per long rest. Expand your class spell lists.",{speed:35,traits:["Mark of Passage"]})
});
PC_RACES["2014"]["Half-Elf"].subs["Mark of Detection"]=legacyMarkVariant("wis","Keep half-elf darkvision, Fey Ancestry and languages, replacing Skill Versatility. Add 1d4 to Intelligence (Investigation) and Wisdom (Insight). Cast Detect Magic and Detect Poison and Disease, adding See Invisibility at level 3; each has one use per long rest, using Wisdom and requiring no materials. Expand your class spell lists.",{traitsOverride:["Darkvision 60 ft","Fey Ancestry"],traits:["Mark of Detection"]});
/* An extra-book species' "Languages." line (rules comparison, 2026-12-08): { fixed: names, pick: one "A or B" group }.
   "a language associated with your Heritage" and other open choices are left out. */
function bookSpeciesLanguages(entry) {
  const m = entry?.book && String(entry.desc || "").match(/\*\*Languages?\.\*\*\s*([^\n]*)/);
  if (!m) return { fixed: [], pick: [] };
  let s = m[1].replace(/\([^)]*\)/g, "").split(/\.\s/)[0].replace(/^You can speak(?:, read,? and write)?\s*/i, "").replace(/\.\s*$/, "");
  let pick = [];
  const g = s.match(/(?:your choice of|either|one of the following:)\s*(.+)$/i);
  if (g) { pick = g[1].split(/,\s*(?:or\s+)?|\s+or\s+/).map(x => x.trim()).filter(Boolean); s = s.slice(0, g.index); }
  const fixed = s.split(/,\s*(?:and\s+)?|\s+and\s*/).map(x => x.trim()).filter(x => x && !/^an?\s|language/i.test(x));
  return { fixed, pick };
}
function legacyMarkPlus1(ed,race,sub){
  return ed==="2014"?PC_RACES[ed]?.[race]?.subs?.[sub]?.markPlus1||"":"";
}
const edOf = c => (c && c.ed) || "2014";
const isLegacyGith=(c,lineage)=>edOf(c)==="2014"&&c.race==="Gith"&&c.sub===lineage;
const isTomeElf=(c,lineage)=>edOf(c)==="2014"&&c.race==="Elf"&&c.sub===lineage&&PC_RACES["2014"].Elf.subs[lineage]?.src==="mtf";
const isMultiverseGenasi=c=>edOf(c)==="2014"&&c.race==="Genasi"&&PC_RACES["2014"].Genasi.subs[c.sub]?.src==="mpmm";
const isScagLineage=(c,race,sub)=>edOf(c)==="2014"&&c.race===race&&c.sub===sub&&PC_RACES["2014"][race]?.subs?.[sub]?.src==="scag";
const humanSpeciesFeatEligible=(ed,race,sub)=>race==="Human"&&(ed==="2024"||ed==="2014"&&sub==="Variant Human");
const humanSpeciesSkillEligible=humanSpeciesFeatEligible;
function legacyHalfElfSkillsEligible(ed,race,sub){
  return ed==="2014"&&race==="Half-Elf"&&raceInfo(ed,race,sub).traits.includes("Skill Versatility")&&raceInfo(ed,race,sub).extraSkills===2;
}
// Only core elf printings use this shortened-rest label. Other printings may have distinct rules.
function coreElfTrance(c){
  return ["2014","2024"].includes(edOf(c))&&c.race==="Elf"&&[null,undefined,"","none","High Elf","Wood Elf","Drow"].includes(c.sub)&&raceInfo(edOf(c),c.race,c.sub).traits.includes("Trance");
}
function tomeDormancyEligible(c){return tomeSpeciesTrait(c,"darakhul","Undead Vitality")||tomeSpeciesTrait(c,"gearforged","Construct Vitality");}
function tomeDormant(c){return tomeDormancyEligible(c)&&!!c.tomeDormant&&!c.death?.dead;}
function everlastingSpecies(c){return revisedRavenloftSpecies(c,"reborn")||azerothSpecies(c,"forsaken");}
function coreLongRestHours(c){return coreElfTrance(c)||everlastingSpecies(c)?4:revisedEberronSpecies(c,"warforged")||azerothSpecies(c,"mechagnome")||tomeDormancyEligible(c)?6:8;}
const LEGACY_MARK_CHECKS={
  "Mark of Warding":{feature:"Warder’s Intuition",skills:["Investigation"],tools:["Thieves' tools"]},
  "Mark of Shadow":{feature:"Cunning Intuition",skills:["Performance","Stealth"],tools:[]},
  "Mark of Scribing":{feature:"Gifted Scribe",skills:["History"],tools:["Calligrapher's supplies"]},
  "Mark of Healing":{feature:"Medical Intuition",skills:["Medicine"],tools:["Herbalism kit"]},
  "Mark of Hospitality":{feature:"Ever Hospitable",skills:["Persuasion"],tools:["Brewer's supplies","Cook's utensils"]},
  "Mark of Finding":{feature:"Hunter's Intuition",skills:["Perception","Survival"],tools:[]},
  "Mark of Sentinel":{feature:"Sentinel's Intuition",skills:["Insight","Perception"],tools:[]},
  "Mark of Storm":{feature:"Windwright's Intuition",skills:["Acrobatics"],tools:["Navigator's tools"]},
  "Mark of Detection":{feature:"Deductive Intuition",skills:["Investigation","Insight"],tools:[]},
  "Mark of Handling":{feature:"Wild Intuition",skills:["Animal Handling","Nature"],tools:[]},
  "Mark of Making":{feature:"Artisan's Intuition",skills:["Arcana"],get tools(){return ARTISAN;}},
  "Mark of Passage":{feature:"Intuitive Motion",skills:["Acrobatics"],tools:["Land vehicles"]}
};
function legacyMarkChecks(c){
  return edOf(c)==="2014"&&PC_RACES["2014"][c.race]?.subs?.[c.sub]?.src==="erlw"&&Object.hasOwn(LEGACY_MARK_CHECKS,c.sub)?LEGACY_MARK_CHECKS[c.sub]:null;
}
// ERLW 2019: expanded lists are class selection eligibility, never innate grants.
const LEGACY_MARK_SPELLS={
  "Mark of Warding":[["Alarm","Armor of Agathys"],["Arcane Lock","Knock"],["Glyph of Warding","Magic Circle"],["Leomund's Secret Chest","Mordenkainen's Faithful Hound"],["Antilife Shell"]],
  "Mark of Shadow":[["Disguise Self","Silent Image"],["Darkness","Pass without Trace"],["Clairvoyance","Major Image"],["Greater Invisibility","Hallucinatory Terrain"],["Mislead"]],
  "Mark of Scribing":[["Comprehend Languages","Illusory Script"],["Animal Messenger","Silence"],["Sending","Tongues"],["Arcane Eye","Divination"],["Dream"]],
  "Mark of Healing":[["Cure Wounds","Healing Word"],["Lesser Restoration","Prayer of Healing"],["Aura of Vitality","Mass Healing Word"],["Aura of Purity","Aura of Life"],["Greater Restoration"]],
  "Mark of Hospitality":[["Goodberry","Sleep"],["Aid","Calm Emotions"],["Create Food and Water","Leomund's Tiny Hut"],["Aura of Purity","Mordenkainen's Private Sanctum"],["Hallow"]],
  "Mark of Finding":[["Faerie Fire","Longstrider"],["Locate Animals or Plants","Locate Object"],["Clairvoyance","Speak with Plants"],["Divination","Locate Creature"],["Commune with Nature"]],
  "Mark of Sentinel":[["Compelled Duel","Shield of Faith"],["Warding Bond","Zone of Truth"],["Counterspell","Protection from Energy"],["Death Ward","Guardian of Faith"],["Bigby's Hand"]],
  "Mark of Storm":[["Feather Fall","Fog Cloud"],["Gust of Wind","Levitate"],["Sleet Storm","Wind Wall"],["Conjure Minor Elementals","Control Water"],["Conjure Elemental"]],
  "Mark of Detection":[["Detect Evil and Good","Detect Poison and Disease"],["Detect Thoughts","Find Traps"],["Clairvoyance","Nondetection"],["Arcane Eye","Divination"],["Legend Lore"]],
  "Mark of Handling":[["Animal Friendship","Speak with Animals"],["Beast Sense","Calm Emotions"],["Beacon of Hope","Conjure Animals"],["Aura of Life","Dominate Beast"],["Awaken"]],
  "Mark of Making":[["Identify","Tenser's Floating Disk"],["Continual Flame","Magic Weapon"],["Conjure Barrage","Elemental Weapon"],["Fabricate","Stone Shape"],["Creation"]],
  "Mark of Passage":[["Expeditious Retreat","Jump"],["Misty Step","Pass without Trace"],["Blink","Phantom Steed"],["Dimension Door","Freedom of Movement"],["Teleportation Circle"]]
};
function legacyMarkSpellList(c,s,ed){
  if(ed!=="2014"||!legacyMarkChecks(c)||!s||s.hb||s.ref||s.referenceOnly||s.pend||s.shadow||s.rulesSummary||(s.ed&&s.ed!==ed))return false;
  const normalize=name=>String(name||"").toLowerCase().replaceAll("’","'").trim();
  return (LEGACY_MARK_SPELLS[c.sub]?.[s.l-1]||[]).some(name=>[s.n,...(s.aliases||[])].some(n=>normalize(n)===normalize(name)));
}
const legacyRockGnome=c=>edOf(c)==="2014"&&c.race==="Gnome"&&c.sub==="Rock Gnome";
// Source-qualified mechanical adapters only apply to the catalog printing, not a same-named homebrew.
function tomeSpeciesTrait(c,id,trait){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return entry?.book===true&&entry.src==="toh"&&entry.id==="book-toh_"+id&&
    (entry.traits||[]).some(t=>t.n===trait);
}
function tomeLineage(c,id,lineage){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return entry?.book===true&&entry.src==="toh"&&entry.id==="book-toh_"+id&&c.sub===lineage&&(entry.subs||[]).some(t=>t.n===lineage);
}
// Tome of Heroes, pp. 34–36. The Human Chassis has no Darkvision.
const TOME_GEAR_CHASSIS = {
  "Dwarf Chassis": { size:"Medium", speed:25, darkvision:60, language:"Dwarvish" },
  "Gnome Chassis": { size:"Small", speed:25, darkvision:60, language:"Gnomish" },
  "Human Chassis": { size:"Medium", speed:30, darkvision:0, languageChoice:true },
  "Kobold Chassis": { size:"Small", speed:30, darkvision:60, language:"Draconic" },
};
function tomeGearChassis(ed,race,sub){
  return Object.hasOwn(TOME_GEAR_CHASSIS,sub)&&tomeLineage({ed,race,sub},"gearforged",sub) ? TOME_GEAR_CHASSIS[sub] : null;
}
function tomeRequiredLineage(c){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  if(!entry?.book||entry.src!=="toh")return null;
  const label={"book-toh_darakhul":"Heritage Subrace","book-toh_gearforged":"Race Chassis","book-toh_mushroomfolk":"Subrace"}[entry.id];
  return label?{label,options:(entry.subs||[]).map(s=>s.n),valid:(entry.subs||[]).some(s=>s.n===c.sub)}:null;
}
const tomeSunlight=c=>["darakhul","derro","drow"].some(id=>tomeSpeciesTrait(c,id,"Sunlight Sensitivity"));
const sunlightSensitive=c=>tomeSunlight(c)||edOf(c)==="2014"&&(isScagLineage(c,"Dwarf","Duergar")||c.race==="Elf"&&c.sub==="Drow");
function catalogSpeciesDarkvision(entry){
  if(!entry?.book||!["toh","wow","efota","lfl","rthw"].includes(entry.src))return 0;
  // A range already recorded for this exact printing is usable even if the full trait is awaiting source review.
  return Math.max(0,...(entry.traits||[]).filter(t=>/^(?:Superior )?Darkvision$/i.test(t.n)).map(t=>{
    const match=String(t.d||"").match(/(?:dim light within|Distances:)\s*(60|120)\s+feet\b/i);
    return match?Number(match[1]):0;
  }));
}
// Revised Ravenloft traits only; do not apply to a homebrew namesake or 2021 printing.
function azerothSpecies(c,id){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return edOf(c)==="2024"&&entry?.book===true&&entry.src==="wow"&&entry.id==="reference-wow-species-"+id;
}
const WOW_TAUREN_LINEAGES=["Mulgore Tauren","Highmountain Tauren","Taunka"];
const WOW_TROLL_LINEAGES=["Amani Troll","Darkspear Troll","Zandalari Troll"];
function wowLineage(c,id){
  const key=id==="tauren"?"Tauren Lineage":id==="troll"?"Troll Lineage":"",options=id==="tauren"?WOW_TAUREN_LINEAGES:WOW_TROLL_LINEAGES;
  if(!key||!azerothSpecies(c,id))return "";
  const choice=choiceOf(c,key)[0];return options.includes(choice)?choice:"";
}
function wowTaurenDC(c){
  const ab=({Strength:"str",Constitution:"con",Wisdom:"wis"})[choiceOf(c,"Tauren Lineage Ability")[0]]||"str";
  return 8+c.prof+c.mods[ab];
}
function wowBloodied(c){return Number(c.hpCur)>0&&Number(c.hpCur)<=Number(c.hp)/2;}
function wowFallDamage(c,amount){
  const n=Math.max(0,Math.trunc(Number(amount)||0));return azerothSpecies(c,"pandaren")?Math.floor(n/2):n;
}
function wowRestDie(c,raw){return Math.max(0,(azerothSpecies(c,"troll")?c.hd:raw)+c.mods.con);}
function wowNoseDamage(c,amount){
  const n=Math.max(0,Math.trunc(Number(amount)||0));
  if(!azerothSpecies(c,"vulpera")||!c.wowNoseReady||!n)return n;
  delete c.wowNoseReady;return Math.max(0,n-totalLv(c));
}
function wowInitiative(c){
  if(azerothSpecies(c,"vulpera"))c.wowNoseReady=true;
  if(azerothSpecies(c,"worgen"))delete c.wowShiftInitiative;
  if(azerothSpecies(c,"worgen")&&!speciesFormActive(c,"Darkflight")){
    const r=pcResources(c).find(x=>x.key==="wowDarkflight");if(r&&resLeft(c,r)>0)c.wowShiftInitiative=true;
  }
}
const EREDAR_LINEAGES={
  "Draenei":{res:"necrotic",track:{1:["Spare the Dying"],3:["Healing Word"],5:["Prayer of Healing"]}},
  "Krokul":{res:"poison",track:{1:["Poison Spray"],3:["Ray of Sickness"],5:["Hold Person"]}},
  "Lightforged":{res:"radiant",track:{1:["Sacred Flame"],3:["Guiding Bolt"],5:["Aid"]}},
  "Man’ari":{res:"fire",track:{1:["Fire Bolt"],3:["Hellish Rebuke"],5:["Darkness"]}}
};
function eredarLineage(c){
  if(!azerothSpecies(c,"draenei"))return "";
  const raw=choiceOf(c,"Eredar Lineage")[0]||c.sub;
  const name=String(raw||"").replace(/'/g,"’");
  return Object.hasOwn(EREDAR_LINEAGES,name)?name:"";
}
function dracthyrNatural(c){return azerothSpecies(c,"dracthyr")&&c.wowVisage!==true;}
function dracthyrGlide(c,feet){
  if(!dracthyrNatural(c)||c.death?.dead||COND_INCAP.some(key=>condOn(c,key))||!Number.isFinite(feet)||feet<0)return null;
  return {effectiveFall:Math.max(0,feet-100),horizontal:2*feet};
}
function lorwynSpecies(c,id){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return edOf(c)==="2024"&&entry?.book===true&&entry.src==="lfl"&&entry.id==="reference-lfl-species-"+id;
}
function lorwynShape(c){return lorwynSpecies(c,"lorwyn-changeling")&&c.lflShape==="beast"?"beast":"humanoid";}
function lorwynInitiativeMovement(c,mode){
  return lorwynSpecies(c,"lorwyn-changeling")&&mode!=="dis"?Math.floor(pcSpeed(c).speed/2):0;
}
function revisedRavenloftSpecies(c,id){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return edOf(c)==="2024"&&entry?.book===true&&entry.src==="rthw"&&entry.id==="reference-rthw-species-"+id;
}
function revisedEberronSpecies(c,id){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  return edOf(c)==="2024"&&entry?.book===true&&entry.src==="efota"&&entry.id==="reference-efota-"+id;
}
function catalogRecordedResistances(c){
  const entry=PC_RACES[edOf(c)]?.[c.race]?.catalogEntry;
  if(!entry?.book||!["wow","rthw","lfl"].includes(entry.src))return [];
  const types=new Set(["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"]);
  return [...new Set((entry.traits||[]).filter(t=>t.n==="Damage resistances").flatMap(t=>String(t.d||"").toLowerCase().split(/[,;\s]+/)).filter(t=>types.has(t)))];
}
function tomeSpeciesResistances(c){
  return [...(tomeSpeciesTrait(c,"darakhul","Undead Resilience")?["necrotic","poison"]:[]),
    ...(tomeSpeciesTrait(c,"erina","Hardy")?["poison"]:[]),
    ...(tomeLineage(c,"derro","Uncorrupted")?["psychic"]:[]),
    ...(tomeLineage(c,"drow","Fever-Bit")?["necrotic"]:[]),
    ...(tomeLineage(c,"mushroomfolk","Acid Cap")?["acid"]:[]),
    ...(tomeSpeciesTrait(c,"satarre","A Friend to Death")?["necrotic"]:[]),
    ...(tomeSpeciesTrait(c,"gearforged","Construct Resilience")?["poison"]:[]),
    ...(revisedEberronSpecies(c,"kalashtar")?["psychic"]:[]),
    ...(revisedEberronSpecies(c,"warforged")?["poison"]:[]),...catalogRecordedResistances(c)];
}
function tomeNaturalStrike(c){
  const spec=tomeSpeciesTrait(c,"catfolk","Cat's Claws")?["Claws",4,"slashing"]:
    tomeSpeciesTrait(c,"darakhul","Powerful Jaw")?["Bite",4,"piercing"]:
    tomeSpeciesTrait(c,"minotaur","Natural Attacks")?["Horns",6,"piercing"]:null;
  if(!spec)return null;
  const [name,base,type]=spec,monk=clsLv(c,"Monk")>0,ab=monk&&c.mods.dex>c.mods.str?"dex":"str";
  const sides=monk?Math.max(base,maDie(c)):base;
  return {name,hit:c.mods[ab]+c.prof,die:"1d"+sides,mod:c.mods[ab],type,prof:true,melee:true,unarmed:true,ab,altNote:"Species natural weapon; unarmed strike"};
}
const SUNLIGHT_EXPOSURE={self:"Your character is in direct sunlight",target:"Only the attack target is in direct sunlight"};
function speciesCheckOptions(c){
  const options=[];
  if(isScagLineage(c,"Gnome","Deep Gnome"))options.push(["rockyStealth","Stealth while hiding in rocky terrain"]);
  if(tomeSpeciesTrait(c,"satarre","Keeper of Secrets"))options.push(["planarArcana","Arcana about planes or planar travel"]);
  if(tomeLineage(c,"mushroomfolk","Morel")&&c.tomeCamouflage)options.push(["morelCamouflage","Stealth in the environment matching active Adaptable Camouflage"]);

  if(sunlightSensitive(c))options.push(["sunlitSight","Perception by sight when you or the subject is in direct sunlight"]);
  if(!c.death?.dead&&!COND_INCAP.some(key=>condOn(c,key))){
    const traits=raceInfo(edOf(c),c.race,c.sub).traits;
    if(edOf(c)==="2014"&&c.race==="Elf"&&c.sub==="Wood Elf"&&traits.includes("Mask of the Wild"))
      options.push(["naturalCoverHide","Mask of the Wild · confirm light natural obscurity"]);
    if(c.race==="Halfling"&&traits.includes("Naturally Stealthy")&&(edOf(c)==="2024"||c.sub==="Lightfoot Halfling"))
      options.push(["creatureCoverHide","Naturally Stealthy · confirm obscurity from a larger creature"]);
  }
  return options;
}
function eladrinSeason(c){
  const season=choiceOf(c,"Eladrin")[0];
  return isTomeElf(c,"Eladrin")&&ELADRIN_SEASONS.includes(season)?season:"";
}
function changeEladrinSeason(c,season){
  const current=eladrinSeason(c);
  if(!isTomeElf(c,"Eladrin")||!ELADRIN_SEASONS.includes(season)||season===current||(current&&!c.eladrinSeasonSwap))return false;
  c.choices={...c.choices,Eladrin:[season]};
  delete c.eladrinSeasonSwap;
  return true;
}
const SPECIES_SIZES={
  "2014":{
    Aasimar:["Medium"],Dragonborn:["Medium"],Dwarf:["Medium"],Elf:["Medium"],Genasi:["Medium","Small"],
    Gith:["Medium"],Gnome:["Small"],"Half-Elf":["Medium"],"Half-Orc":["Medium"],Halfling:["Small"],
    Human:["Medium"],Shifter:["Medium"],Tiefling:["Medium"]
  },
  "2024":{
    Aasimar:["Medium","Small"],Dragonborn:["Medium"],Dwarf:["Medium"],Elf:["Medium"],Gnome:["Small"],
    Goliath:["Medium"],Halfling:["Small"],Human:["Medium","Small"],Orc:["Medium"],Tiefling:["Medium","Small"]
  }
};
function speciesSizeOptions(ed,race){return PC_RACES[ed]?.[race]?.sizes||SPECIES_SIZES[ed]?.[race]||[];}
function baseSpeciesSize(ed,race,choice,sub){
  const chassis=tomeGearChassis(ed,race,sub);
  if(chassis)return chassis.size;
  const allowed=speciesSizeOptions(ed,race);
  return allowed.includes(choice)?choice:allowed[0];
}
function characterSpeciesSize(c){
  const stature=armorerGiantStature(c);if(stature?.size)return stature.size;
  if(revisedEberronSpecies(c,"changeling")&&["Small","Medium"].includes(c.efotaShape))return c.efotaShape;
  return speciesFormActive(c,"Large Form")?"Large":baseSpeciesSize(edOf(c),c.race,c.speciesSize,c.sub);
}
function speciesSizeHTML(ed,race,selected,attribute){
  const sizes=speciesSizeOptions(ed,race);
  if(sizes.length<2)return sizes.length?`<span class="tag">Size: ${sizes[0]}</span>`:"";
  const size=baseSpeciesSize(ed,race,selected);
  return `<label>Species size<select ${attribute}>${sizes.map(n=>`<option ${size===n?"selected":""}>${n}</option>`).join("")}</select></label>`;
}
const SPECIES_SAVE_CONTEXTS={
  charmed:"against being charmed",frightened:"against being frightened",
  poisoned:"against being poisoned",poison:"against poison",magic:"against magic",spell:"against a spell",
  illusion:"against an illusion",paralyzed:"against being paralyzed",coldDamage:"against an effect dealing cold damage",insanity:"against an effect inflicting insanity"
};
function speciesSaveSources(c,ab,context,traits=raceInfo(edOf(c),c.race,c.sub).traits){
  const ed=edOf(c),sources=[];
  if(context==="charmed"&&traits.includes("Fey Ancestry"))sources.push("Fey Ancestry");
  if(context==="poisoned"&&azerothSpecies(c,"earthen"))sources.push("Earthen Resilience");
  if(["poisoned","paralyzed"].includes(context)&&azerothSpecies(c,"mechagnome"))sources.push("Mechanical Nature");
  if(context==="charmed"&&azerothSpecies(c,"goblin")&&!sources.includes("Fey Ancestry"))sources.push("Fey Ancestry");
  if(["charmed","frightened"].includes(context)&&azerothSpecies(c,"forsaken"))sources.push("Will of the Forsaken");
  if(context==="frightened"&&traits.includes("Brave"))sources.push("Brave");
  if(["charmed","frightened"].includes(context)&&isLegacyGith(c,"Githzerai"))sources.push("Mental Discipline");
  if(["charmed","illusion","paralyzed"].includes(context)&&isScagLineage(c,"Dwarf","Duergar"))sources.push("Duergar Resilience");
  if(context==="poisoned"||context==="poison"&&ed==="2014"){
    for(const trait of ["Dwarven Resilience","Stout Resilience"])if(traits.includes(trait))sources.push(trait);
  }
  if(["magic","spell"].includes(context)&&ed==="2014"&&["int","wis","cha"].includes(ab)&&traits.includes("Gnome Cunning"))sources.push("Gnome Cunning");
  if(context==="spell"){
    if(ab==="con"&&tomeSpeciesTrait(c,"derro","Eldritch Resilience"))sources.push("Eldritch Resilience");
    if(["int","wis","cha"].includes(ab)&&tomeSpeciesTrait(c,"drow","Mind of Steel"))sources.push("Mind of Steel");
  }
  if(["charmed","poisoned"].includes(context)&&tomeSpeciesTrait(c,"darakhul","Undead Resilience"))sources.push("Undead Resilience");
  if(["poisoned","poison"].includes(context)){
    if(tomeSpeciesTrait(c,"erina","Hardy"))sources.push("Hardy");
    if(tomeSpeciesTrait(c,"mushroomfolk","Fungoid Form"))sources.push("Fungoid Form");
  }
  if(context==="poisoned"&&(tomeSpeciesTrait(c,"gearforged","Construct Resilience")||revisedEberronSpecies(c,"warforged")))sources.push("Construct Resilience");
  if(context==="coldDamage"&&tomeLineage(c,"minotaur","Boghaid"))sources.push("Wooly");
  if(["charmed","frightened"].includes(context)&&tomeLineage(c,"derro","Far-Touched"))sources.push("Insanity");
  if(context==="frightened"&&tomeLineage(c,"drow","Fever-Bit"))sources.push("Near-Death Experience");
  if(context==="insanity"&&tomeLineage(c,"derro","Uncorrupted"))sources.push("Psychic Barrier");
  if(["magic","spell"].includes(context)&&tomeLineage(c,"gearforged","Gnome Chassis")&&["int","wis","cha"].includes(ab)&&choiceOf(c,"Mental Fortitude")[0]===ab)sources.push("Mental Fortitude");
  return sources;
}
function speciesSaveOptions(c){
  const traits=raceInfo(edOf(c),c.race,c.sub).traits;
  return Object.entries(SPECIES_SAVE_CONTEXTS).flatMap(([context,label])=>
    AB.filter(ab=>speciesSaveSources(c,ab,context,traits).length).map(ab=>[`${ab}:${context}`,`${AB_FULL[ab]} ${label}`]));
}
const giantBuild=c=>edOf(c)==="2024"&&c.race==="Goliath"&&c.traits?.includes("Powerful Build");
function speciesWeaponTraining(c){
  const chosen=tomeMartialProficiencies(c);if(chosen.length)return chosen;
  if(tomeSpeciesTrait(c,"alseid","Alseid Weapon Training"))return ["Spear","Shortbow"];
  if(edOf(c)!=="2014")return [];
  if(isLegacyGith(c,"Githyanki"))return ["Shortsword","Longsword","Greatsword"];
  if(c.race==="Dwarf")return ["Battleaxe","Handaxe","Light Hammer","Warhammer"];
  if(c.race==="Elf"&&["High Elf","Wood Elf"].includes(c.sub))return ["Longsword","Shortsword","Shortbow","Longbow"];
  if(c.race==="Elf"&&c.sub==="Drow")return ["Rapier","Shortsword","Hand Crossbow"];
  if(isTomeElf(c,"Sea Elf"))return ["Spear","Trident","Light Crossbow","Net"];
  return [];
}
const raceList = ed => { const R = PC_RACES[ed] || PC_RACES["2014"]; return Object.keys(R).filter(x => !R[x].pend); };
function raceInfo(ed, race, sub) {
  const B = (PC_RACES[ed] || PC_RACES["2014"])[race] || RACE_DATA[race] || { asi: {}, speed: 30, traits: [] };
  const S = (B.subs && sub && B.subs[sub]) || null;
  const R = { asi: { ...B.asi }, plus1: B.plus1 || 0, plus1Any: false, speed: B.speed, skills: [...(B.skills || [])], extraSkills: B.extraSkills || 0, skillChoices: [...(B.skillChoices || [])], hpLv: B.hpLv || 0, traits: [...(B.traits || [])] };
  if (S) {
    if (S.asiOverride) R.asi = { ...S.asiOverride };
    Object.entries(S.asi || {}).forEach(([a, v]) => R.asi[a] = (R.asi[a] || 0) + v);
    if (Number.isInteger(S.plus1Override))R.plus1=S.plus1Override;
    if (Number.isInteger(S.extraSkillsOverride))R.extraSkills=S.extraSkillsOverride;
    if (Array.isArray(S.skillsOverride))R.skills=[...S.skillsOverride];
    if (S.plus1) { R.plus1 = S.plus1; R.plus1Any = !!S.plus1Any; }
    if (S.speed) R.speed = S.speed;
    if (S.swim) R.swim = S.swim;
    if (S.flexible) R.flexible = true;
    const shifterSkill = ed==="2014"&&race==="Shifter"&&EBERRON_SHIFTER_SKILLS[sub];
    if (shifterSkill) R.skills.push(shifterSkill);
    if (S.extraSkills) R.extraSkills += S.extraSkills;
    if (S.hpLv) R.hpLv += S.hpLv;
    if (S.traitsOverride) R.traits = [...S.traitsOverride];
    if (S.replace) R.traits = R.traits.map(t => S.replace[t] || t);
    R.traits.push(...(S.traits || []));
  }
  if(tomeLineage({ed,race,sub},"minotaur","Bhain Kwai"))R.swim=25;
  if(tomeLineage({ed,race,sub},"minotaur","Boghaid"))R.skills=[...new Set([...R.skills,"Performance"])];
  for(const [id,lineage,skill] of [["catfolk","Malkin","Investigation"],["derro","Mutated","Athletics"],["derro","Uncorrupted","Insight"],["mushroomfolk","Acid Cap","Athletics"],["mushroomfolk","Favored","Persuasion"],["mushroomfolk","Morel","Stealth"],["darakhul","Elf/Shadow Fey Heritage","Perception"]]){
    if(tomeLineage({ed,race,sub},id,lineage))R.skills=[...new Set([...R.skills,skill])];
  }
  if(tomeLineage({ed,race,sub},"darakhul","Dwarf Heritage")){
    if(ed==="2014")R.asi.wis=2;
    R.hpLv+=1;
  }
  const chassis=tomeGearChassis(ed,race,sub);
  if(chassis)R.speed=chassis.speed;
  R.darkvision = Math.max(chassis?.darkvision||0, catalogSpeciesDarkvision(B.catalogEntry), ...R.traits.map(darkvisionRange));
  if (S?.darkvisionTint) R.darkvisionTint = S.darkvisionTint;
  return R;
}
const SPECIES_SIZE_ORDER=["Tiny","Small","Medium","Large","Huge","Gargantuan"];
function halflingPassThrough(c,targetSize){
  if(c.race!=="Halfling"||!raceInfo(edOf(c),c.race,c.sub).traits.includes("Halfling Nimbleness"))return false;
  const own=SPECIES_SIZE_ORDER.indexOf(characterSpeciesSize(c)),target=SPECIES_SIZE_ORDER.indexOf(targetSize);
  return own>=0&&target>own;
}
function speciesBreathesAirWater(c){
  return isTomeElf(c,"Sea Elf")||
    (isMultiverseGenasi(c)||edOf(c)==="2014"&&c.race===ELEMENTAL_EVIL_GENASI)&&c.sub==="Water Genasi";
}
function speciesSenses(c){
  const R=raceInfo(edOf(c),c.race,c.sub);
  const darkvision=R.darkvision?"Darkvision "+R.darkvision+" ft"+(R.darkvisionTint?" ("+R.darkvisionTint+")":""):"";
  const telepathy=isScagLineage(c,"Halfling","Ghostwise Halfling")?"Silent Speech 30 ft (one creature sharing a language)":"";
  const mindLink=revisedEberronSpecies(c,"kalashtar")?"Mind Link "+(10*totalLv(c))+" ft (temporary reply channel; confirm at table)":"";
  return [darkvision,telepathy,mindLink].filter(Boolean);
}
// SRD 5.2.1 p.84: Keen Senses is one of Insight, Perception or Survival.
function speciesSkillChoice(R, locked, requested, existing = []) {
  const choices = (R.skillChoices || []).filter(s => !locked.has(s));
  if (choices.includes(requested)) return requested;
  return choices.find(s => existing.includes(s)) || choices[0] || "";
}
function speciesName(ed,race){
  const definition=PC_RACES[ed]?.[race];
  return definition?.printingLabel||definition?.catalogEntry?.name||definition?.name||race;
}
function subLabel(ed, race, sub) {
  const B = (PC_RACES[ed] || PC_RACES["2014"])[race], S = B && B.subs && sub && B.subs[sub];
  if (!S) return speciesName(ed,race);
  const base=B.catalogEntry?.name||B.name||race;
  const label=S.label||(sub.includes(base)?sub:`${sub} ${base}`);
  return B.printingLabel?`${label} · ${B.printingLabel}`:label;
}
const raceLabel = c => subLabel(edOf(c), c.race, c.sub || (c.race === "Dragonborn" ? c.ancestry : null));
const FEAT_DESC_2024 = {
  "Bardic Inspiration":"As a Bonus Action, give another creature within 60 feet that can see or hear you a Bardic Inspiration die. Within the next hour, when it fails a D20 Test, it can roll the die and add the number to the d20, which can turn the failure into a success. A creature holds only one die at a time. Uses equal your Charisma modifier (minimum one), regained on a Long Rest (on a Short Rest too from level 5). The die is d6, d8 at level 5, d10 at 10 and d12 at 15.",
  "Jack of All Trades":"Add half your Proficiency Bonus (rounded down) to any ability check that uses a skill you lack proficiency in and doesn't already use your Proficiency Bonus. Already counted in the skill numbers on this sheet. It doesn't apply to Initiative in the 2024 rules.",
  "Font of Inspiration":"You regain all expended uses of Bardic Inspiration on a Short or Long Rest. You can also expend a spell slot (no action) to regain one use.",
  Countercharm:"Reaction: when you or an ally within 30 feet fails a saving throw against an effect that causes the Charmed or Frightened condition, the creature can reroll the save with Advantage.",
  "Magical Secrets":"Whenever you prepare spells, you can choose them from the Bard, Cleric, Druid and Wizard spell lists. Spells chosen this way count as Bard spells for you.",
  "Superior Inspiration":"When you roll Initiative, you regain expended uses of Bardic Inspiration until you have two.",
  "Slippery Mind":"Gain proficiency in Wisdom and Charisma saving throws.",
  "Stroke of Luck":"If you fail a D20 Test (an attack roll, ability check or saving throw), turn the roll into a 20. Regain the use on a Short or Long Rest.",
  "Elusive":"Attack rolls against you can't have Advantage unless you are Incapacitated.",
  "Steady Aim":"If you have not moved this turn, take a Bonus Action to gain Advantage on your next attack roll this turn. Your Speed becomes 0 until the end of the turn.",
  "Cunning Strike":"When you deal Sneak Attack damage, trade Sneak Attack dice for one effect (remove the dice before rolling). Save DC is 8 + Proficiency Bonus + Dexterity modifier. Poison (1d6, needs a Poisoner's Kit): failed CON save Poisons the target for 1 minute, repeating the save each turn. Trip (1d6): a Large or smaller target falls Prone on a failed DEX save. Withdraw (1d6): move up to half your Speed without provoking Opportunity Attacks.",
  "Improved Cunning Strike":"Apply up to two Cunning Strike effects to the same Sneak Attack, paying the dice cost of each.",
  "Devious Strikes":"Three more Cunning Strike options, same save DC: Daze (2d6, CON save: only a move, action or Bonus Action on its next turn), Knock Out (6d6, CON save: Unconscious for 1 minute or until it takes damage, repeating the save each turn), Obscure (3d6, DEX save: Blinded until the end of its next turn).",
  "Feral Instinct":"You have Advantage on Initiative rolls.",
  "Rage":"Enter Rage as a Bonus Action if you are not wearing Heavy armor. While raging, you resist Bludgeoning, Piercing, and Slashing damage, have Advantage on Strength checks and saves, and add Rage Damage when a weapon attack or Unarmed Strike using Strength deals damage. The bonus starts at +2, rises to +3 at level 9, and reaches +4 at level 16. During Rage you cannot cast spells or maintain Concentration. Rage runs through the end of your next turn. It ends early if you put on Heavy armor or become Incapacitated. On later turns, extend it through the end of the following turn by making an attack roll against an enemy, making an enemy attempt a save, or spending a Bonus Action specifically to extend Rage. Rage lasts up to 10 minutes. Uses start at 2 and increase to 3 at level 3, 4 at 6, 5 at 12, and 6 at 17. Recover one use on a Short Rest and all on a Long Rest. Persistent Rage changes duration and recovery at level 15.",
  "Danger Sense":"You have Advantage on Dexterity saving throws while you are not Incapacitated.",
  "Relentless Rage":"While raging, if you drop to 0 Hit Points without dying outright, you can make a Constitution save to have Hit Points equal to twice your Barbarian level instead. The DC starts at 10 and rises by 5 after each use. A Short or Long Rest resets it to 10.",
  "Primal Knowledge":"Gain one skill proficiency from the Barbarian class list. While raging, you may use Strength for Acrobatics, Intimidation, Perception, Stealth, and Survival checks (resolve substituted ability checks manually).",
  "Instinctive Pounce":"As part of the Bonus Action to enter Rage, move up to half your Speed.",
  "Brutal Strike":"When using Reckless Attack, you can give up its Advantage on one Strength-based attack on your turn, provided the roll does not have Disadvantage. On a hit, deal 1d10 extra damage of the attack’s type and choose Forceful Blow (push 15 feet and optionally move up to half Speed toward the target without provoking Opportunity Attacks) or Hamstring Blow (reduce its Speed by 15 feet until your next turn starts).",
  "Improved Brutal Strike":"At level 13 add Staggering Blow (Disadvantage on the next saving throw and no Opportunity Attacks until your next turn starts) or Sundering Blow (the next attack by another creature against the target before your next turn starts gains +5). At level 17 the extra damage becomes 2d10 and you may choose two different effects.",
  "Persistent Rage":"Once per Long Rest when you roll Initiative, regain all expended Rage uses. Rage lasts its full 10 minutes without extending it, ending early if you fall Unconscious or don Heavy armor.",
  "Monk's Focus":"Focus Points equal your Monk level; regain all after a Short or Long Rest. Flurry of Blows costs 1 point for two Unarmed Strikes as a Bonus Action. Patient Defense gives Disengage as a Bonus Action, or spend 1 point for Disengage and Dodge. Step of the Wind gives Dash as a Bonus Action, or spend 1 point for Dash and Disengage and doubled jump distance for the turn.",
  "Uncanny Metabolism":"When rolling Initiative, you may regain all spent Focus Points and heal HP equal to your Monk level plus one Martial Arts die. Once per Long Rest.",
  "Deflect Attacks":"Reaction when an attack hits you and deals Bludgeoning, Piercing, or Slashing damage: reduce total damage by 1d10 + Dexterity modifier + Monk level. If reduced to zero, spend 1 Focus Point to redirect. One visible creature within 5 feet (melee) or 60 feet (ranged, not behind Total Cover) makes a Dexterity save against your Focus DC or takes damage equal to two Martial Arts dice + Dexterity modifier of the original damage type.",
  "Stunning Strike":"Once per turn when hitting with a Monk weapon or Unarmed Strike, spend 1 Focus Point. Target makes a Constitution save against your Focus DC. Failure: Stunned until your next turn starts. Success: its Speed is halved until then and the next attack against it before then has Advantage.",
  "Empowered Strikes":"Choose Force damage or the normal damage type when an Unarmed Strike deals damage.",
  "Acrobatic Movement":"Without armor or a Shield, move along vertical surfaces and across liquids on your turn without falling during the movement.",
  "Heightened Focus":"Flurry of Blows makes three strikes. Spending a point on Patient Defense also grants temporary HP equal to two Martial Arts dice. Spending a point on Step of the Wind lets you move a willing Large or smaller creature within 5 feet with you until your turn ends, without it provoking Opportunity Attacks.",
  "Self-Restoration":"At the end of each of your turns, end one Charmed, Frightened, or Poisoned condition on yourself. Forgoing food and drink does not cause Exhaustion.",
  "Deflect Energy":"Deflect Attacks can reduce damage of any type.",
  "Disciplined Survivor":"Proficiency in all saving throws; after failing a save, spend 1 Focus Point to reroll it and use the new roll.",
  "Perfect Focus":"When rolling Initiative with fewer than four Focus Points, regain spent points until you have four.",
  "Superior Defense":"At the start of your turn spend 3 Focus Points for Resistance to all damage except Force, for 1 minute or until Incapacitated.",
  "Divine Order":"Choose Protector (Martial weapon proficiency and Heavy armor training) or Thaumaturge (one extra Cleric cantrip and a bonus to Intelligence checks using Arcana or Religion equal to your Wisdom modifier, minimum +1).",
  "Primal Order":"Choose Warden (Martial weapon proficiency and Medium armor training) or Magician (one extra Druid cantrip and a bonus to Intelligence checks using Arcana or Nature equal to your Wisdom modifier, minimum +1).",
  "Sear Undead":"When you use Turn Undead, roll a number of d8s equal to your Wisdom modifier (minimum one). Undead that fail the save take the total as Radiant damage without ending the turning effect.",
  "Blessed Strikes":"Choose Divine Strike or Potent Spellcasting, replacing any equivalent feature from an older subclass. Divine Strike adds 1d8 Necrotic or Radiant damage once on each of your turns when a weapon attack hits. Potent Spellcasting adds your Wisdom modifier to the damage dealt by Cleric cantrips.",
  "Improved Blessed Strikes":"Divine Strike increases to 2d8. With Potent Spellcasting, after dealing damage with a Cleric cantrip you may grant yourself or a creature within 60 feet temporary HP equal to twice your Wisdom modifier.",
  "Divine Intervention":"As a Magic action, cast a Cleric spell of level 5 or lower that does not require a Reaction, without a spell slot or Material components. Once per Long Rest.",
  "Greater Divine Intervention":"You can choose Wish when using Divine Intervention. After casting Wish this way, you cannot use Divine Intervention again until you finish 2d4 Long Rests.",
  "Wild Companion":"As a Magic action, expend a spell slot or a Wild Shape use to cast Find Familiar without Material components. The familiar is Fey and disappears when you finish a Long Rest.",
  "Wild Resurgence":"Once on each of your turns when no Wild Shape uses remain, expend a spell slot to regain one use (no action). Alternatively, expend a Wild Shape use to gain one level 1 spell slot (no action, once per Long Rest).",
  "Elemental Fury":"Choose Potent Spellcasting, adding Wisdom modifier to Druid cantrip damage, or Primal Strike, dealing an extra 1d8 Cold, Fire, Lightning or Thunder damage once on each of your turns when you hit with a weapon or a Beast form attack in Wild Shape.",
  "Improved Elemental Fury":"Potent Spellcasting increases the range of a Druid cantrip with a range of at least 10 feet by 300 feet. Primal Strike increases its extra damage to 2d8.",
  "Innate Sorcery":"As a Bonus Action, activate for 1 minute. Your Sorcerer spell save DC increases by 1 and you have Advantage on Sorcerer spell attack rolls. Two uses per Long Rest; end the sheet toggle when the duration expires.",
  "Sorcerous Restoration":"When finishing a Short Rest, you can regain expended Sorcery Points up to half your Sorcerer level, rounded down. Once per Long Rest.",
  "Sorcery Incarnate":"With no Innate Sorcery uses left, you can activate it for 2 Sorcery Points. While it is active, use up to two Metamagic options per spell.",
  "Arcane Apotheosis":"While Innate Sorcery is active, you can use one Metamagic option on each of your turns without spending Sorcery Points.",
  "Magical Cunning":"Perform a one-minute rite to regain expended Pact Magic slots, up to half your maximum rounded up. Once per Long Rest.",
  "Contact Patron":"Contact Other Plane is always prepared. Once per Long Rest, cast it without a slot to contact your patron and automatically succeed on its saving throw.",
  "Eldritch Master":"Magical Cunning restores all expended Pact Magic slots instead of half the maximum.",
  "Ritual Adept":"Cast a Wizard spell as a Ritual if it has the Ritual tag and is in your spellbook. You need not have it prepared, but must read from the book.",
  "Scholar":"Choose a skill you are proficient in from Arcana, History, Investigation, Medicine, Nature, or Religion and gain Expertise in it.",
  "Memorize Spell":"After a Short Rest, study your spellbook and replace one prepared level 1+ Wizard spell with another level 1+ Wizard spell from your spellbook.",
  Stonecunning: "Bonus Action: gain 60-foot tremorsense for 10 minutes, usable only while touching natural or worked stone. Uses equal your proficiency bonus and recover on a long rest.",
  "Keen Senses": "Choose proficiency in Insight, Perception, or Survival.",
  "Dwarven Resilience": "Resist poison damage. Roll saves with advantage when preventing or ending the Poisoned condition.",
  "Fey Ancestry": "Roll saves with advantage when preventing or ending the Charmed condition.",
  Brave: "Roll saves with advantage when preventing or ending the Frightened condition.",
  "Primal Champion": "Increase Strength and Constitution by 4 each, to a maximum of 25.",
  "Body and Mind": "Increase Dexterity and Wisdom by 4 each, to a maximum of 25.",
  "Weapon Mastery": "Choose eligible proficient weapon types per class. Fighter: 3 initially, 4 at level 4, 5 at level 10, 6 at level 16. Barbarian: melee weapons only, 2 initially, 3 at level 4, 4 at level 10. Paladin, Ranger and Rogue: 2. Change choices after a Long Rest as allowed by the class. The attack displays the selected mastery; adjudicate its target-specific effects manually.",
  "Action Surge": "On your turn, take one extra action other than the Magic action. Regain the use on a Short or Long Rest; at Fighter level 17 you have two uses per rest, but can use it only once per turn.",
  "Tactical Mind": "After failing an ability check, roll 1d10 and add it to the check instead of healing with Second Wind. Spend a use of Second Wind only if the new total succeeds.",
  "Tactical Shift": "When you activate Second Wind with a Bonus Action, you can move up to half your Speed without provoking Opportunity Attacks.",
  "Tactical Master": "For an attack with a weapon whose mastery you can use, substitute Push, Sap, or Slow for that weapon’s mastery property.",
  "Studied Attacks": "After missing a creature with an attack roll, you have Advantage on the next attack roll against that creature before your next turn ends.",
  "Paladin's Smite": "Divine Smite is always prepared. Once per Long Rest you can cast it without spending a spell slot. Cast through the spell sheet after a qualifying hit, including the spell’s Bonus Action requirement.",
  "Faithful Steed": "Find Steed is always prepared. Once per Long Rest you may cast it without spending a spell slot.",
  "Abjure Foes": "As a Magic action, spend one use of Paladin Channel Divinity. Present your Holy Symbol or weapon and choose visible creatures within 60 feet, up to your Charisma modifier (minimum one). Each makes a Wisdom save against your Paladin spell save DC or is Frightened for 1 minute or until damaged. While Frightened this way, each can do only one of moving, taking an action, or taking a Bonus Action on its turn.",
  "Radiant Strikes": "When you hit with an attack roll using a melee weapon or Unarmed Strike, the target takes an additional 1d8 Radiant damage.",
  "Restoring Touch": "When using Lay on Hands, spend 5 HP from the healing pool per condition removed to end Blinded, Charmed, Deafened, Frightened, Paralyzed, or Stunned on the touched creature. Those points do not heal HP.",
  "Aura Expansion": "Aura of Protection expands to a 30-foot Emanation.",
  "Deft Explorer": "Choose one skill you are proficient in but lack Expertise in; gain Expertise in it. Learn two languages of your choice from the character-creation language tables. The generator selects an eligible skill; language choices are recorded manually.",
  "Roving": "Your Speed increases by 10 feet when not wearing Heavy armor. Your Climb and Swim Speeds equal your Speed.",
  "Tireless": "As a Magic action, gain temporary HP equal to 1d8 + your Wisdom modifier (minimum 1 HP). Uses equal your Wisdom modifier, minimum one, regained on a Long Rest. Each completed Short Rest also reduces your Exhaustion by one level if any.",
  "Relentless Hunter": "Damage cannot break your Concentration on Hunter’s Mark. Other causes of losing Concentration still apply.",
  "Nature's Veil": "As a Bonus Action, gain the Invisible condition until the end of your next turn. Uses equal your Wisdom modifier (minimum one), regained on a Long Rest. Track the duration manually.",
  "Precise Hunter": "You have Advantage on attack rolls against the creature currently marked by your Hunter’s Mark.",
  "Feral Senses": "You gain Blindsight out to 30 feet.",
  "Foe Slayer": "Your Hunter’s Mark damage die becomes a d10 instead of a d6.",

  "Words of Creation": "Power Word Heal and Power Word Kill are always prepared. When you cast either spell, you may also target a second creature within 10 feet of the first target.",
  "Reliable Talent": "On an ability check using a skill or tool proficiency, you can treat a d20 result of 9 or lower as 10. Proficient skill rolls on the sheet apply this minimum; resolve tool checks manually.",
  "Infernal Legacy": "Resist fire damage and know Fire Bolt. At character level 3, gain Hellish Rebuke; at level 5, gain Darkness. Keep unlocked leveled spells prepared; each has a free cast recovered on a long rest, or can be cast with suitable slots. Choose Intelligence, Wisdom, or Charisma for your legacy spells.",
  "Halfling Nimbleness": "Pass through a creature's occupied space if it is at least one size larger than you; you cannot stop in that space. Apply other movement rules and confirm the path with the DM.",
  Trance: "You need no sleep and magic cannot put you to sleep. Finish a long rest by spending 4 hours in meditation while conscious. Track elapsed time at the table."
};
Object.assign(FEAT_DESC, {
  "Dwarven Toughness": "Increase your maximum hit points by 1 at character level 1 and by another 1 whenever you gain a character level, including multiclass levels. Included in maximum HP.", "Dwarven Armor Training": "Proficiency with light and medium armor.",
  "Elf Weapon Training": "Proficiency with longswords, shortswords, shortbows and longbows.", "High Elf Cantrip": "One wizard cantrip of your choice, cast with INT.",
  "Fleet of Foot": "Base walking speed of 35 ft (included).", "Mask of the Wild": "You may attempt to hide in light natural obscurity, including foliage, heavy rain, falling snow or mist. Confirm the surroundings and resolve the Hide attempt at the table.",
  "Superior Darkvision 120 ft": "See 120 ft in dim light as if bright, and in darkness in shades of grey.",
  "Sunlight Sensitivity": "Apply disadvantage to your attack roll if you or your target are in direct sunlight. Apply disadvantage to a sight-based Wisdom (Perception) check if you or what you are trying to see are in direct sunlight.",
  "Drow Magic": "Know Dancing Lights. At character level 3 gain one innate Faerie Fire cast, and at level 5 gain one innate Darkness cast. Recover each after a long rest; Charisma is the spellcasting ability.",
  "Drow Weapon Training": "Proficiency with rapiers, shortswords and hand crossbows.",
  "Naturally Stealthy": "You may attempt to hide when the only obscurity is a creature at least one size larger than you. Confirm the situation and resolve the Hide attempt with the DM.",
  "Stout Resilience": "Advantage on saves against poison; resistance to poison damage.",
  "Natural Illusionist": "Minor Illusion cantrip, cast with INT.", "Speak with Small Beasts": "Use sounds and gestures to communicate simple ideas to beasts of Small size or smaller. Resolve their understanding and reactions with the DM; this does not grant a spell.",
  "Artificer's Lore": "For an Intelligence (History) check concerning a magical item, alchemical object or technological device, use twice your proficiency bonus in place of the normal proficiency contribution. Use the dedicated History action on the sheet.",
  Tinker: "Gain proficiency with tinker's tools. Spend an hour using them and materials valued at 10 gp to make a Tiny device (AC 5, 1 HP), with no more than three functioning at once. A toy travels 5 feet in a random direction each of your turns while on the ground and makes suitable noises; a fire starter uses an action to light a candle, torch or campfire; a music box plays one tune until finished or closed. A device stops after 24 hours unless maintained for an hour, or if you dismantle it using an action. Recover the materials when it stops or is dismantled. Advance elapsed game hours on the sheet and record maintenance; confirm materials and physical effects at the table.",
  "Variant: Bonus Skill": "Choose proficiency in one skill in addition to class and background skills.", "Variant: Feat": "With the DM's permission to use Variant Human, select one feat for which you qualify at character level 1. Choose it in the Feats section; it is separate from level-up feats.",
  "Celestial Resistance": "Resistance to necrotic and radiant damage.", "Healing Hands": "As a Magic action, touch a creature and restore hit points equal to a roll of as many d4s as your proficiency bonus. Recover this use after a long rest.",
  "Light Bearer": "Light cantrip, cast with CHA.", "Celestial Revelation": "From level 3, transform for a minute as a bonus action: spectral wings, searing radiance or a necrotic shroud.",
  "Draconic Flight": "At character level 5, use a bonus action to sprout spectral wings and gain a Fly Speed equal to your Speed. The wings last 10 minutes, until you dismiss them with no action, or until you are incapacitated. Once per long rest.",
  "Darkvision 120 ft": "See 120 ft in dim light as if bright, and in darkness in shades of grey.",
  "Drow Lineage": "Darkvision extends to 120 feet; know Dancing Lights. At character level 3, gain Faerie Fire; at level 5, gain Darkness. Keep unlocked leveled spells prepared; each has a free cast recovered after a long rest, or can be cast with suitable slots. Choose Intelligence, Wisdom, or Charisma for these spells.",
  "High Elf Lineage": "Prestidigitation (swap for another wizard cantrip each long rest); Detect Magic at 3rd, Misty Step at 5th.",
  "Wood Elf Lineage": "Walking speed is 35 feet; know Druidcraft. At character level 3, gain Longstrider; at level 5, gain Pass without Trace. Keep unlocked leveled spells prepared; each has a free cast recovered after a long rest, or can be cast with suitable slots. Choose Intelligence, Wisdom, or Charisma for these spells.",
  "Gnomish Cunning": "Advantage on INT, WIS and CHA saving throws.",
  "Forest Gnome Lineage": "Minor Illusion cantrip; Speak with Animals proficiency-bonus times per long rest.",
  "Rock Gnome Lineage": "Mending and Prestidigitation cantrips; build tiny clockwork devices.",
  "Giant Ancestry": "A boon from your giant heritage (listed below), usable proficiency-bonus times per long rest.",
  "Cloud's Jaunt": "Bonus action: teleport up to 30 ft to an unoccupied space you can see.", "Fire's Burn": "After dealing damage with a hit from an attack roll, you can add 1d10 fire damage to that target.",
  "Frost's Chill": "After a damaging attack hit, add 1d6 cold damage and reduce the target’s speed by 10 ft until your next turn begins.", "Hill's Tumble": "After a damaging attack hit against a Large or smaller creature, you can make it prone.",
  "Stone's Endurance": "Reaction when damaged: reduce the damage by 1d12 + CON.", "Storm's Thunder": "Reaction when a creature within 60 ft damages you: deal it 1d8 thunder damage.",
  "Large Form": "At character level 5, use a bonus action to become Large if there is room. Gain advantage on Strength checks and increase your Speed by 10 feet. The form lasts up to 10 minutes and can be ended without an action. Once per long rest.",
  "Powerful Build": "Advantage to end being grappled; count as one size larger for carrying capacity.",
  Luck: "When you roll a natural 1 on a D20 Test, you may reroll that die once and keep the new roll.",
  "Halfling Nimbleness":"You can move through a larger creature’s space and must end your movement elsewhere.",
  "Naturally Stealthy":"A creature at least one size larger than you can provide enough obscurity for you to try to Hide.",
  Resourceful: "Gain Heroic Inspiration whenever you finish a long rest.", Skillful: "Choose one skill proficiency in addition to your class and background training.",
  Versatile: "Choose an Origin feat in addition to the feat supplied by your background. Select it in the Feats section. It is a level-1 species grant, not an Ability Score Improvement.",
  "Adrenaline Rush": "Dash as a Bonus Action and gain temporary HP equal to your proficiency bonus. Uses equal your proficiency bonus and recover on either a short or long rest.",
  "Otherworldly Presence": "Know Thaumaturgy, using the same Intelligence, Wisdom, or Charisma ability chosen for your fiendish legacy.",
  "Abyssal Legacy": "Resist poison damage and know Poison Spray. At character level 3, gain Ray of Sickness; at level 5, gain Hold Person. Keep unlocked leveled spells prepared; each has a free cast recovered after a long rest, or can be cast with suitable slots. Choose Intelligence, Wisdom, or Charisma for these spells.",
  "Chthonic Legacy": "Resist necrotic damage and know Chill Touch. At character level 3, gain False Life; at level 5, gain Ray of Enfeeblement. Keep unlocked leveled spells prepared; each has a free cast recovered after a long rest, or can be cast with suitable slots. Choose Intelligence, Wisdom, or Charisma for these spells."
});
/* Full rules text for class features, opened by clicking a feature on a character sheet.
   Written to cover both rule sets; where the 2024 rules differ the text says so. */
const FEAT_FULL = {
  // Barbarian
  Rage: "On your turn you can enter a rage as a bonus action, if you aren't wearing heavy armor. While raging you have advantage on Strength checks and Strength saving throws, you add your rage damage bonus to damage rolls of melee attacks that use Strength, and you have resistance to bludgeoning, piercing and slashing damage. You can't cast spells or concentrate on them while raging. The rage lasts 1 minute (2024: until the end of your next turn, extended each turn you attack, force a save or take a bonus action to extend it, up to 10 minutes). It ends early if you are knocked unconscious, don heavy armor, or (2014) end a turn without having attacked or taken damage since your last turn. Rages are regained on a long rest (2024: you also regain one on a short rest).",
  "Unarmored Defense": "While you are not wearing armor, your Armor Class equals 10 + your Dexterity modifier + your Constitution modifier (Barbarian) or Wisdom modifier (Monk). A barbarian can still use a shield and keep this benefit; a monk loses it when using a shield.",
  "Reckless Attack": "When you make your first attack on your turn, you can decide to attack recklessly. Doing so gives you advantage on melee weapon attack rolls using Strength during this turn (2024: all attack rolls using Strength), but attack rolls against you have advantage until your next turn.",
  "Danger Sense": "You have advantage on Dexterity saving throws against effects you can see, such as traps and spells. You don't gain this benefit while blinded, deafened or incapacitated.",
  "Primal Path": "At 3rd level you choose a path that shapes the nature of your rage, such as the Path of the Berserker. It grants features at 3rd, 6th, 10th and 14th level.",
  "Extra Attack": "You can attack twice, instead of once, whenever you take the Attack action on your turn. If you also have the Extra Attack feature from another class, the two don't add together.",
  "Extra Attack (2)": "You can attack three times, instead of once, whenever you take the Attack action on your turn.",
  "Extra Attack (3)": "You can attack four times, instead of once, whenever you take the Attack action on your turn.",
  "Fast Movement": "Your speed increases by 10 feet while you aren't wearing heavy armor.",
  "Feral Instinct": "You have advantage on initiative rolls. In the 2014 rules, if you are surprised at the start of combat and aren't incapacitated, you can act normally on your first turn as long as you enter your rage before doing anything else.",
  "Brutal Critical": "When you score a critical hit with a melee weapon attack, roll one additional weapon damage die and add it to the extra damage of the critical hit. This rises to two additional dice at 13th level and three at 17th. (2024: replaced by Brutal Strike — forgo advantage on a Reckless Attack to deal an extra 1d10 damage and add a Forceful Blow or Hamstring Blow effect.)",
  "Relentless Rage": "If you drop to 0 hit points while raging and don't die outright, you can make a DC 10 Constitution saving throw. On a success you drop to 1 hit point instead (2024: to twice your barbarian level). Each time you use this feature after the first, the DC rises by 5; it resets to 10 after a short or long rest.",
  "Persistent Rage": "Your rage is so fierce that it ends early only if you fall unconscious or you choose to end it. In the 2024 rules you also regain all expended rages when you roll initiative, once per long rest, and your rage lasts 10 minutes without needing to be extended.",
  "Indomitable Might": "If your total for a Strength check (2024: or Strength saving throw) is less than your Strength score, you can use that score in place of the total.",
  "Primal Champion": "You embody the power of the wilds. Your Strength and Constitution scores increase by 4, and your maximum for those scores is now 24.",
  // Spellcasting (shared)
  Spellcasting: "You can cast spells from your class's spell list. Cantrips can be cast at will. To cast a spell of 1st level or higher you expend a spell slot of that level or higher; you regain all expended slots when you finish a long rest. Your spellcasting ability sets your spell save DC (8 + proficiency bonus + ability modifier) and your spell attack bonus (proficiency bonus + ability modifier), both shown under Attacks & Spellcasting. Prepared casters choose their spells from the class list after each long rest; known casters change them when they gain a level. Use the slot counters on this sheet to track what you've spent.",
  // Bard
  "Bardic Inspiration": "As a bonus action, choose one creature other than yourself within 60 feet that can hear you. It gains a Bardic Inspiration die (d6, rising to d8 at 5th level, d10 at 10th and d12 at 15th). Once within the next 10 minutes (2024: within the next hour) it can roll the die and add the number to one ability check, attack roll or saving throw — after seeing its roll but before knowing whether it succeeds (2024: after failing the roll). You can use this a number of times equal to your Charisma modifier (minimum once), and regain the uses on a long rest (on a short rest too from 5th level).",
  "Jack of All Trades": "You can add half your proficiency bonus, rounded down, to any ability check you make that doesn't already include your proficiency bonus. This is already counted in the skill numbers on this sheet.",
  "Song of Rest": "If you or any friendly creatures who can hear your performance regain hit points by spending Hit Dice during a short rest, each of those creatures regains an extra 1d6 hit points (1d8 at 9th level, 1d10 at 13th, 1d12 at 17th). Not in the 2024 rules.",
  "Bard College": "At 3rd level you join a bard college, such as the College of Lore, which grants features at 3rd, 6th and 14th level.",
  Expertise: "Choose two skills you are proficient in. Your proficiency bonus is doubled for any ability check that uses either of them. Skills with expertise are marked ★ on this sheet. Bards gain two more at 10th level; rogues gain two at 1st and two more at 6th.",
  "Font of Inspiration": "You regain all expended uses of Bardic Inspiration when you finish a short or long rest.",
  Countercharm: "As an action you can start a performance that lasts until the end of your next turn. During that time you and friendly creatures within 30 feet have advantage on saving throws against being frightened or charmed. (2024: as a reaction when you or an ally within 30 feet fails a save against being charmed or frightened, the creature can reroll with advantage.)",
  "Magical Secrets": "You learn two spells of your choice from any class's spell list (more at 14th and 18th level). They count as bard spells for you. In the 2024 rules you can instead prepare spells from the bard, cleric, druid and wizard lists whenever you change your prepared spells.",
  "Superior Inspiration": "When you roll initiative and have no uses of Bardic Inspiration left, you regain one use (2024: you regain expended uses until you have two).",
  // Cleric
  "Divine Domain": "At 1st level (2024: 3rd level) you choose a domain related to your deity, such as Life or Light. It grants domain spells that are always prepared and features at several levels.",
  "Channel Divinity": "You can channel divine energy directly from your deity to fuel magical effects. Every cleric can Turn Undead: as an action, each undead within 30 feet that can see or hear you makes a Wisdom saving throw against your spell save DC; on a failure it is turned for 1 minute, spending its turns moving away from you. Your domain adds more options, and the 2024 rules add Divine Spark (heal or deal radiant/necrotic damage of 1d8 + Wisdom modifier, more dice at higher levels). Clerics have one use (two at 6th level, three at 18th) and regain them on a short or long rest; in the 2024 rules you have two uses, regain one on a short rest and all on a long rest. Paladins gain Channel Divinity from their Sacred Oath.",
  "Destroy Undead": "When an undead fails its saving throw against your Turn Undead, it is instantly destroyed if its challenge rating is at or below a threshold: CR 1/2 at 5th level, 1 at 8th, 2 at 11th, 3 at 14th and 4 at 17th. (2024: Sear Undead — a turned undead also takes radiant damage equal to a number of d8s equal to your Wisdom modifier.)",
  "Divine Intervention": "You can call on your deity to intervene on your behalf. In the 2014 rules, describe the help you seek and roll percentile dice: if you roll equal to or lower than your cleric level, your deity intervenes; afterwards you can't use this again for 7 days (on a failure, until your next long rest). At 20th level it succeeds automatically. In the 2024 rules you can cast any cleric spell of 5th level or lower without a slot or components once per long rest.",
  // Druid
  Druidic: "You know Druidic, the secret language of druids. You can speak it and use it to leave hidden messages; others spot the message with a DC 15 Wisdom (Perception) check but can't decipher it without magic.",
  "Wild Shape": "As an action (2024: a bonus action) you can magically assume the shape of a beast you have seen before. The maximum challenge rating is 1/4 with no flying or swimming speed at 2nd level, 1/2 with no flying speed at 4th, and 1 at 8th. You stay in that form for hours equal to half your druid level, keep your own Intelligence, Wisdom and Charisma, and use the beast's hit points (2014) or gain temporary hit points equal to your druid level (2024). You can use this twice and regain uses on a short or long rest (2024: two uses, three at 6th, four at 17th; regain one on a short rest and all on a long rest).",
  "Druid Circle": "At 2nd level (2024: 3rd level) you choose a druid circle, such as the Circle of the Land or the Moon, which grants features at several levels.",
  "Timeless Body": "The primal magic you wield slows your aging. For every 10 years that pass, your body ages only 1 year.",
  "Beast Spells": "You can cast many of your druid spells in any shape you assume using Wild Shape, performing the somatic and verbal components, though you can't provide material components.",
  Archdruid: "You can use Wild Shape an unlimited number of times. You can also ignore the verbal and somatic components of your druid spells, and material components that lack a cost and aren't consumed. (2024: you regain a Wild Shape use when you roll initiative with none left, and can convert Wild Shape uses into spell slots.)",
  // Fighter
  "Fighting Style": "You adopt a style of fighting as your specialty, such as Archery (+2 to ranged weapon attack rolls), Defense (+1 AC while wearing armor), Dueling (+2 damage with a one-handed melee weapon and no other weapon), Great Weapon Fighting (reroll 1s and 2s on damage with two-handed weapons; 2024: treat them as 3s), Protection (impose disadvantage on an attack against an adjacent ally while you hold a shield) or Two-Weapon Fighting (add your ability modifier to the off-hand attack's damage). Note your choice under Features.",
  "Second Wind": "You have a limited well of stamina. On your turn you can use a bonus action to regain hit points equal to 1d10 + your fighter level. You can use it once per short or long rest (2024: two uses, three at 4th level and four at 10th; regain one on a short rest and all on a long rest).",
  "Action Surge": "On your turn you can take one additional action. Once you use this feature you must finish a short or long rest before you can use it again. From 17th level you can use it twice before a rest, but only once on the same turn.",
  "Martial Archetype": "At 3rd level you choose an archetype that shapes your fighting technique, such as the Champion or Battle Master. It grants features at 3rd, 7th, 10th, 15th and 18th level.",
  Indomitable: "You can reroll a saving throw that you fail, and must use the new roll (2024: adding your fighter level to it). You can use this once per long rest, twice from 13th level and three times from 17th.",
  // Monk
  "Martial Arts": "While you are unarmed or wielding only monk weapons and aren't wearing armor or a shield, you can use Dexterity instead of Strength for unarmed strikes and monk weapons, you roll your Martial Arts die in place of their normal damage (d4 rising to d10 in 2014; d6 rising to d12 in 2024), and when you take the Attack action with them you can make one unarmed strike as a bonus action.",
  Ki: "You can spend ki points (2024: Focus Points) to fuel special techniques. You have points equal to your monk level and regain them all on a short or long rest. Flurry of Blows: after you take the Attack action, spend 1 point to make two unarmed strikes as a bonus action. Patient Defense: spend 1 point to take the Dodge action as a bonus action (2024: Disengage for free, or Disengage and Dodge for 1 point). Step of the Wind: spend 1 point to take the Disengage or Dash action as a bonus action, and your jump distance is doubled for the turn. Your ki save DC is 8 + proficiency bonus + Wisdom modifier.",
  "Unarmored Movement": "Your speed increases by 10 feet while you aren't wearing armor or wielding a shield, rising to +15 at 6th level, +20 at 10th, +25 at 14th and +30 at 18th. From 9th level you can move along vertical surfaces and across liquids on your turn without falling.",
  "Monastic Tradition": "At 3rd level you commit to a monastic tradition, such as the Way of the Open Hand, which grants features at 3rd, 6th, 11th and 17th level.",
  "Deflect Missiles": "When you are hit by a ranged weapon attack, you can use your reaction to reduce the damage by 1d10 + your Dexterity modifier + your monk level. If you reduce it to 0, you can catch the missile and spend 1 ki point to throw it back as part of the same reaction (2024: Deflect Attacks works on melee attacks too, and the redirected attack deals two Martial Arts dice + Dexterity modifier).",
  "Slow Fall": "You can use your reaction when you fall to reduce any falling damage you take by an amount equal to five times your monk level.",
  "Stunning Strike": "When you hit another creature with a melee weapon attack (2024: with a monk weapon or unarmed strike), you can spend 1 ki point to attempt a stunning strike. The target must succeed on a Constitution saving throw against your ki save DC or be stunned until the end of your next turn (2024: on a success its speed is halved and the next attack against it has advantage). In the 2024 rules you can use it only once per turn.",
  Evasion: "When you are subjected to an effect that allows a Dexterity saving throw for half damage, you take no damage on a success and only half damage on a failure. You can't use this while incapacitated.",
  "Stillness of Mind": "You can use your action to end one effect on yourself that is causing you to be charmed or frightened. (2024: replaced by Self-Restoration, which ends the effect at the end of your turn for free.)",
  "Purity of Body": "Your mastery of the ki flowing through you makes you immune to disease and poison.",
  "Diamond Soul": "You gain proficiency in all saving throws. When you fail a saving throw, you can spend 1 ki point to reroll it and take the second result.",
  "Empty Body": "You can spend 4 ki points to become invisible for 1 minute, gaining resistance to all damage except force damage. For 8 ki points you can cast astral projection on yourself without material components. (2024: Superior Defense — spend 3 Focus Points to gain resistance to all damage except force for 1 minute.)",
  "Perfect Self": "When you roll initiative and have no ki points remaining, you regain 4 ki points. (2024: your Dexterity and Wisdom rise by 4, to a maximum of 25.)",
  // Paladin
  "Divine Sense": "As an action you can sense the location of any celestial, fiend or undead within 60 feet that is not behind total cover, and any place or object consecrated or desecrated there. You can use it a number of times equal to 1 + your Charisma modifier per long rest. (2024: an option of your Channel Divinity.)",
  "Lay on Hands": "You have a pool of healing power equal to five times your paladin level, restored on a long rest. As an action (2024: a bonus action) you can touch a creature and restore any number of hit points from the pool. Alternatively you can spend 5 points from the pool to cure the target of one disease or neutralize one poison affecting it.",
  "Divine Smite": "When you hit a creature with a melee weapon attack, you can expend a spell slot to deal radiant damage in addition to the weapon's damage: 2d8 for a 1st-level slot plus 1d8 for each slot level above 1st, to a maximum of 5d8. The damage rises by 1d8 against undead or fiends. (2024: Divine Smite is a spell you always have prepared, cast as a bonus action right after you hit, and once per long rest you can cast it without a slot.)",
  "Divine Health": "The divine magic flowing through you makes you immune to disease.",
  "Sacred Oath": "At 3rd level you swear an oath, such as the Oath of Devotion, which grants oath spells, Channel Divinity options and features at 3rd, 7th, 15th and 20th level.",
  "Aura of Protection": "Whenever you or a friendly creature within 10 feet of you must make a saving throw, it gains a bonus equal to your Charisma modifier (minimum +1). You must be conscious. The range grows to 30 feet at 18th level.",
  "Aura of Courage": "You and friendly creatures within 10 feet of you can't be frightened while you are conscious. The range grows to 30 feet at 18th level.",
  "Improved Divine Smite": "Whenever you hit a creature with a melee weapon, it takes an extra 1d8 radiant damage. (2024: Radiant Strikes, the same benefit for melee weapons and unarmed strikes.)",
  "Cleansing Touch": "You can use your action to end one spell on yourself or on one willing creature that you touch. You can use it a number of times equal to your Charisma modifier (minimum once) per long rest.",
  // Ranger
  "Favored Enemy": "In the 2014 rules, choose a type of favored enemy (such as beasts or undead); you have advantage on Wisdom (Survival) checks to track them and Intelligence checks to recall information about them, and you learn one of their languages. More types at 6th and 14th level. In the 2024 rules you always have Hunter's Mark prepared and can cast it without a spell slot twice per long rest (three at 5th level, four at 9th, five at 13th, six at 17th).",
  "Natural Explorer": "Choose a favored terrain. While traveling in it for an hour or more, difficult terrain doesn't slow your group, you can't become lost except by magic, you remain alert while doing other things, you can move stealthily at a normal pace when alone, you find twice as much food, and you learn exact numbers of tracked creatures. More terrains at 6th and 10th level. (2024: replaced by Deft Explorer — expertise in one skill and two languages.)",
  "Ranger Archetype": "At 3rd level you choose an archetype, such as the Hunter, which grants features at 3rd, 7th, 11th and 15th level.",
  "Primeval Awareness": "You can spend a ranger spell slot to focus your awareness on the region around you. For 1 minute per level of the slot you can sense whether aberrations, celestials, dragons, elementals, fey, fiends and undead are within 1 mile (6 miles in your favored terrain). Not in the 2024 rules.",
  "Land's Stride": "Moving through nonmagical difficult terrain costs you no extra movement, and you can pass through nonmagical plants without being slowed or harmed by thorns. You have advantage on saving throws against plants created or manipulated by magic.",
  "Hide in Plain Sight": "You can spend 1 minute creating camouflage for yourself. Until you move or take an action or reaction, you gain +10 to Dexterity (Stealth) checks while pressed against a solid surface. (2024: replaced by Nature's Veil — become invisible until the end of your next turn as a bonus action.)",
  Vanish: "You can use the Hide action as a bonus action on your turn, and you can't be tracked by nonmagical means unless you choose to leave a trail.",
  "Feral Senses": "You gain preternatural senses. In the 2014 rules, attacking a creature you can't see doesn't impose disadvantage, and you are aware of invisible creatures within 30 feet that aren't hidden from you. In the 2024 rules you gain blindsight with a range of 30 feet.",
  "Foe Slayer": "Once on each of your turns you can add your Wisdom modifier to the attack roll or the damage roll of an attack you make against one of your favored enemies. (2024: the damage die of your Hunter's Mark becomes a d10.)",
  // Rogue
  "Sneak Attack": "Once per turn, you can deal extra damage to one creature you hit with an attack if you have advantage on the attack roll. The attack must use a finesse or a ranged weapon. You don't need advantage if another enemy of the target is within 5 feet of it, that enemy isn't incapacitated, and you don't have disadvantage. The extra damage is shown under Abilities and grows by 1d6 every odd rogue level.",
  "Thieves' Cant": "You know thieves' cant, a secret mix of dialect, jargon and code that lets you hide messages in seemingly normal conversation, plus a set of secret signs and symbols for short messages such as whether an area is dangerous.",
  "Cunning Action": "Your quick thinking and agility let you move and act quickly. You can take a bonus action on each of your turns to take the Dash, Disengage or Hide action.",
  "Roguish Archetype": "At 3rd level you choose an archetype, such as the Thief, Assassin or Arcane Trickster, which grants features at 3rd, 9th, 13th and 17th level.",
  "Uncanny Dodge": "When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack's damage against you.",
  "Reliable Talent": "Whenever you make an ability check that lets you add your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10.",
  Blindsense: "If you are able to hear, you are aware of the location of any hidden or invisible creature within 10 feet of you. Not in the 2024 rules.",
  "Slippery Mind": "You have acquired greater mental strength. You gain proficiency in Wisdom saving throws (2024: and Charisma saving throws).",
  Elusive: "You are so evasive that attackers rarely gain the upper hand against you. No attack roll has advantage against you while you aren't incapacitated.",
  "Stroke of Luck": "If your attack misses a target within range, you can turn the miss into a hit. Alternatively, if you fail an ability check, you can treat the d20 roll as a 20. Once you use this feature you can't use it again until you finish a short or long rest.",
  // Sorcerer
  "Sorcerous Origin": "At 1st level (2024: 3rd level) you choose the source of your innate magic, such as Draconic Bloodline or Wild Magic, which grants features at several levels.",
  "Font of Magic": "You have sorcery points equal to your sorcerer level, regained on a long rest. As a bonus action you can turn an unexpended spell slot into sorcery points equal to the slot's level, or spend points to create a slot: 2 points for a 1st-level slot, 3 for 2nd, 5 for 3rd, 6 for 4th and 7 for 5th. You can't create slots above 5th level, and created slots vanish on a long rest.",
  Metamagic: "You learn two Metamagic options (more at 10th and 17th level) that let you twist your spells by spending sorcery points, such as Careful Spell (protect allies from your area spells, 1 point), Distant Spell (double the range, 1 point), Empowered Spell (reroll damage dice, 1 point), Extended Spell (double the duration, 1 point), Heightened Spell (one target has disadvantage on its first save, 3 points), Quickened Spell (cast as a bonus action, 2 points), Subtle Spell (no verbal or somatic components, 1 point) and Twinned Spell (target a second creature, points equal to the spell's level). Usually only one option per spell.",
  "Sorcerous Restoration": "You regain 4 expended sorcery points whenever you finish a short rest (2024: once per long rest, regain sorcery points up to half your sorcerer level when you finish a short rest).",
  // Warlock
  "Otherworldly Patron": "At 1st level (2024: 3rd level) you strike a bargain with an otherworldly being, such as the Archfey, the Fiend or the Great Old One. Your patron grants expanded spells and features at several levels.",
  "Pact Magic": "Your arcane research and the magic bestowed by your patron give you spells. You have a small number of spell slots, all of the same level, and you regain all of them when you finish a short or long rest. The number and level of your slots are shown under Attacks & Spellcasting. Charisma is your spellcasting ability.",
  "Eldritch Invocations": "You learn fragments of forbidden knowledge that grant lasting magical abilities, such as Agonizing Blast (add Charisma to eldritch blast damage), Armor of Shadows (cast mage armor at will) or Devil's Sight (see in magical darkness to 120 feet). You learn two at 2nd level (2024: one at 1st) and more as you level; you can swap one when you gain a level. Note yours under Features.",
  "Pact Boon": "At 3rd level your patron grants a gift: Pact of the Chain (an improved familiar), Pact of the Blade (summon a magic weapon you are proficient with) or Pact of the Tome (a Book of Shadows with three extra cantrips). In the 2024 rules these are Eldritch Invocations.",
  "Mystic Arcanum": "Your patron grants a magical secret: choose one 6th-level warlock spell. You can cast it once without a spell slot and regain the ability on a long rest. You gain a 7th-level spell at 13th level, an 8th-level at 15th and a 9th-level at 17th, each usable once per long rest.",
  "Eldritch Master": "You can spend 1 minute entreating your patron to regain all your expended Pact Magic spell slots. Once you do so, you must finish a long rest before you can do it again. (2024: your Magical Cunning restores all your slots instead of half.)",
  // Wizard
  "Arcane Recovery": "Once per day when you finish a short rest, you can choose expended spell slots to recover. The slots can have a combined level equal to or less than half your wizard level (rounded up), and none of them can be 6th level or higher.",
  "Arcane Tradition": "At 2nd level (2024: 3rd level) you choose a school of magic, such as Evocation or Abjuration, which grants features at several levels.",
  "Spell Mastery": "Choose a 1st-level and a 2nd-level wizard spell in your spellbook. You can cast those spells at their lowest level without expending a spell slot when you have them prepared. You can change them by studying for 8 hours.",
  "Signature Spells": "Choose two 3rd-level wizard spells in your spellbook as your signature spells. You always have them prepared, they don't count against your prepared spells, and you can cast each once at 3rd level without a spell slot, regaining the ability on a short or long rest."
};
/* ---- species features that arrive at later character levels ----
   [level, spell or null, description]: a spell entry adds "Spell (Trait)" at that level; null means the trait itself
   only switches on at that level, so it is hidden from the level-1 traits until then. */
const RACE_LV = {
  "2014": {
    "Infernal Legacy": [[3, "Hellish Rebuke", "Cast Hellish Rebuke as a 2nd-level spell once per long rest, using CHA."], [5, "Darkness", "Cast Darkness once per long rest, using CHA."]],
    "Drow Magic": [[3, "Faerie Fire", "Cast Faerie Fire once per long rest, using CHA."], [5, "Darkness", "Cast Darkness once per long rest, using CHA."]]
  },
  "2024": {
    "Celestial Revelation": [[3, null]], "Draconic Flight": [[5, null]], "Large Form": [[5, null]],
    "Drow Lineage": [[3, "Faerie Fire"], [5, "Darkness"]], "High Elf Lineage": [[3, "Detect Magic"], [5, "Misty Step"]], "Wood Elf Lineage": [[3, "Longstrider"], [5, "Pass without Trace"]],
    "Abyssal Legacy": [[3, "Ray of Sickness"], [5, "Hold Person"]], "Chthonic Legacy": [[3, "False Life"], [5, "Ray of Enfeeblement"]], "Infernal Legacy": [[3, "Hellish Rebuke"], [5, "Darkness"]]
  }
};
Object.entries(RACE_LV["2014"]).forEach(([t, l]) => l.forEach(([, sp, d]) => { if (sp) FEAT_DESC[`${sp} (${t})`] = d; }));
Object.entries(RACE_LV["2024"]).forEach(([t, l]) => l.forEach(([, sp]) => { if (sp) FEAT_DESC_2024[`${sp} (${t})`] = `You always have ${sp} prepared. Cast it once per long rest without a spell slot, or with any spell slots you have.`; }));
// Features a character's species gives by `lv`, and the traits that stay hidden until their level.
function raceLevelFeats(ed, race, traits, lv) {
  const feats = [], hidden = new Set(), M = RACE_LV[ed] || {};
  (traits || []).forEach(t => (M[t] || []).forEach(([l, sp]) => { if (!sp) hidden.add(t); if (lv >= l) feats.push({ l, f: sp ? `${sp} (${t})` : t, race: true }); }));
  const hb = speciesCatalogEntry(ed,race);
  if (hb) (hb.traits || []).filter(t => t.n && (+t.l || 1) > 1).forEach(t => { hidden.add(t.n); if (lv >= +t.l) feats.push({ l: +t.l, f: t.n, race: true }); });
  return { feats, hidden };
}
function chosenSubclassFeature(f, c, feature) {
  const cls = feature?.mc || c?.cls;
  const subclass = feature?.mcsub || c?.subclass;
  if (!subclass || (feature && !feature.bookSub && !feature.mcsub && !feature.sub)) return null;
  return subclassFeatureRows(edOf(c),cls,subclass,true,characterSubclassPrinting(c,cls)).find(x=>x.n===f&&(!feature||+x.l===+feature.l));
}
function featDesc(f, c, feature) {
  const ed = edOf(c);
  const cls = feature?.mc || c?.cls;
  const row = chosenSubclassFeature(f, c, feature);
  if (row) return mdTablesToText(row.d || "") + fxNote(row.fx);
  const classRow = classData(ed, cls)?.hbx?.features?.find(x => x.n === f);
  if (classRow?.d) return classRow.d;
  if (f === "Subclass: not chosen yet") return "Pick your subclass with the Choose subclass button on this sheet.";
  if (f.startsWith("Subclass: ")) return subclassDesc(f.slice(10),ed,cls,characterSubclassPrinting(c,cls));
  if (f.startsWith("Background: ")) return bgSummary(edOf(c), f.slice(12));
  { const bf = Object.values(BG_DATA["2014"]).find(B => B.feature[0] === f); if (bf) return `${bf.feature[1]} (From your background.)`; }
  if (f.startsWith("Ability Score Improvement: ")) return "Your choice at this level — already applied to the scores above.";
  if (f.startsWith("Ability Score Improvement")) return "+2 to ability scores at set levels — already applied to the scores above.";
  if (f.startsWith("Feat: ")) { const nm = f.slice(6).replace(/ \(\+.*\)$/, ""), F = featInfo(edOf(c), nm) || featInfo("2014", nm) || featInfo("2024", nm); return F ? F[3] : "A feat taken instead of an Ability Score Improvement. Note its details under Features."; }
  if (f === "Unarmored Defense") return c && c.cls === "Monk" ? "Without armor, AC = 10 + DEX + WIS." : "Without armor, AC = 10 + DEX + CON.";
  const A = c && c.ancestry && DRAGON_ANCESTRY[c.ancestry];
  if (f === "Draconic Ancestry") return A ? `${c.ancestry} dragon: your breath weapon and resistance are ${A.type}.` : "Your dragon color sets your breath weapon and resistance.";
  if (f === "Breath Weapon") return edOf(c) === "2024" ? (A ? `Replace one attack: exhale ${A.type} in a 15 ft cone or 30 ft line (DEX save) — damage and DC under Attacks.` : "Replace one attack with a cone or line of energy; damage and DC under Attacks.") : A ? `Exhale ${A.type} in a ${A.shape} (${A.save} save) — damage and DC under Attacks.` : "Exhale destructive energy; damage and DC under Attacks.";
  if (ed === "2024" && cls === "Barbarian" && !feature?.mc) {
    if (f === "Weapon Mastery") return "Choose 2 kinds of Simple or Martial melee weapons you're proficient with to master (3 at level 4, 4 at level 10). You can use the mastery property of those weapons. After a Long Rest you can change one choice. The attack shows the chosen mastery; adjudicate its target effects manually.";
    if (f === "Improved Brutal Strike" && +feature?.l >= 17) return "Brutal Strike's extra damage rises to 2d10, and you can apply two different Brutal Strike effects to the same hit.";
    if (f === "Improved Brutal Strike") return "Brutal Strike gains two more effects: Staggering Blow (the target has Disadvantage on its next saving throw and can't make Opportunity Attacks until your next turn starts) and Sundering Blow (the next attack roll another creature makes against the target before your next turn gains a +5 bonus; bonuses from several Sundering Blows don't stack).";
  }
  const sd = subFeatDesc(f, c, feature); if (sd) return sd;
  const td = hbTraitDesc(f, c); if (td) return td;
  const lineage = c && PC_RACES[edOf(c)]?.[c.race]?.subs?.[c.sub || c.ancestry];
  const range=darkvisionRange(f);
  if(range)return "Within "+range+" ft, treat dim light as bright light and darkness as dim light. In darkness you see only in "+(lineage?.darkvisionTint||"shades of gray")+".";
  if (lineage?.src && lineage.traits.includes(f)) return lineage.d;
  if (Object.hasOwn(BOOK_LINEAGE_TRAITS, f)) return BOOK_LINEAGE_TRAITS[f];
  if (edOf(c) === "2024" && FEAT_DESC_2024[f]) return FEAT_DESC_2024[f];
  if (f === "Damage Resistance") return A ? `Resistance to ${A.type} damage.` : "Resistance to your ancestry's damage type.";
  return FEAT_DESC[f] || HB_DESC[f] || "";
}
/* The Features & Traits list, shared by both sheets (the Characters tab and My Characters): each feature with where it
   comes from (subclass, multiclass, species, level), then the species traits. My Characters passes edit (features can
   be opened to make choices) and leaves out "Feat: …" entries, which it lists in its own Feats section. */
const featTagOf = (c, f) => { const l = +f.l || 1; /* a number, never markup: sheets can come from another player */ return f.mcsub ? `${esc(f.mcsub)}, ${esc(f.mc)} lv ${l}` : (f.sub || f.bookSub) ? `${esc(c.subclass)}, lv ${l}` : f.mc ? `${esc(f.mc)} lv ${l}` : (f.race ? esc(raceLabel(c)) + ", " : "") + "lv " + l; };
function featuresListHTML(c, edit) {
  const feats = (c.feats || []).filter(f => !edit || !String(f.f).startsWith("Feat: "));
  const items = [...feats.map(f => [f.f, () => featTagOf(c, f), f]), ...(c.traits || []).map(t => [t, () => esc(raceLabel(c)), undefined])];
  /* on the editable sheet the entries can be moved (c.order.features; request, 2026-11-29) */
  if (!edit) return `<ul class="plain">${items.map(([f, tag, feature]) => featLi(f, tag(), c, undefined, feature)).join("")}</ul>`;
  const O = orderList(c, "features", items, x => x[0]);
  return `<ul class="plain">${O.map(([[f, tag, feature], key], at) => featLi(f, tag(), c, true, feature, orderBtns("features", key, at, O.length), key)).join("")}</ul>`;
}
function featLi(f, tag, c, edit, feature, move = "", key = "") {
  const d = featDesc(f, c, feature), full = subFeatDesc(f, c) || chosenSubclassFeature(f, c, feature) ? "" : FEAT_FULL[f];
  const shown = c?.subclass && String(f).endsWith(` (${c.subclass})`) ? String(f).slice(0, -(c.subclass.length + 3)) : f; /* the book names add "(College of X)" only to tell same-named features apart */
  const head = `<b>${esc(shown)}</b> <span class="muted" style="font-size:13px">(${tag})</span>${d ? `<div class="ft-desc">${esc(d)}</div>` : ""}${edit ? featureChoiceHTML(c, f) : ""}`;
  const row = key ? ` data-orow="features" data-okey="${esc(key)}"` : "";
  return full ? `<li class="ft-li"${row}>${move}<details><summary title="Show the full description">${head}</summary><div class="ft-full">${esc(full)}</div>${conditionLinksHTML(edOf(c), full)}</details></li>` : `<li${row}>${move}<div class="ft-body">${head}</div></li>`;
}

function dwarfBookOverview(ed) {
  const revised = ed === "2024";
  return {
    intro: revised
      ? "The revised lore traces dwarves to a forge deity who shaped them from the earth and gave them a connection to stone and metal. Early dwarf communities carved their homes into mountains and below ground, and stories of their struggles with giants and creatures of the Underdark became part of their legends."
      : "The legacy rules introduce dwarves as long-lived, hardy people associated with mountains, underground halls, and the skilled working of stone and metal. The traditions of a clan and the stories passed down across generations can give a dwarf adventurer a strong connection to home.",
    detailTitle: "Appearance",
    detail: revised
      ? "The chapter describes dwarves as compact and often bearded. The species entry gives them a typical height of about four to five feet."
      : "Dwarves are typically four to five feet tall and have a stocky build. The book describes hair and skin tones that vary, and notes the particular care many dwarves give to their beards.",
    source: revised ? "https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#Dwarf" : "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races#Dwarf",
    sourceLabel: revised ? "2024 Basic Rules: Dwarf" : "2014 Basic Rules: Dwarf"
  };
}

const REVISED_CORE_SPECIES_OVERVIEWS = {
  Dragonborn: [
    "The revised book offers more than one account of how dragonborn first came from dragon eggs. The stories disagree about the role of dragon gods, but in each case the dragonborn’s appearance preserves a visible connection to dragon ancestry.",
    "Dragonborn stand on two legs and resemble wingless dragons. The book describes scales, a sturdy build, bright eyes and horns; coloration and other features reflect their draconic ancestry. The entry gives a typical height of about five to seven feet."
  ],
  Elf: [
    "In the revised creation story, Corellon’s first elves could change forms. After losing that ability, elves withdrew to the Feywild and eventually traveled to other planes. Environments that they inhabit across generations shape the magic associated with lineages such as drow, high elves and wood elves.",
    "The book describes pointed ears and no facial or body hair. Elves have long lives and rest through a conscious trance rather than sleep. The appearance and magic of a lineage need not indicate that an individual elf lives in the environment associated with that lineage."
  ],
  Gnome: [
    "Gnomish stories trace the first gnomes to gods of invention, illusion and underground life. Early communities kept out of sight in woods and burrows, deterring predators with traps and winding tunnels. Their gods taught them magic that eventually gave rise to the forest and rock lineages.",
    "Gnomes generally stand three to four feet tall, with large eyes and pointed ears. A lifespan of about 425 years gives them time to pursue many interests. The book even pictures a roof-loving gnome finding a little shelter under a hat."
  ],
  Goliath: [
    "Goliaths descend from giants and inherit supernatural favors tied to that ancestry. Some can use their gift to move in an instant or weather a heavy blow, and experienced goliaths can briefly grow much larger. Goliaths have made their own way apart from the wars of giantkind.",
    "A goliath typically stands seven to eight feet tall. Details can echo the individual’s giant kin: the chapter gives stone and fire giants as examples of different family resemblances, rather than assigning every goliath a single look."
  ],
  Halfling: [
    "The revised lore connects halflings with gods associated with home and community, and takes their famous luck seriously. It also describes curious travelers and many kinds of halfling communities, so the species is not limited to village life.",
    "The book’s species entry gives a typical height of about two to three feet. Their compact size helps them move through crowds and tight spaces. It does not require a particular outfit or assign a single appearance to every community."
  ],
  Human: [
    "Humans are widespread across the planes, and the book emphasizes how much their ambitions, faiths and ways of life can differ. It leaves their origins unsettled. One story points to an early human gathering in Sigil, the City of Doors, as a possible starting point for their spread.",
    "Humans can resemble any of the people of Earth. The revised game entry offers either a Small human, typically two to four feet tall, or a Medium human, typically four to seven feet tall."
  ],
  Orc: [
    "Orc creation stories credit Gruumsh with gifts that helped the earliest orcs cross open plains, deep caves and dangerous seas. Orcs keep those gifts whether or not they worship him. Tales of their ancestors’ journeys inspire some to seek adventures of their own; others would rather choose a different path.",
    "The revised entry describes most orcs as tall and broad, usually about six to seven feet. Gray skin, sharply tapered ears and protruding lower canine teeth that look like little tusks are typical."
  ],
  Tiefling: [
    "A tiefling’s fiendish legacy comes from a birth in the Lower Planes or from ancestors with ties there. The book distinguishes Abyssal, Chthonic and Infernal legacies. That connection can grant magic, but it does not decide what kind of person the tiefling becomes.",
    "Appearance can reflect a legacy without following a fixed template. Abyssal tieflings may have fur or tusks; Chthonic ones may look corpse-like or take after fiends such as night hags; Infernal tieflings may show tails, spines or gold-colored eyes."
  ]
};
const LEGACY_CORE_SPECIES_OVERVIEWS = {
  Dragonborn: [
    "In the legacy account, dragonborn come from dragon eggs and trace their beginnings to dragons or their gods. They prize their clans and hold themselves responsible for the reputation of the whole clan. An adventurer can bring honor home by mastering a craft or seeking out others worthy of their trust.",
    "These tall, powerfully built dragon kin have clawed hands and feet but neither a tail nor wings. Their fine scales often have a brass or bronze cast, though some individuals show stronger colors linked to their ancestry."
  ],
  Elf: [
    "The legacy rules portray elves as long-lived people drawn to art, magic and the natural world. Generations may pass elsewhere while they perfect a craft or make a decision. The book describes communities hidden in woodlands as well as travelers who share their art, learning or magic with other peoples.",
    "Elves generally have a slight frame and finely defined features. Their skin, hair and eyes cover a wide range, including copper-toned skin, blue or green hair and metallic-looking eyes. The book describes no facial hair and little body hair, with dress often bright and finely made."
  ],
  Gnome: [
    "The legacy chapter presents gnomes as curious people who combine jokes and pranks with serious dedication to their work. Engineers, alchemists and other inventive trades are common examples. Their burrows in wooded hills can be hard to find, with concealed entrances and illusions shielding bright rooms inside.",
    "Many gnomes stand just over three feet tall. The book pictures expressive faces, large noses and fair hair that sticks out in many directions. Elaborate embroidery or a carefully shaped beard can add a flourish to otherwise modest dress."
  ],
  "Half-Elf": [
    "Half-elves in the legacy chapter often navigate communities whose lifespans and expectations differ. Their experiences can lead them into diplomacy, travel, or companionship with other people who have never felt entirely at home in one society.",
    "The book describes a wide range of features and coloring, reflecting both sides of a half-elf’s ancestry. Around five to six feet is common. A half-elf may have an elf parent’s eyes but can also grow a beard."
  ],
  "Half-Orc": [
    "The legacy chapter describes half-orcs growing up where human and orc communities meet. Some become leaders among orcs, while others leave to build a reputation by their own deeds. The stories a character grew up with can give their adventures very different purposes.",
    "Half-orcs can take after either side of their family. The book commonly depicts gray-toned skin and prominent teeth, with heights from five to seven feet. In communities where scars carry meaning, they may be worn as decoration or recall an injury."
  ],
  Halfling: [
    "In the legacy chapter, halflings are practical people who care for their friends and communities. Some live in farming settlements guided by family elders, while others spend their lives on the road or among other peoples. Protecting a friend or simply seeing what lies beyond home can set one on the adventurer’s path.",
    "A typical halfling stands about three feet tall. The book often describes a sturdy build, wavy brown or sandy hair and brown or hazel eyes. Comfortable clothes are favored, often in cheerful colors."
  ],
  Human: [
    "Legacy humans have varied customs and ambitions, and the chapter contrasts their short individual lives with institutions that can last for centuries. A human adventurer might hope to leave something behind that a city, family, order or school will carry on.",
    "The chapter gives no single physical template for humans. Builds and coloring differ widely, and individuals often stand from about five feet to a little over six."
  ],
  Tiefling: [
    "The legacy chapter traces its core tiefling bloodline to a pact that left the influence of Asmodeus on descendants who had no part in making it. Their heritage is visible, and the book explores the challenge of being judged for it rather than for their actions.",
    "Tieflings can look broadly human but have conspicuous horns, a thick tail and pointed canine teeth. The chapter gives several horn shapes and describes eyes of a single solid color without an obvious pupil. Their skin can show human tones or shades of red."
  ]
};

const MPMM_SPECIES_BOOK_OVERVIEWS = {
  "Aarakocra": [5, "Aarakocra trace their origins to the Elemental Plane of Air. In the book’s account, their ancestors served the Wind Dukes of Aaqa and received some of their power over winds. Their descendants still carry traces of that gift.", "From below, an aarakocra in flight can be mistaken for a large bird. Standing upright, they are often about five feet tall, with narrow legs ending in talons, feathered bodies, and heads that may resemble parrots or eagles."],
  "Aasimar": [7, "An aasimar is a mortal touched by the Upper Planes. The book describes both celestial ancestry and an infusion of heavenly power as paths to that connection. It can manifest in ways that bring light, comfort an injured companion, or turn outward in battle.", "Aasimar often resemble their parents. In this printing, signs of their heritage can be subtle: unusual eyes, metallic freckles, an oddly colored shadow, or a faint halo. These are suggestions, not required traits."],
  "Bugbear": [8, "Bugbears are related to goblins and hobgoblins. The Multiverse book traces them to hidden places in the Feywild and tells how they crossed to the Material Plane. The knack for being hard to notice remains even among bugbears who have left the old gods behind.", "They have long arms and legs, coarse hair, sharp teeth and angular ears. Their large build can make it surprising how quietly they move or how small a hiding place they can fit into."],
  "Centaur": [9, "Different centaur peoples come from different realms; the book’s version comes from the Feywild. It describes a magical connection to nature and a way of moving that suits open ground.", "The upper half resembles an elf and can have the same range of complexions. Below the waist the body is that of a horse, with four legs and hooves."],
  "Changeling": [10, "Changelings can reshape their appearance, a gift the book ties to their Feywild origins. Some use a new appearance briefly, while others develop identities that carry their own histories and express a lasting part of who they are.", "Their natural form has a faded look, with little detail to the features. The form someone meets can look quite different because a changeling can choose how they present themselves."],
  "Deep Gnome": [11, "Deep gnomes, also called svirfneblin, live in the Underdark. Its magic helps them blend into their surroundings and makes them difficult to locate, skills that have helped their communities survive among underground dangers.", "This printing describes a Small humanoid. It emphasizes magical camouflage and unusually far-reaching vision in darkness rather than specifying a uniform coloring."],
  "Duergar": [12, "Duergar descend from dwarves who lived in the deepest Underdark. Magic from that place and experiments by mind flayers and other aberrations left them with powers that their descendants inherited. Their ancestors freed themselves and made lives beyond captivity.", "The book describes a Medium humanoid of dwarven ancestry with strong vision in darkness. It does not give a single appearance for all duergar."],
  "Eladrin": [13, "Eladrin are elves of the Feywild whose magic lets them step quickly from place to place. The book connects them to seasonal moods, but some eladrin change season over time and others stay with one throughout their lives.", "Seasonal affinity can shape an eladrin’s appearance as well as mood. The book gives four seasonal themes without requiring every character in a season to have matching colors or clothing."],
  "Fairy": [14,"Fairies come from the Feywild, and its magic shows in their small stature, flight and spellcasting. The book gives a set of optional quirks as character prompts and also leaves players free to invent their own.","Most resemble small elves with insect wings, but individuals vary. The book suggests alternatives such as bird wings, oversized ears or skin that shimmers in several colors."],
  "Firbolg": [15, "Firbolgs are distant relatives of giants whose ancestors wandered ancient forests. The magic of those places became part of their descendants, even of firbolgs who have never lived in the woods.", "The chapter describes a Medium humanoid with giant kinship and a long lifespan. It emphasizes the ability to pass through a forest quietly, conceal themselves and communicate with its life, without assigning a uniform look."],
  "Githyanki": [18,"After escaping the mind flayers, the ancestors of the githyanki and githzerai parted ways. The githyanki established Tu’narath in the Astral Plane and raised their children at outposts where time passes. Their bond to the Astral Plane lets them draw on travelers’ lingering knowledge.","Githyanki tend to have a tall, lean build. The chapter describes yellow, green and brown skin tones."],
  "Githzerai": [19,"The githzerai made a home in Limbo after parting ways with the githyanki. In a plane where the landscape will not stay put on its own, they learned to bring order to their surroundings through concentration and psionics.","Githzerai are usually slender, with speckled skin in yellow, green or brown tones."],
  "Goblin": [20,"The book traces goblins to the court of the Feywild’s Queen of Air and Darkness. A gift from that court helps them evade trouble and find openings against bigger foes. Goblins kept that gift as they spread to other worlds and pursued lives beyond the old courts and gods.","This entry describes goblins as Small humanoids and relates them to bugbears and hobgoblins. It does not prescribe particular features or coloring."],
  "Goliath": [21,"The first goliaths lived high above the tree line, where thin air and cold winds shaped their lives. This printing connects them to giants and to the enduring stone of those peaks.","The book describes goliaths as typically seven to eight feet tall, with skin tones that recall many different kinds of stone."],
  "Harengon": [22,"Harengons are rabbitfolk who carried the Feywild’s spirit of travel to other worlds. Keen senses, strong legs and a touch of fey luck help them react quickly and get clear of danger.","They stand on two legs, with the long feet associated with rabbits. Their fur can be many colors, and the book describes both Small and Medium harengons."],
  "Hobgoblin": [23,"Hobgoblins share their Feywild origins with goblins and bugbears. A fey principle of reciprocity still shapes their magic: giving help can form a bond between giver and recipient. Some settings show this in close-knit communities or unusually cohesive legions.","Hobgoblins tend to stand between goblins and bugbears in height. The book describes pointed, curved ears and noses that can flush red or blue when emotions run high."],
  "Kenku": [24, "Kenku are sharp observers with remarkable memories. Their traditions offer very different origins, from an old curse to a calling to witness and record the wonders of the multiverse; the book does not settle which story is true.", "They look like ravenlike feathered people and often share ravens’ coloring. In this printing they may be Small or Medium, and their talents lean toward remembering, reproducing and mimicking what they encounter."],
  "Kobold": [25,"Kobolds are small people with draconic roots. One legend places their earliest homes in the Underdark near ancient dragons. Their ties vary by setting: some honor or serve dragons, while others defend their neighbors from them.","Rust is a common scale color. Some kobolds have scales closer in color to those of metallic or chromatic dragons. This printing also treats their powerful cries as a sign of their heritage."],
  "Lizardfolk": [26,"Lizardfolk are an ancient people of the Material Plane, distinct from the other scaled peoples they resemble. Their myths link their powers of survival and their kinship with the natural world to a duty to protect its wonders.","Scale colors and patterns vary widely. Their faces can recall different kinds of lizards rather than sharing one fixed profile."],
  "Minotaur": [27,"Minotaurs have an uncanny sense of direction, a gift that makes them accomplished navigators. One origin story ties them to the Lady of Pain and her mazes, but the chapter presents that account as a theory rather than settled history.","They have broad chests, bull-like heads, split hooves and tufted tails. Their horns vary in size and may be carved, inscribed or protected with bronze."],
  "Orc": [28,"This printing connects orcs’ endurance to the god Gruumsh and describes communities that have long defended the natural world. In Eberron, that included protection against fiends and other threats from beyond the plane. Orcs can retain the god’s gifts even if they worship different gods.","The entry lists a Medium humanoid and does not prescribe a single look. Its description focuses instead on tenacity and the ability to thrive above or below ground."],
  "Satyr": [29,"Satyrs come from the Feywild, where strong emotions shape the realm. Their magic suits performance and celebration, and some satyrs travel to the Material Plane to share a little of their home’s exuberance.","A satyr’s upper features resemble an elf’s, while their legs end in cloven hooves. Their horns tend to resemble those of goats or rams."],
  "Sea Elf": [30,"Sea elves were drawn to the oceans early in elven history. Their people followed currents across worlds, forming communities in many seas and in the Elemental Plane of Water.","This printing describes a Medium elf equally at home breathing air or water. It emphasizes aquatic life rather than requiring a particular skin color or other visible marker."],
  "Shadar-Kai": [31,"The Raven Queen first drew the shadar-kai to the Shadowfell, whose magic changed them. Some still serve her; others leave that plane to make their own lives.","The book describes ashen skin and a more wizened appearance while in the Shadowfell. The brief ghostlike look that accompanies a later use of their teleportation gift is not their ordinary appearance."],
  "Shifter": [32,"Shifters descend from people affected by lycanthropy. Shifting brings out features connected to that ancestry for a time, but it does not fully transform a shifter into an animal.","Shifters are often built like lean humans, with furry hair, prominent eyes, pointed ears or noticeable canine teeth. The animal they recall can vary according to their ancestry."],
  "Tabaxi": [33, "The Cat Lord is credited with creating tabaxi by bringing feline and humanoid qualities together. The book describes settings where they live with recognizably feline habits and others where they live much as their neighbors do.", "Some tabaxi resemble large cats, others domestic cats. They may have distinctive fur markings, deliberately styled coats, or no fur at all. The book gives no single color or pattern."],
  "Tortle": [34, "Tortles are turtle folk often found traveling along coasts, waterways and across seas. Their stories do not give them one shared origin, but the chapter describes a strong connection with the natural world and a sense of security in carrying their shelter with them.", "Their color and markings can vary as much as those of turtles. A tortle may decorate the shell they wear on their back, making it a distinct part of their appearance."],
  "Triton": [35,"Many tritons left the Elemental Plane of Water to confront hostile elementals. They spread across the oceans, protecting people above from dangers in the deep and eventually extending that guardianship to the sea’s surface.","Webbing on the hands and feet and fins along the calves suit them to the water. Blue and green shades are common in this printing."],
  "Yuan-Ti": [36,"The yuan-ti began as humans who used ancient rites to take on aspects of snakes. The chapter distinguishes playable serpent folk from the monsters also created by those rites and leaves a character’s moral choices to the individual.","Their human and serpentine features can combine in different ways. Examples include snake-like eyes, a forked tongue or a nose shaped more like a snake’s."],
};
const VOLO_SPECIES_BOOK_OVERVIEWS = {
  "Bugbear": [119, "Volo recounts stories about quiet bugbears whose size makes their stealth surprising. His account of goblinoid communities describes bugbears living in small groups of relatives as well as taking part in larger hosts.", "The book describes hairy, powerfully built figures between about six and eight feet tall. Their long arms help explain the reach emphasized in this printing."],
  "Firbolg": [107, "Volo describes remote firbolg strongholds as guardians of their forests. Druidic magic is prominent in those communities, where tending the land and taking only what can be spared matter more than accumulating wealth.", "This printing describes firbolgs as tall and heavy, often standing seven to eight feet. They can use magic to appear shorter when they do not want to draw notice."],
  "Goblin": [119, "This printing gives a goblin adventurer a knack for slipping away or hiding in the middle of a fight. Volo’s account also describes goblins as part of larger goblinoid hosts, even though a character need not have grown up in one.", "The goblin in the character chapter is Small, typically standing between three and four feet. The rules emphasize agility and sight in darkness rather than one look for every goblin."],
  "Goliath": [109, "In Volo’s account, goliath communities move between high mountain peaks. They compare accomplishments as a way to recognize skill, with fairness as important to competition as winning.", "The book likens their powerful bodies to rock carved from a mountainside. It puts their usual height at seven to eight feet and describes a stout frame suited to the rigors of the peaks."],
  "Hobgoblin": [119, "Volo describes hobgoblin communities that teach martial traditions and record their history. This printing’s weapons training and knack for pulling through when allies are nearby can reflect that background without requiring a character to be a soldier.", "The player entry makes a hobgoblin Medium, about five to six feet tall. The book’s account of their communities emphasizes military equipment more than a single required look."],
  "Kenku": [111, "Volo’s kenku stories make the lost freedom of flight a recurring theme. The chapter also describes how echoes, overheard voices and familiar sounds can carry meaning in their conversations.", "Kenku are feathered people with birdlike features, typically about five feet tall and quite light for their size. This printing does not assign one required feather color."],
  "Kobold": [119, "In Volo’s account, small draconic kobolds use clever hands and teamwork to manage dangers they cannot handle alone. This version makes that theme especially visible when a kobold attacks alongside a companion.", "The book presents kobolds as little reptilian people, often two to three feet tall. Their eyesight suits dark places, and the rules describe bright sunlight as a challenge."],
  "Lizardfolk": [113, "Volo’s account focuses on lizardfolk communities in swamps and their practical skills for surviving there. Swimming, tracking and making useful gear from materials close at hand are part of that picture.", "Volo describes them as often bulkier and taller than humans. Tough scales and colorful frills are visible features of the chapter’s lizardfolk."],
  "Orc": [120, "Volo tells of orc communities through their stories about Gruumsh and other gods. The character chapter invites a different perspective: an orc might leave home as an ambassador, or strike out after becoming an outcast.", "The player entry describes a Medium humanoid typically over six feet tall, with a sturdy build suited to carrying and moving substantial loads."],
  "Tabaxi": [115, "In Volo’s account, curious tabaxi travelers are drawn to the stories, people and objects they meet on the road. Some travel as performers or tinkers, and the Forgotten Realms sidebar names Maztica as a homeland.", "The book describes catlike people who tend to be taller and more slender than humans. It emphasizes feline senses and agility rather than one required coat or set of markings."],
  "Triton": [117, "Volo traces triton settlements to a hunt for hostile creatures from the Plane of Water. Those early expeditions became lasting communities on the sea floor, many of them so remote that surface travelers rarely encounter them.", "The book describes tritons as averaging about five feet in height. They are amphibious and strong swimmers, and their lives can take them from the deep sea to the surface."],
  "Yuan-ti Pureblood": [120, "This Volo printing presents a yuan-ti adventurer from the group whose appearance is closest to human. The book’s accounts of serpent magic and yuan-ti communities can inform a background, but do not determine what an individual character values.", "The book describes a mostly human build with subtle serpentine features. Slitted pupils or patches of scales can make that heritage visible."],
};
const RAVNICA_SPECIES_BOOK_OVERVIEWS = {
  "Centaur": [15, "In a city with few open roads, Ravnican centaurs find space to run in parks, plazas and ruined districts. Some are drawn to the Gruul rubblebelts or the Selesnya’s open public spaces, and stories of ancestors are important to the communities the book describes.", "This printing gives centaurs humanlike upper bodies with slightly pointed ears and broad faces. Their equine bodies come in patterns and colors such as chestnut, dappled coats and stripes."],
  "Goblin": [16, "Goblin ingenuity keeps a place for them in Ravnica, even when their neighbors overlook it. The book shows some assisting Izzet researchers, others taking up Boros arms, and plenty making lives outside the guilds.", "The chapter describes small, wiry goblins with prominent noses and ears. Their skin is often green or red with a warty texture."],
  "Loxodon": [17, "Ravnica’s loxodons often bring a quiet presence to crowded streets. The book describes loxodons working in stone and gives examples of their commitment to communities of different sizes, from trusted guild companions to the city itself.", "Loxodons are upright elephant folk, typically over seven feet tall, with thick skin, tusks and a trunk. They can use the trunk to carry objects and to breathe like a snorkel."],
  "Minotaur": [18, "The book describes minotaurs bringing both intensity and tactical judgment to Ravnica’s fights. They can serve as commanders as well as front-line warriors, especially when a guild or cause gives them something to defend.", "They have broad chests, bull-like heads and heavy hooves. The horns range from short to long and curling; some minotaurs decorate them with rings or protect them with metal."],
  "Simic Hybrid": [20, "Simic hybrids are the result of the Combine’s Guardian Project, which transfers animal traits into humanoid volunteers. A hybrid can remain with the laboratory that made them or strike out beyond the guild, carrying its work with them.", "An elf, human or vedalken can retain recognizable features after the change. Possible additions include crab claws, fins or tentacles, and the book does not give every hybrid the same set."],
  "Vedalken": [21, "The book describes vedalken who see imperfections as invitations to improve things. That outlook can find a home in government, laboratory research or invention, so it can lead an individual toward very different guilds.", "Vedalken are tall, slender and hairless. The chapter describes blue skin, blue or violet eyes, broad flat noses and no external ears; they can spend part of their time underwater."],
};
const ORIGINAL_EBERRON_SPECIES_OVERVIEWS = {
  "Warforged": [35, "Eberron’s original Warforged were built to serve in the Last War. The book describes people reckoning with that origin in different ways: some seek a life apart from their creators, while others still feel the weight of having been made for someone else’s war.", "The original game entry describes a Medium humanoid with armor that integrates with their body. A Warforged can personalize the gear they incorporate; the rules do not require the same shape or material for every individual."],
};
const SPECIES_REFERENCE_OVERVIEW_SOURCES = {
  mpmm: ["Monsters of the Multiverse", "https://www.dndbeyond.com/sources/dnd/motm#FantasticalRaces", MPMM_SPECIES_BOOK_OVERVIEWS],
  vgm: ["Volo’s Guide to Monsters", "https://www.dndbeyond.com/sources/dnd/vgtm", VOLO_SPECIES_BOOK_OVERVIEWS],
  ggr: ["Guildmasters’ Guide to Ravnica", "https://www.dndbeyond.com/sources/dnd/ggtr", RAVNICA_SPECIES_BOOK_OVERVIEWS],
  erlw: ["Eberron: Rising from the Last War", "https://www.dndbeyond.com/sources/dnd/erftlw", ORIGINAL_EBERRON_SPECIES_OVERVIEWS]
};
/* The archive’s confirmed Plane Shift printings and independently sourced Overview copy. */
const ARCHIVE_SPECIES_BOOK_OVERVIEWS = {
  "psk": {
    "book": "Plane Shift: Kaladesh",
    "url": "https://media.wizards.com/2017/downloads/magic/Plane-Shift_Kaladesh.pdf",
    "rows": {
      "Aetherborn": [
        17,
        "https://media.wizards.com/2017/downloads/magic/Plane-Shift_Kaladesh.pdf#page=17",
        "On Kaladesh, refining aether can bring an already adult person into being. With no childhood and a very short life, many aetherborn make the most of the time they have through friendships, celebrations, and new experiences.",
        "They take a humanoid shape but are unusually light for their size. Their substance gradually dissipates as they age."
      ],
      "Dwarf (Kaladesh)": [
        19,
        "https://media.wizards.com/2017/downloads/magic/Plane-Shift_Kaladesh.pdf#page=19",
        "The dwarves of Kaladesh take pride in making and maintaining things that last, from workshop inventions to the intricate machinery beneath Ghirapur. Some put those skills to work for the Consulate, while others join the renegades.",
        "They have compact, solid builds. Illustrations in this supplement show dwarves in work clothes and armor as well as among Kaladesh’s machines."
      ],
      "Vedalken": [
        23,
        "https://media.wizards.com/2017/downloads/magic/Plane-Shift_Kaladesh.pdf#page=24",
        "Kaladesh’s vedalken are intensely interested in invention and inquiry. They see an imperfect design as a problem worth pursuing, and a conversation about their research can be part of solving it.",
        "The supplement describes vedalken as taller and more slender than humans. The illustrations depict blue-skinned figures."
      ]
    }
  },
  "psa": {
    "book": "Plane Shift: Amonkhet",
    "url": "https://media.wizards.com/2017/downloads/magic/plane-shift_amonkhet.pdf",
    "rows": {
      "Khenra": [
        17,
        "https://media.wizards.com/2017/downloads/magic/plane-shift_amonkhet.pdf#page=18",
        "Amonkhet’s khenra are closely associated with the city’s trials. Many are born with a twin; these pairs often share a bond that shapes their training, their place in their crop, and their lives beyond it.",
        "They are lean, jackal-headed people with long muzzles, sharply pointed ears, and dark coats that vary from brown to nearly black."
      ],
      "Minotaur (Amonkhet)": [
        19,
        "https://media.wizards.com/2017/downloads/magic/plane-shift_amonkhet.pdf#page=20",
        "Amonkhet’s minotaurs value directness and courage, and many seek distinction in the trials. Some see a special connection with the horned God-Pharaoh, while their daily practices may honor other gods.",
        "This printing shows stocky, ram-headed people with heavy shoulders, curling horns, and shaggy manes. This is the Amonkhet printing, not Ravnica’s."
      ],
      "Naga": [
        21,
        "https://media.wizards.com/2017/downloads/magic/plane-shift_amonkhet.pdf#page=22",
        "Amonkhet’s naga are snake-bodied people whose ideal of the Sweetest Harmony balances physical preparation with disciplined thought. Its followers can express that ideal through different kinds of training.",
        "They have humanoid arms and torsos rising above long serpentine bodies. Their necks spread into a hood, and they can raise their upper bodies when moving."
      ]
    }
  },
  "psx": {
    "book": "Plane Shift: Ixalan",
    "url": "https://media.wizards.com/2018/downloads/magic/plane-shift_ixalan.pdf",
    "rows": {
      "Orc (Ixalan)": [
        15,
        "https://media.wizards.com/2018/downloads/magic/plane-shift_ixalan.pdf#page=15",
        "The orcs of this setting have long been at odds with the Legion of Dusk. Some live on islands near Torrezon, while many have taken to sea with the Brazen Coalition.",
        "They are tall and broad, with skin tones ranging from lighter brown and gray to nearly black. The book describes some wearing bands to emphasize the size of their arms and necks."
      ],
      "Siren": [
        17,
        "https://media.wizards.com/2018/downloads/magic/plane-shift_ixalan.pdf#page=17",
        "Ixalan’s sirens live around the rocky shores and islands of the Stormwreck Sea. Their fascination with passing ships can lead them to tease crews, investigate wrecks, or even sign on as sailors.",
        "They have light frames, feathered crests, and arms that extend into wings. Their clawed fingers remain nimble enough to handle tools and weapons."
      ]
    }
  }
};
function archiveSpeciesBookOverview(ed, entry) {
  if (ed !== "2014" || entry.kind !== "Species" || entry.archiveReference !== true ||
      !Object.hasOwn(ARCHIVE_SPECIES_BOOK_OVERVIEWS, entry.src)) return null;
  const {book, rows} = ARCHIVE_SPECIES_BOOK_OVERVIEWS[entry.src];
  if (!Object.hasOwn(rows, entry.name)) return null;
  const [page, source, intro, detail] = rows[entry.name];
  if (entry.page !== page) return null;
  return { intro, detailTitle: "Appearance", detail, source,
    sourceLabel: book + ", p. " + page + ": " + entry.name };
}

function supplementalSpeciesBookOverview(ed, entry) {
  if (ed !== "2014" || entry.kind !== "Species" ||
      !Object.hasOwn(SPECIES_REFERENCE_OVERVIEW_SOURCES, entry.src)) return null;
  const [book, source, records] = SPECIES_REFERENCE_OVERVIEW_SOURCES[entry.src];
  if (!Object.hasOwn(records, entry.name)) return null;
  const [page, intro, detail] = records[entry.name];
  if (entry.page !== page) return null;
  return { intro, detailTitle: "Appearance", detail, source,
    sourceLabel: book + ", p. " + page + ": " + entry.name };
}
// The general book-reference row is suppressed in favor of the playable group.
const MPMM_GENASI_OVERVIEWS = {
  "": [16, "Genasi have a connection to the genies of the Elemental Planes. That connection sometimes comes from a genie ancestor, but a child can also be born a genasi after their family lives near a place shaped by a genie’s magic.", "A genasi’s appearance varies with their elemental ancestry. Air, earth, fire and water genasi each have their own features; none has a required color."],
  "Air Genasi": [16, "Air genasi inherit a connection to wind from the djinn. This printing describes them drawing on the magic of the Elemental Plane of Air.", "Some air genasi have blue skin or a blue or ashen cast to a human skin tone. Bright seams can mark their skin, and their hair may drift as if in a breeze or look like vapor."],
  "Earth Genasi": [17, "Earth genasi trace their ancestry to the dao, whose connection to stone gives their descendants a particular affinity for the strength and steadiness of earth.", "Their skin may take on the colors of earth and rock or have flecks like ground gems. Some have hair that looks carved from crystal or stone, or like strands of metal."],
  "Fire Genasi": [17, "Fire genasi trace their elemental power to the efreet. Their affinity for flame reflects a force that can be as expressive as it is destructive.", "Complexions can run from charcoal to red or orange. Some have human skin tones with ember-like markings or glowing lines. Their hair can resemble flames or smoke."],
  "Water Genasi": [17, "Water genasi descend from the marids of the Elemental Plane of Water. They carry the power of waves and are at home under the surface.", "Their skin is often blue or green. Human tones can have a sheen like fine scales or droplets, and their hair may flow like an aquatic plant."]
};
function multiverseGenasiBookOverview(ed, name, option, species) {
  const selected = option || "";
  if (ed !== "2014" || name !== "Genasi" || species?.hb || species?.src !== "mpmm" ||
      !Object.hasOwn(MPMM_GENASI_OVERVIEWS, selected) ||
      (selected && (!Object.hasOwn(species.subs || {}, selected) ||
        species.subs[selected]?.src !== "mpmm" || species.subs[selected]?.hb))) return null;
  const [page, intro, detail] = MPMM_GENASI_OVERVIEWS[selected];
  return { intro, detailTitle: "Appearance", detail,
    source: "https://www.dndbeyond.com/sources/dnd/motm#FantasticalRaces",
    sourceLabel: "Monsters of the Multiverse, p. " + page + ": " + (selected || name) };
}
const VOLO_AASIMAR_OVERVIEWS = {
  "": [104, "In Volo’s account, an aasimar is a mortal with a celestial heritage. An angelic guide, often a deva, can send advice through dreams. The chapter gives the aasimar room to decide what to do with that guidance.", "Volo describes features with an otherworldly glow. Protector, scourge and fallen aasimar show their power differently when they transform; those effects do not have to be present all the time."],
  "Protector Aasimar": [105, "Volo presents protector aasimar as people called to watch over others. The chapter describes celestial guidance from an early age and gives this lineage a transformation called Radiant Soul.", "When Radiant Soul takes effect, the aasimar’s eyes glimmer and luminous, intangible wings unfold. The wings can carry them aloft during the transformation."],
  "Scourge Aasimar": [105, "Scourge aasimar carry a celestial power that is difficult to contain. Some wear masks as they concentrate on holding it in; the mask is a character choice, not part of the lineage’s appearance.", "Radiant Consumption surrounds the aasimar in intense light that streams from their eyes and mouth. The glow can harm creatures nearby as well as the aasimar."],
  "Fallen Aasimar": [105, "Volo’s fallen aasimar have a celestial heritage changed by contact with darkness or by a change in their life. Their Necrotic Shroud shows that change without prescribing how the character has to act.", "During Necrotic Shroud, the aasimar’s eyes darken and skeletal wings appear. The wings are ghostlike and cannot carry them in flight."],
};
const REVISED_EBERRON_BOOK_OVERVIEWS = {
  Changeling: [42, "A Changeling in Forge of the Artificer can make a new face into more than a disguise. Some keep several personas with their own contacts and histories, and a persona can pass from one Changeling to another.", "Their usual undisguised form looks faded, with spare features. A chosen form may look very different, so the person a companion meets need not show those signs."],
  Kalashtar: [43, "A Kalashtar has a bond to a renegade quori spirit from the plane of dreams. The connection can bring flashes of instinct and memories in sleep rather than a conversation with the spirit. Their psionic abilities and defenses reflect that link.", "The book describes a humanlike appearance with fairly symmetrical, angular features. Their eyes can glow while concentrating or feeling a strong emotion."],
  Khoravar: [44, "The Khoravar descend from humans and elves but have developed a distinct identity in Khorvaire. Many take pride in connecting cultures, whether by translating, mediating disputes or studying links between worlds such as Thelanis and the Material Plane.", "This printing describes both Small and Medium Khoravar. It does not require a single look or a fixed set of visible signs of human and elven ancestry."],
  Shifter: [45, "Shifters descend from people touched by lycanthropy. They can bring out the animal traits in their appearance for a short time, but the change does not turn them into an animal.", "They are often leaner and more flexible than humans of similar height. Large eyes, pointed ears, conspicuous canines and fur-like hair are possible features; the resemblance varies with ancestry."],
  Warforged: [46, "The Warforged were built for the Last War but emerged as thinking, feeling people. This printing describes some asking an artificer to alter their bodies so that their choice of appearance reflects who they have become.", "The book describes a frame of metal, wood or stone with protective plates and cordlike muscles. A Warforged can customize features such as face, limbs and plating rather than keeping their original design."],
};
function revisedEberronBookOverview(ed, option, species) {
  const entry = species?.catalogEntry;
  if (ed !== "2024" || entry?.ed !== ed || entry.book !== true || entry.src !== "efota" || entry.pend ||
      !Object.hasOwn(REVISED_EBERRON_BOOK_OVERVIEWS, entry.name) ||
      entry.id !== "reference-efota-" + entry.name.toLowerCase() ||
      (option && (!Object.hasOwn(species.subs || {}, option) || !(entry.subs || []).some(lineage => lineage.n === option)))) return null;
  const [page, intro, detail] = REVISED_EBERRON_BOOK_OVERVIEWS[entry.name];
  if (entry.page !== page) return null;
  return { intro, detailTitle: "Appearance", detail,
    source: "https://www.dndbeyond.com/sources/dnd/efota",
    sourceLabel: "Eberron: Forge of the Artificer, p. " + page + ": " + entry.name };
}
const AZEROTH_SPECIES_BOOK_OVERVIEWS = {
  "reference-wow-species-dracthyr": [70, "Dracthyr", "Neltharion created the dracthyr from the magic of dragons and the adaptability of Azeroth’s peoples. Waking after nearly twenty millennia in the Forbidden Reach, many now choose what to do with what they were trained to be.", "A dracthyr has a winged dragon form and can also take a Visage. Their native form is described as about seven feet tall. The two forms are different ways of appearing, not different species."],
  "reference-wow-species-draenei": [72, "Draenei", "Velen and his people fled Argus when the Burning Legion took hold. The draenei eventually reached Azeroth aboard the Exodar. Their related lineages tell different stories about what happened to the people who left Argus and those who took other paths.", "The entry describes draenei as tall, often over seven feet. Appearance varies among eredar lineages; Lightforged, for example, can show a golden glow in their eyes."],
  "reference-wow-species-dwarf": [74, "Dwarf (Azeroth)", "Azeroth’s dwarves trace their origins to the Earthen shaped by the Forge of Wills. The curse of flesh made those ancestors mortal; later generations carved out Ironforge and formed different clans. Not every dwarf in Azeroth belongs to the same clan.", "This source describes a Medium humanoid around four to five feet tall. The entry emphasizes clan and history rather than assigning one complexion or style to all dwarves."],
  "reference-wow-species-earthen": [75, "Earthen", "The titans made the Earthen to help shape Azeroth. In Khaz Algar the restored Awakening Machine now lets newly awakened Earthen determine their own future rather than following old instructions.", "Earthen look like dwarves fashioned from living stone. Crystals rise from their bodies, and fine mineral growth can resemble hair or a beard."],
  "reference-wow-species-elf": [76, "Elf (Azeroth)", "The Great Sundering scattered Azeroth’s elves. The book follows the different cultures and sources of magic that shaped their descendants, from night elves and Nightborne to elves tied to the sun or the Void.", "There is no single Azeroth elf look. The book describes purple skin and luminous eyes in night elf examples, while colors and features vary among other elven lineages."],
  "reference-wow-species-forsaken": [78, "Forsaken", "The Forsaken broke away from the control of the Lich King. They founded communities of their own, and the Desolate Council gives their different viewpoints a place in their current leadership.", "They are undead, but not all look alike. The book describes some whose bodies seem pale and stiff yet mostly whole, and others whose undead condition is unmistakable."],
  "reference-wow-species-gnome": [80, "Gnome (Azeroth)", "Azeroth’s gnomes trace their beginnings to mechagnomes changed by the curse of flesh. Their descendants developed a tradition of invention, and Gnomeregan became a landmark of that work.", "The book describes Small humanoids around three to four feet high. Their ingenuity is a tradition, not an appearance or an assumption about any one gnome."],
  "reference-wow-species-goblin": [81, "Goblin (Azeroth)", "Kaja’mite and the island of Kezan figure in Azeroth’s goblin history. After gaining their independence, different goblin cartels built trade, shipping and engineering operations across Azeroth.", "The printed traits describe a Small goblin at about four feet high. Different cartels, trades and regions need not share one dress or appearance."],
  "reference-wow-species-haranir": [83, "Haranir", "The Haranir live in Harandar, a forest far below the surface where roots of the World Trees meet. Their druidic traditions center on protecting those roots and keeping their settlements hidden from outsiders.", "They have tusks, ears shaped like a bat’s, and gray-purple skin that can be interrupted by fur or quills. Clothing made of leaves and thorns appears in the source’s examples."],
  "reference-wow-species-human": [84, "Human (Azeroth)", "Azeroth’s humans descend from vrykul affected by the curse of flesh. The early kingdom of Arathor gave way to several kingdoms, and places such as Stormwind, Gilneas and Dalaran tell different parts of that history.", "This source allows a broad range of human appearances and sizes. It also sets apart the Arathi as a community with both human and high-elf ancestors."],
  "reference-wow-species-mechagnome": [80, "Mechagnome", "Azeroth has ancient mechanical mechagnomes as well as gnomes from Mechagon who adopted mechanical parts. The book describes experiments in fully reversing the curse of flesh and the balance that some of those gnomes chose instead.", "The playable printing describes a Small person whose body can mix flesh and machine. The mechanical changes need not look the same on every mechagnome."],
  "reference-wow-species-orc": [86, "Orc (Azeroth)", "Orcs come from Draenor. The book traces their early history to a living mountain called Grond and describes shamanic traditions formed around relationships with the four elements, long before the Dark Portal.", "The source connects the familiar green skin of many orcs to exposure to fel magic. Mag’har who avoided that influence can have brown or gray skin."],
  "reference-wow-species-pandaren": [87, "Pandaren", "The pandaren have long lived near the Vale of Eternal Blossoms and honor the August Celestials. Monks passed down training during the rule of the mogu; in later ages some adventurers traveled far from Pandaria on the Wandering Isle.", "This printing describes a Medium pandaren about six to seven feet tall. The chapter focuses on histories, traditions and philosophies rather than specifying the same appearance for every character."],
  "reference-wow-species-tauren": [88, "Tauren", "The tauren trace their roots to yaungol who once roamed ancient Kalimdor. Communities eventually made a home on the plains of Mulgore, with Thunder Bluff built as a place where many tribes could gather.", "Tauren are tall, horned humanoids. The book describes a distinctive variant among the Highmountain lineage: antlers that recall those of a moose."],
  "reference-wow-species-troll": [91, "Troll", "Trolls are among Azeroth’s oldest peoples. Many traditions honor beings called loa, and groups that trace their history to Zandalar, the jungle kingdoms and other regions developed different ways of life.", "The book describes a tall, lean person with long limbs, tusks and large ears. Skin coloration varies with lineage, from greens to blues and purples in some communities."],
  "reference-wow-species-vulpera": [92, "Vulpera", "Vulpera come from the desert of Vol’dun. The book describes caravans moving from place to place with alpaca-drawn wagons, sharing supplies and watching out for one another on the road.", "They resemble small upright foxes, with narrow muzzles, large ears and bushy tails. Their coats range from warm orange and gold to pale or dark gray."],
  "reference-wow-species-worgen": [93, "Worgen", "The worgen curse grew out of a pack form used by night elf druids and later reached Gilneas. The Ritual of Balance enables Gilnean worgen to control the change and keep a clear mind while in that form.", "A worgen can show a lupine, more bestial appearance without becoming a different person. The book gives separate form changes rather than a required permanent look."],
};
function azerothSpeciesBookOverview(ed, option, species) {
  const entry = species?.catalogEntry;
  if (ed !== "2024" || entry?.ed !== ed || entry.book !== true || entry.src !== "wow" || entry.pend ||
      !Object.hasOwn(AZEROTH_SPECIES_BOOK_OVERVIEWS, entry.id) ||
      (option && (!Object.hasOwn(species.subs || {}, option) || !(entry.subs || []).some(lineage => lineage.n === option)))) return null;
  const [page, name, intro, detail] = AZEROTH_SPECIES_BOOK_OVERVIEWS[entry.id];
  if (entry.page !== page || entry.name !== name) return null;
  return { intro, detailTitle: "Appearance", detail,
    source: "https://www.dndbeyond.com/species",
    sourceLabel: "D&D: World of Warcraft Gameplay Expansion, p. " + page + ": " + name };
}
const RAVENLOFT_PRINTING_OVERVIEWS = {
  "reference-rthw-species-dhampir": [28, "Dhampir", "The Horrors Within treats a dhampir as a person touched by undeath, whether born that way or transformed. Their connection shows in climbing, a resistance to necrotic harm and a bite that can restore or strengthen them.", "Fangs can reveal a dhampir’s nature. The book allows both Small and Medium characters and does not require one everyday appearance."],
  "reference-rthw-species-hexblood": [29, "Hexblood", "This Ravenloft hexblood has fey magic and can invest an ordinary part of themself with a connection that works at a distance. A token can carry a brief message or give them a window into a place they cannot reach in person.", "The book uses a lock of hair or a nail as examples of how a hexblood might create a token. It does not prescribe one set of colors or features for every hexblood."],
  "reference-rthw-species-lupin": [30, "Lupin", "Lupins in this printing draw on werewolf instincts: a howl can unsettle a group and a pounce can push a foe off balance. That combination fits an alert scout as readily as a character who stays close to a fight.", "A lupin can be Small or Medium. The rules describe slashing unarmed attacks and an eerie howl rather than giving every lupin the same fur or build."],
  "reference-rthw-species-reborn": [31, "Reborn", "A reborn character has survived or returned from an event that would ordinarily end a life. Traces of an earlier life can surface as useful knowledge, while ordinary needs such as sleep no longer apply in the same way.", "The player entry gives both Small and Medium reborn. Their origin can differ by character, and the book does not specify one visible sign that every reborn shares."],
};
const LORWYN_PRINTING_OVERVIEWS = {
  "reference-lfl-species-boggart": [null, "Boggart", "Boggarts use the goblin rules in this printing. The gazetteer gives examples of warren communities such as Mudbutton, where local traditions, visitors and distinctive alchemical crafts can all be part of a character’s story.", "The adapted player entry is Small. It leaves the details of a character’s appearance open instead of making other goblin printings’ coloring a requirement."],
  "reference-lfl-species-faerie": [null, "Faerie", "Lorwyn’s faeries have their own intrigues and use illusion magic to pursue them. This printing adapts the Fairy rules and distinguishes Shadowmoor faeries from those of Lorwyn.", "The book describes insectlike characteristics and more elfin appearances in Lorwyn. Wings are part of how faeries move; they need not all take the same shape."],
  "reference-lfl-species-flamekin": [null, "Flamekin", "Mount Tanufel is a home to many flamekin and their expressive communities. The book uses Fire Genasi rules for adventurers while placing these characters in the particular traditions of Lorwyn and Shadowmoor.", "Characters can be Small or Medium. This adaptation gives players room to choose the look of their flamekin rather than copying a separate Fire Genasi printing’s appearance."],
  "reference-lfl-species-kithkin": [null, "Kithkin", "Clachans are central to many kithkin communities. Burrenton is known for inventive craft, while Dundoolin draws scholars and visitors. The character entry adapts Halfling rules rather than making the two peoples the same.", "Kithkin are Small, around two to three feet tall in this printing. The chapter leaves the details of individual appearance open."],
  "reference-lfl-species-lorwyn-changeling": [null, "Lorwyn Changeling", "The Lorwyn changeling can move between a humanoid shape and a beastlike shape. Its rules emphasize imitation and surprising movement, distinct from the persona-focused changelings of Eberron.", "A changeling may have a two-legged or four-legged shape. The humanoid shape can wear gear made for a humanoid of that size, so appearance changes how the character fits their equipment."],
  "reference-lfl-species-rimekin": [null, "Rimekin", "Rimekin turn the idea of living fire toward cold. The gazetteer describes a community on Mount Tanufel’s snowy peaks, and the character rules give this printing its own cold magic rather than treating it as a Fire Genasi variant.", "The species can be Small or Medium. Its magic can take the form of an icy blade, but the player description does not require one color or shape for the rimekin themself."],
};
function ravenloftLorwynBookOverview(ed, option, species) {
  const e = species?.catalogEntry;
  if (ed !== "2024" || e?.ed !== ed || e.book !== true || e.pend) return null;
  const ravenloft = e.src === "rthw";
  const table = ravenloft ? RAVENLOFT_PRINTING_OVERVIEWS : e.src === "lfl" ? LORWYN_PRINTING_OVERVIEWS : null;
  if (!table || !Object.hasOwn(table,e.id) ||
      (option && (!Object.hasOwn(species.subs || {}, option) || !(e.subs || []).some(lineage => lineage.n === option)))) return null;
  const [page, name, intro, detail] = table[e.id];
  if ((e.page ?? null) !== page || e.name !== name) return null;
  return { intro, detailTitle:"Appearance", detail,
    source:ravenloft ? "https://www.dndbeyond.com/sources/dnd/rthw" : "https://www.dndbeyond.com/sources/dnd/lfl",
    sourceLabel:(ravenloft ? "Ravenloft: The Horrors Within, p. " + page : "Lorwyn: First Light") + ": " + name };
}
// Lorwyn uses existing species rules for these adaptations. This reading
// reference matches the traits the species data (extra-options.json) applies.
const LORWYN_ADAPTED_RULES = {
  "reference-lfl-species-boggart": ["Boggart", "Goblin (Monsters of the Multiverse)", [
    ["Body and senses", "Small Humanoid, also treated as a goblinoid where that matters. Walking speed 30 feet; Darkvision 60 feet."],
    ["Fey Ancestry", "Advantage on saves to avoid or end Charmed."],
    ["Fury of the Small", "When your attack or spell damages a larger creature, add damage equal to your proficiency bonus. Use it at most once per turn and a number of times equal to that bonus per Long Rest."],
    ["Nimble Escape", "Disengage or Hide as a Bonus Action on your turn."]
  ]],
  "reference-lfl-species-faerie": ["Faerie", "Fairy (Monsters of the Multiverse)", [
    ["Body and flight", "Small Fey with a walking speed of 30 feet. Your wings grant a flying speed equal to your walking speed, unavailable in medium or heavy armor."],
    ["Fairy Magic", "Druidcraft at level 1, Faerie Fire at level 3, and Enlarge/Reduce at level 5. Each leveled spell has one free casting per Long Rest and can also use an appropriate spell slot. Choose Intelligence, Wisdom, or Charisma for these spells."],
    ["Origin", "A Shadowmoor faerie has Darkvision 120 feet. A Lorwyn faerie gains no extra trait from its origin."]
  ]],
  "reference-lfl-species-flamekin": ["Flamekin", "Fire Genasi (Monsters of the Multiverse)", [
    ["Body and senses", "Humanoid; choose Small or Medium when creating the character. Walking speed 30 feet; Darkvision 60 feet."],
    ["Fire Resistance", "You have resistance to fire damage."],
    ["Reach to the Blaze", "Produce Flame at level 1, Burning Hands at level 3, and Flame Blade at level 5. This trait waives Flame Blade’s material component. Each leveled spell has one free casting per Long Rest and can also use an appropriate spell slot. Choose Intelligence, Wisdom, or Charisma for these spells."]
  ]],
  "reference-lfl-species-kithkin": ["Kithkin", "Halfling (2024 Player’s Handbook)", [
    ["Body and movement", "Small Humanoid with a walking speed of 30 feet. Halfling Nimbleness lets you pass through a larger creature’s space, but not stop there."],
    ["Brave and Luck", "Advantage on saves to avoid or end Frightened. Reroll a natural 1 on a D20 Test and use the new roll."],
    ["Naturally Stealthy", "You can Hide when a creature at least one size larger is the only thing obscuring you."],
    ["Origin", "A Shadowmoor kithkin has Darkvision 120 feet. A Lorwyn kithkin gains no extra trait from its origin."]
  ]]
};
function lorwynAdaptedRules(ed, species) {
  const entry = species?.catalogEntry;
  if (ed !== "2024" || entry?.ed !== ed || entry.book !== true || entry.pend || entry.src !== "lfl"
      || !Object.hasOwn(LORWYN_ADAPTED_RULES, entry.id)) return null;
  const [name, base, rules] = LORWYN_ADAPTED_RULES[entry.id];
  return entry.name === name ? {base, rules} : null;
}
const TOME_SPECIES_OVERVIEWS = {
  "book-toh_alseid": [11, "Alseid",
    "An alseid is a woodland traveler whose four-footed stride is better suited to a forest path than to a ladder or a narrow hatch. This book pairs that tradeoff with quiet movement and a sure sense of direction in the woods.",
    "The chapter pictures a person with the lower body of a deer, not a horse. That silhouette is distinct from a centaur’s."],
  "book-toh_catfolk": [12, "Catfolk",
    "Catfolk in this book are alert, quick and often inquisitive. The malkin and pantheran options put that shared instinct to different uses: escaping a tight spot or pursuing prey.",
    "They walk on two legs and have fur, mobile feline ears and a tail. Their coloring and markings can resemble different cats; the book does not give catfolk one required coat."],
  "book-toh_darakhul": [15, "Darakhul",
    "A darakhul is a thinking, speaking ghoul who still carries something from their former life. The printed heritage options make a difference to what they can do after the transformation, and hunger remains a cost of their new existence.",
    "A heavily built jaw and an altered, ghoulish appearance can reveal what they have become. Their earlier species still influences their size and build."],
  "book-toh_derro": [21, "Derro",
    "Derro are small people shaped by life underground. The book gives them different relationships to strange influences: some hear an otherworldly call, some bear a physical change, and others keep their distance from it.",
    "This is the small subterranean humanoid described in the chapter. The Mutated option can give an individual a visible alteration; that look is not shared by every derro."],
  "book-toh_drow": [25, "Drow",
    "This printing describes underground elven communities with specialized roles. Its player options distinguish the Delver’s training, the Fever-Bit survivor’s resilience and the Purified’s innate magic.",
    "They are elves adapted to darkness. This printing’s paths describe different origins and abilities, not a required visual marker for each path."],
  "book-toh_erina": [31, "Erina",
    "An erina is a small hedgehog-like person with keen senses and an instinct for exploring. Their burrowing suits earth and sand, while their spines make grappling one an uncomfortable choice.",
    "Look for a small build and sharp quills clustered along the head and back. The printed traits do not set a required coloring."],
  "book-toh_gearforged": [32, "Gearforged",
    "A gearforged character lived in an organic body before moving into a crafted one. The soul gem keeps that person connected to the new body, and the selected frame determines some of its capabilities.",
    "The four chassis can resemble dwarves, gnomes, humans or kobolds. Joints, metal faces and the craft of the frame can show where different builders took different approaches."],
  "book-toh_minotaur": [42, "Minotaur",
    "A minotaur can bring a charging horn strike to a fight and retrace a route they have already walked. This printing separates its wetland and high-country options from other books’ minotaur rules.",
    "They have bovine heads and prominent horns, which some decorate to mark deeds. The cold-adapted Boghaid option has an especially thick coat."],
  "book-toh_mushroomfolk": [45, "Mushroomfolk",
    "Mushroomfolk are fungal people suited to life underground. Their offered paths use that biology in different ways, from defensive acid to spores that help allies rest or coloration that helps a scout disappear.",
    "Their bodies can have distinct caps, stems and limb shapes. The chapter treats variation as normal rather than giving all mushroomfolk one silhouette."],
  "book-toh_satarre": [47, "Satarre",
    "A satarre’s connection to darker planes gives them an affinity for planar knowledge and decay. Their printed rules turn that connection into necrotic protection and an unusual ability to cause rot.",
    "These humanoids have reptilian features, but this source treats them as satarre, not as a form of dragonborn."],
  "book-toh_shade": [49, "Shade",
    "A shade is a person whose connection to life persists after death. Who they were and what they remember still matters; the published character option starts from a living origin rather than prescribing one ancestry.",
    "A shade can resemble the person they were while alive. Under strain they may appear drained of color or less solid, rather than looking like one distinct species."]
};
function tomeSpeciesBookOverview(ed, option, species) {
  const e = species?.catalogEntry;
  if (!["2014","2024"].includes(ed) || e?.ed !== "both" || e.book !== true || e.pend || e.src !== "toh" ||
      !Object.hasOwn(TOME_SPECIES_OVERVIEWS, e.id) ||
      (option && (!Object.hasOwn(species.subs || {}, option) || !(e.subs || []).some(s => s.n === option)))) return null;
  const [page, name, intro, detail] = TOME_SPECIES_OVERVIEWS[e.id];
  return e.name === name ? {intro, detailTitle:"Appearance", detail,
    source:"https://koboldpress.com/kpstore/product/tome-of-heroes-for-5th-edition/",
    sourceLabel:"Tome of Heroes, p. " + page + ": " + name} : null;
}
function playableSpeciesBookOverview(ed, name, option, species) {
  const tome = tomeSpeciesBookOverview(ed, option, species);
  if (tome) return tome;
  const mists = ravenloftLorwynBookOverview(ed, option, species);
  if (mists) return mists;
  const azeroth = azerothSpeciesBookOverview(ed, option, species);
  if (azeroth) return azeroth;
  const eberron = revisedEberronBookOverview(ed, option, species);
  if (eberron) return eberron;
  const genasi = multiverseGenasiBookOverview(ed, name, option, species);
  if (genasi) return genasi;
  const selected = option || "";
  if (ed !== "2014" || name !== "Aasimar" || species?.hb || species?.src !== "vgm" ||
      !Object.hasOwn(VOLO_AASIMAR_OVERVIEWS, selected) ||
      (selected && (!Object.hasOwn(species.subs || {}, selected) ||
        species.subs[selected]?.src !== "vgm" || species.subs[selected]?.hb))) return null;
  const [page, intro, detail] = VOLO_AASIMAR_OVERVIEWS[selected];
  return { intro, detailTitle: selected ? "Appearance during transformation" : "Appearance", detail,
    source: "https://www.dndbeyond.com/sources/dnd/vgtm",
    sourceLabel: "Volo’s Guide to Monsters, p. " + page + ": " + (selected || name) };
}
function revisedAasimarBookOverview() {
  return {
    intro: "An aasimar is a mortal with a connection to the Upper Planes. Their celestial gifts can bring light or aid an injured creature. As they grow into their power, the 2024 Player’s Handbook lets them choose how their Celestial Revelation takes shape each time they use it.",
    detailTitle: "Appearance during Celestial Revelation",
    detail: "The book describes three temporary changes: spectral wings that carry the aasimar aloft, bright light streaming from the eyes and mouth, or eyes filled with darkness and wings that cannot fly. Those are transformation effects, not a required everyday appearance.",
    source: "https://www.dndbeyond.com/posts/1783-the-10-species-in-the-2024-players-handbook",
    sourceLabel: "2024 Player’s Handbook, p. 186: Aasimar (publisher preview)"
  };
}

const LEGACY_CORE_LINEAGE_BOOK_OVERVIEWS = {
  "Elf|Drow": ["DarkElfDrow", "Player’s Handbook (2014), p. 24: Drow",
    "The original Drow draws innate magic from the Underdark, conjuring both light and darkness. The updated book text treats the influence of Lolth’s cult as a feature of particular cities and settings, not the destiny of every drow.",
    "The revised text of the 2014 book describes white hair and a range of gray skin tones. This description belongs to the original Drow lineage, not to every elf."],
  "Elf|High Elf": ["HighElf", "2014 Basic Rules: High Elf",
    "The legacy high elf learns a small piece of wizard magic alongside traditional elven weapon training. The book describes different high-elf peoples, from the communities behind the sun and moon elf traditions to their counterparts in other worlds.",
    "The Forgotten Realms examples differ: sun elves often have bronze complexions, while moon elves are commonly pale, sometimes with a blue cast. Hair and eye colors vary with the example; these are not requirements."],
  "Elf|Wood Elf": ["WoodElf", "2014 Basic Rules: Wood Elf",
    "The legacy wood elf’s speed and ability to move unseen reflect life in forests. The book gives examples of wood elf peoples from different worlds rather than treating them as one society.",
    "The chapter describes complexions that can look coppery, sometimes with hints of green. Brown or black hair and green, brown or hazel eyes are among the examples."],
  "Gnome|Forest Gnome": [null, "Player’s Handbook (2014), p. 37: Forest Gnome",
    "Forest gnomes in this printing use illusion and quick thinking to keep woodland settlements hidden. They can communicate simple ideas to small animals, and the book describes communities that learn about approaching trouble from those neighbors.",
    "The forest gnome section does not prescribe distinctive coloring or a required look. Its description emphasizes a knack for concealment rather than one way a forest gnome must appear."],
  "Halfling|Lightfoot Halfling": ["Lightfoot", "2014 Basic Rules: Lightfoot Halfling",
    "In the legacy chapter, many lightfoots travel and make homes among other peoples. Their ability to hide behind a larger creature reflects a talent for slipping out of sight, even in a crowded place.",
    "Lightfoots share the Small stature described in the legacy halfling entry. The lightfoot section does not require a different appearance or one characteristic skin or hair color."],
  "Halfling|Stout Halfling": ["Stout", "2014 Basic Rules: Stout Halfling",
    "The legacy chapter describes stouts as particularly hardy, with protections against poison. It gives the stronghearts of the Forgotten Realms as an example and presents a possible dwarven connection as a story rather than a certainty.",
    "Stouts are Small halflings in this printing. The stout section stresses their resilience instead of giving a separate required physical look."],
};
const ORIGINAL_EBERRON_MARK_OVERVIEWS = {
  "Elf|Mark of Shadow": [49, "Mark of Shadow",
    "House Phiarlan and House Thuranni share this mark. Their lineages turn illusion toward performance or espionage: the same knack for staging a scene can draw an audience or help someone disappear.",
    "This is an elven dragonmark, not a second set of required elven features or coloring. Its original rules are for the legacy elf variant, not the revised feat."],
  "Dwarf|Mark of Warding": [51, "Mark of Warding",
    "House Kundarak uses the Mark of Warding to protect valuable things and dangerous places. Its guilds are known for locks, security and vaults; the mark also lets a bearer make magical wards.",
    "A character keeps their own dwarven appearance. The original subrace’s mark denotes a connection to this magic, not a prescribed look or the later dragonmark feat."]
};
function coreSpeciesBookOverview(ed, name, selected, species) {
  if (!species || species.hb || species.src) return null;
  const variant = selected || "";
  const legacyMark = ed === "2014" && species === PC_RACES["2014"][name] &&
    Object.hasOwn(species.subs || {}, variant) && species.subs[variant]?.src === "erlw" &&
    !species.subs[variant]?.hb && ORIGINAL_EBERRON_MARK_OVERVIEWS[name + "|" + variant];
  if (legacyMark) {
    const [page, mark, intro, detail] = legacyMark;
    return {intro, detailTitle:"Appearance", detail,
      source:"https://www.dndbeyond.com/sources/dnd/erftlw",
      sourceLabel:"Eberron: Rising from the Last War, p. " + page + ": " + mark};
  }
  if (ed === "2024" && name === "Aasimar" && !variant) return revisedAasimarBookOverview();
  if (name === "Dwarf" && ["", "Hill Dwarf", "Mountain Dwarf"].includes(variant)) return dwarfBookOverview(ed);
  if (ed !== "2014" && ed !== "2024") return null;
  const revised = ed === "2024";
  const entries = revised ? REVISED_CORE_SPECIES_OVERVIEWS : LEGACY_CORE_SPECIES_OVERVIEWS;
  if (!Object.hasOwn(entries, name)) return null;
  const lineages = {
    Dragonborn: ["Black", "Blue", "Brass", "Bronze", "Copper", "Gold", "Green", "Red", "Silver", "White"],
    Elf: ["Drow", "High Elf", "Wood Elf"],
    Gnome: ["Forest Gnome", "Rock Gnome"],
    Goliath: ["Cloud Giant", "Fire Giant", "Frost Giant", "Hill Giant", "Stone Giant", "Storm Giant"],
    Tiefling: ["Abyssal", "Chthonic", "Infernal"]
  };
  const legacyLineages = {
    Dragonborn: lineages.Dragonborn,
    Elf: lineages.Elf,
    Gnome: lineages.Gnome,
    Halfling: ["Lightfoot Halfling", "Stout Halfling"],
    Human: ["Standard Human", "Variant Human"],
    "Half-Elf": ["Standard Half-Elf"],
    "Half-Orc": ["Standard Half-Orc"]
  };
  const variants = revised ? lineages : legacyLineages;
  if (variant && (!variants[name]?.includes(variant) || species.subs?.[variant]?.src || species.subs?.[variant]?.hb)) return null;
  const line = ed === "2014" && species === PC_RACES["2014"][name] &&
    Object.hasOwn(species.subs || {}, variant) && LEGACY_CORE_LINEAGE_BOOK_OVERVIEWS[name + "|" + variant];
  if (line) {
    const [anchor, sourceLabel, intro, detail] = line;
    const source = variant === "Drow" ? "https://www.dndbeyond.com/sources/dnd/sae/players-handbook-2014"
      : anchor ? "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races#" + anchor
      : "https://www.dndbeyond.com/sources/dnd/phb-2014";
    return { intro, detailTitle: "Appearance", detail, source, sourceLabel };
  }
  const [intro, detail] = entries[name];
  return {
    intro, detailTitle: "Appearance", detail,
    source: (revised ? "https://www.dndbeyond.com/sources/dnd/br-2024/character-origins#" : "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races#") + name.replace("-", ""),
    sourceLabel: ed + " Basic Rules: " + name
  };
}

/* Original introductions shared by the 2014 and 2024 core class printings. */
const CORE_CLASS_OVERVIEWS = {
  Barbarian: "A barbarian is a frontline warrior who channels rage into bursts of strength and endurance. Barbarians thrive when they can close the distance, take hits that would overwhelm others, and pressure an enemy with heavy blows. Outside combat, their strength and instincts can make them natural choices for handling physical obstacles and danger.",
  Bard: "A bard works magic through performance and expression. A song, story, speech, or other art can inspire companions, unsettle an enemy, or change the course of a conversation. A bard suits a player who likes finding different ways into a problem, whether that means talking the party past a guard or setting up an ally for the decisive move.",
  Cleric: "A cleric channels divine power through a relationship with a deity or sacred tradition. Clerics can restore the injured, protect companions, and bring divine magic to bear against enemies. They often have to choose where their help will matter most, whether that calls for holding the front line, lifting an affliction, or turning a fight with a spell.",
  Druid: "A druid draws magic from a connection to the natural world. Druids can reshape a battlefield with nature magic, restore companions, and take animal forms for tasks such as scouting or getting past an obstacle. The class suits players who enjoy choosing a different tool for each situation and making the most of the terrain.",
  Fighter: "A fighter relies on practiced skill with weapons and armor. One fighter might hold a doorway with a shield while another fights from range or carries a weapon made for close quarters. Equipment and fighting style shape how each fighter contributes, and the class rewards choosing when to hold ground and when to press an opening.",
  Monk: "A monk turns physical training and mental discipline into extraordinary speed, precision, and control. Monks use unarmed strikes or suitable weapons and can move quickly between threats. A monk often looks for a moment to disrupt an important enemy or get a companion out of trouble, then moves on before the enemy can pin them down.",
  Paladin: "A paladin is a warrior whose commitment to a sacred oath shapes their magic and purpose. Paladins stand close to danger, protect companions, and can channel divine power into a weapon strike. In play, their choices often come down to when to spend that power on a decisive blow and when to save it to keep someone standing.",
  Ranger: "A ranger pairs weapon skill and fieldcraft with magic rooted in nature. Rangers track creatures, scout unfamiliar ground, and help the group find its way through dangerous territory. In a fight, a ranger can use terrain to create an opening, pick out a priority target, or use a spell to solve a problem that weapons alone can't.",
  Rogue: "A rogue relies on practiced skills, timing, and a keen eye for openings. Rogues can scout ahead, disarm traps, talk their way into a guarded room, or land a precise strike when an enemy is exposed. A rogue suits a player who likes deciding where to be, when to act, and how to leave before trouble catches up.",
  Sorcerer: "A sorcerer's magic comes from within, often because of ancestry or an extraordinary event. Sorcerers learn to shape the way their spells work, adapting familiar magic to different situations. The class suits a player who enjoys developing a distinctive set of spells and deciding when a change to one of those spells will matter most.",
  Warlock: "A warlock gains magic through a pact or connection with an extraordinary power. Eldritch invocations let warlocks develop gifts that suit their ambitions, from refining an attack to gaining new ways to explore or solve problems. A patron can be a mentor, a demanding ally, or a distant presence whose motives the warlock is still trying to understand.",
  Wizard: "A wizard learns magic through study and keeps spells in a spellbook. Wizards can prepare for specific challenges, shape a fight with a well-chosen spell, or solve problems with rituals and other utility magic. The class suits a player who enjoys gathering information about what's ahead and deciding which magic to have ready when it matters.",
};

const BOOK_CLASS_OVERVIEWS = {
  "2014|tce|reference-tce-artificer": "An artificer works magic through tools and invention. This version of the class uses infusions to give ordinary equipment magical properties, supporting the group with gear as well as spells. An artificer might prepare an ally's equipment for a dangerous expedition or devise a tool for an obstacle the party expects to face.",
  "2024|efota|reference-efota-artificer": "An artificer combines spellcasting with the practical work of a magical inventor. This version uses plans to replicate magic items, creating gear that can serve the artificer or their companions. It suits a player who likes choosing what to make, equipping the group for the next challenge, and using spells when a device alone can't do the job.",
  "2024|wow|book-wow-class-deathknight": "A death knight is an armored warrior whose supernatural power is tied to death. In this adaptation, the Paladin chassis supports a frontline combatant, while the Oath of the Ebon Blade gives the class its own identity. A death knight can defend the group, challenge dangerous enemies directly, and decide what purpose their power will serve.",
  "2024|wow|book-wow-class-demonhunter": "A demon hunter turns knowledge of demons and their power against the threats they hunt. This adaptation pairs Ranger fieldcraft and weapon training with a Demon Hunter specialization. It suits a player who wants to track a dangerous quarry, get into position quickly, and wrestle with how far their character will go to defeat it.",
  "2024|wow|book-wow-class-evoker": "An evoker channels draconic magic from within. This adaptation uses the Sorcerer class and Draconic Sorcery specialization, giving players a way to build around innate spells and customize how they cast them. In play, an evoker can look for a decisive moment to shape a spell around the party's needs.",
  "2024|wow|book-wow-class-hunter": "A hunter is a wilderness combatant who studies their quarry and uses the terrain to their advantage. This adaptation uses Ranger progression, with choices for a hunter who fights beside a beast or prefers to pursue a target through their own fieldcraft. Both approaches reward scouting and choosing the ground on which to fight.",
  "2024|wow|book-wow-class-mage": "A mage learns arcane magic through study. This adaptation uses Wizard progression and offers Evoker as a specialization for players who want to concentrate on destructive magic. A mage can prepare for a known threat, control space during an encounter, or use learned magic to solve a problem outside a fight.",
  "2024|wow|book-wow-class-priest": "A priest draws on spiritual power to influence a battle or tend to companions. This adaptation uses Cleric progression with domains that emphasize discipline, healing, shadow, or war. A priest's role depends on the chosen domain and on when they commit a spell to protecting an ally, undoing harm, or putting pressure on an enemy.",
  "2024|wow|book-wow-class-shaman": "A shaman's identity centers on a relationship with the elements and spirits. This adaptation uses Barbarian progression, with paths that express the theme through elemental power or spiritual guardianship alongside martial choices. In play, a shaman can take the front line and choose a path that reflects the forces they call on.",
  "2024|wow|book-wow-class-warrior": "A warrior makes a difference through training, equipment, and judgment under pressure. This adaptation uses Fighter progression, with Champion and Battle Master choices for players who favor physical prowess or tactical maneuvers. A warrior can protect a position, create an opening for an ally, or focus their attacks on the enemy that most needs to go down.",
};

function classOverview(ed, name, classEntry) {
  if (!classEntry) return "";
  if (!classEntry.hb && (ed === "2014" || ed === "2024")) {
    return Object.hasOwn(CORE_CLASS_OVERVIEWS, name) ? CORE_CLASS_OVERVIEWS[name] : "";
  }
  const printing = classEntry.hbx;
  const key = `${ed}|${printing?.src}|${printing?.id}`;
  return (printing?.book ? BOOK_CLASS_OVERVIEWS[key] : "") || printing?.desc || "";
}

function artificerBookOverview(ed, name, classEntry) {
  if (name !== "Artificer") return null;
  const printing = classEntry?.hbx;
  if (!printing?.book || printing.ed !== ed) return null;
  if (ed === "2014" && printing.src === "tce" && printing.id === "reference-tce-artificer") return {
    intro: "An Artificer makes magic tangible through tools, experiments and invention. In Tasha’s Cauldron of Everything, infusions let them add magical properties to existing gear, often to help someone else in the party.",
    detailTitle: "Typical equipment",
    detail: "The starting gear offers a choice of studded leather or scale mail, with thieves’ tools, a light crossbow, simple weapons and a dungeoneer’s pack.",
    context: "An Artificer might use alchemical supplies to make a formula, call on tools to produce a spell, or put an infusion on the equipment a companion will need for the next expedition.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe",
    sourceLabel: "Tasha’s Cauldron of Everything: Artificer"
  };
  if (ed === "2024" && printing.src === "efota" && printing.id === "reference-efota-artificer") return {
    intro: "This Artificer is a magical inventor who can turn a learned plan into a replicated magic item. The work can support the whole party, giving companions useful equipment as well as a spellcasting ally.",
    detailTitle: "Typical equipment",
    detail: "The book’s equipment package includes studded leather, a dagger, thieves’ tools, tinker's tools and a dungeoneer’s pack. Starting with money instead lets you prepare a different workshop kit.",
    context: "The Artificer’s specialty shapes what they build and how they help. A Cartographer provides magical maps, while the other specialties work through alchemy, armor, an arcane cannon or an engineered companion.",
    source: "https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of",
    sourceLabel: "Eberron: Forge of the Artificer (publisher overview)"
  };
  return null;
}
const ARTIFICER_SPECIALIST_OVERVIEWS = {
  "reference-tce-artificer-alchemist": ["2014","tce","Alchemist","In Tasha’s printing, an Alchemist works through mixtures and reagents. Experimental elixirs can help an ally recover or do something they could not ordinarily do; other formulas let the alchemist harm a foe.","Alchemist’s supplies are central to the work. A prepared bottle can help on an expedition before the group has the luxury of setting up a workshop."],
  "reference-tce-artificer-armorer": ["2014","tce","Armorer","The original Tasha Armorer turns a suit of armor into the focus of their craft. Guardian is the more protective and confrontational model, while Infiltrator suits an artificer who needs mobility and discretion.","Their work begins with a suit of armor and smith’s tools. The class fantasy is close to wearing a second skin, rather than carrying a separate launcher or a companion."],
  "reference-tce-artificer-artillerist": ["2014","tce","Artillerist","The Tasha Artillerist creates an Eldritch Cannon that can project fire or force, or help keep companions standing. They can use their craft for something other than demolition: the same specialty can shield the people beside them.","Woodcarver’s tools fit their early craft, and a wand, staff or rod can become an arcane firearm. It is a tool for magic, not the same thing as carrying a conventional gun."],
  "reference-tce-artificer-battle-smith": ["2014","tce","Battle Smith","The Tasha Battle Smith combines martial skill with magical repair and brings a Steel Defender into danger beside them. The defender helps protect companions while the artificer makes use of their weapons and magic.","Smith’s tools support the repair work. The book lets the artificer choose what their Steel Defender looks like, including whether it walks on two legs or four."],
  "reference-efota-alchemist": ["2024","efota","Alchemist","The revised Alchemist bottles magic for a party that needs to recover or adapt quickly. Curatives and unpredictable elixirs can both matter: one helps plan for a known problem, the other rewards making use of what the workshop produces.","They train with alchemist’s supplies and an herbalism kit. Rapid potion-making makes that kit useful between adventures as well as when an ally needs help."],
  "reference-efota-armorer": ["2024","efota","Armorer","The revised Armorer builds a suit around a role. Guardian protects the people around it, Infiltrator favors moving and striking with precision, and the new Dreadnaught gives the artificer a larger presence and greater reach.","Their gear starts with armor and smith’s tools. The three models are distinct choices for using the suit, not three separate classes."],
  "reference-efota-artillerist": ["2024","efota","Artillerist","The revised Artillerist brings a small piece of a battlefield workshop with them. A cannon can pressure opponents, push a threat away, or protect allies who are holding ground.","The cannon and the artificer’s arcane firearm are separate inventions. That leaves room for different looks, from an elaborate workshop-made device to a simpler magical focus."],
  "reference-efota-battle-smith": ["2024","efota","Battle Smith","The revised Battle Smith is a weapon-using inventor who fights alongside a Steel Defender. It can get in the way of an enemy’s attack, while the artificer chooses how much attention to give to offense or protection.","Smith’s tools and a custom-built companion define the visual theme. The defender’s design is the artificer’s choice, and it still plays a different role from the artificer’s own weapon."],
  "reference-efota-cartographer": ["2024","efota","Cartographer","The Cartographer is a reconnaissance specialist whose magical atlas links companions. The maps can help friends coordinate at the outset of danger, pass along information, or navigate to one another when separated.","Their tools and maps are part of the character’s magic. Handing a map to an ally is a part of the specialty, not just a description of carrying spare parchment."],
};
function artificerSpecialistBookOverview(ed, owner, name, entry) {
  if (owner !== "Artificer" || !entry || !Object.hasOwn(ARTIFICER_SPECIALIST_OVERVIEWS,entry.id)) return null;
  const [edition, sourceKey, title, intro, detail] = ARTIFICER_SPECIALIST_OVERVIEWS[entry.id];
  if (ed !== edition || entry.ed !== edition || entry.src !== sourceKey || name !== title || entry.cls !== owner) return null;
  return { intro, detailTitle:"Tools and appearance", detail,
    source:ed === "2014" ? "https://www.dndbeyond.com/sources/dnd/tcoe" : "https://www.dndbeyond.com/posts/2109-forge-your-story-with-5-inventive-artificer",
    sourceLabel:(ed === "2014" ? "Tasha’s Cauldron of Everything" : "Eberron: Forge of the Artificer (publisher overview)") + ": " + title };
}
const AZEROTH_CLASS_BOOK_OVERVIEWS = {
  DeathKnight:["Death Knight","Paladin","The Lich King raised death knights to serve the Scourge. The Knights of the Ebon Blade broke free and took a different view of what to do with that power. This class fits an armored champion whose past and present loyalties may be at odds.","Arms and armor mark the class’s martial training. In the Forge, this printing uses Paladin progression and the Ebon Blade specialization; an ordinary Paladin has a separate entry."],
  DemonHunter:["Demon Hunter","Ranger","The Illidari learn about the Burning Legion and turn what they learn against it. In this account, a demon hunter can give up ordinary sight and rely instead on an unnatural sense, with the changes brought by fel magic carrying their own cost.","The printing uses Ranger progression with its Demon Hunter specialization. An Illidari’s alterations can show on their body, but the class is defined by the training and the power they choose to wield."],
  Evoker:["Evoker","Sorcerer","Evokers work with the magic of all five dragonflights. It can harm, protect or invigorate, and the evoker learns to reshape it to suit a changing field rather than casting every spell the same way.","This printing draws on the Sorcerer progression and draconic specialization. Instead of one costume or focus, the flavor emphasizes the different kinds of dragon magic a character can bring to a scene."],
  Hunter:["Hunter","Ranger","A hunter learns to move through dangerous country and decide where an encounter will happen. Some rely on a beast companion, while others specialize in their own aim and knowledge of the ground.","The book describes bows and polearms among a hunter’s options. A companion or favored tool can shape the look of a hunter without being required for every build."],
  Mage:["Mage","Wizard","A mage learns arcane magic through study and discipline. Azeroth’s history gives its mages both celebrated achievements and reasons for others to be wary of the power they study.","Mages often protect themselves with enchantments rather than armor. This Forge version uses Wizard progression, with a choice suited to those who want to focus on raw arcane power."],
  Priest:["Priest","Cleric","A priest draws on spiritual forces that include the Light and the Void. The way a priest understands those forces can shape whether the character protects allies, heals their injuries or confronts a threat with shadow magic.","The training centers on prayer and meditation rather than a prescribed costume. This version uses Cleric progression and gives multiple specialties room to express different spiritual paths."],
  Shaman:["Shaman","Barbarian","The shaman negotiates with elemental forces instead of treating them as obedient tools. Bringing those forces into balance can protect a community or turn aside a danger.","Totems are one way that the setting makes shamanic power visible. The Forge’s progression remains separate; this Overview describes the role and equipment flavor, not a new spell list."],
  Warrior:["Warrior","Fighter","A warrior develops skill with arms through practice, leadership and time spent in danger. One may guard companions with a shield while another relies on a different weapon style and tries to keep pressure on opponents.","The book gives examples of both shield-bearing and more aggressive warriors. This printing uses Fighter progression and leaves the character’s kit and attitude to the player."],
};
function azerothClassBookOverview(ed, name, classEntry) {
  const entry=classEntry?.hbx;
  if (ed !== "2024" || entry?.ed !== ed || entry.book !== true || entry.src !== "wow" || entry.pend) return null;
  const key=entry.id?.replace(/^book-wow-class-/,"");
  const lookup={deathknight:"DeathKnight",demonhunter:"DemonHunter",evoker:"Evoker",hunter:"Hunter",mage:"Mage",priest:"Priest",shaman:"Shaman",warrior:"Warrior"};
  if (!Object.hasOwn(lookup,key) || entry.id!=="book-wow-class-"+key) return null;
  const [title, base, intro, detail]=AZEROTH_CLASS_BOOK_OVERVIEWS[lookup[key]];
  if (name!==title || entry.name!==title || entry.bookBase!==base) return null;
  return {intro,detailTitle:"Training and equipment",detail,
    source:"https://marketplace.dndbeyond.com/category/DB6051000",
    sourceLabel:"D&D: World of Warcraft Gameplay Expansion: "+title};
}
function wizardBookOverview(ed) {
  const revised = ed === "2024";
  return {
    intro: revised
      ? "A Wizard studies how arcane magic works and turns that knowledge into spells. The schools of magic give these scholars a way to organize their research, from magic that changes a creature or object to spells that reveal hidden information or protect allies."
      : "A wizard is a scholar of arcane magic who spends years practicing and experimenting. A spell may take only a few words, an exact gesture, or an unusual material to cast, but the wizard learns the theory behind it from study, teachers, and ancient writings.",
    detailTitle: "Typical equipment",
    detail: revised
      ? "One starting equipment package includes a robe, a spellbook, and a quarterstaff used as an arcane focus. This is one choice, not a prescribed outfit."
      : "The class starts with a spellbook. Its equipment choices include a quarterstaff or dagger, and a component pouch or an arcane focus. There is no required look.",
    context: revised
      ? "A Wizard might earn a living as a teacher, adviser, or soldier. Some leave settled work behind to look for lost magical discoveries in the ruins of older civilizations."
      : "A wizard may teach in a library or university, sell divinations, or serve in an army. Old ruins and forgotten cities draw wizards looking for knowledge their own age has lost.",
    source: revised ? "https://www.dndbeyond.com/sources/dnd/br-2024/character-classes#Wizard" : "https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Wizard",
    sourceLabel: revised ? "2024 Basic Rules: Wizard" : "2014 Basic Rules: Wizard"
  };
}

/* Original summaries checked separately against the legacy and revised Basic Rules. */
const CORE_CLASS_BOOK_DETAILS = {
  Paladin: {
    "2014": [
      "A paladin is a warrior bound by a sacred oath. The legacy book treats the oath as a source of power: it can bind a warrior who swears it at a temple, in a sacred place, or in the middle of a personal crisis.",
      "Legacy starting choices include martial weapons, a possible shield, and chain mail with a holy symbol. Their equipment reflects training, while the oath supplies the purpose behind it.",
      "A paladin can wield divine magic to protect and heal as well as to strike enemies. The way the character understands and keeps their oath shapes what they do with that power."
    ],
    "2024": [
      "A Paladin makes a binding promise to stand against destruction and corruption. The revised book puts the oath before any particular religious institution: a promise made in a place of grief can be as meaningful as one made at an altar.",
      "One revised starting package includes chain mail, a shield, a longsword, javelins, and a holy symbol. A Paladin can instead buy different gear.",
      "Paladins study weapons and armor, but protection and healing are part of what distinguishes them. They can hold the line for companions and use divine power when a purely martial response is not enough."
    ]
  },
  Ranger: {
    "2014": [
      "A ranger patrols the boundary between settled places and the wild. The legacy class pairs weapon training with knowledge of terrain, tracking, and natural magic. A ranger often studies particular threats so they can find them before those threats find the people they protect.",
      "Legacy starting choices include light or medium armor, close-combat weapons, and a longbow with arrows. These are practical choices for travel and fighting rather than a prescribed appearance.",
      "A ranger may work alone or guide allies through unfamiliar ground. Knowledge of the landscape and the creatures that inhabit it is central to the legacy idea."
    ],
    "2024": [
      "A Ranger is a wilderness specialist whose martial training works alongside nature magic. The revised class emphasizes following a trail, choosing where to meet a threat, and using both weapons and spells to stay effective away from settlements.",
      "The revised character can use a druidic focus for Ranger spells. The book’s familiar equipment includes armor suited to travel and a longbow, while its equipment rules also permit personal choices.",
      "Rangers may guide people through places they do not know or watch for dangers others would miss. The class describes the work they do, not the landscape or culture they must come from."
    ]
  },
  Sorcerer: {
    "2014": [
      "A sorcerer’s magic comes from within rather than from years of arcane study. The legacy book offers inheritance, contact with an extraordinary creature, and exposure to strange magic as possible explanations. The character might not know which explanation is right.",
      "Legacy equipment choices include an arcane focus or a component pouch, and a light crossbow or another simple weapon. These tools help cast or defend; they do not create the sorcerer’s gift.",
      "A sorcerer can change how magic takes shape through Metamagic. That flexibility helps show what is distinctive about the character’s connection to magic."
    ],
    "2024": [
      "A Sorcerer carries arcane power that can come from an ancestor, a remarkable event, or something unknown. The revised class presents that power as innate, something the character must learn to direct rather than a field of study they first choose to enter.",
      "A Sorcerer can use an arcane focus, but an individual’s origin may or may not produce a visible sign. A class choice alone does not prescribe their physical appearance.",
      "The revised class can draw on Innate Sorcery and shape spells through Metamagic. The character’s relationship with a gift they did not necessarily choose can matter as much as what the gift does."
    ]
  },
  Warlock: {
    "2014": [
      "A warlock gains magical knowledge or power through a pact with a being outside ordinary mortal experience. A fey ruler, fiend, or being from beyond familiar reality can offer very different gifts and expect very different things in return.",
      "Legacy starting equipment can include light armor, an arcane focus or component pouch, and simple weapons. The pact does not impose one outfit on warlocks.",
      "A warlock can discover invocations and take a Pact Boon that affects how the class plays. The patron may be a mentor, a tempter, or a being whose interest in the warlock is still unclear."
    ],
    "2024": [
      "A Warlock seeks hidden knowledge and power through a link to a supernatural patron. Their pact can come with a clear agreement or begin with an encounter they do not fully understand.",
      "The revised Warlock can use an arcane focus for pact spells and is trained to wear light armor. The character’s patron, invocations, and chosen pact can suggest a look without imposing one.",
      "Invocations help distinguish one Warlock from another. The arrangement with the patron can support a character’s goals, put those goals in conflict, or become a mystery the character wants to solve."
    ]
  },
  Barbarian: {
    "2014": [
      "A barbarian fights by drawing on intense fury. That fury can be rooted in an animal spirit, a world full of danger, or anger at the wrongs done to the people they protect. It lends staying power in a fight as well as strength.",
      "Legacy starting choices include a greataxe or another martial melee weapon, along with a ranged or secondary weapon choice. The class can fight without wearing armor, but the book does not prescribe a costume or the character’s home.",
      "A barbarian might defend a community, survive on its margins, or answer a call to travel. The origin of the rage helps make those characters distinct."
    ],
    "2024": [
      "A Barbarian channels primal energy through Rage. The revised book compares that power to the force of predators, storms, and seas. It can be expressed as a spirit, raw magic, or something personal to the character, rather than anger alone.",
      "One revised starting package includes a greataxe, several handaxes, and an explorer’s pack. The Barbarian can instead take money and choose their own equipment.",
      "The class suits a character whose primal power shapes what they do in hard situations. That connection can matter outside combat as well as when the Barbarian is trading blows."
    ]
  },
  Bard: {
    "2014": [
      "A bard uses music and words to work magic and inspire others. The legacy lore ties that magic to the sounds of creation: a bard who learns to use those echoes can change what happens around them, not just entertain an audience.",
      "The legacy equipment offers a lute or another instrument, leather armor, and a choice of weapons and supplies. That gives a bard a recognizable set of tools without limiting a character to one kind of performance.",
      "Bards travel to collect histories, discover magical knowledge, and learn new ways to tell the stories they find."
    ],
    "2024": [
      "A Bard works magic through performance and expression. In the revised book, a bard can draw magic out of song, speech, or a story, then use that gift to inspire companions or alter a situation through a spell.",
      "An instrument can serve as the Bard’s spellcasting focus. The method of performing and the instrument a character chooses leave room for very different appearances.",
      "Bards can gather knowledge from many traditions and bring it into their performance. The College of Lore is one example of a bard who makes learning central to their art."
    ]
  },
  Druid: {
    "2014": [
      "A druid draws power from nature, sometimes through a nature deity and sometimes from nature itself. The legacy class combines nature magic with the ability to take animal forms, and often has a connection to an old circle or tradition.",
      "A wooden shield or a simple weapon is one of the equipment choices. The class also receives leather armor and a druidic focus; the legacy text specifically distinguishes nonmetal armor and shields.",
      "A druid may guard a holy place or oppose something that threatens the balance of the natural world. The circle and the environment the character protects can shape how they approach that job."
    ],
    "2024": [
      "A Druid belongs to a tradition that draws magic from animals, plants, and the elements. The revised class can use that power to heal, transform, or bring elemental forces to bear. Some Druids connect this practice to a deity; others revere nature itself.",
      "One revised equipment package includes leather armor, a shield, a sickle, a quarterstaff that serves as a focus, and an herbalism kit. These are options, not a prescribed look.",
      "A Druid might watch over an unspoiled area or protect a sacred place. A larger threat to the balance between people and nature can draw that character into adventuring."
    ]
  },
  Monk: {
    "2014": [
      "A monk trains body and mind to harness ki. The legacy class turns that practice into swift movement and precise strikes, drawing power from discipline rather than armor or a heavy weapon.",
      "The legacy gear lets the monk choose a shortsword or a simple weapon and provides darts. Their martial-arts training also makes fighting unarmed a deliberate choice.",
      "Different monasteries teach different traditions, from mastery of unarmed combat to stealth or control of the elements. The character’s training can tell you more about their style than their clothes do."
    ],
    "2024": [
      "A Monk develops extraordinary ability through concentration and martial practice. The revised class uses Focus Points for techniques that make movement, defense, or unarmed attacks more effective.",
      "One revised equipment package includes a spear, daggers, and the tool or instrument chosen for the Monk’s proficiency. None of that dictates a required set of robes or a uniform.",
      "Some Monks pursue their craft in a community; others train or travel alone. Their discipline can show itself in how they move and act, even when their clothing looks ordinary."
    ]
  },
  Fighter: {
    "2014": [
      "A fighter is a trained combatant who knows a wide range of weapons and armor. That broad training gives them a foundation, but their specialty is what sets them apart. An archer, a shield-bearing defender, and a swordsman who supplements their training with magic can all be fighters.",
      "The legacy equipment choices include chain mail or lighter armor with a bow, with further choices for close-combat and ranged weapons. A shield is available with one of the weapon choices.",
      "The book’s examples range from experienced soldiers and bodyguards to knights and arena combatants. The class describes professional skill, not a military rank or a single way of dressing."
    ],
    "2024": [
      "A Fighter is an expert with weapons and armor who develops a style suited to the situations they expect to face. Weapon Mastery gives their choice of arms more weight: a Fighter can specialize without giving up training in other kinds of weapons.",
      "The revised equipment offers a heavy set with chain mail and a greatsword, a lighter set with studded leather and a longbow, or money to buy different gear.",
      "A Fighter may use that training in an army, as a champion, or while exploring places ordinary soldiers would avoid. Their equipment and approach can identify their style without dictating who they are."
    ]
  },
  Cleric: {
    "2014": [
      "A cleric calls on divine power through devotion and service. A cleric can heal companions, support them in danger, or oppose enemies with magic and weapons. Their magic is a calling, rather than an arcane discipline learned through study.",
      "The legacy equipment choices include a mace, armor, a shield, and a holy symbol. Some alternatives depend on the armor or weapon training the cleric has.",
      "A priest may serve a temple without casting spells or adventuring. A cleric may leave the temple to protect worshipers, seek a relic, or carry out the work their deity asks of them."
    ],
    "2024": [
      "A Cleric channels divine magic through a blessing from a deity, a pantheon, or another immortal power. Clerics draw on that connection to aid other people and confront threats, and their chosen domain gives the work a particular direction.",
      "One revised starting package includes chain shirt armor, a shield, a mace, and a holy symbol. Starting equipment is a choice, not a required appearance for a particular faith.",
      "The revised chapter distinguishes a Cleric’s adventuring role from ordinary temple service. A character can come from a religious community without being tied to a single kind of temple or tradition."
    ]
  },
  Rogue: {
    "2014": [
      "A rogue relies on precise work, practiced skills, and a chance to catch someone off guard. Rogues may specialize in things such as slipping past guards, noticing trouble, handling traps, or talking their way past an obstacle. In a fight, they are at their best when they can exploit an opening.",
      "The legacy gear includes leather armor, daggers, and thieves’ tools, with alternatives for other weapons and the kind of pack the rogue takes.",
      "The book offers possibilities on both sides of the law, including burglars, investigators, and adventurers solving problems that force alone cannot."
    ],
    "2024": [
      "A Rogue is a specialist who solves problems through training and timing. Expertise reflects skills they have honed, while an opening in combat lets them turn careful positioning into a precise attack.",
      "The revised equipment option includes leather armor, light blades, a shortbow, and thieves’ tools. Those tools can serve a scout or investigator just as well as a thief.",
      "The class leaves the character’s relationship to the law open. Stealth and quick thinking can serve a criminal, an officer, or someone working independently."
    ]
  }
};

function coreClassBookOverview(ed, name) {
  if (name === "Wizard") return wizardBookOverview(ed);
  const text = CORE_CLASS_BOOK_DETAILS[name]?.[ed];
  if (!text) return null;
  const section = ed === "2024" ? "br-2024/character-classes" : "basic-rules-2014/classes";
  return {
    intro: text[0], detailTitle: "Typical equipment", detail: text[1], context: text[2],
    source: "https://www.dndbeyond.com/sources/dnd/" + section + "#" + name,
    sourceLabel: ed + " Basic Rules: " + name
  };
}

// These summaries are for the original, source-identified Tasha printings only.
const TASHA_SUBCLASS_OVERVIEWS = {
  "Fighter|Psi Warrior": ["fighter-psi-warrior", "42–43", "A Psi Warrior trains the mind as deliberately as the body. An unseen push or shield can be as important to this Fighter as a well-placed weapon strike.", "The original printing lets the Fighter spend its psionic dice to protect an ally, drive a blow home or move an object or willing creature. A short or long rest also refreshes some abilities separately from the pool of dice."],
  "Fighter|Rune Knight": ["fighter-rune-knight", "44–46", "A Rune Knight studies the work of giants and carves that magic into armor, weapons or other gear. The runes can change how the Fighter approaches a problem before a fight even begins.", "Each rune offers an ongoing benefit as well as a power the Fighter can invoke. Giant’s Might can increase the Fighter’s size, while Runic Shield gives them a way to interfere with a hit on someone else."],
  "Monk|Way of Mercy": ["monk-way-of-mercy", "49–50", "A Mercy Monk learns to treat pain and illness as well as deliver a disabling strike. A mask can make the same traveler recognizable as a healer or unsettling as an opponent.", "The original ki-powered hands can heal or inflict necrotic damage. Further training lets the monk remedy a disease or certain conditions, and the final technique can return a recently dead creature to life within its limits."],
  "Monk|Way of the Astral Self": ["monk-way-of-the-astral-self", "50–51", "An Astral Self Monk draws out a visible expression of their inner self. Its appearance can say more about the character than their ordinary clothing or weapons.", "The arms extend the monk’s striking reach and let Wisdom take the place of Strength for some tasks. The visage, body and fully awakened form add their own abilities rather than replacing all the earlier ones."],
  "Paladin|Oath of Glory": ["paladin-oath-of-glory", "53–54", "A Glory Paladin tries to become the kind of hero whose deeds inspire others. The oath prizes building the strength and discipline to do something remarkable when it counts.", "In Tasha’s printing, Channel Divinity can enhance physical feats or help the Paladin and companions absorb harm after a Divine Smite. The original Aura of Alacrity has a small reach for helping nearby allies move faster."],
  "Paladin|Oath of the Watchers": ["paladin-oath-of-the-watchers", "54–55", "A Watchers Paladin keeps guard against threats from beyond the plane. To this order, recognizing danger early and staying clear-headed are as valuable as a strong sword arm.", "The oath can bolster mental saving throws or turn certain extraplanar creatures. Its aura helps nearby allies act earlier, and a later feature can deal force damage after someone succeeds on a mental saving throw."],
  "Ranger|Fey Wanderer": ["ranger-fey-wanderer", "58–59", "A Fey Wanderer carries a touch of the Feywild into ordinary lands. A fey gift can give away that connection, and the Ranger can be as effective in a tense conversation as on a hunt.", "The original subclass can turn a resisted charm or fright into pressure on another creature. It learns Dispel Magic at Ranger 9, with Summon Fey coming from a separate feature at level 11."],
  "Ranger|Swarmkeeper": ["ranger-swarmkeeper", "59–60", "A Swarmkeeper travels with a host of nature spirits. They might look like insects, birds or tiny figures that gather around the Ranger’s person or equipment.", "After an attack hits, the original swarm can add piercing damage, push the target on a failed save or move the Ranger. Later it can carry the Ranger through the air or help them disperse and reappear when hurt."],
  "Rogue|Phantom": ["rogue-phantom", "62–63", "A Phantom Rogue keeps company with the dead long enough to borrow some of what they knew. This can make the Rogue an investigator of old secrets as readily as an assassin.", "This printing lets a Sneak Attack send a necrotic echo toward a second creature. Later the Rogue can collect tokens from the departed and briefly take on a form that can pass through solid obstacles."],
  "Rogue|Soulknife": ["rogue-soulknife", "63–65", "A Soulknife turns focused thought into a weapon. The same psionic training makes it possible to communicate quietly and to put extra effort behind a difficult skill check.", "In the original printing, the psychic blade appears when taking the Attack action and has a normal thrown range of 60 feet, with no long range. Later training supports teleportation, concealment and a stunning strike."],
};
function tashaSubclassBookOverview(ed, cls, name, entry) {
  const key = cls + "|" + name;
  if (ed !== "2014" || entry?.src !== "tce" || (entry.sourceEdition || entry.ed) !== "2014"
      || !Object.hasOwn(TASHA_SUBCLASS_OVERVIEWS, key)) return null;
  const [id, pages, intro, detail] = TASHA_SUBCLASS_OVERVIEWS[key];
  if (entry.id !== "reference-tce-" + id) return null;
  return { intro, detail, detailTitle: "What distinguishes it",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe",
    sourceLabel: "Tasha’s Cauldron of Everything, pp. " + pages + ": " + name };
}

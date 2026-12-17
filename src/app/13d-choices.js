/* 13d-choices.js: My Characters: choices inside features and feats (CHOICES: maneuvers, invocations, metamagic…) and the equipped-items list. */

/* ---- choices inside features and feats: maneuvers, invocations, metamagic, Hunter options, tools, Magic Initiate spells ---- */
const MANEUVERS = [
  ["ambush", "Ambush", "Add the die to a Stealth check or initiative roll.", "2024"], ["bait", "Bait and Switch", "Swap places with an ally within 5 ft; one of you adds the die to AC until your next turn.", "2024"],
  ["commander", "Commander's Strike", "Give up an attack so an ally can attack with its reaction, adding the die to damage."], ["presence", "Commanding Presence", "Add the die to an Intimidation, Performance or Persuasion check.", "2024"],
  ["disarm", "Disarming Attack", "Add the die to damage; the target makes a STR save or drops an item."], ["distract", "Distracting Strike", "Add the die to damage; the next attack on the target by someone else has advantage."],
  ["evasive", "Evasive Footwork", "When you move, add the die to your AC until you stop."], ["feint", "Feinting Attack", "Bonus action: advantage on your next attack against a creature, adding the die to damage."],
  ["goad", "Goading Attack", "Add the die to damage; the target makes a WIS save or has disadvantage attacking anyone but you."], ["grapple", "Grappling Strike", "After you hit, grapple as a bonus action and add the die to the check.", "2024"],
  ["lunge", "Lunging Attack", "Your reach grows by 5 ft for one attack (2024: move 5 ft first); add the die to damage."], ["maneuver", "Maneuvering Attack", "Add the die to damage; an ally can move half its speed without provoking."],
  ["menace", "Menacing Attack", "Add the die to damage; the target makes a WIS save or is frightened until your next turn ends."], ["parry", "Parry", "Reaction: reduce melee damage by the die + DEX (2024: + STR or DEX)."],
  ["precision", "Precision Attack", "Add the die to an attack roll."], ["push", "Pushing Attack", "Add the die to damage; a Large or smaller target makes a STR save or is pushed 15 ft."],
  ["rally", "Rally", "Bonus action: an ally gains temporary hit points equal to the die + your CHA (2024: + half your fighter level)."], ["riposte", "Riposte", "Reaction when a creature misses you: attack it and add the die to damage."],
  ["sweep", "Sweeping Attack", "After a hit, deal the die's damage to another creature within 5 ft of you and the target."], ["tactical", "Tactical Assessment", "Add the die to a History, Investigation or Insight check.", "2024"],
  ["trip", "Trip Attack", "Add the die to damage; a Large or smaller target makes a STR save or falls prone."]
];
const INVOCATIONS = [
  ["depths","Gift of the Depths","Breathe underwater, gain a Swim Speed equal to your Speed, and cast Water Breathing without a slot once per Long Rest.",5],
  ["investment","Investment of the Chain Master","When casting Find Familiar, choose Fly or Swim Speed 40 feet for the familiar. Command its Attack action as a Bonus Action; choose Necrotic or Radiant instead of its physical damage; its saves use your spell save DC; react to grant it Resistance to incoming damage.",5],
  ["mind","Eldritch Mind","Advantage on Constitution saves to maintain Concentration.",1,"2024"],
  ["smite","Eldritch Smite","On a pact weapon hit, once per turn expend a Pact Magic slot for 1d8 plus 1d8 per slot level Force damage. May knock a Huge or smaller target Prone.",5],
  ["agonizing", "Agonizing Blast", "Add your Charisma modifier to the damage of each Eldritch Blast beam (applied when you cast it).", 1], ["armor", "Armor of Shadows", "Cast Mage Armor on yourself at will (use the Mage Armor toggle).", 1],
  ["beast", "Beast Speech", "Cast Speak with Animals at will.", 1, "2014"], ["beguile", "Beguiling Influence", "Proficiency in Deception and Persuasion.", 1, "2014"],
  ["devil", "Devil's Sight", "See normally in darkness, magical or not, to 120 ft.", 1], ["sight", "Eldritch Sight", "Cast Detect Magic at will.", 1],
  ["spear", "Eldritch Spear", "Eldritch Blast's range becomes 300 ft (2024: 30 ft × warlock level).", 1], ["rune", "Eyes of the Rune Keeper", "Read all writing.", 1],
  ["vigor", "Fiendish Vigor", "Cast False Life on yourself at will.", 1], ["twominds", "Gaze of Two Minds", "Perceive through a willing creature's senses.", 1],
  ["mask", "Mask of Many Faces", "Cast Disguise Self at will.", 1], ["misty", "Misty Visions", "Cast Silent Image at will.", 1],
  ["repel", "Repelling Blast", "Push a creature hit by Eldritch Blast up to 10 ft away.", 1], ["thief", "Thief of Five Fates", "Cast Bane once per long rest using a warlock spell slot.", 1, "2014"],
  ["chain", "Pact of the Chain", "Find Familiar, with a special familiar form.", 1, "2024"], ["blade", "Pact of the Blade", "Conjure a pact weapon and attack with Charisma.", 1, "2024"], ["tome", "Pact of the Tome", "A Book of Shadows with three cantrips and two rituals.", 1, "2024"],
  ["shadows", "One with Shadows", "In dim light or darkness, become invisible until you move or act.", 5], ["mire", "Mire the Mind", "Cast Slow once per long rest using a warlock spell slot.", 5, "2014"],
  ["omen", "Sign of Ill Omen", "Cast Bestow Curse once per long rest using a warlock spell slot.", 5, "2014"], ["thirst", "Thirsting Blade", "Attack twice with your pact weapon when you take the Attack action.", 5],
  ["whispers", "Bewitching Whispers", "Cast Compulsion once per long rest using a warlock spell slot.", 7, "2014"], ["dread", "Dreadful Word", "Cast Confusion once per long rest using a warlock spell slot.", 7, "2014"],
  ["sculptor", "Sculptor of Flesh", "Cast Polymorph once per long rest using a warlock spell slot.", 7, "2014"], ["ascend", "Ascendant Step", "Cast Levitate on yourself at will.", 9],
  ["leap", "Otherworldly Leap", "Cast Jump on yourself at will.", 9], ["grave", "Whispers of the Grave", "Cast Speak with Dead at will.", 9],
  ["lifedrinker", "Lifedrinker", "Your pact weapon deals extra necrotic damage equal to your CHA modifier (2024: 1d6, and you can heal).", 12],
  ["chains", "Chains of Carceri", "Cast Hold Monster at will on celestials, fiends or elementals.", 15, "2014"], ["myriad", "Master of Myriad Forms", "Cast Alter Self at will.", 15],
  ["visions", "Visions of Distant Realms", "Cast Arcane Eye at will.", 15], ["witch", "Witch Sight", "See the true form of shapechangers and illusions within 30 ft.", 15],
  ["devouring", "Devouring Blade", "Thirsting Blade gives three attacks.", 12], ["gift", "Gift of the Protectors", "Allies whose names are in your Book of Shadows drop to 1 hit point instead of 0, once per long rest.", 9],
  /* Xanathar's and Tasha's invocations (2014 only) */
  ["aspect","Aspect of the Moon","You no longer need to sleep and can't be forced to sleep by any means. You can finish a long rest doing light activity (reading, keeping watch) for 8 hours.",1,"2014"],
  ["bondtal","Bond of the Talisman","Bonus action when the wearer of your talisman is within 30 ft, or the wearer takes the Bonus action, to teleport to within 30 ft of the other: a number of times equal to your proficiency bonus per long rest.",12,"2014"],
  ["flies","Cloak of Flies","Bonus action: for 1 minute you are surrounded by buzzing flies within 5 ft; creatures that start there or enter take necrotic damage equal to your Charisma modifier (minimum 0). You have advantage on Intimidation and disadvantage on Persuasion while it lasts. Once per short rest.",5,"2014"],
  ["ghostly","Ghostly Gaze","As an action, see through solid objects to 30 ft for up to 1 minute (concentration). Once per short rest.",7,"2014"],
  ["everliving","Gift of the Ever-Living Ones","While your familiar is within 100 ft, any time you regain hit points from a die roll you regain the maximum number for the dice.",1,"2014"],
  ["grasp","Grasp of Hadar","Once per turn when you hit a creature with Eldritch Blast, pull it in a straight line up to 10 ft closer to you.",1,"2014"],
  ["improved","Improved Pact Weapon","Your pact weapon can also be a shortbow, longbow, light crossbow or heavy crossbow; you gain +1 to its attack and damage rolls if it isn't magical; you can use it as a spellcasting focus.",1,"2014"],
  ["lance","Lance of Lethargy","Once per turn when you hit a creature with Eldritch Blast, reduce its speed by 10 ft until the end of your next turn.",1,"2014"],
  ["maddening","Maddening Hex","As a bonus action, cause a psychic burst around a creature cursed by your Hex: it and each hostile creature within 5 ft of it take psychic damage equal to your Charisma modifier (minimum 1). Hex must be active.",5,"2014"],
  ["protecttal","Protection of the Talisman","When the wearer of your talisman fails a saving throw, they can add 1d4 to the roll and possibly turn it into a success. Uses equal to your proficiency bonus per long rest.",7,"2014"],
  ["rebuke","Rebuke of the Talisman","Reaction when a creature you can see within 30 ft damages the wearer of your talisman: it takes psychic damage equal to your Charisma modifier and you can push it up to 10 ft away.",1,"2014"],
  ["relentless","Relentless Hex","Bonus action: teleport up to 30 ft to an unoccupied space you can see within 5 ft of a creature cursed by your Hex.",7,"2014"],
  ["shroudshadow","Shroud of Shadow","Cast Invisibility on yourself at will, without a spell slot.",15,"2014"],
  ["tomb","Tomb of Levistus","Reaction when you take damage: entomb yourself in ice, gaining 10 temporary hit points per Warlock level (which absorb the triggering damage), vulnerability to fire damage, speed 0 and incapacitated until the end of your next turn. Once per short rest.",5,"2014"],
  ["trickster","Trickster's Escape","Cast Freedom of Movement once on yourself without a spell slot. Once per long rest.",7,"2014"],
  ["undying","Undying Servitude","Cast Animate Dead without a spell slot. Once per long rest.",5,"2014"],
  /* missing from the lists until 2026-11-29 (request: "the eldritch invocations list seems to be missing entries") */
  ["book", "Book of Ancient Secrets", "Your Book of Shadows holds rituals: start with two 1st-level ritual spells from any class's list, cast them as rituals while holding the book, and copy in more rituals you find (spell level up to half your warlock level, rounded up).", 2, "2014"],
  ["voice", "Voice of the Chain Master", "Talk telepathically with your familiar and see or hear through its senses at any distance on the same plane, and speak in your own voice through it.", 2, "2014"],
  ["minions", "Minions of Chaos", "Cast Conjure Elemental once per long rest using a warlock spell slot.", 9, "2014"],
  ["lessons", "Lessons of the First Ones", "Gain one Origin feat of your choice. Add it to your sheet on the Feats tab.", 2, "2024"]
];
const METAMAGIC = [["careful", "Careful Spell"], ["distant", "Distant Spell"], ["empowered", "Empowered Spell"], ["extended", "Extended Spell"], ["heightened", "Heightened Spell"], ["quickened", "Quickened Spell"], ["seeking", "Seeking Spell", "2024"], ["subtle", "Subtle Spell"], ["transmuted", "Transmuted Spell", "2024"], ["twinned", "Twinned Spell"]];
/* one-line reminders for the Metamagic picker (costs differ by edition) */
function metamagicBlurb(id, ed) {
  const n = ed === "2024";
  return ({
    careful: "1 point: chosen creatures automatically succeed on the saving throw against your spell (up to your Charisma modifier of them)" + (n ? "; they take no damage on a save that would halve it." : ", and take no damage if they would take half on a success."),
    distant: "1 point: double a spell's range; a touch spell becomes 30 feet.",
    empowered: "1 point: reroll up to your Charisma modifier (minimum 1) of the damage dice and use the new rolls; usable along with another Metamagic option.",
    extended: "1 point: double a spell's duration (maximum 24 hours)" + (n ? ", and you have Advantage on saves to maintain Concentration on it." : "."),
    heightened: (n ? "2" : "3") + " points: one target has Disadvantage on its first saving throw against the spell.",
    quickened: "2 points: change a spell's casting time from an action to a bonus action" + (n ? " (not if you already cast a level 1+ spell this turn, and no level 1+ spell after it)." : "."),
    seeking: "1 point: if you miss with a spell attack roll, reroll the d20 and use the new roll (once per spell).",
    subtle: "1 point: cast without Verbal or Somatic components.",
    transmuted: "1 point: change the spell's damage type to acid, cold, fire, lightning, poison, or thunder.",
    twinned: n ? "1 point: for a spell that gains an extra target from a higher-level slot, raise its effective level by 1 to add a target." : "Spell level in points (1 for a cantrip): a single-target spell that can't already target another creature targets a second one."
  })[id] || "";
}
const DRAGONS = ["Black", "Blue", "Brass", "Bronze", "Copper", "Gold", "Green", "Red", "Silver", "White"];
const ARTISAN = ["Alchemist's supplies", "Brewer's supplies", "Calligrapher's supplies", "Carpenter's tools", "Cartographer's tools", "Cobbler's tools", "Cook's utensils", "Glassblower's tools", "Jeweler's tools", "Leatherworker's tools", "Mason's tools", "Painter's supplies", "Potter's tools", "Smith's tools", "Tinker's tools", "Weaver's tools", "Woodcarver's tools"];
const ARTIFICER_SPECIALIST_TOOLS=Object.freeze({
 tce:{Alchemist:["Alchemist's supplies"],Armorer:["Smith's tools"],Artillerist:["Woodcarver's tools"],"Battle Smith":["Smith's tools"]},
 efota:{Alchemist:["Alchemist's supplies","Herbalism kit"],Armorer:["Smith's tools"],Artillerist:["Woodcarver's tools"],
   "Battle Smith":["Smith's tools"],Cartographer:["Calligrapher's supplies","Cartographer's tools"]}
});
const artificerSpecialistToolKey=(src,name)=>"Artificer specialist tools · "+src+" · "+name;
const ARTIFICER_TOOL_CHOICE_KEYS=Object.entries(ARTIFICER_SPECIALIST_TOOLS).flatMap(([src,list])=>Object.keys(list).map(name=>artificerSpecialistToolKey(src,name)));
function artificerSpecialistToolOwner(c){
 if(CharacterProgression.isGestalt(c)||clsLv(c,"Artificer")<3)return null;
 const ed=edOf(c),name=c.cls==="Artificer"?c.subclass:(c.multi||[]).find(x=>x.cls==="Artificer")?.subclass;
 if(!name)return null;
 const printing=subclassEntry(ed,"Artificer",name,false,characterSubclassPrinting(c,"Artificer"));
 const list=Object.hasOwn(ARTIFICER_SPECIALIST_TOOLS,printing?.src)?ARTIFICER_SPECIALIST_TOOLS[printing.src]:null;
 if(!list||!Object.hasOwn(list,name))return null;
 return {key:artificerSpecialistToolKey(printing.src,name),fixed:list[name],name};
}
function artificerKnownToolNames(c,base){
 return new Set([...base,c.toolsChosen].filter(Boolean).flatMap(v=>String(v).split(/[,;\n]+/))
   .map(v=>featTrainingName(v.replace(/\s*\([^)]*\)\s*$/,"").replace(/^\s*tool:/i,""))));
}
function artificerSpecialistTools(c,base,owner=artificerSpecialistToolOwner(c)){
 if(!owner)return null;
 const {key,fixed,name}=owner,trained=artificerKnownToolNames(c,base);
 const grants=fixed.filter(t=>!trained.has(featTrainingName(t))),n=fixed.length-grants.length;
 const available=ARTISAN.filter(t=>!fixed.includes(t)&&!trained.has(featTrainingName(t)));
 const selected=[...new Set(choiceOf(c,key))].filter(t=>available.includes(t)).slice(0,n);
 return {key,grants,selected,n,available,name};
}
// The allowed Crafter training choices are the tool sets in its fast-crafting table.
const CRAFTER_FAST_TABLE = {
  "Carpenter's tools":["Ladder","Torch"],
  "Leatherworker's tools":["Map Case","Scroll Case","Pouch"],
  "Mason's tools":["Block and Tackle"],
  "Potter's tools":["Jug","Lamp"],
  "Smith's tools":["Ball Bearings","Bucket","Caltrops","Grappling Hook","Iron Pot"],
  "Tinker's tools":["Bell","Shovel","Tinderbox"],
  "Weaver's tools":["Basket","Rope","Net","Tent"],
  "Woodcarver's tools":["Club","Greatclub","Quarterstaff"]
};
const INSTRUMENTS = ["Bagpipes", "Drum", "Dulcimer", "Flute", "Horn", "Lute", "Lyre", "Pan flute", "Shawm", "Viol"];
const byEd = (c, L) => L.filter(x => !x[3] || typeof x[3] !== "string" || x[3] === edOf(c));
const opt3 = L => L.map(x => typeof x === "string" ? [x, x, ""] : [x[0], x[1], x[2] || ""]);
// Use the owning class level, including when the subclass belongs to a multiclass.
function expansionSubclassLevel(c, cls, subclass, ed) {
  if(ed&&edOf(c)!==ed&&!(ed==="2014"&&edOf(c)==="2024"&&subclassEntry("2024",cls,subclass)?.compatibility))return 0;
  /* a Gestalt character: the class on either track with that subclass (owner, 2026-12-02: its choices show on the Gestalt sheet) */
  if (CharacterProgression.isGestalt(c)) return +((c.classTracks || []).flatMap(t => Array.isArray(t?.classes) ? t.classes : []).find(e => e?.classId === cls && String(e.subclassId || "").split("|").slice(3).join("|") === subclass)?.level) || 0;
  if (c.cls === cls && c.subclass === subclass) return +c.level;
  return +(c.multi || []).find(entry => entry.cls === cls && entry.subclass === subclass)?.lv || 0;
}
function expansionChoice(cls, subclass, label, options, limit = () => 1, ed = "2014") {
  return {
    label,
    n: c => {
      const level = expansionSubclassLevel(c, cls, subclass, ed);
      return level >= subclassLevel(edOf(c), cls) ? limit(level) : 0;
    },
    opts: c => opt3(typeof options === "function" ? options(expansionSubclassLevel(c, cls, subclass, ed), c) : options),
  };
}
/* key: the feature (or "Feat: X") the choice belongs to. n(c): how many to choose. opts(c): [[id, label, description]] */
// SRD 5.2.1 weapon mastery selections are separate for each owning class.
const MASTERY_CLASSES=["Barbarian","Fighter","Paladin","Ranger","Rogue"];
function masteryLimit(ed,cls,level){
  if(ed!=="2024"||level<1||!MASTERY_CLASSES.includes(cls))return 0;
  if(cls==="Fighter")return level>=16?6:level>=10?5:level>=4?4:3;
  if(cls==="Barbarian")return level>=10?4:level>=4?3:2;
  return 2;
}
const masteryKey=cls=>"Weapon Mastery: "+cls;
function masteryOptions(c,cls){
  if(!masteryLimit(edOf(c),cls,clsLv(c,cls)))return [];
  itLoad();
  return (IT.data["2024"]||[]).filter(w=>w.kind==="gear"&&/^(Simple|Martial) (Melee|Ranged) Weapon/.test(w.cat)&&w.st?.some(([k,v])=>k==="Mastery"&&v)&&
    (cls!=="Barbarian"||/Melee/.test(w.cat))&&eqProficient(c,w))
    .map(w=>[w.n,w.n+" · "+w.st.find(([k])=>k==="Mastery")[1],w.d||""]);
}
function activeMastery(c,w){
  if(edOf(c)!=="2024"||!w||!eqProficient(c,w))return "";
  const property=w.st?.find(([k])=>k==="Mastery")?.[1];
  if(!property)return "";
  if(featTaken(c,"Weapon Master")&&weaponMasterSelected(c)===w.n)return property;
  for(const cls of MASTERY_CLASSES){
    const limit=masteryLimit(edOf(c),cls,clsLv(c,cls));
    if(!limit||cls==="Barbarian"&&!/Melee/.test(w.cat))continue;
    const valid=[...new Set(choiceOf(c,masteryKey(cls)))].filter(n=>masteryOptions(c,cls).some(([id])=>id===n)).slice(0,limit);
    if(valid.includes(w.n))return property;
  }
  return "";
}
function featWeaponCatalog(ed){itLoad();return (IT.data[ed]||[]).filter(w=>w.kind==="gear"&&/^(Simple|Martial) (Melee|Ranged) Weapon/.test(w.cat));}
function legacyWeaponMasterValues(c){
  if(edOf(c)!=="2014"||!featTaken(c,"Weapon Master"))return [];
  const valid=new Set(featWeaponCatalog("2014").map(w=>w.n));
  return [...new Set(choiceOf(c,"Feat: Weapon Master"))].filter(n=>valid.has(n)).slice(0,4);
}
function weaponMasterOptions(c){
  if(edOf(c)!=="2024"||!featTaken(c,"Weapon Master"))return [];
  return featWeaponCatalog("2024").filter(w=>w.st?.some(([k,v])=>k==="Mastery"&&v)&&eqProficient(c,w)).map(w=>[w.n,w.n+" · "+w.st.find(([k])=>k==="Mastery")[1],w.d||""]);
}
function weaponMasterSelected(c){
  const n=choiceOf(c,"Feat: Weapon Master")[0];return weaponMasterOptions(c).some(([id])=>id===n)?n:"";
}
function weaponMasterChange(c,n){
  if(!c.weaponMasterRestReady||!weaponMasterSelected(c)||!weaponMasterOptions(c).some(([id])=>id===n)||weaponMasterSelected(c)===n)return "Mastery change unavailable.";
  c.choices={...c.choices,"Feat: Weapon Master":[n]};delete c.weaponMasterRestReady;
  return "Weapon Master: mastery changed to "+n+".";
}
const CHOICES = {
  "Feat: Weapon Master":{label:"Weapon training",n:c=>featTaken(c,"Weapon Master")?(edOf(c)==="2024"?1:4):0,opts:c=>edOf(c)==="2024"?weaponMasterOptions(c):opt3(featWeaponCatalog("2014").map(w=>w.n))},
  Scholar:{label:"Scholar Expertise",n:c=>edOf(c)==="2024"&&classFeatureLevel(c,"Wizard")>=2?1:0,opts:c=>opt3((c.skills||[]).filter(s=>s.p&&(!s.x||s.scholarGranted)&&["Arcana","History","Investigation","Medicine","Nature","Religion"].includes(s.s)).map(s=>s.s))},
  "Primal Knowledge":{label:"Additional Barbarian proficiency",n:c=>edOf(c)==="2024"&&clsLv(c,"Barbarian")>=3?1:0,opts:c=>opt3((c.skills||[]).filter(s=>(!s.p||s.primalGranted)&&CLASS_DATA.Barbarian.skills[0].includes(s.s)).map(s=>s.s))},
  "Divine Order":{label:"Divine Order",n:c=>edOf(c)==="2024"&&classFeatureLevel(c,"Cleric")>=1?1:0,opts:()=>opt3(["Protector","Thaumaturge"])},
  "Primal Order":{label:"Primal Order",n:c=>edOf(c)==="2024"&&clsLv(c,"Druid")>=1?1:0,opts:()=>opt3(["Magician","Warden"])},
  "Blessed Strikes":{label:"Blessed Strikes",n:c=>edOf(c)==="2024"&&classFeatureLevel(c,"Cleric")>=7?1:0,opts:()=>opt3(["Divine Strike","Potent Spellcasting"])},
  "Elemental Fury":{label:"Elemental Fury",n:c=>edOf(c)==="2024"&&clsLv(c,"Druid")>=7?1:0,opts:()=>opt3(["Primal Strike","Potent Spellcasting"])},
  "Armor Model": expansionChoice("Artificer", "Armorer", "Armor model", (_, c) =>
    edOf(c) === "2024" ? ["Dreadnaught", "Guardian", "Infiltrator"] : ["Guardian", "Infiltrator"], () => 1, null),
  "Eldritch Cannon": expansionChoice("Artificer", "Artillerist", "Cannon type", ["Flamethrower", "Force Ballista", "Protector"], () => 1, null),
  "Vestige Companion": expansionChoice("Warlock", "Vestige Patron", "Companion type", ["Celestial", "Fiend", "Undead"], () => 1, "2024"),
  "Vestige Spells": expansionChoice("Warlock", "Vestige Patron", "Vestige domain", ["Life", "Light", "Trickery", "War"], () => 1, "2024"),
  "Arcane Archer Lore": {label:"Cantrip",n:c=>arcaneArcherLevel(c)>=3?1:0,opts:()=>opt3(["Druidcraft","Prestidigitation"])},
  "Arcane Archer Skill": {label:"Skill proficiency",n:c=>arcaneArcherLevel(c)<3?0:revisedArcaneArcher(c)?
    (c.skills||[]).filter(s=>["Arcana","Nature"].includes(s.s)&&s.p&&!s.archerGranted).length:1,
    opts:c=>opt3(revisedArcaneArcher(c)?classData(edOf(c),"Fighter").skills[0].filter(name=>!["Arcana","Nature"].includes(name)&&
      !(c.skills||[]).some(s=>s.s===name&&s.p&&!s.archerGranted)):["Arcana","Nature"])},
  "Runeforging": {
    label: "Weapon rune",
    n: c => Math.max(expansionSubclassLevel(c, "Death Knight", "Oath of the Ebon Blade", "2024"),
      expansionSubclassLevel(c, "Paladin", "Oath of the Ebon Blade", "2024")) >= 3 ? 1 : 0,
    opts: () => opt3(["Blood", "Frost", "Unholy"]),
  },
  "Demon Hunter specialization": {label:"Specialization",n:c=>demonHunterOwner(c)?1:0,opts:()=>opt3(["Devourer","Havoc","Vengeance"])},
  "Evoker specialization": {label:"Specialization",n:c=>(warcraftSubclassOwner(c,"Draconic Sorcery",["Evoker"])?.level||0)>=3?1:0,
    opts:()=>opt3(["Augmentation","Devastation","Preservation"])},
  "Storm Aura": expansionChoice("Barbarian", "Path of the Storm Herald", "Storm environment", ["Desert", "Sea", "Tundra"]),
  "Divine Fury": expansionChoice("Barbarian", "Path of the Zealot", "Divine Fury damage", ["Radiant", "Necrotic"]),
  "Form of the Beast": expansionChoice("Barbarian", "Path of the Beast", "Natural weapon for this rage", ["Bite", "Claws", "Tail"]),
  "Bestial Soul": expansionChoice("Barbarian", "Path of the Beast", "Bestial adaptation", ["Swimming", "Climbing", "Jumping"], level => level >= 6 ? 1 : 0),
  "Fighting Style": expansionChoice("Bard", "College of Swords", "College of Swords fighting style", ["Dueling", "Two-Weapon Fighting"]),
  "Implement of Peace": expansionChoice("Cleric", "Peace Domain", "Skill proficiency", ["Insight", "Performance", "Persuasion"]),
  "Rune Carver": {label:"Runes",n:c=>{const level=runeKnightLevel(c);return level>=15?5:level>=10?4:level>=7?3:level>=3?2:0;},
    opts:c=>{const level=runeKnightLevel(c);return level<3?[]:Object.entries(KNIGHT_RUNES).filter(([,rune])=>level>=(rune.level||3)).map(([name,rune])=>[name,name,`${rune.passive} ${rune.effect}`]);}},
  "Arcane Shot Options": {label:"Arcane Shot options",n:c=>{const level=arcaneArcherLevel(c);return level>=18?6:level>=15?5:level>=10?4:level>=7?3:level>=3?2:0;},
    opts:c=>opt3(Object.keys(REVISED_ARCANE_SHOTS).map(id=>[id,revisedArcaneArcher(c)?id.replace(/ Arrow$/," Shot"):id]))},
  "Otherworldly Glamour": expansionChoice("Ranger", "Fey Wanderer", "Skill proficiency", ["Deception", "Performance", "Persuasion"], () => 1, null),
  "Divine Magic": expansionChoice("Sorcerer", "Divine Soul", "Divine affinity", [["Good", "Good", "Cure Wounds"], ["Evil", "Evil", "Inflict Wounds"], ["Law", "Law", "Bless"], ["Chaos", "Chaos", "Bane"], ["Neutrality", "Neutrality", "Protection from Evil and Good"]]),
  "Genie's Vessel": expansionChoice("Warlock", "The Genie", "Genie patron", [["Dao", "Dao", "Bludgeoning"], ["Djinni", "Djinni", "Thunder"], ["Efreeti", "Efreeti", "Fire"], ["Marid", "Marid", "Cold"]]),
  "Disciple of the Elements": { label: "Elemental disciplines (Elemental Attunement is free)", n: fourElementsCount,
    opts: c => { const l = characterSubclassLevel(c, "Monk", "Way of the Four Elements"); return FOUR_ELEMENTS_DISCIPLINES.filter(d => l >= d[1]).map(([name, , ki, , text]) => [name, `${name} (${ki} ki)`, text]); } },
  "Combat Superiority": { label: "Maneuvers", n: c => { const l = characterSubclassLevel(c,"Fighter","Battle Master"); return l >= 15 ? 9 : l >= 10 ? 7 : l >= 7 ? 5 : l >= 3 ? 3 : 0; }, opts: c => MANEUVERS.filter(m => !m[3] || m[3] === edOf(c)).map(m => [m[0], m[1], m[2]]) },
  "Eldritch Invocations": { label: "Invocations", n: c => { const l = clsLv(c, "Warlock"); return edOf(c) === "2024" ? [0, 1, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10][l] : [0, 0, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8][l]; }, opts: c => invocationOptions(c) },
  Metamagic: { label: "Metamagic options", n: c => { const l = classFeatureLevel(c, "Sorcerer"); return edOf(c)==="2024"?(l>=17?6:l>=10?4:l>=2?2:0):(l>=17?4:l>=10?3:l>=3?2:0); }, opts: c => METAMAGIC.filter(m => !m[2] || m[2] === edOf(c)).map(m => [m[0], m[1], metamagicBlurb(m[0], edOf(c))]) },
  "Hunter's Prey": { label: "Hunter's Prey", n: () => 1, opts: c => opt3(edOf(c) === "2024" ? [["colossus", "Colossus Slayer", "+1d8 once per turn against a creature missing hit points."], ["horde", "Horde Breaker", "One extra attack against another creature within 5 ft of the first."]] : [["colossus", "Colossus Slayer", "+1d8 once per turn against a creature below its maximum."], ["giant", "Giant Killer", "Reaction attack against a Large or larger creature that attacks you."], ["horde", "Horde Breaker", "One extra attack against another creature within 5 ft of the first."]]) },
  "Defensive Tactics": { label: "Defensive Tactics", n: () => 1, opts: c => opt3(edOf(c) === "2024" ? [["escape", "Escape the Horde", "Opportunity attacks against you have disadvantage."], ["multi", "Multiattack Defense", "After a creature hits you, its other attacks this turn have disadvantage."]] : [["escape", "Escape the Horde", "Opportunity attacks against you have disadvantage."], ["multi", "Multiattack Defense", "+4 AC against a creature's later attacks this turn after it hits you."], ["steel", "Steel Will", "Advantage on saves against being frightened."]]) },
  Multiattack: { label: "Multiattack", n: c => edOf(c) === "2014" ? 1 : 0, opts: () => opt3([["volley", "Volley", "Ranged attack against every creature within 10 ft of a point."], ["whirl", "Whirlwind Attack", "Melee attack against every creature within 5 ft of you."]]) },
  "Superior Hunter's Defense": { label: "Superior Hunter's Defense", n: c => edOf(c) === "2014" ? 1 : 0, opts: () => opt3([["evasion", "Evasion", "No damage on a successful DEX save for half, half on a failure."], ["tide", "Stand Against the Tide", "Redirect a missed melee attack to another creature."], ["uncanny", "Uncanny Dodge", "Reaction: halve an attack's damage."]]) },
  "Favored Enemy": { label: "Favored enemies", n: c => { if (edOf(c) === "2024") return 0; const l = clsLv(c, "Ranger"); return l >= 14 ? 3 : l >= 6 ? 2 : 1; }, opts: () => opt3(["Aberrations", "Beasts", "Celestials", "Constructs", "Dragons", "Elementals", "Fey", "Fiends", "Giants", "Monstrosities", "Oozes", "Plants", "Undead", "Two humanoid races"]) },
  "Natural Explorer": { label: "Favored terrains", n: c => { if (edOf(c) === "2024") return 0; const l = clsLv(c, "Ranger"); return l >= 10 ? 3 : l >= 6 ? 2 : 1; }, opts: () => opt3(["Arctic", "Coast", "Desert", "Forest", "Grassland", "Mountain", "Swamp", "Underdark"]) },
  "Circle Spells": { label: "Your land", n: c => c.subclass === "Circle of the Land" || (c.multi || []).some(x => x.subclass === "Circle of the Land") || (CharacterProgression.isGestalt(c) && characterSubclassLevel(c, "Druid", "Circle of the Land")) ? 1 : 0, opts: () => opt3(["Arctic", "Coast", "Desert", "Forest", "Grassland", "Mountain", "Swamp", "Underdark"]) },
  "Circle of the Land Spells": { label: "Your land (change after a long rest)", n: () => 1, opts: () => opt3(["Arid", "Polar", "Temperate", "Tropical"]) },
  "Dragon Ancestor": { label: "Dragon ancestor", n: () => 1, opts: () => DRAGONS.map(d => [d, `${d} (${DRAGON_ANCESTRY[d] ? DRAGON_ANCESTRY[d].type : ""})`, ""]) },
  "Pact Boon": { label: "Pact boon", n: c => edOf(c) === "2014" && clsLv(c,"Warlock")>=3 ? 1 : 0, opts: () => opt3([["chain", "Pact of the Chain", "Find Familiar with special forms."], ["blade", "Pact of the Blade", "Conjure a pact weapon."], ["tome", "Pact of the Tome", "A Book of Shadows with three cantrips."], ["talisman", "Pact of the Talisman", "A talisman that lets its wearer add 1d4 to a failed ability check (Tasha's Cauldron of Everything, p. 70)."]]) },
  "Feat: Crafter": { label: "Fast Crafting tool proficiencies", n: c => edOf(c)==="2024"&&activeCharacterFeats(c).includes("Crafter")?3:0, opts: () => opt3(Object.keys(CRAFTER_FAST_TABLE)) },
  "Feat: Musician": { label: "Instruments", n: c => edOf(c)==="2024"&&activeCharacterFeats(c).includes("Musician")?3:0, opts: () => opt3(INSTRUMENTS) }
};
const choiceOf = (c, k) => ((c.choices || {})[k]) || [];
/* 2014 Way of the Four Elements (PHB pp. 80–81; rules comparison, 2026-12-08): [name, Monk level, ki, spell or null, effect] */
const FOUR_ELEMENTS_DISCIPLINES = [
  ["Fangs of the Fire Snake", 3, 1, null, "When you take the Attack action, your unarmed strikes reach 10 ft farther this turn and deal fire damage; spend 1 more ki on a hit for +1d10 fire."],
  ["Fist of Four Thunders", 3, 2, "Thunderwave", "Cast Thunderwave."],
  ["Fist of Unbroken Air", 3, 2, null, "Action: a creature within 30 ft makes a STR save or takes 3d10 bludgeoning (+1d10 per extra ki), is pushed up to 20 ft and knocked prone; half damage only on a success."],
  ["Rush of the Gale Spirits", 3, 2, "Gust of Wind", "Cast Gust of Wind."],
  ["Shape the Flowing River", 3, 1, null, "Action: shape water or ice in a cube up to 30 ft on a side within 120 ft."],
  ["Sweeping Cinder Strike", 3, 2, "Burning Hands", "Cast Burning Hands."],
  ["Water Whip", 3, 2, null, "Action: a creature within 30 ft makes a DEX save or takes 3d10 bludgeoning (+1d10 per extra ki) and is knocked prone or pulled up to 25 ft; half damage only on a success."],
  ["Clench of the North Wind", 6, 3, "Hold Person", "Cast Hold Person."],
  ["Gong of the Summit", 6, 3, "Shatter", "Cast Shatter."],
  ["Flames of the Phoenix", 11, 4, "Fireball", "Cast Fireball."],
  ["Mist Stance", 11, 4, "Gaseous Form", "Cast Gaseous Form on yourself."],
  ["Ride the Wind", 11, 4, "Fly", "Cast Fly on yourself."],
  ["Breath of Winter", 17, 6, "Cone of Cold", "Cast Cone of Cold."],
  ["Eternal Mountain Defense", 17, 5, "Stoneskin", "Cast Stoneskin on yourself."],
  ["River of Hungry Flame", 17, 5, "Wall of Fire", "Cast Wall of Fire."],
  ["Wave of Rolling Earth", 17, 6, "Wall of Stone", "Cast Wall of Stone."]
];
function fourElementsCount(c) {
  /* 2014 rules, or a 2024 character using the 2014 subclass (it has the 2014 feature) */
  const l = edOf(c) === "2014" || (c.feats || []).some(f => f.f === "Disciple of the Elements") ? characterSubclassLevel(c, "Monk", "Way of the Four Elements") : 0;
  return l >= 17 ? 4 : l >= 11 ? 3 : l >= 6 ? 2 : l >= 3 ? 1 : 0;
}
/* the disciplines this character knows, within the count and their Monk level */
function fourElementsKnown(c) {
  const ok = new Set(CHOICES["Disciple of the Elements"].opts(c).map(o => o[0]));
  return [...new Set(choiceOf(c, "Disciple of the Elements"))].filter(n => ok.has(n)).slice(0, fourElementsCount(c)).map(n => FOUR_ELEMENTS_DISCIPLINES.find(d => d[0] === n));
}
const BOON_ENERGY_TYPES=["acid","cold","fire","lightning","necrotic","poison","psychic","radiant","thunder"];
function boonEnergyTypes(c){
  return edOf(c)==="2024"&&featTaken(c,"Boon of Energy Resistance")?[...new Set(choiceOf(c,"Feat: Boon of Energy Resistance"))].filter(x=>BOON_ENERGY_TYPES.includes(x)).slice(0,2):[];
}
CHOICES["Feat: Boon of Energy Resistance"]={label:"Energy resistance types",n:c=>edOf(c)==="2024"&&featTaken(c,"Boon of Energy Resistance")?2:0,opts:()=>opt3(BOON_ENERGY_TYPES)};
CHOICES["Feat: Boon of Skill"]={label:"Choose Expertise",n:c=>edOf(c)==="2024"&&featTaken(c,"Boon of Skill")?1:0,opts:c=>opt3((c.skills||[]).filter(s=>!s.x||s.generalFeatExpert==="Boon of Skill").map(s=>s.s))};
const GENERAL_SKILL_FEAT_OPTIONS={"Keen Mind":["Arcana","History","Investigation","Nature","Religion"],"Observant":["Insight","Investigation","Perception"]};
for(const [name,skills] of Object.entries(GENERAL_SKILL_FEAT_OPTIONS)){
  CHOICES["Feat: "+name]={label:"Choose skill proficiency or Expertise",n:c=>edOf(c)==="2024"&&featTaken(c,name)?1:0,opts:c=>opt3((c.skills||[]).filter(s=>skills.includes(s.s)&&(!s.x||s.generalFeatExpert===name)).map(s=>s.s))};
}
CHOICES["Feat: Skill Expert"]={label:"Choose skill proficiency",n:c=>edOf(c)==="2024"&&featTaken(c,"Skill Expert")?1:0,opts:c=>opt3((c.skills||[]).filter(s=>!s.p||s.generalFeatProf==="Skill Expert").map(s=>s.s))};
CHOICES["Skill Expert expertise"]={label:"Choose Expertise",n:c=>edOf(c)==="2024"&&featTaken(c,"Skill Expert")?1:0,opts:c=>opt3((c.skills||[]).filter(s=>(s.p||choiceOf(c,"Feat: Skill Expert").includes(s.s))&&(!s.x||s.generalFeatExpert==="Skill Expert")).map(s=>s.s))};
function generalSkillFeatExtraHTML(c,name){return name==="Skill Expert"?choiceHTML(c,"Skill Expert expertise"):"";}
function revisedOrder(c,cls){
  if(edOf(c)!=="2024"||classFeatureLevel(c,cls)<1)return "";
  const key=cls==="Cleric"?"Divine Order":cls==="Druid"?"Primal Order":"";
  if(!key)return "";
  const picked=choiceOf(c,key)[0];
  return (cls==="Cleric"?["Protector","Thaumaturge"]:["Magician","Warden"]).includes(picked)?picked:"";
}
function orderCheckBonus(c,skill){
  const cleric=revisedOrder(c,"Cleric")==="Thaumaturge"&&["Arcana","Religion"].includes(skill);
  const druid=revisedOrder(c,"Druid")==="Magician"&&["Arcana","Nature"].includes(skill);
  // Distinct class features are distinct bonuses; apply both if the multiclass qualifies.
  return (Number(cleric)+Number(druid))*Math.max(1,c.mods.wis);
}
const SPELL_INVOCATIONS=new Set(["agonizing","spear","repel"]);
function knownWarlockCantrips(c){
  if(!clsLv(c,"Warlock"))return [];
  const ed=edOf(c),names=new Set();
  for(const p of c.prepared||[]){
    if(p.ed!==ed||p.l!==0)continue;
    // Automatic grants count only when the owning feature supplies a Warlock spell.
    if(p.bookGrant&&!p.sources?.some(g=>g.cls==="Warlock"))continue;
    if(!p.bookGrant&&p.src)continue;
    const s=spellOf(ed,p.n);
    if(s&&!s.hb&&!s.pend&&!s.ref&&!s.referenceOnly&&!s.rulesSummary&&!s.shadow&&((s.c||[]).includes("Warlock")||p.sources?.some(g=>g.cls==="Warlock"&&g.feature==="Pact of the Tome"))&&(!s.ed||s.ed===ed))names.add(s.n);
  }
  return [...names].sort();
}
function invocationCantripEligible(c,id,name){
  if(!knownWarlockCantrips(c).includes(name))return false;
  const s=spellOf(edOf(c),name);
  // True Strike and weapon-attack cantrips need manual damage adjudication.
  const damage=!!s.dt||/\b\d+d\d+\b[^.]*\bdamage\b/i.test(s.d||"")||s.n==="True Strike";
  if(!damage)return false;
  if(id==="repel")return !!s.at||/\b(?:spell|weapon) attack\b/i.test(s.d||"");
  if(id==="spear")return +(String(s.r||"").match(/^(\d+)\s*(?:feet|foot|ft)/i)||[])[1]>=10;
  return true;
}
const REVISED_INVOCATION_TEXT=Object.freeze({
  devil:"See normally in Dim Light and Darkness, magical or nonmagical, within 120 feet.",
  vigor:"Cast False Life on yourself without a slot and use the maximum temporary hit point roll.",
  shadows:"While in Dim Light or Darkness, cast Invisibility on yourself without a slot.",
  witch:"You have Truesight out to 30 feet.",
  lifedrinker:"Once per turn on a pact weapon hit, optionally deal 1d6 extra Necrotic, Psychic, or Radiant damage and spend a Hit Die to heal.",
});
const invocationText=(ed,row)=>ed==="2024"?(REVISED_INVOCATION_TEXT[row[0]]||row[2]):row[0]==="lifedrinker"?"Your pact weapon hits deal extra necrotic damage equal to your Charisma modifier, minimum 1.":row[2];
// Core Origin feats; independent feats never receive a second copy of the same bonus.
const WARLOCK_LESSON_ORIGINS=new Set(["Alert","Crafter","Healer","Lucky","Magic Initiate","Musician","Savage Attacker","Skilled","Tavern Brawler","Tough"]);
function warlockLessonOptions(c){
  if(edOf(c)!=="2024"||CharacterProgression.isGestalt(c)||clsLv(c,"Warlock")<2)return [];
  const taken=new Set([...(c.feats||[]).filter(f=>!f?.warlockLesson&&typeof f?.f==="string"&&f.f.startsWith("Feat: ")).map(f=>f.f.slice(6).replace(/ \(.*$/, "")),
    ...(c.bonusFeats||[]).map(f=>f?.n),...Object.entries(c.asiPicks||{}).filter(([lv])=>+lv<=c.level).map(([,f])=>f?.feat)]);
  const takenKeys=new Set([...taken].filter(n=>typeof n==="string").map(featNameKey));
  return [...WARLOCK_LESSON_ORIGINS].filter(n=>!takenKeys.has(featNameKey(n))||featRepeatable(n,"2024"));
}
const warlockLessonRepeatId=name=>name==="Magic Initiate"?"warlock-lesson-mi":name==="Skilled"?"warlock-lesson-skilled":null;
function warlockLessonFeats(c){
  if(!warlockLessonOptions(c).length)return [];
  const k="Eldritch Invocations",chosen=choiceOf(c,k);
  if(!Array.isArray(chosen))return [];
  return [...new Set(chosen)].filter(id=>typeof id==="string"&&invocationEligible(c,id))
    .slice(0,CHOICES[k].n(c)).filter(id=>id.startsWith("lessons:")).map(id=>id.slice(8));
}
function warlockLessonAlertBonus(c){
  return edOf(c)==="2024"&&(c.feats||[]).some(f=>f.warlockLesson&&f.f==="Feat: Alert") ? +c.prof||0 : 0;
}
function syncWarlockLessonFeats(c){
  if(!Array.isArray(c.feats))return;
  const selected=warlockLessonFeats(c), prior=c.warlockLessonToughHp;
  const oldBonus=Number.isInteger(prior)&&prior>0&&prior<=40&&prior%2===0 ? prior : 0;
  if(!selected.length&&!c.feats.some(f=>f.warlockLesson)&&!oldBonus)return;
  const hadAlert=c.feats.some(f=>f.warlockLesson&&f.f==="Feat: Alert");
  c.feats=[...c.feats.filter(f=>!f.warlockLesson),...selected.map(n=>({f:"Feat: "+n,l:2,warlockLesson:true}))];
  if(hadAlert&&!c.feats.some(f=>f.f==="Feat: Alert"))delete c.alertSwapReady;
  const max=Number(c.hp),level=totalLv(c), bonus=selected.includes("Tough")&&level>0&&level<=20 ? 2*level : 0;
  if(c.hp!==""&&Number.isFinite(max)&&max>0&&bonus!==oldBonus){
    c.hp=Math.max(1,max+bonus-oldBonus);
    // Adding maximum HP does not heal; removing it cannot leave current HP over the limit.
    if(c.hpCur===undefined&&bonus>oldBonus)c.hpCur=max;
    else if(Number.isFinite(+c.hpCur)&&c.hpCur!==""&&+c.hpCur>c.hp)c.hpCur=c.hp;
    if(bonus)c.warlockLessonToughHp=bonus;else delete c.warlockLessonToughHp;
  }
}
function removeWarlockLessonChoices(c,id){
  if(!id.startsWith("lessons:"))return;
  const repeat=warlockLessonRepeatId(id.slice(8));
  if(repeat)for(const part of ["list","ability","can","one","skilled"])delete c.choices["Repeat feat:"+repeat+":"+part];
}
function invocationOptions(c){
  const ed=edOf(c),out=[];
  for(const v of INVOCATIONS){
    const [id,label]=v;
    if(id==="lessons"&&ed==="2024"&&!CharacterProgression.isGestalt(c)){
      if(invocationEligible(c,id))out.push([id,label+" · old manual record","This old entry uses one invocation slot. Resolve its separately recorded feat manually; no new feat is granted."]);
      for(const n of warlockLessonOptions(c))out.push(["lessons:"+n,label+" · "+n,"Grants "+n+" through this invocation."]);
    }else if(ed==="2024"&&SPELL_INVOCATIONS.has(id)){
      for(const name of knownWarlockCantrips(c)){
        const key=id+":"+name;
        if(invocationEligible(c,key))out.push([key,label+" · "+name,id==="agonizing"?"Add Charisma modifier to this cantrip's damage rolls.":id==="spear"?"Increase range by 30 feet per Warlock level.":"On a hit, optionally push a Large or smaller target 10 feet away."]);
      }
    }else if(invocationEligible(c,id))out.push([id,label+(invocationMinLevel(ed,v)>1?" (lv "+invocationMinLevel(ed,v)+")":""),invocationText(ed,v)]);
  }
  return out;
}
function invocationAffects(c,id,name){
  return edOf(c)==="2024"?hasChoice(c,"Eldritch Invocations",id+":"+name):name==="Eldritch Blast"&&hasChoice(c,"Eldritch Invocations",id);
}
/* 2014 pact-boon prerequisites and the invocations that need the Eldritch Blast cantrip */
const PACT_NEED_2014={thirst:"blade",lifedrinker:"blade",chains:"chain",book:"tome",voice:"chain",smite:"blade",investment:"chain",devouring:"blade",gift:"tome",aspect:"tome",everliving:"chain",improved:"blade",bondtal:"talisman",protecttal:"talisman",rebuke:"talisman"};
const EB_INVOCATIONS_2014=new Set(["agonizing","spear","repel","grasp","lance"]);
const INVOCATION_REVISED_LEVEL={agonizing:2,devil:2,spear:2,vigor:2,mask:2,misty:2,repel:2,leap:2,ascend:5,twominds:5,myriad:5,lifedrinker:9,visions:9,grave:7};
function invocationMinLevel(ed,row){return ed==="2024"?(INVOCATION_REVISED_LEVEL[row[0]]??row[3]):Math.max(2,row[3]);}
function invocationEligible(c,id,seen=new Set()){
  const ed=edOf(c),[base,...target]=String(id).split(":"),row=INVOCATIONS.find(v=>v[0]===base),level=clsLv(c,"Warlock");
  if(base==="lessons"&&ed==="2024"&&!CharacterProgression.isGestalt(c)){
    if(!target.length){const choices=choiceOf(c,"Eldritch Invocations");return level>=2&&Array.isArray(choices)&&choices.includes(id);}
    return target.length===1&&warlockLessonOptions(c).includes(target[0]);
  }
  if(ed==="2024"&&SPELL_INVOCATIONS.has(base)){if(!target.length||!invocationCantripEligible(c,base,target.join(":")))return false;}
  else if(target.length)return false;
  if(ed==="2014"&&EB_INVOCATIONS_2014.has(base)&&!knownWarlockCantrips(c).includes("Eldritch Blast"))return false;
  if(!row||!level||(row[4]&&row[4]!==ed)||level<invocationMinLevel(ed,row)||seen.has(id))return false;
  // These legacy invocations are not revised SRD entries.
  if(ed==="2024"&&["sight","rune"].includes(id))return false;
  const selected=choiceOf(c,"Eldritch Invocations");
  if(ed==="2024"){
    const need={thirst:"blade",lifedrinker:"blade",devouring:"thirst",gift:"tome",smite:"blade",investment:"chain"}[base];
    if(need&&(!selected.includes(need)||!invocationEligible(c,need,new Set([...seen,id]))))return false;
  }else{
    const boon=choiceOf(c,"Pact Boon")[0],need2014=PACT_NEED_2014[id];
    if(need2014&&boon!==need2014)return false;
    if(id==="devouring"&&!invocationEligible(c,"thirst",new Set([...seen,id])))return false;
  }
  return true;
}
const hasChoice = (c,k,id)=>choiceOf(c,k).includes(id)&&(k!=="Eldritch Invocations"||invocationEligible(c,id));
function warlockPact(c,id){
  const lv=clsLv(c,"Warlock");
  return edOf(c)==="2024"?lv>=1&&hasChoice(c,"Eldritch Invocations",id):lv>=3&&choiceOf(c,"Pact Boon")[0]===id;
}
function pactWeaponEligible(c,i,w){
  if(!warlockPact(c,"blade")||!i||!(+i.qty>0))return false;
  const ed=edOf(c),ref=inventoryCatalogItem(i,ed);
  w=w||eqWeaponOf(i,ed);
  if(!w||itemRulesIncomplete(ref))return false;
  // Legacy Pact of the Blade excludes artifacts and sentient weapons.
  // Do not infer restrictions on the revised invocation from legacy text.
  if(ed==="2014"&&ref&&(ref.rk===5||/^artifact$/i.test(ref.r||"")||ref.sentient===true||
    (ref.st||[]).some(([label])=>/^sentience$/i.test(label))||
    /(?:^|\n)\s*(?:\*\*)?sentience[.:]/i.test(ref.d||"")||
    /\bsentient\s+(?:magic(?:al)?\s+)?(?:weapon|\w*sword|axe|dagger|bow|spear|staff)\b/i.test(ref.d||"")))return false;
  return /^(Simple|Martial) Melee Weapon/.test(w.cat)||ref?.kind==="magic"||(ed==="2014"&&hasChoice(c,"Eldritch Invocations","improved")&&["Shortbow","Longbow","Light Crossbow","Heavy Crossbow","Crossbow, light","Crossbow, heavy"].includes(w.n));
}
function pactWeaponOptions(c){
  return (c.inv||[]).filter(i=>pactWeaponEligible(c,i)).map(i=>[i.id,i.n,"Record the bonded weapon; resolve conjuration, distance, attunement by other creatures and bond ending manually."]);
}
/* Hexblade's Hex Warrior: CHA for attack and damage with one touched weapon you are proficient with (2014: not Two-Handed) and with the Pact of the Blade weapon. */
function hexWarriorActive(c){return characterSubclassLevel(c,"Warlock","The Hexblade")>=(edOf(c)==="2024"?3:1);}
function hexWarriorOptions(c){
  if(!hexWarriorActive(c))return [];
  const ed=edOf(c);
  return (c.inv||[]).filter(i=>{
    if(!(+i.qty>0))return false;const w=eqWeaponOf(i,ed);if(!w)return false;
    const props=(w.st.find(([x])=>x==="Properties")||[])[1]||"";
    return eqProficient(c,w)&&(ed==="2024"||!/Two-Handed/i.test(props));
  }).map(i=>[i.id,i.n,"The weapon you touched at the end of your last Long Rest; it uses Charisma for attacks and damage."]);
}
function isHexWarriorWeapon(c,i,w){
  if(!hexWarriorActive(c)||!i)return false;
  return choiceOf(c,"Hex Warrior Weapon")[0]===i.id&&hexWarriorOptions(c).some(o=>o[0]===i.id)||isPactWeapon(c,i,w);
}
function isPactWeapon(c,i,w){
  return choiceOf(c,"Pact Weapon")[0]===i?.id&&pactWeaponEligible(c,i,w);
}
function pactTomeOptions(c,level){
  if(!warlockPact(c,"tome"))return [];
  const ed=edOf(c);
  return choiceSpellOptions(c,s=>s.l===level&&(level===0||s.ri)&&!s.ref&&!s.referenceOnly&&!s.pend&&!s.rulesSummary&&!s.shadow&&!s.hb&&
    (s.c||[]).length>0&&!(c.prepared||[]).some(p=>p.n===s.n&&p.ed===ed&&(!p.bookGrant||p.sources?.some(g=>g.feature!=="Pact of the Tome"))));
}
function pactTomeSelections(c,level){
  const key=level===0?"Pact Tome Cantrips":"Pact Tome Rituals",allowed=new Set(pactTomeOptions(c,level).map(x=>x[0]));
  return [...new Set(choiceOf(c,key))].filter(n=>allowed.has(n)).slice(0,level===0?3:2);
}

// Legacy ritual books have two initial inscriptions and optional additional copies.
function ancientSecretsActive(c){return edOf(c)==="2014"&&warlockPact(c,"tome")&&hasChoice(c,"Eldritch Invocations","book");}
function ritualBookOptions(c,kind,copied=false){
  const active=kind==="ancient"?ancientSecretsActive(c):edOf(c)==="2014"&&activeCharacterFeats(c).some(n=>featSpellKey(n)==="Ritual Caster");
  if(!active)return [];
  const list=kind==="ancient"?null:choiceOf(c,"Feat spell list: Ritual Caster")[0];
  if(kind!=="ancient"&&!list)return [];
  const initialKey=kind==="ancient"?"Ancient Secrets Initial":"Feat spells: Ritual Caster";
  const maximum=copied?Math.ceil((kind==="ancient"?clsLv(c,"Warlock"):totalLv(c))/2):1;
  spLoad();
  const spells=(SP.data["2014"]||[]).filter(s=>s.ri&&s.l>=1&&s.l<=maximum&&(copied||s.l===1)&&!s.hb&&!s.ref&&!s.referenceOnly&&!s.pend&&!s.rulesSummary&&!s.shadow&&(s.c||[]).length&&(!list||s.c.includes(list))&&(!copied||!choiceOf(c,initialKey).includes(s.n)));
  return [...new Map(spells.map(s=>[s.n,[s.n,s.n+(copied?" · "+(50*s.l)+" GP, "+(2*s.l)+" h":""),copied?"Record only after finding a written spell and paying the copying cost and time.":""]])).values()].sort((a,b)=>a[0].localeCompare(b[0]));
}
function ritualBookSelections(c,kind,copied=false){
  const key=kind==="ancient"?(copied?"Ancient Secrets Copies":"Ancient Secrets Initial"):(copied?"Ritual Caster Copies":"Feat spells: Ritual Caster");
  const allowed=new Set(ritualBookOptions(c,kind,copied).map(o=>o[0]));
  const selected=[...new Set(choiceOf(c,key))].filter(n=>allowed.has(n));
  return copied?selected:selected.slice(0,2);
}
const DRAGON_FEATURE_ELEMENTS = ["Acid", "Cold", "Fire", "Lightning", "Poison"];
const FEATURE_CHOICE_LANGUAGES = ["Common", "Dwarvish", "Elvish", "Giant", "Gnomish", "Goblin", "Halfling", "Orc", "Abyssal", "Celestial", "Draconic", "Deep Speech", "Infernal", "Primordial", "Sylvan", "Undercommon"];
function xgeFighterTrainingOptions(c){
  const cavalier=xgeFighterLevel(c,"Cavalier")>=3;
  const skills=[...(cavalier?["Animal Handling"]:[]),"History","Insight","Performance","Persuasion"];
  return [...opt3(skills),...FEATURE_CHOICE_LANGUAGES.map(name=>["language:"+name,name+" (language)"])];
}
const choiceList = (label, options, n = 1) => ({ label, n: () => n, opts: () => opt3(options) });
const STANDARD_LANGUAGES_2014=["Dwarvish","Elvish","Giant","Gnomish","Goblin","Halfling","Orc"];
const STANDARD_LANGUAGES_2024=["Common Sign Language","Draconic",...STANDARD_LANGUAGES_2014];
const TOME_SKILL_CHOICES=[
  ["Keeper of Secrets",c=>tomeSpeciesTrait(c,"satarre","Keeper of Secrets"),1,["History","Insight","Religion"]],
  ["One With the Wilds",c=>tomeLineage(c,"catfolk","Pantheran"),1,["Insight","Medicine","Nature","Survival"]],
  ["Born Leader",c=>tomeLineage(c,"drow","Purified"),2,["History","Insight","Performance","Persuasion"]],
  ["Delver training",c=>tomeLineage(c,"drow","Delver"),1,ALL_SKILLS],
  ["Darakhul Versatility",c=>tomeLineage(c,"darakhul","Human/Half-Elf Heritage"),2,ALL_SKILLS],
  ["Changeling Instincts",c=>revisedEberronSpecies(c,"changeling"),2,["Deception","Insight","Intimidation","Performance","Persuasion"]],
  ["Bestial Instincts",c=>revisedEberronSpecies(c,"shifter"),1,["Acrobatics","Athletics","Intimidation","Survival"]],
  ["Knowledge from a Past Life",c=>revisedRavenloftSpecies(c,"reborn"),1,ALL_SKILLS],
  ["Werewolf Instincts",c=>revisedRavenloftSpecies(c,"lupin"),1,["Perception","Stealth","Survival"]],
  ["Delightful Imitator",c=>lorwynSpecies(c,"lorwyn-changeling"),1,["Deception","Performance"]],
  ["Specialized Design skill",c=>revisedEberronSpecies(c,"warforged"),1,ALL_SKILLS]
];
for(const [key,eligible,count,skills] of TOME_SKILL_CHOICES){
  CHOICES[key]={label:key+" · skill proficiency",n:c=>eligible(c)?count:0,
    opts:c=>opt3(skills.filter(name=>!c.skills?.find(s=>s.s===name&&s.p&&!s.tomeChoiceGranted)))};
}
CHOICES["Storied Culture"]={label:"Storied Culture · musical instrument",n:c=>tomeLineage(c,"minotaur","Boghaid")?1:0,opts:()=>opt3(["Bagpipes","Drum","Horn","Shawm"])};
CHOICES["Specialized Design tool"]={label:"Specialized Design · tool proficiency",n:c=>revisedEberronSpecies(c,"warforged")?1:0,opts:()=>opt3(LEGACY_GITH_TOOLS)};
const TOME_TOOL_CHOICES=[["Mechagnome Specialized Design",c=>azerothSpecies(c,"mechagnome"),2],["Delver tool",c=>tomeLineage(c,"drow","Delver")],["Darakhul Versatility tool",c=>tomeLineage(c,"darakhul","Human/Half-Elf Heritage")]];
for(const [key,eligible,count=1] of TOME_TOOL_CHOICES)CHOICES[key]={label:key+" proficiency",n:c=>eligible(c)?count:0,opts:()=>opt3(LEGACY_GITH_TOOLS)};
const TOME_MARTIAL_CHOICES=[["Delver martial proficiency",c=>tomeLineage(c,"drow","Delver"),1],["Remembered Training",c=>tomeLineage(c,"gearforged","Dwarf Chassis"),2]];
for(const [key,eligible,count] of TOME_MARTIAL_CHOICES)CHOICES[key]={label:key+" · martial weapon proficiency",n:c=>eligible(c)?count:0,opts:c=>{
  itLoad();return opt3([...new Set((IT.data[edOf(c)]||[]).filter(w=>eqIsWeapon(w)&&/^Martial/.test(w.cat)).map(w=>w.n==="Crossbow, hand"?"Hand Crossbow":w.n))].sort());
}};
function tomeMartialProficiencies(c){
  return [...new Set(TOME_MARTIAL_CHOICES.flatMap(([key])=>{
    const rule=CHOICES[key];if(!rule.n(c))return [];
    const allowed=new Set(rule.opts(c).map(([id])=>id));
    return [...new Set(choiceOf(c,key))].filter(id=>allowed.has(id)).slice(0,rule.n(c));
  }))];
}
CHOICES["Mental Fortitude"]={label:"Mental Fortitude · magical saving throws",n:c=>tomeLineage(c,"gearforged","Gnome Chassis")?1:0,opts:()=>opt3([["int","Intelligence"],["wis","Wisdom"],["cha","Charisma"]])};
CHOICES["Origin languages"]={label:"Standard languages (2024 origin)",n:c=>edOf(c)==="2024"?2:0,
  opts:()=>opt3(STANDARD_LANGUAGES_2024)};
CHOICES["Book species language"]={label:"Species language (2014)",n:c=>edOf(c)==="2014"&&bookSpeciesLanguages(PC_RACES["2014"]?.[c.race]?.catalogEntry).pick.length?1:0,
  opts:c=>opt3(bookSpeciesLanguages(PC_RACES["2014"]?.[c.race]?.catalogEntry).pick)};
CHOICES["Legacy extra language"]={label:"Extra species language (2014)",n:legacyLanguageCount,
  opts:c=>{
    const known=new Set(fixedLegacyLanguages(c));
    return opt3([...STANDARD_LANGUAGES_2014,...FEATURE_CHOICE_LANGUAGES.filter(x=>x!=="Common"&&!STANDARD_LANGUAGES_2014.includes(x)).map(x=>[x,x+" (DM permission)","Confirm permission to choose an exotic language."])].filter(x=>!known.has(Array.isArray(x)?x[0]:x)));
  }};

CHOICES["Artisan's Gift"]={label:"Artisan's Gift · tool proficiency",n:c=>legacyMarkChecks(c)&&c.sub==="Mark of Making"?1:0,opts:()=>opt3(ARTISAN)};
CHOICES["Dwarven tool proficiency"]={
  label:"Dwarven tool proficiency",n:c=>edOf(c)==="2014"&&c.race==="Dwarf"?1:0,
  opts:()=>opt3(["Smith's tools","Brewer's supplies","Mason's tools"])
};
const LEGACY_GITH_TOOLS=[...ARTISAN,...INSTRUMENTS,"Disguise Kit","Forgery Kit","Herbalism Kit","Navigator's tools","Poisoner's Kit","Thieves' tools",
  "Dice Set","Dragonchess Set","Playing Card Set","Three-Dragon Ante Set","Land vehicles","Water vehicles"];
function khoravarVersatilityOptions(c){
  const norm=s=>String(s||"").toLowerCase().replaceAll("’","'");
  const known=norm(profInfo(c).tools.filter(v=>!v.endsWith(" (Skill Versatility)")).join("; "));
  return [...(c.skills||[]).filter(s=>!s.p||s.efotaVersatilityGranted).map(s=>[s.s,s.s]),
    ...LEGACY_GITH_TOOLS.filter(tool=>!known.includes(norm(tool))).map(tool=>["tool:"+tool,tool+" (tool)"])]
    .filter(([id])=>id!==c.efotaVersatility);
}
function decadentMasteryOptions(c){
  const skills=(c.skills||[]).filter(s=>!s.p||s.decadentGranted).map(s=>s.s);
  return opt3([...skills,...LEGACY_GITH_TOOLS.map(tool=>["tool:"+tool,tool+" (tool)"])]);
}
CHOICES["Decadent Mastery proficiency"]={label:"One skill or tool from Decadent Mastery",n:c=>isLegacyGith(c,"Githyanki")?1:0,opts:decadentMasteryOptions};
CHOICES["Decadent Mastery language"]={
  label:"Language from Decadent Mastery",n:c=>isLegacyGith(c,"Githyanki")?1:0,
  opts:()=>opt3(FEATURE_CHOICE_LANGUAGES.filter(language=>language!=="Common"))
};
const choiceSpellOptions = (c, filter) => {
  spLoad();
  return opt3([...new Set((SP.data[edOf(c)] || []).filter(s => !s.pend && !spellRulesIncomplete(s) && filter(s)).map(s => s.n))].sort());
};
Object.assign(CHOICES, {
 "Battle Ready Ability":{label:"Magic weapon attack ability",n:c=>battleSmithLevel(c)>=3?1:0,opts:()=>opt3(["Intelligence","Normal weapon ability"])},
 "Lore Bonus Proficiencies":{label:"College of Lore skills",n:c=>characterSubclassLevel(c,"Bard","College of Lore")>=3?3:0,opts:c=>opt3((c.skills||[]).filter(s=>!s.p||s.loreGranted).map(s=>s.s))},
 "Magical Discoveries":{label:"Two additional prepared spells",n:c=>edOf(c)==="2024"&&characterSubclassLevel(c,"Bard","College of Lore")>=6?2:0,opts:c=>choiceSpellOptions(c,s=>s.l<=(FULL_SLOTS[clsLv(c,"Bard")]||[]).length&&["Cleric","Druid","Wizard"].some(k=>s.c.includes(k))&&!s.hb&&!s.ref&&!s.referenceOnly&&!s.rulesSummary&&!s.shadow)},
 "Elemental Affinity":{label:"Draconic damage affinity",n:c=>(draconicSorceryOwner(c)?.level||0)>=6?1:0,opts:()=>opt3(["acid","cold","fire","lightning","poison"].map(x=>[x,x.charAt(0).toUpperCase()+x.slice(1)]))},
  "Chain Master Movement":{label:"Familiar movement",n:c=>hasChoice(c,"Eldritch Invocations","investment")?1:0,opts:()=>opt3(["Fly 40 feet","Swim 40 feet"])},
 "Strange Modifications":{label:"Reanimated Companion modifications",n:c=>reanimatorModCount(c),opts:c=>opt3(reanimatorModOptions(c))},
 "Replicate Magic Item":{label:"Known magic item plans (confirm generic eligibility)",n:c=>edOf(c)==="2024"?artificerPlanLimitsFor(c,"2024",clsLv(c,"Artificer")).known:0,opts:artificerPlanOptions},
 "Infuse Item":{label:"Known infusions and individual magic item variants",n:c=>artificerPlanLimitsFor(c,"2014",artificerInfusionLevel(c)).known,opts:artificerLegacyInfusionOptions},
  "Spell-Storing Item Object":{label:"Qualifying weapon or spellcasting focus (confirm eligibility)",n:c=>clsLv(c,"Artificer")>=11?1:0,opts:artificerStoreItemOptions},
  "Pact Weapon":{label:"Bonded inventory weapon",n:c=>warlockPact(c,"blade")?1:0,opts:pactWeaponOptions},
  "Hex Warrior Weapon":{label:"Hex Warrior weapon (CHA attacks and damage)",n:c=>hexWarriorActive(c)?1:0,opts:hexWarriorOptions},
  "Pact Weapon Ability":{label:"Pact weapon attack ability",n:c=>edOf(c)==="2024"&&warlockPact(c,"blade")?1:0,opts:()=>opt3(["Charisma","Normal weapon ability"])},
  "Pact Weapon Damage":{label:"Pact weapon damage type",n:c=>edOf(c)==="2024"&&warlockPact(c,"blade")?1:0,opts:()=>opt3(["Normal","Necrotic","Psychic","Radiant"])},
  "Pact Tome Cantrips":{label:"Book of Shadows cantrips",n:c=>warlockPact(c,"tome")?3:0,opts:c=>pactTomeOptions(c,0)},
  "Pact Tome Rituals":{label:"Book of Shadows rituals",n:c=>edOf(c)==="2024"&&warlockPact(c,"tome")?2:0,opts:c=>pactTomeOptions(c,1)},
  "Ancient Secrets Initial":{label:"Book of Ancient Secrets · initial rituals",n:c=>ancientSecretsActive(c)?2:0,opts:c=>ritualBookOptions(c,"ancient")},
  "Ancient Secrets Copies":{label:"Book of Ancient Secrets · record completed copies",optional:true,n:c=>ritualBookOptions(c,"ancient",true).length,opts:c=>ritualBookOptions(c,"ancient",true)},
  "Divine Order Cantrip":{label:"Extra Cleric cantrip",n:c=>revisedOrder(c,"Cleric")==="Thaumaturge"?1:0,opts:c=>choiceSpellOptions(c,s=>s.l===0&&s.c.includes("Cleric")&&!s.referenceOnly&&!s.rulesSummary)},
  "Primal Order Cantrip":{label:"Extra Druid cantrip",n:c=>revisedOrder(c,"Druid")==="Magician"?1:0,opts:c=>choiceSpellOptions(c,s=>s.l===0&&s.c.includes("Druid")&&!s.referenceOnly&&!s.rulesSummary)},
  "Giant Power":{label:"Giant Power cantrip",n:c=>characterSubclassLevel(c,"Barbarian","Path of the Giant")>=3?1:0,opts:()=>opt3(["Thaumaturgy","Druidcraft"])},
  "Giant Power language": choiceList("Language", FEATURE_CHOICE_LANGUAGES),
  "Draconic Gift": choiceList("Language", FEATURE_CHOICE_LANGUAGES),
  "Draconic Disciple": choiceList("Language", FEATURE_CHOICE_LANGUAGES),
  "Drake Companion": choiceList("Drake essence (choose each summon)", DRAGON_FEATURE_ELEMENTS),
  "Drake's Breath": choiceList("Breath damage (choose each use)", DRAGON_FEATURE_ELEMENTS),
  "Breath of the Dragon": choiceList("Breath damage (choose each use)", DRAGON_FEATURE_ELEMENTS),
  "Elemental Cleaver": choiceList("Weapon damage (choose each rage)", DRAGON_FEATURE_ELEMENTS.concat("Thunder").filter(x => x !== "Poison")),
  "Aspect of the Wyrm": choiceList("Aura (choose each use)", ["Frightful Presence", ...DRAGON_FEATURE_ELEMENTS.map(x => x + " resistance")]),
  "Order Bonus Proficiency":{label:"Order Domain skill",n:c=>characterSubclassLevel(c,"Cleric","Order Domain")?1:0,opts:()=>opt3(["Intimidation","Persuasion"])},
  "Cavalier or Samurai Training":{label:"Skill proficiency or language",n:c=>xgeFighterLevel(c,"Cavalier")>=3||xgeFighterLevel(c,"Samurai")>=3?1:0,opts:xgeFighterTrainingOptions},
  "Elegant Courtier":{label:"Alternate saving throw proficiency",n:c=>xgeFighterLevel(c,"Samurai")>=7&&c.saves.includes("wis")&&c.samuraiSaveGrant!=="wis"?1:0,
    opts:c=>opt3([["int","Intelligence"],["cha","Charisma"]].filter(([key])=>!c.saves.includes(key)||c.samuraiSaveGrant===key))},
  "Royal Envoy":{label:"Additional Royal Envoy proficiency",n:c=>characterSubclassLevel(c,"Fighter","Purple Dragon Knight (Banneret)")>=7&&(c.skills||[]).some(s=>s.s==="Persuasion"&&s.p&&!s.envoyGranted)?1:0,opts:c=>opt3((c.skills||[]).filter(s=>["Animal Handling","Insight","Intimidation","Performance"].includes(s.s)&&(!s.p||s.envoyGranted)).map(s=>s.s))},
  "Arcane Initiate": { label: "Wizard cantrips", n: () => 2, opts: c => choiceSpellOptions(c, s => s.l === 0 && s.c.includes("Wizard")) },
  "Spirit Session": { label: "Session spell", n: () => 1, opts: c => choiceSpellOptions(c, s => s.l > 0 && s.l <= Math.min(c.prof, Math.ceil(clsLv(c, "Bard") / 2)) && ["Divination", "Necromancy"].includes(s.s)) },
  "Training in War and Song (Bladesinging)": choiceList("One-handed melee weapon proficiency", ["Club", "Dagger", "Handaxe", "Javelin", "Light Hammer", "Mace", "Sickle", "Spear", "Battleaxe", "Flail", "Longsword", "Morningstar", "Rapier", "Scimitar", "Shortsword", "Trident", "War Pick", "Warhammer", "Whip"]),
});
CHOICES["Genasi language"] = { label: "Genasi language", n: c => isMultiverseGenasi(c)?1:0,
  opts: () => opt3(FEATURE_CHOICE_LANGUAGES.filter(language=>language!=="Common")) };
for (const lineage of ["Air Genasi", "Earth Genasi", "Fire Genasi", "Water Genasi"]) {
  CHOICES[lineage] = { label: "Innate spellcasting ability", n: c => isMultiverseGenasi(c)&&c.sub===lineage?1:0,
    opts: () => opt3(["Intelligence", "Wisdom", "Charisma"]) };
}
for (const level of [6, 7, 8, 9]) {
  CHOICES["Arcane Mastery " + level] = { label: "Level " + level + " wizard spell", n: c => expansionSubclassLevel(c,"Cleric","Arcana Domain","2014") >= 17 ? 1 : 0, opts: c => choiceSpellOptions(c, s => s.l === level && s.c.includes("Wizard") && !s.hb && !s.ref && !s.referenceOnly && !s.rulesSummary && !s.shadow) };
}
CHOICES["Species Spellcasting"] = choiceList("Species spellcasting ability", ["Intelligence", "Wisdom", "Charisma"]);
CHOICES["Tauren Lineage"]={label:"Tauren lineage",n:c=>azerothSpecies(c,"tauren")?1:0,opts:()=>opt3(WOW_TAUREN_LINEAGES)};
CHOICES["Tauren Lineage Ability"]={label:"Tauren lineage saving throw ability",n:c=>azerothSpecies(c,"tauren")&&wowLineage(c,"tauren")&&wowLineage(c,"tauren")!=="Taunka"?1:0,opts:()=>opt3(["Strength","Constitution","Wisdom"])};
CHOICES["Troll Lineage"]={label:"Troll lineage",n:c=>azerothSpecies(c,"troll")?1:0,opts:()=>opt3(WOW_TROLL_LINEAGES)};
CHOICES["Eredar Lineage"]={label:"Eredar Lineage · ancestry",n:c=>azerothSpecies(c,"draenei")?1:0,opts:c=>azerothSpecies(c,"draenei")?Object.keys(EREDAR_LINEAGES).map(n=>[n,n]):[]};
CHOICES["Strange Endurance"]={label:"Strange Endurance · damage resistance",n:c=>revisedRavenloftSpecies(c,"reborn")?1:0,opts:c=>revisedRavenloftSpecies(c,"reborn")?[["cold","Cold"],["necrotic","Necrotic"],["poison","Poison"]]:[]};
CHOICES[REVISED_HIGH_ELF_CANTRIP] = { label: "High Elf cantrip (change after a long rest)", n: () => 1,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && s.c.includes("Wizard") && !s.hb && !s.ref && !s.referenceOnly && !s.rulesSummary && !s.shadow) };

/* 2024 Blessed Warrior (Paladin) and Druidic Warrior (Ranger): two cantrips from the Cleric or Druid list */
for (const [cls, [style, list]] of Object.entries(STYLE_ALTS_2024)) CHOICES[style + " Cantrips"] = { label: `${style} · ${list} cantrips`, n: c => styleAltChosen(c, cls) ? 2 : 0,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && s.c.includes(list) && !s.referenceOnly && !s.rulesSummary) };
CHOICES["Fey Gift Cantrip"] = { label: "Fey Gift cantrip (change after a long rest)", n: c => revisedEberronSpecies(c,"khoravar")?1:0,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && ["Cleric", "Druid", "Wizard"].some(cls => s.c.includes(cls)) && !s.hb && !s.ref && !s.referenceOnly && !s.rulesSummary && !s.shadow) };
CHOICES["High Elf Cantrip"] = { label: "High Elf wizard cantrip", n: () => 1,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && s.c.includes("Wizard")) };
for (const [index, { choice, feature, level }] of WIZARD_SPELL_CHOICES.entries()) {
  const mastery = feature === "Spell Mastery";
  CHOICES[choice] = {
    label: choice,
    n: c => classFeatureLevel(c, "Wizard") >= level && (!mastery || edOf(c) === "2024" || wizardBookActive(c)) ? (mastery ? 1 : 2) : 0,
    opts: c => choiceSpellOptions(c, s => s.l === index + 1 && isWizardBookSpell(c,s) && (!wizardBookActive(c)||wizardBookFeatureSpell(c,s.n)===s) && (!mastery || edOf(c)==="2014" || /^(?:1 )?action$/i.test(s.t))),
  };
}
for(const level of [6,7,8,9])CHOICES["Mystic Arcanum "+level]={
  label:"Mystic Arcanum (level "+level+")",
  n:c=>clsLv(c,"Warlock")>=2*level-1?1:0,
  opts:c=>choiceSpellOptions(c,s=>s.l===level&&(s.c.includes("Warlock")||legacySubclassOption(c,edOf(c),"Warlock",s))&&!s.referenceOnly&&!s.rulesSummary&&!s.hb&&!s.ref&&!s.shadow)
};
function wizardSpellChoicesHTML(c) {
  const choices = WIZARD_SPELL_CHOICES.map(({ choice }) => choiceHTML(c, choice)).join("");
  return wizardBookHTML(c)+(choices ? `<p class="hint">${wizardBookActive(c)?"Choose these spells from your spellbook.":"Until you track your spellbook, these lists show every Wizard spell of the right level. Track the spellbook above to choose only from the spells in it."}</p>${choices}`:"");
}

for(const cls of MASTERY_CLASSES)CHOICES[masteryKey(cls)]={label:cls+" weapon mastery",n:c=>CharacterProgression.isGestalt(c)?0:masteryLimit(edOf(c),cls,clsLv(c,cls)),opts:c=>masteryOptions(c,cls)};
/* Gestalt §4.4: one set of mastery choices, the greater of the two classes' counts (never their sum) */
CHOICES["Weapon Mastery: Gestalt"]={label:"Weapon mastery (the greater count of your classes)",n:c=>CharacterProgression.isGestalt(c)?gbMasteryCount(c):0,
  opts:c=>{const out=new Map();for(const cls of MASTERY_CLASSES)for(const o of masteryOptions(c,cls))if(!out.has(o[0]))out.set(o[0],o);return [...out.values()];}};
for(const key of ARTIFICER_TOOL_CHOICE_KEYS){
 const current=c=>{const owner=artificerSpecialistToolOwner(c);return owner?.key===key?artificerSpecialistTools(c,profInfo(c,true).tools,owner):null;};
 CHOICES[key]={label:"Replacement Artisan’s Tools proficiency",n:c=>current(c)?.n||0,opts:c=>opt3(current(c)?.available||[])};
}
const additionalFeatureChoices = {
  "Expanded Spell List (Animal Lords)": ["Animal Lord Affinity"],
  "Bonus Proficiencies":["Lore Bonus Proficiencies","Order Bonus Proficiency"],
  "Bonus Proficiency":["Cavalier or Samurai Training"],
  "Student of War":["Student of War tools","Student of War skill"],
  "Spell-Storing Item":["Spell-Storing Item Object"],
 "Battle Ready":["Battle Ready Ability"],
  "Pact Boon":["Pact Weapon","Pact Tome Cantrips"],
  "Hex Warrior":["Hex Warrior Weapon"],
  "Eldritch Invocations":["Pact Weapon","Pact Weapon Ability","Pact Weapon Damage","Pact Tome Cantrips","Pact Tome Rituals","Chain Master Movement","Ancient Secrets Initial","Ancient Secrets Copies"],
  "Weapon Mastery":[...MASTERY_CLASSES.map(masteryKey),"Weapon Mastery: Gestalt"],
  "Mystic Arcanum":[6,7,8,9].map(l=>"Mystic Arcanum "+l),
  "Divine Order":["Divine Order Cantrip"],
  "Primal Order":["Primal Order Cantrip"],
  "Fighting Style":["Blessed Warrior Cantrips","Druidic Warrior Cantrips"],
  "Demon Hunter Spells": ["Demon Hunter specialization"],
  "Evoker Spells": ["Evoker specialization"],
  "Giant Power": ["Giant Power language"],
  "Arcane Archer Lore": ["Arcane Archer Skill"],
  "Arcane Mastery": [6, 7, 8, 9].map(level => "Arcane Mastery " + level)
};
CHOICES["Animal Lord Affinity"]={label:"Animal Lord affinity",n:c=>animalLordsEntry(c)?1:0,opts:()=>opt3(["Air","Earth","Water"])};
function openThirdChoiceKeys(name){
  return [`Cantrips (${name})`,`School spells (${name})`,`Any-school spells (${name})`];
}
function openThirdLimits(caster){
  if(!caster||caster.lv<3)return [0,0,0];
  const {lv,third}=caster,spells=THIRD_KNOWN[lv-1];
  const schools=third.minimum?Math.min(third.minimum,spells-1):spells-[3,8,14,20].filter(l=>lv>=l).length;
  return [third.cantrips+Number(lv>=10)-Number(!!third.fixedCantrip),schools,spells-schools];
}
for(const [key,rules] of Object.entries(OPEN_THIRD_CASTERS)){
  const name=key.split("|")[1],keys=openThirdChoiceKeys(name);
  const caster=c=>pcCastClasses(c).find(k=>k.third?.id===rules.id);
  const labels=["Cantrips",rules.schools.join(" or ")+" spells","Spells from any school"];
  const onList=sp=>!sp.ref&&!sp.referenceOnly&&!sp.rulesSummary&&!sp.shadow&&sp.c.includes(rules.list)&&sp.n!==rules.fixedCantrip;
  const leveled=(sp,own)=>sp.l>0&&sp.l<=own.max;
  keys.forEach((choice,index)=>{
    CHOICES[choice]={
      label:labels[index],n:c=>openThirdLimits(caster(c))[index],
      opts:c=>{
        const own=caster(c);if(!own)return [];
        const other=index===1?2:index===2?1:0;
        const elsewhere=index===0?[]:choiceOf(c,keys[other]).filter(id=>{
          const sp=spellOf(edOf(c),id);
          return sp&&onList(sp)&&leveled(sp,own)&&(other===2||rules.schools.includes(sp.s));
        }).slice(0,openThirdLimits(own)[other]);
        return choiceSpellOptions(c,sp=>{
          if(!onList(sp)||elsewhere.includes(sp.n))return false;
          if(index===0)return sp.l===0;
          return leveled(sp,own)&&(index===2||rules.schools.includes(sp.s));
        });
      },
    };
  });
  additionalFeatureChoices[`Spellcasting (${name})`]=keys;
}
function openThirdKnownSpells(c,subclass){
  return openThirdChoiceKeys(subclass).flatMap(key=>{
    const rule=CHOICES[key],options=new Set(rule.opts(c).map(([id])=>id));
    return [...new Set(choiceOf(c,key))].filter(id=>options.has(id)).slice(0,rule.n(c));
  });
}
/* ---- Eldritch Invocations in a section of their own (request, 2026-11-29): the picker, the chosen ones with what they
   do, and the ones the character can't take yet with the reason ---- */
const PACT_NAME = { talisman: "Pact of the Talisman", blade: "Pact of the Blade", chain: "Pact of the Chain", tome: "Pact of the Tome" };
const hasInvocations = c => clsLv(c, "Warlock") > 0 && CHOICES["Eldritch Invocations"].n(c) > 0;
function invocationWhyNot(c, row) {
  const ed = edOf(c), id = row[0], level = clsLv(c, "Warlock"), why = [];
  if ((row[4] && row[4] !== ed) || (ed === "2024" && ["sight", "rune"].includes(id))) return ""; /* not in these rules */
  const min = invocationMinLevel(ed, row); if (level < min) why.push("warlock level " + min);
  if (ed === "2014") {
    const boon = choiceOf(c, "Pact Boon")[0], need = PACT_NEED_2014[id];
    if (need && boon !== need) why.push(PACT_NAME[need]);
    if (id === "devouring" && !choiceOf(c, "Eldritch Invocations").includes("thirst")) why.push("Thirsting Blade");
    if (EB_INVOCATIONS_2014.has(id) && !knownWarlockCantrips(c).includes("Eldritch Blast")) why.push("the Eldritch Blast cantrip");
  } else {
    const need = { thirst: "blade", lifedrinker: "blade", devouring: "thirst", gift: "tome", smite: "blade", investment: "chain" }[id];
    if (need && !choiceOf(c, "Eldritch Invocations").includes(need)) why.push(INVOCATIONS.find(v => v[0] === need)[1]);
    if (SPELL_INVOCATIONS.has(id) && !knownWarlockCantrips(c).some(n => invocationCantripEligible(c, id, n))) why.push("a Warlock cantrip that deals damage");
  }
  return why.join(" and ");
}
function invocationsSecHTML(c) {
  if (!hasInvocations(c)) return "";
  const S = CHOICES["Eldritch Invocations"], n = S.n(c), O = S.opts(c);
  const have = [...new Set(choiceOf(c, "Eldritch Invocations"))].filter(id => O.some(o => o[0] === id));
  const offered = new Set(O.map(o => o[0].split(":")[0])), taken = new Set(have.map(h => h.split(":")[0]));
  const later = INVOCATIONS.map(r => [r, invocationWhyNot(c, r)]).filter(([r, w]) => w && !offered.has(r[0]) && !taken.has(r[0]));
  return `<div class="sec" id="sec-invocations"><div class="sec-h"><h3>Eldritch Invocations</h3><span class="sp"></span><span class="inv-count muted">${have.length} / ${n}</span></div>
    ${choiceHTML(c, "Eldritch Invocations")}
    ${edOf(c)==="2024"&&clsLv(c,"Warlock")>=2&&!CharacterProgression.isGestalt(c)?'<p class="hint">Lessons: choose a different supported Origin feat for each invocation. Supplemental and homebrew Origin feats are not automated through Lessons yet.</p>':""}
    ${later.length ? `<details class="inv-later"><summary>Not available yet (${later.length})</summary><ul class="plain">${later.map(([r, w]) => `<li><b>${esc(r[1])}</b>: needs ${esc(w)}. <span class="muted">${esc(invocationText(edOf(c),r))}</span></li>`).join("")}</ul></details>` : ""}</div>`;
}
function featureChoiceHTML(c, k) {
  if (k === "Eldritch Invocations" && hasInvocations(c)) return `<p class="hint" style="margin:4px 0 0">Choose them in <a role="button" tabindex="0" data-jump="invocations">Eldritch Invocations</a>.</p>` + (additionalFeatureChoices[k] || []).map(key => choiceHTML(c, key)).join("");
  if(k==="Eladrin"&&isTomeElf(c,"Eladrin")){
    const season=eladrinSeason(c);
    const picker=!season||c.eladrinSeasonSwap?`<select data-eladrin-season aria-label="Eladrin season"><option value="">Choose a season…</option>${ELADRIN_SEASONS.filter(value=>value!==season).map(value=>`<option>${value}</option>`).join("")}</select>`:"";
    return `<div class="choice">${season?`<span class="tag gold">${season}</span>`:""}${picker}<p class="hint">Change your season after a long rest.</p></div>`;
  }
  const keys = CHOICES[k] ? [k] : [];
  if(k===c.sub&&isMultiverseGenasi(c))keys.push("Genasi language");
  return keys.concat(additionalFeatureChoices[k] || []).map(key => choiceHTML(c, key)).join("");
}
function choiceHTML(c, k) {
  const S = featRepeatChoiceRule(c,k)||CHOICES[k]; if (!S) return "";
  const n = S.n(c); if (!n) return "";
  const O = S.opts(c), have = [...new Set(choiceOf(c, k))].filter(id => O.some(o => o[0] === id)), left = n - have.length, kk = esc(k);
  const invalid=choiceOf(c,k).filter(id=>!O.some(o=>o[0]===id));
  return `<div class="choice"><span class="lbl" style="margin:0">${esc(S.label)} <span class="muted">${S.optional?have.length+" recorded (optional)":have.length+"/"+n}</span></span>
    ${k==="Replicate Magic Item"?'<p class="hint">During play, gaining an Artificer level lets you replace one known plan. A replica made from a replaced plan vanishes.</p>':""}
    ${invalid.map(id=>`<span class="tag">Unavailable: ${esc(id)} <button type="button" class="icon-btn" data-choicerm="${kk}|${esc(id)}" aria-label="Remove unavailable ${esc(id)}">✕</button></span>`).join("")}
    ${have.map(id => { const o = O.find(x => x[0] === id); return `<span class="tag gold" title="${esc(o[2])}">${esc(o[1])}<button type="button" class="icon-btn" data-choicerm="${kk}|${esc(id)}" aria-label="Remove ${esc(o[1])}">✕</button></span>`; }).join("")}
    ${left > 0 ? `<select data-choice="${kk}" aria-label="Choose ${esc(S.label)}"><option value="">${have.length ? "Add another…" : "Choose…"}</option>${O.filter(o => !have.includes(o[0])).map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join("")}</select>` : ""}
    ${have.length ? `<ul class="plain choice-notes">${have.map(id => { const o = O.find(x => x[0] === id); return o[2] ? `<li><b>${esc(o[1])}:</b> ${esc(o[2])}</li>` : ""; }).join("")}</ul>` : ""}</div>`;
}
/* Magic Initiate: a spell list, two cantrips and a 1st-level spell, added to the character's spells */
function miState(c) {
  const choices = choiceOf(c, "Feat: Magic Initiate");
  const lists = miLists(c), selected = (choices.find(x => x.startsWith("list:")) || "").slice(5);
  const list = lists.length === 1 ? lists[0] : lists.includes(selected) ? selected : "";
  const picked = (prefix, level) => {
    if (!list) return [];
    const options = new Set(miSpellOptions(c, list, level).map(spell => spell.n));
    return [...new Set(choices.filter(x => x.startsWith(prefix)).map(x => x.slice(2)))].filter(name => options.has(name));
  };
  return { list, can: picked("c:", 0), one: picked("s:", 1) };
}
const LEGACY_FEAT_LISTS = ["Bard", "Cleric", "Druid", "Sorcerer", "Warlock", "Wizard"];
const featListAbility = list => ["Cleric", "Druid"].includes(list) ? "wis" : list === "Wizard" ? "int" : "cha";
const HUMAN_MI_LIST="Human Magic Initiate list",HUMAN_MI_ABILITY="Human Magic Initiate ability",HUMAN_MI_CAN="Human Magic Initiate cantrips",HUMAN_MI_ONE="Human Magic Initiate spell",HUMAN_SKILLED="Human Skilled proficiencies";
function scopedHumanFeat(c,name){
  const b=humanSpeciesFeat(c);
  return !!b&&edOf(c)==="2024"&&b.n===name&&b.choiceVersion===1;
}
// New repeatable grants own their choices; older unscoped saves retain the original keys.
function repeatFeatEntries(c,name){
  if(edOf(c)!=="2024")return [];
  const allowed=["Magic Initiate","Skilled","Elemental Adept"],valid=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
  const entries=[...Object.entries(c.asiPicks||{}).filter(([lv,p])=>+lv<=c.level&&allowed.includes(p?.feat)&&valid(p.repeatId)).map(([lv,p])=>({id:p.repeatId,name:p.feat,label:"Level "+lv})),...(c.bonusFeats||[]).filter(b=>b.source!=="humanSpecies"&&allowed.includes(b.n)&&valid(b.repeatId)).map(b=>({id:b.repeatId,name:b.n,label:"Bonus feat · level "+(b.l||1)}))];
  for(const lesson of warlockLessonFeats(c)){
    const id=warlockLessonRepeatId(lesson);
    if(id)entries.push({id,name:lesson,label:"Lessons of the First Ones"});
  }
  return entries.filter((g,i)=>entries.findIndex(x=>x.id===g.id)===i&&(!name||g.name===name));
}
const repeatFeatKey=(g,part)=>"Repeat feat:"+g.id+":"+part;
function repeatMIRawLists(c,except=""){
  return repeatFeatEntries(c,"Magic Initiate").filter(g=>g.id!==except).map(g=>choiceOf(c,repeatFeatKey(g,"list"))[0]).filter(Boolean);
}
function normalMagicInitiate(c){
  if(!scopedHumanFeat(c,"Magic Initiate")&&!repeatFeatEntries(c,"Magic Initiate").length)return activeCharacterFeats(c).includes("Magic Initiate");
  return (c.feats||[]).some(f=>f.bgFeat&&f.f==="Feat: Magic Initiate")||
    Object.entries(c.asiPicks||{}).some(([lv,v])=>+lv<=c.level&&v?.feat==="Magic Initiate"&&!v.repeatId)||
    (c.bonusFeats||[]).some(b=>b.n==="Magic Initiate"&&b.source!=="humanSpecies"&&!b.repeatId);
}
function repeatMILists(c,g){
  const fixed=(c.feats||[]).find(f=>f.bgFeat&&f.f==="Feat: Magic Initiate")?.note;
  const raw=choiceOf(c,"Feat: Magic Initiate").find(x=>x.startsWith("list:"))?.slice(5);
  const reserved=[...(normalMagicInitiate(c)?[fixed||raw]:[]),...(scopedHumanFeat(c,"Magic Initiate")?[choiceOf(c,HUMAN_MI_LIST)[0]]:[]),...repeatMIRawLists(c,g.id)];
  return ["Cleric","Druid","Wizard"].filter(n=>!reserved.includes(n));
}
function repeatMIState(c,g){
  const list=choiceOf(c,repeatFeatKey(g,"list"))[0],ab=choiceOf(c,repeatFeatKey(g,"ability"))[0];
  if(!repeatMILists(c,g).includes(list))return {list:"",ab:"",can:[],one:[]};
  const select=(part,level,count)=>{const allowed=new Set(miSpellOptions(c,list,level).filter(s=>!s.ref&&!s.referenceOnly&&!s.shadow&&!s.rulesSummary).map(s=>s.n));return [...new Set(choiceOf(c,repeatFeatKey(g,part)))].filter(n=>allowed.has(n)).slice(0,count);};
  return {list,ab:["int","wis","cha"].includes(ab)?ab:"",can:select("can",0,2),one:select("one",1,1)};
}
function repeatSkilledOptions(c,g){
  const others=repeatFeatEntries(c,"Skilled").filter(x=>x.id!==g.id).flatMap(x=>choiceOf(c,repeatFeatKey(x,"skilled")));
  const base=[...choiceOf(c,"Feat: Skilled"),...(scopedHumanFeat(c,"Skilled")?choiceOf(c,HUMAN_SKILLED):[])];
  const norm=s=>String(s||"").toLowerCase().replaceAll("’","'").replace(/^tool:/,"");
  const reserved=new Set([...others,...base].map(norm));
  const trained=norm([c.toolsChosen,bgInfo(edOf(c),c.bg)?.tools,CLASS_TOOLS[c.cls],...(c.multi||[]).map(x=>MC_TOOLS[x.cls]),...backgroundSelectionEffects(c).tool,...(activeCharacterFeats(c).includes("Crafter")?choiceOf(c,"Feat: Crafter"):[]),...(activeCharacterFeats(c).includes("Musician")?choiceOf(c,"Feat: Musician"):[])].filter(Boolean).join("; "));
  return opt3([...(c.skills||[]).filter(s=>(!s.p||s.repeatSkilledGranted)&&!reserved.has(norm(s.s))).map(s=>s.s),...LEGACY_GITH_TOOLS.filter(n=>!reserved.has(norm(n))&&!trained.includes(norm(n))).map(n=>["tool:"+n,n+" (tool)"])]);
}
function repeatSkilledValues(c,g){
  const allowed=new Set(repeatSkilledOptions(c,g).map(([id])=>id));
  return [...new Set(choiceOf(c,repeatFeatKey(g,"skilled")))].filter(n=>allowed.has(n)).slice(0,3);
}
const ELEMENTAL_ADEPT_TYPES=["acid","cold","fire","lightning","thunder"];
function elementalUnscopedCount(c){
  if(!featTaken(c,"Elemental Adept"))return 0;
  return Math.max(0,(c.feats||[]).filter(f=>/^Feat: Elemental Adept(?: \(.*\))?$/.test(f.f)).length-repeatFeatEntries(c,"Elemental Adept").length);
}
function elementalScopedRaw(c,except=""){return repeatFeatEntries(c,"Elemental Adept").filter(g=>g.id!==except).map(g=>choiceOf(c,repeatFeatKey(g,"element"))[0]).filter(Boolean);}
function elementalLegacyOptions(c){return ELEMENTAL_ADEPT_TYPES.filter(t=>!elementalScopedRaw(c).includes(t));}
function elementalGrantOptions(c,g){return ELEMENTAL_ADEPT_TYPES.filter(t=>!elementalScopedRaw(c,g.id).includes(t)&&!(elementalUnscopedCount(c)&&choiceOf(c,"Feat: Elemental Adept").includes(t)));}
function elementalAdeptTypes(c){
  if(!featTaken(c,"Elemental Adept"))return [];
  const unscoped=[...new Set(choiceOf(c,"Feat: Elemental Adept"))].filter(t=>elementalLegacyOptions(c).includes(t)).slice(0,elementalUnscopedCount(c));
  return [...new Set([...unscoped,...repeatFeatEntries(c,"Elemental Adept").flatMap(g=>choiceOf(c,repeatFeatKey(g,"element")).filter(t=>elementalGrantOptions(c,g).includes(t)).slice(0,1))])];
}
CHOICES["Feat: Elemental Adept"]={label:"Energy Mastery damage type",n:c=>Math.min(5,elementalUnscopedCount(c)),opts:c=>opt3(elementalLegacyOptions(c))};
function featRepeatChoiceRule(c,k){
  if(!String(k).startsWith("Repeat feat:"))return null;
  const [,id,part]=k.split(":"),g=repeatFeatEntries(c).find(x=>x.id===id);
  if(!g)return null;
  if(g.name==="Elemental Adept")return part==="element"?{label:"Energy Mastery damage type",n:()=>1,opts:pc=>opt3(elementalGrantOptions(pc,g))}:null;
  if(g.name==="Skilled")return part==="skilled"?{label:"Skill or tool proficiency",n:()=>3,opts:pc=>repeatSkilledOptions(pc,g)}:null;
  if(part==="list")return {label:"Spell list",n:()=>1,opts:pc=>opt3(repeatMILists(pc,g))};
  const list=repeatMIState(c,g).list;
  if(!list)return null;
  if(part==="ability")return {label:"Spellcasting ability",n:()=>1,opts:()=>opt3(["int","wis","cha"].map(ab=>[ab,AB_FULL[ab]]))};
  if(part==="can"||part==="one")return {label:part==="can"?"Cantrips":"Level 1 spell",n:()=>part==="can"?2:1,opts:pc=>opt3(miSpellOptions(pc,list,part==="can"?0:1).filter(s=>!s.ref&&!s.referenceOnly&&!s.shadow&&!s.rulesSummary).map(s=>s.n).sort())};
  return null;
}
function repeatFeatParts(g){return g.name==="Elemental Adept"?["element"]:g.name==="Skilled"?["skilled"]:["list","ability","can","one"];}
function repeatFeatHTML(c,id){
  const g=repeatFeatEntries(c).find(x=>x.id===id);
  return g?repeatFeatParts(g).map(part=>choiceHTML(c,repeatFeatKey(g,part))).join(""):"";
}
function humanMILists(c){
  const fixed=(c.feats||[]).find(f=>f.bgFeat&&f.f==="Feat: Magic Initiate")?.note;
  const raw=choiceOf(c,"Feat: Magic Initiate").find(x=>x.startsWith("list:"))?.slice(5);
  const reserved=normalMagicInitiate(c)?fixed||raw:"";
  return ["Cleric","Druid","Wizard"].filter(l=>l!==reserved&&!repeatMIRawLists(c).includes(l));
}
function humanMIList(c){
  const chosen=choiceOf(c,HUMAN_MI_LIST)[0];
  return scopedHumanFeat(c,"Magic Initiate")&&humanMILists(c).includes(chosen)?chosen:"";
}
function miLists(c) {
  const bg = (c.feats || []).find(f => f.bgFeat && f.f === "Feat: Magic Initiate");
  if (bg?.note) return [bg.note];
  const lists=edOf(c)==="2024"?["Cleric","Druid","Wizard"]:LEGACY_FEAT_LISTS;
  const reserved=humanMIList(c);
  return lists.filter(l=>l!==reserved&&!repeatMIRawLists(c).includes(l));
}
function humanMIState(c){
  const list=humanMIList(c),ability=choiceOf(c,HUMAN_MI_ABILITY)[0];
  const selected=(key,level,limit)=>{
    const allowed=new Set(humanMISpellOptions(c,level).map(s=>s.n));
    return [...new Set(choiceOf(c,key))].filter(n=>allowed.has(n)).slice(0,limit);
  };
  return {list,ab:["int","wis","cha"].includes(ability)?ability:"",can:selected(HUMAN_MI_CAN,0,2),one:selected(HUMAN_MI_ONE,1,1)};
}
function humanMISpellOptions(c,level){
  const list=humanMIList(c);
  return list?miSpellOptions(c,list,level).filter(s=>!s.ref&&!s.referenceOnly&&!s.shadow&&!s.rulesSummary):[];
}
function humanSkilledOptions(c){
  const normalize=s=>String(s||"").toLowerCase().replaceAll("’","'");
  const known=normalize([c.toolsChosen, bgInfo(edOf(c),c.bg)?.tools, CLASS_TOOLS[c.cls], ...(c.multi||[]).map(x=>MC_TOOLS[x.cls]),
    ...choiceOf(c,"Feat: Crafter"),...choiceOf(c,"Feat: Musician"),...choiceOf(c,"Feat: Skilled"),...backgroundSelectionEffects(c).tool].filter(Boolean).join("; "));
  return opt3([...(c.skills||[]).filter(s=>!s.p||s.humanSkilledGranted).map(s=>s.s),...LEGACY_GITH_TOOLS.filter(tool=>!known.includes(normalize(tool))).map(tool=>["tool:"+tool,tool+" (tool)"])]);
}
function gearAcumenOptions(c){
  const norm=s=>String(s||"").toLowerCase().replaceAll("’","'");
  const known=norm([c.toolsChosen,bgInfo(edOf(c),c.bg)?.tools,CLASS_TOOLS[c.cls],...(c.multi||[]).map(x=>MC_TOOLS[x.cls]),...choiceOf(c,"Feat: Crafter"),...choiceOf(c,"Feat: Musician"),...choiceOf(c,"Feat: Skilled"),...backgroundSelectionEffects(c).tool].filter(Boolean).join("; "));
  return opt3([...(c.skills||[]).filter(s=>!s.p||s.gearAcumenGranted).map(s=>s.s),...LEGACY_GITH_TOOLS.filter(tool=>!known.includes(norm(tool))).map(tool=>["tool:"+tool,tool+" (tool)"])]);
}
function gearAcumenValues(c){
  if(!tomeLineage(c,"gearforged","Human Chassis"))return [];
  const allowed=new Set(gearAcumenOptions(c).map(x=>x[0]));
  return [...new Set(choiceOf(c,"Adaptable Acumen"))].filter(x=>allowed.has(x)).slice(0,2);
}
function gearAcumenExpertiseOptions(c){
  const norm=s=>String(s||"").toLowerCase().replaceAll("’","'");
  const known=norm([c.toolsChosen,...profInfo(c).tools].join("; "));
  return opt3([...(c.skills||[]).filter(s=>s.p&&!s.x||s.gearAcumenExpert).map(s=>s.s),...LEGACY_GITH_TOOLS.filter(tool=>known.includes(norm(tool))).map(tool=>["tool:"+tool,tool+" (tool)"])]);
}
function gearAcumenExpertise(c){
  if(!tomeLineage(c,"gearforged","Human Chassis"))return "";
  const pick=choiceOf(c,"Adaptable Acumen expertise")[0];
  return gearAcumenExpertiseOptions(c).some(([id])=>id===pick)?pick:"";
}
CHOICES["Adaptable Acumen"]={label:"Adaptable Acumen · two skills or tools",n:c=>tomeLineage(c,"gearforged","Human Chassis")?2:0,opts:gearAcumenOptions};
CHOICES["Adaptable Acumen expertise"]={label:"Adaptable Acumen · double proficiency",n:c=>tomeLineage(c,"gearforged","Human Chassis")?1:0,opts:gearAcumenExpertiseOptions};
function humanSkilledValues(c){
  if(!scopedHumanFeat(c,"Skilled"))return [];
  const allowed=new Set(humanSkilledOptions(c).map(o=>o[0]));
  return [...new Set(choiceOf(c,HUMAN_SKILLED))].filter(x=>allowed.has(x)).slice(0,3);
}
CHOICES[HUMAN_MI_LIST]={label:"Species feat spell list",n:c=>scopedHumanFeat(c,"Magic Initiate")?1:0,opts:c=>opt3(humanMILists(c))};
CHOICES[HUMAN_MI_ABILITY]={label:"Species feat casting ability",n:c=>humanMIList(c)?1:0,opts:()=>opt3(["int","wis","cha"].map(ab=>[ab,AB_FULL[ab]]))};
for(const [key,level,n,label] of [[HUMAN_MI_CAN,0,2,"Species feat cantrips"],[HUMAN_MI_ONE,1,1,"Species feat level 1 spell"]]){
  CHOICES[key]={label,n:c=>humanMIList(c)?n:0,opts:c=>opt3(humanMISpellOptions(c,level).map(s=>s.n).sort())};
}
CHOICES[HUMAN_SKILLED]={label:"Species feat skill/tool proficiencies",n:c=>scopedHumanFeat(c,"Skilled")?3:0,opts:humanSkilledOptions};
function humanScopedFeatChoicesHTML(c,name){
  const keys=name==="Magic Initiate"?[HUMAN_MI_LIST,HUMAN_MI_ABILITY,HUMAN_MI_CAN,HUMAN_MI_ONE]:name==="Skilled"?[HUMAN_SKILLED]:[];
  return keys.map(k=>choiceHTML(c,k)).join("");
}
function miCastingAbility(c, list) {
  const selected = choiceOf(c, "Feat casting ability: Magic Initiate")[0];
  return edOf(c) === "2024" && ["int", "wis", "cha"].includes(selected) ? selected : featListAbility(list);
}
function miSpellOptions(c, list, level) {
  spLoad();
  return (SP.data[edOf(c)] || []).filter(s => !s.pend && !spellRulesIncomplete(s) && s.l === level && s.c.includes(list));
}
for (const name of ["Magic Initiate", ...Object.keys(FEAT_SPELLS)]) {
  CHOICES["Feat casting ability: " + name] = choiceList("Spellcasting ability", ["int", "wis", "cha"].map(ab => [ab, AB_FULL[ab], ""]));
}
for (const [name, { schools }] of Object.entries(FEAT_SPELLS)) {
  if (!schools) continue;
  CHOICES["Feat spells: " + name] = { label: "1st-level " + schools.join(" or ") + " spell", n: () => 1,
    opts: c => choiceSpellOptions(c, s => s.l === 1 && schools.includes(s.s)) };
}
for (const name of ["Ritual Caster", "Spell Sniper"]) {
  CHOICES["Feat spell list: " + name] = choiceList("Spell list", LEGACY_FEAT_LISTS);
}
CHOICES["Feat spells: Ritual Caster"] = {
  label: "1st-level ritual spells", n: c => edOf(c) === "2014" ? 2 : c.prof,
  opts: c => choiceSpellOptions(c, s => s.l === 1 && s.ri && (edOf(c) === "2024" || s.c.includes(choiceOf(c, "Feat spell list: Ritual Caster")[0]))),
};
CHOICES["Ritual Caster Copies"]={label:"Ritual Caster · record completed copies",optional:true,n:c=>ritualBookOptions(c,"feat",true).length,opts:c=>ritualBookOptions(c,"feat",true)};
CHOICES["Feat spells: Spell Sniper"] = {
  label: "Attack cantrip", n: c => edOf(c) === "2014" ? 1 : 0,
  opts: c => choiceSpellOptions(c, s => s.l === 0 && s.at && s.c.includes(choiceOf(c, "Feat spell list: Spell Sniper")[0])),
};
for(const name of Object.keys(REVISED_DRAGONMARKS))CHOICES["Feat casting ability: "+name]={label:"Dragonmark spellcasting ability",n:c=>revisedDragonmarkDefinition(c,name)?1:0,opts:()=>opt3(["int","wis","cha"])};
for(const [key,lv] of [["Aberrant cantrip",0],["Aberrant spell",1]])CHOICES[key]={label:lv?"Choose a level 1 Sorcerer spell":"Choose a Sorcerer cantrip",n:c=>revisedAberrantMark(c)?1:0,opts:c=>choiceSpellOptions(c,s=>s.l===lv&&s.c.includes("Sorcerer")&&!spellRulesIncomplete(s))};
CHOICES["Greater Mark of Hospitality ability"]={label:"Improved Hospitality ability (temporary HP)",n:c=>revisedGreaterMark(c,"Mark of Hospitality")?1:0,opts:()=>opt3(["int","wis","cha"])};
CHOICES["Boon of Siberys spell"]={label:"Choose a Sorcerer spell of level 1–8 or a Siberys Dragonmark spell",n:c=>boonSiberys(c)?1:0,
  opts:c=>choiceSpellOptions(c,s=>s.l>=1&&s.l<=8&&!spellRulesIncomplete(s)&&(s.c.includes("Sorcerer")||SIBERYS_SPELLS.includes(s.n)))};
CHOICES["Boon of Siberys ability"]={label:"Boon of Siberys spellcasting ability",n:c=>boonSiberys(c)?1:0,opts:()=>opt3(["int","wis","cha"])};
function boonSiberysSpell(c){
 const n=choiceOf(c,"Boon of Siberys spell")[0];
 return boonSiberys(c)&&CHOICES["Boon of Siberys spell"].opts(c).some(([id])=>id===n)?n:"";
}
function aberrantSpellChoice(c,lv){
 const key=lv?"Aberrant spell":"Aberrant cantrip",n=choiceOf(c,key)[0];
 return revisedAberrantMark(c)&&CHOICES[key].opts(c).some(([id])=>id===n)?n:"";
}
function featSpellChoiceKeys(c, name) {
  if(name==="Aberrant Dragonmark"&&revisedAberrantMark(c))return ["Aberrant cantrip","Aberrant spell"];
  if(revisedDragonmarkDefinition(c,name))return ["Feat casting ability: "+name];
  if(name==="Greater Mark of Hospitality"&&revisedGreaterMark(c,"Mark of Hospitality"))return ["Greater Mark of Hospitality ability"];
  if(name==="Boon of Siberys"&&boonSiberys(c))return ["Boon of Siberys spell","Boon of Siberys ability"];
  const key = featSpellKey(name);
  if (!Object.hasOwn(FEAT_SPELLS, key)) return [];
  const listKey = "Feat spell list: " + key;
  if (edOf(c) === "2014" && CHOICES[listKey]) {
    return [listKey, ...(choiceOf(c, listKey).length ? ["Feat spells: " + key,...(key==="Ritual Caster"?["Ritual Caster Copies"]:[])] : [])];
  }
  const selected = (c.bonusFeats || []).some(f => f.n === name && f.a)
    || Object.entries(c.asiPicks || {}).some(([level, f]) => +level <= c.level && f?.feat === name && ["int", "wis", "cha"].some(a => f[a]));
  const abilityKey="Feat casting ability: "+key,spellChoiceKey="Feat spells: "+key;
  return [...(selected||key==="Spell Sniper"||!CHOICES[abilityKey]?[]:[abilityKey]),...(CHOICES[spellChoiceKey]?[spellChoiceKey]:[])];
}
function featSpellChoicesHTML(c, name) {
  return name === "Magic Initiate" ? miHTML(c) : featSpellChoiceKeys(c, name).map(key => choiceHTML(c, key)).join("");
}
// Only reviewed legacy backgrounds expose these structured controls. Choice storage is
// namespaced to source, edition, record identity and choice ID, not the displayed name.
// Explicit grants transcribed from the existing bundled legacy background records, not inferred from names.
const LEGACY_SUPPLEMENT_BG={
  "toh_court-servant":{choices:[["artisan",1]],languages:1},
  "toh_desert-runner":{tools:["Herbalism Kit"],languages:1},
  "toh_destined":{languages:1},
  "toh_diplomat":{languages:2},
  "toh_forest-dweller":{tools:["Woodcarver's tools","Herbalism Kit"],fixedLang:["Sylvan"]},
  "toh_former-adventurer":{languages:1},
  "toh_freebooter":{tools:["Navigator's tools","Water vehicles"]},
  "toh_gamekeeper":{tools:["Leatherworker's tools"],languages:1},
  "toh_innkeeper":{languages:2},
  "toh_mercenary-company-scion":{choices:[["gaming",1],["instrument",1]],languages:1},
  "toh_mercenary-recruit":{choices:[["gaming",1]]},
  "toh_monstrous-adoptee":{languages:1},
  "toh_mysterious-origins":{choices:[["artisanOrInstrument",1]],languages:1},
  "toh_northern-minstrel":{choices:[["instrument",1]],languages:1},
  "toh_occultist":{tools:["Thieves' tools"],languages:2},
  "toh_parfumier":{tools:["Alchemist's supplies","Herbalism Kit"]},
  "toh_scoundrel":{tools:["Thieves' tools"],choices:[["gaming",1]]},
  "toh_sentry":{choices:[["gaming",1]],languages:1},
  "toh_trophy-hunter":{tools:["Leatherworker's tools","Land vehicles"]},
  "tdcs_crime-syndicate-member":{choices:[["syndicate",1]],fixedLang:["Thieves' Cant"]},
  "tdcs_elemental-warden":{tools:["Herbalism Kit"],languages:1},
  "tdcs_lyceum-student":{languages:2},
  "tdcs_recovered-cultist":{languages:1},
  "open5e_con-artist":{choices:[["anyTool",2]]}
};
function legacySupplementBackground(ed,bg){
  const H=HB_BG[bg];
  if(ed!=="2014"||!H?.book||H.pend||H.recoveryId||H.ed!=="both"||!["toh","tdcs","open5e"].includes(H.src)||typeof H.id!=="string"||!H.id.startsWith("book-"+H.src+"_"))return null;
  const id=H.id.slice(5);return Object.hasOwn(LEGACY_SUPPLEMENT_BG,id)?LEGACY_SUPPLEMENT_BG[id]:null;
}
// Equipment is recorded separately from proficiency. Unpriced narrative items remain explicit inventory notes.
const LEGACY_SUPPLEMENT_KITS={
 "toh_court-servant":{gp:20,gear:["Unique jewelry","Fine clothes","Handcrafted pipe","Pouch"],pick:[["artisan","Artisan's tool equipment","artisan"]]},
 "toh_desert-runner":{gp:10,gear:["Traveler's clothes","Herbalism Kit","Waterskin","Pouch"]},
 "toh_destined":{gp:15,gear:["Traveler's clothes","Memento of your destiny","Pouch"],pick:[["weapon","Starting weapon",["Dagger","Quarterstaff","Spear"]]]},
 "toh_diplomat":{gp:20,gear:["Fine clothes","Pouch"],pick:[["papers","Diplomatic credentials",["Letter of passage","Diplomatic traveling papers"]]]},
 "toh_forest-dweller":{gp:5,gear:["Common clothes","Hunting Trap","Wood staff","Whetstone","Explorer's Pack","Pouch"]},
 "toh_former-adventurer":{gp:15,gear:["Old adventuring souvenir","Traveler's clothes","Hemp rope (50 feet)","Pouch"],pick:[["weapon","Starting weapon","formerWeapon"]]},
 "toh_freebooter":{gp:10,gear:["Pirate flag","Rope (50 feet)","Traveler's clothes","Pouch"],manual:"Several tattoos are character appearance, not equipment."},
 "toh_gamekeeper":{gp:10,gear:["Leatherworker's tools","Hunting Trap","Fishing tackle","Traveler's clothes","Pouch"]},
 "toh_innkeeper":{gp:20,gear:["Traveler's clothes","Pouch"],pick:[["utensils","Starting tools",["Brewer's supplies","Cook's utensils"]],["weapon","Starting weapon",["Dagger","Light Hammer"]]]},
 "toh_mercenary-company-scion":{gp:20,gear:["Backpack","Family company signet ring","Mess Kit","Traveler's clothes","Pouch"],pick:[["instrument","Starting instrument","instrument"]]},
 "toh_mercenary-recruit":{gp:10,gear:["Teacher's letter of introduction","Traveler's clothes","Pouch"],pick:[["gaming","Starting gaming set","gaming"]]},
 "toh_monstrous-adoptee":{gp:5,gear:["Childhood trinket","Traveler's clothes","Collection of natural objects","Pouch"],pick:[["weapon","Starting weapon",["Club","Handaxe","Spear"]]]},
 "toh_mysterious-origins":{gp:5,gear:["Mysterious trinket","Common clothes","Pouch"],pick:[["tool","Starting tool or instrument","artisanOrInstrument"]]},
 "toh_northern-minstrel":{gp:10,gear:["Book of songs, poems or stories","Snowshoes","Fur-lined cloak","Pouch"],pick:[["instrument","Starting instrument","instrument"]]},
 "toh_occultist":{gp:5,gear:["Book of obscure lore","Ink","Quill","Leather-bound journal","Bullseye Lantern","Common clothes","Pouch"]},
 "toh_parfumier":{gp:10,gear:["Herbalism Kit","Satchel of perfume recipes, notes and samples","Fine clothes","Silk purse"],pick:[["bottles","Perfume bottles (confirm d4 result)","bottles"]]},
 "toh_scoundrel":{gp:10,gear:["Ball bearings (bag of 1,000)","Common clothes","Pouch"],manual:"Record the pet monkey and its fez separately with the DM; no automatic companion or stat block."},
 "toh_sentry":{gp:10,gear:["Shield","Common clothes","Hooded Lantern","Signal Whistle","Pouch"],pick:[["gaming","Starting dice or cards",["Dice Set","Playing Card Set"]]],manual:"Record the former employer's emblem on the shield."},
 "toh_trophy-hunter":{gp:5,gear:["Bit and Bridle","Pouch"],pick:[["mount","Starting animal",["Donkey","Mule"]],["clothing","Starting clothing",["Cold-weather clothes","Warm-weather clothes"]]],manual:"Animal ownership is recorded as gear only; add a mount creature separately if needed."},
 "tdcs_crime-syndicate-member":{gp:10,gear:["Dark common clothes with hood","Pouch"],linked:["syndicate"]},
 "tdcs_elemental-warden":{gp:10,gear:["Quarterstaff","Traveler's clothes","Pouch"],pick:[["hunting","Hunting equipment",["Shortbow + 20 arrows","Hunting Trap"]]]},
 "tdcs_lyceum-student":{gp:10,gear:["Fine clothes","Lyceum uniform","Pouch","Writing kit (quill, ink, parchment and penknife)"]},
 "tdcs_recovered-cultist":{gp:15,gear:["Vestments","Holy Symbol","Common clothes","Pouch"]},
 "open5e_con-artist":{gp:15,gear:["Fine clothes","Disguise Kit","Pouch"],pick:[["con","Tools for your typical con",["Colored-water bottles","Weighted dice","Marked cards","Imitation noble seal"]]],manual:"Examples only; agree other con props with the DM."}
};
function legacySupplementKit(ed,bg){
 if(!legacySupplementBackground(ed,bg))return null;
 return LEGACY_SUPPLEMENT_KITS[HB_BG[bg].id.slice(5)]||null;
}
function legacyKitPending(c){
 const origin=backgroundKitOrigin(edOf(c),c.bg);
 return !!(origin&&c.backgroundEquipmentOrigin===origin&&!c.importedFrom&&!c.backgroundEquipmentClaimed&&!c.bgGold50);
}
function legacyKitOptions(c,type){
 if(Array.isArray(type))return type;
 if(type==="artisan")return ARTISAN;
 if(type==="instrument")return INSTRUMENTS;
 if(type==="gaming")return ["Dice Set","Dragonchess Set","Playing Card Set","Three-Dragon Ante Set"];
 if(type==="artisanOrInstrument")return [...ARTISAN,...INSTRUMENTS];
 if(type==="bottles")return ["1","2","3","4"];
 if(type==="formerWeapon"){const w=eqGear("2014","Shortsword");return ["Dagger","Quarterstaff",...(w&&eqProficient(c,w)?["Shortsword"]:[])];}
 return [];
}
// Source-bound background feature labels and playable guidance; never grant another background's feature.
const LEGACY_SUPPLEMENT_FEATURES={
 "toh_court-servant":["Servant's Invisibility","After 1 minute without visible action, speaking, being addressed or drawing attention, nearby creatures need a Wisdom (Perception) check to notice you. Ends when attention is drawn, you act visibly or speak, or a creature's action would enter or come within 5 ft of your space."],
 "toh_desert-runner":["Nomad","Naturally adapted to hot climates; minimum water without Constitution saves is 1 gallon in hot conditions or half a gallon otherwise. In desert terrain predict natural weather and temperature 24 hours ahead; magic or unexpected events can invalidate predictions."],
 "toh_destined":["Reputation of Opportunity","Influential people will briefly meet you about your destiny. Aid, interference, lodging and implied obligations depend on their motives; resolve with the GM."],
 "toh_diplomat":["A Friend in Every Port","Typically obtain discounted food and lodging; locals may warn of danger or seek your mediation. No fixed discount; GM determines terms."],
 "toh_forest-dweller":["Forester","Spend 1 hour surveying forest terrain to identify a rest site sheltered from all but extreme weather and nonmagical native beasts, with kindling for a small overnight fire."],
 "toh_former-adventurer":["Old Friends and Enemies","Past acquaintances may recognize and help or hinder you according to shared history and the GM's judgment."],
 "toh_freebooter":["A Friendly Face in Every Port","In a port city locate someone familiar with your old ship, captain or crew who offers you and companions a meal and overnight lodging. Their welcome, secrecy and local shipping information depend on your reputation."],
 "toh_gamekeeper":["Confirmed Guildmember","Train one hunting companion with 30 days of work and at least 2 gp per day. Use owl stats for a raptor or jackal stats for a dog; up to six commands and proficiency bonus other handlers. It stays out of combat and can forage for you and five others daily during overland travel. Record training, costs and companion with the GM."],
 "toh_innkeeper":["I Know Someone","Spend a couple of hours in a settlement locating a provider of a nonmagical product or service worth at most 250 gp. Know within the first hour if unavailable; GM may relax restrictions or set price and quality."],
 "toh_mercenary-company-scion":["The Family Name","Mercenary companies recognize your family and offer food, drink and shelter; contacts may arrange access to friendly military sites or influential figures, sometimes for payment or gifts."],
 "toh_mercenary-recruit":["Theoretical Experience","Tell military legends to earn an evening's food and lodging; your inexperience encourages locals to share rumors and news."],
 "toh_monstrous-adoptee":["Abnormal Demeanor","In your adoptive parent's terrain find daily food and fresh water for yourself and up to five others. Similar intelligent creatures may listen before fighting if approached appropriately; GM resolves their response."],
 "toh_mysterious-origins":["Unexpected Acquaintance","Work with the GM to identify someone from your forgotten past whose recognition brings aid, interference or conflicting obligations."],
 "toh_northern-minstrel":["Northern Historian","Spend at least 1 hour examining northern structures or constructed terrain to identify whether humans, dwarves, elves, goblins, giants, trolls or fey built it and estimate age within 500 years."],
 "toh_occultist":["Strange Lore","Identify a promising contact or starting point for forbidden knowledge; information may require multiple contacts and is subject to GM adjudication."],
 "toh_parfumier":["Aromas and Odors and Airs, Oh My","Per week of downtime make five fine perfume samples worth 10 gp each, two acid vials or one parfum toxique worth 50 gp at half normal time and resource costs. In-game parfum toxique: action, improvised ranged attack up to 20 ft; hit deals 1d6 poison and Poisoned until end of target's next turn. Track fictional items and combat effects manually."],
 "toh_scoundrel":["Urban Explorer","Quickly locate urban lodging, gear and facilities; use familiarity with streets, rooftops and crowds to evade pursuit. GM resolves obstacles and chase outcomes."],
 "toh_sentry":["Comrades in Arms","Briefly consult local guards or watch to learn routes, vendors, inns, criminal activity and local conflicts."],
 "toh_trophy-hunter":["Shelter from the Storm","Spend 1 hour searching wilderness to locate a naturally defensible campsite sheltered from the elements, subject to GM judgment."],
 "tdcs_crime-syndicate-member":["A Favor In Turn","Near syndicate activity, submit a favor request of at most 20 words. The boss determines fulfillment; a proportional debt may be called in later. GM manages approval, repayment and membership consequences."],
 "tdcs_elemental-warden":["Elemental Harmony","Learn only the chosen tribe's minor Prestidigitation effect: wind, fire, earth or water. No unrestricted cantrip, spell attack or other effect is granted."],
 "tdcs_lyceum-student":["Student Privilege","Access tool kits on approved lyceum grounds; do not remove them. Dangerous work may require supervision; materials and facilities depend on staff approval. Access is not tool proficiency."],
 "tdcs_recovered-cultist":["Wicked Awareness","Gain advantage on ability checks made while actively seeking signs of a cult or dark following, including locating or deciphering signs and social signals."],
 "open5e_con-artist":["Cover Story","Maintain a secondary persona with documents, mannerisms, acquaintances, clothing and disguise accessories. Duplicate or fake documents in-game only after seeing a similar document and having a handwriting sample; GM adjudicates."]
};
function legacySupplementFeature(ed,bg){
 if(!legacySupplementBackground(ed,bg))return null;
 return LEGACY_SUPPLEMENT_FEATURES[HB_BG[bg].id.slice(5)]||null;
}
function legacyBackgroundIs(c,id){return !!legacySupplementBackground(edOf(c),c.bg)&&HB_BG[c.bg].id==="book-"+id;}
function elementalHarmonyChoice(c){
 if(!legacyBackgroundIs(c,"tdcs_elemental-warden"))return "";
 const q=legacySupplementRules(c).find(r=>r.id==="elemental-tribe");
 return q?backgroundSelectionValues(c,q)[0]||"":"";
}
const ELEMENTAL_HARMONY_EFFECTS={Wind:"Brief puff of wind that can scatter papers or ruffle hair.",Fire:"Brief tiny flame can light or extinguish a candle, torch or small campfire.",Earth:"Create a coin-sized pebble in your hand; it turns to dust after 1 minute.",Water:"Create enough hot or cold water to fill a small glass."};
function legacyFateTouched(c){return edOf(c)==="2014"&&(c.fateTouchedAwarded===true||c.bg==="Fate-Touched"&&HB_BG[c.bg]?.book&&HB_BG[c.bg]?.id==="book-tdcs_fate-touched");}
function canAwardLegacyFate(c){return edOf(c)==="2014"&&!Store.readOnly&&(!window.Portal?.cloud||Portal.isDM())&&c.bg!=="Fate-Touched";}
function setLegacyFate(c,enable){if(!canAwardLegacyFate(c)||typeof enable!=="boolean")return false;if(enable)c.fateTouchedAwarded=true;else delete c.fateTouchedAwarded;return true;}
function legacySupplementRules(c){
  const ed=edOf(c),B=legacySupplementBackground(ed,c.bg);if(!B)return null;
  const H=HB_BG[c.bg],rules=[],add=(id,label,count,options,effect)=>rules.push({id,label,count,options:[...new Set(options)],effect,rules:"Select the source-defined "+label.toLowerCase()+". Campaign-specific alternatives require DM review.",key:JSON.stringify(["background",ed,H.src,H.id,id])});
  const groups={artisan:["Artisan’s tool proficiency",ARTISAN],instrument:["Musical instrument proficiency",INSTRUMENTS],gaming:["Gaming set proficiency",["Dice Set","Dragonchess Set","Playing Card Set","Three-Dragon Ante Set"]],artisanOrInstrument:["Artisan’s tool or musical instrument proficiency",[...ARTISAN,...INSTRUMENTS]],syndicate:["Syndicate tool proficiency",["Thieves' tools","Forgery Kit","Disguise Kit"]],anyTool:["Tool proficiency",LEGACY_GITH_TOOLS]};
  for(const [id,count] of B.choices||[]){const [label,options]=groups[id];add(id,label,count,options,"tool");}
  if(B.languages){const fixed=new Set([...fixedLegacyLanguages(c),...recordedOriginLanguages(c,"Legacy extra language"),...(B.fixedLang||[])]);add("language","Background language",B.languages,FEATURE_CHOICE_LANGUAGES.filter(n=>!fixed.has(n)),"language");}
  if(legacyBackgroundIs(c,"tdcs_elemental-warden"))add("elemental-tribe","Elemental tribe",1,["Wind","Fire","Earth","Water"],"detail");
  const kit=legacySupplementKit(ed,c.bg);
  if(kit&&legacyKitPending(c)){
    for(const [id,label,type] of kit.pick||[]){
      add("kit-"+id,label,1,legacyKitOptions(c,type),"detail");
      rules[rules.length-1].rules=type==="bottles"?"Roll one d4 at the table and select the actual result. Confirm bottle material with the DM.":"Choose the starting item; this grants equipment, not proficiency.";
    }
  }
  return rules;
}
const EBERron_BACKGROUND_TOOL_FIXES={
 "reference-efota-background-house-agent":["One type of artisan's tools","Artisan's Tools"],
 "reference-efota-background-house-cannith-heir":["One type of artisan's tools","Artisan's Tools"],
 "reference-efota-background-house-deneith-heir":["One gaming set","Gaming Set"],
 "reference-efota-background-house-tharashk-heir":["One gaming set","Gaming Set"],
 "reference-efota-background-house-thuranni-heir":["One musical instrument","Musical Instrument"]
};
function revisedEberronBackgroundRecord(ed,bg){
 const H=HB_BG[bg];
 return ed==="2024"&&H?.book&&!H.pend&&H.ed===ed&&H.src==="efota"&&(H.id==="reference-efota-house-lyrandar-heir"||/^reference-efota-background-(?:aberrant-heir|archaeologist|house-agent|house-(?:cannith|deneith|ghallanda|jorasco|kundarak|medani|orien|phiarlan|sivis|tharashk|thuranni|vadalis)-heir|inquisitive)$/.test(H.id))?H:null;
}
function revisedEberronBackgroundToolFix(ed,bg){const H=revisedEberronBackgroundRecord(ed,bg);return H&&EBERron_BACKGROUND_TOOL_FIXES[H.id]||null;}
function backgroundStructuredRecord(ed,bg){
  if(BG_DATA[ed]?.[bg])return {source:"phb-"+ed,id:bg};
  const eberron=revisedEberronBackgroundRecord(ed,bg);if(eberron)return {source:"efota",id:eberron.id};
  const H=HB_BG[bg];
  if(ed==="2024"&&H?.book&&!H.pend&&H.ed===ed&&H.src==="rthw"&&["reference-rthw-background-mist-wanderer","reference-rthw-background-spirit-medium","reference-rthw-background-haunted-one","reference-rthw-background-investigator"].includes(H.id))return {source:H.src,id:H.id};
  return null;
}
function backgroundDarkGiftOptions(c){
  if(edOf(c)!=="2024"||!["darkGift","optionalDarkGift"].includes(bgInfo("2024",c.bg)?.featChoice)||backgroundStructuredRecord("2024",c.bg)?.source!=="rthw")return [];
  return hbBook("feat").filter(x=>x.src==="rthw"&&x.rulesCategory==="DG"&&hbEdOk(x,"2024")&&featInfo("2024",x.name)?.[6]==="rthw").map(x=>x.name).sort();
}
function backgroundChosenFeat(c){
  const q=backgroundSelectionRules(c).find(x=>x.effect==="feat");
  return q?backgroundSelectionValues(c,q)[0]||"":"";
}
function coreBackgroundSelectionRules(c){
  const ed=edOf(c),record=backgroundStructuredRecord(ed,c.bg),B=record&&bgInfo(ed,c.bg);if(!B)return [];
  const rules=[],add=(id,label,count,options,effect,description)=>rules.push({id,label,count,options,effect,rules:description,key:JSON.stringify(["background",ed,record.source,record.id,id])});
  if(["darkGift","optionalDarkGift"].includes(B.featChoice)){
    const optional=B.featChoice==="optionalDarkGift";
    add("darkGift",optional?"Optional Dark Gift (replaces "+B.feat+")":"Dark Gift feat",1,backgroundDarkGiftOptions(c),"feat",optional?"Leave this blank to keep "+B.feat+". A Dark Gift replaces that feat and requires DM permission. Full mechanics are pending.":"Select one Dark Gift with DM permission. Full benefit and drawback automation is pending; review the source with the DM.");
    rules[rules.length-1].optional=optional;
  }
  for(const tool of String(B.tools||"").split(/,\s*/)){
    if(/^one type of artisan's tools$/i.test(tool))add("artisan","Artisan’s tool proficiency",1,ARTISAN,"tool","Choose one artisan’s tool.");
    if(/^one musical instrument$/i.test(tool))add("instrument","Musical instrument proficiency",1,INSTRUMENTS,"tool","Choose one instrument.");
    if(/^one gaming set$/i.test(tool))add("gaming","Gaming set proficiency",1,["Dice Set","Dragonchess Set","Playing Card Set","Three-Dragon Ante Set"],"tool","Choose one gaming set.");
  }
  if(c.backgroundEquipmentOrigin&&c.backgroundEquipmentOrigin===backgroundKitOrigin(ed,c.bg)&&!c.importedFrom&&!c.bgGold50&&!c.backgroundEquipmentClaimed){
    if((B.gear||[]).some(n=>featTrainingName(n)==="gaming set")&&!rules.some(q=>q.id==="gaming"))add("kit-gaming","Starting gaming set",1,["Dice Set","Dragonchess Set","Playing Card Set","Three-Dragon Ante Set"],"detail","Choose a gaming set as equipment; this does not grant proficiency.");
  }
  const lang=/^(one|two) languages? of your choice$/i.exec(B.lang||"");
  if(ed==="2014"&&lang){
    const fixed=new Set([...fixedLegacyLanguages(c),...recordedOriginLanguages(c,"Legacy extra language")]);
    add("language","Background language"+(lang[1].toLowerCase()==="two"?"s":""),lang[1].toLowerCase()==="two"?2:1,FEATURE_CHOICE_LANGUAGES.filter(n=>!fixed.has(n)),"language","Choose languages not already granted by species. Exotic languages require DM permission.");
  }
  return rules;
}
function coreBackgroundFixedTools(B){
  return String(B?.tools||"").split(/,\s*/).filter(n=>n&&!/^one (?:type of artisan's tools|musical instrument|gaming set)$/i.test(n)).join(", ");
}
/* An older book background used under the 2024 rules has no Origin feat of its own: the player picks one
   (C4 QA, owner 2026-12-09), from the Origin feats the campaign's books allow. */
function legacyOriginFeatBackground(ed,name){
  const H=HB_BG[name];
  if(ed!=="2024"||!H?.book||H.pend||BG_DATA["2024"][name]||backgroundStructuredRecord(ed,name))return null;
  const B=bgInfo(ed,name);
  return B&&B.hb&&!B.feat&&!B.featChoice?H:null;
}
function legacyOriginFeatOptions(){
  const rules=typeof currentSourceRules==="function"?currentSourceRules():null;
  return featList("2024").filter(F=>F[4]==="o"&&!F[5]&&sourceAllowed(rules,F[6],F[5])).map(F=>F[0]);
}
function legacyOriginFeatRules(c){
  const H=legacyOriginFeatBackground(edOf(c),c.bg);if(!H)return [];
  return [{id:"origin-feat",label:"Origin feat",count:1,options:legacyOriginFeatOptions(),effect:"feat",
    rules:"This background comes from an older book, so under the 2024 rules you choose its Origin feat.",
    key:JSON.stringify(["background","2024",H.src,H.id||c.bg,"origin-feat"])}];
}
function backgroundSelectionRules(c) {
  const ed=edOf(c), bg=HB_BG[c.bg];
  const origin=legacyOriginFeatRules(c);if(origin.length)return origin;
  if(backgroundStructuredRecord(ed,c.bg))return coreBackgroundSelectionRules(c);
  const legacy=legacySupplementRules(c);if(legacy)return legacy;
  if(!bg?.book||!bg.recoveryId||bg.pend||bg.ed!==ed||ed!=="2014") return [];
  const own=(bg.choices||[]).filter(q=>q.selection).map(q=>({...q,...q.selection,coverChoice:q.id===bg.coverGuildChoice,key:JSON.stringify(["background",ed,bg.src,bg.recoveryId,q.id])}));
  const selected=own.find(q=>q.coverChoice), cover=selected&&backgroundCoverGuild(c,bg,backgroundSelectionValues(c,selected)[0]);
  if(!cover)return own;
  // The secondary guild supplies equipment only, not its tool/language proficiencies or spell list.
  const inherited=(cover.choices||[]).filter(q=>q.selection?.equipment).map(q=>({...q,...q.selection,effect:"detail",label:cover.name+" equipment: "+q.label,inherited:true,key:JSON.stringify(["background",ed,bg.src,bg.recoveryId,"cover",cover.recoveryId,q.id])}));
  return [...own,...inherited];
}
function backgroundCoverGuild(c,bg,name) {
  const declared=(bg.coverGuilds||[]).find(g=>g.name===name),cover=declared&&HB_BG[declared.name];
  return cover?.book&&!cover.pend&&cover.recoveryId&&cover.ed===edOf(c)&&cover.src===declared.src&&cover!==bg&&!cover.coverGuilds?cover:null;
}
function backgroundSelectionValue(q,v) {
  if(typeof v!=="string")return "";
  const x=v.trim().replace(/\s+/g," ");
  const option=q.options.find(o=>o.toLowerCase()===x.toLowerCase());
  if(option)return option;
  // Open language choices are campaign-specific; preserve names but not markup or arbitrary long data.
  return q.open===true&&q.effect==="language"&&x.length<=80&&/^[\p{L}][\p{L}\p{M}0-9 .’'()\-]*$/u.test(x)?x:"";
}
function backgroundSelectionValues(c,q) {
  const raw=c.choices?.[q.key], values=[],seen=new Set();
  if(Array.isArray(raw))for(const v of raw){const x=backgroundSelectionValue(q,v),k=x.toLowerCase();if(x&&!seen.has(k)){seen.add(k);values.push(x);}}
  return values.slice(0,q.count);
}
function backgroundChoiceLocked(c,q){
  if(!c.backgroundEquipmentClaimed)return false;
  const legacy=legacySupplementKit(edOf(c),c.bg);
  return !!(q.equipment||q.coverChoice||q.id?.startsWith("kit-")||(q.effect==="tool"&&(legacy?(legacy.linked||[]).includes(q.id):backgroundKitOrigin(edOf(c),c.bg))));
}
function backgroundSelectionChange(c,key,value,remove=false) {
  const q=backgroundSelectionRules(c).find(x=>x.key===key);
  if(!q)return false;
  if(backgroundChoiceLocked(c,q))return false;
  value=backgroundSelectionValue(q,value);if(!value)return false;
  const have=backgroundSelectionValues(c,q), same=x=>x.toLowerCase()===value.toLowerCase();
  if(!remove&&(have.some(same)||have.length>=q.count))return false;
  if(!remove&&q.effect==="feat"&&(c.feats||[]).some(f=>!f.bgFeat&&f.f?.startsWith("Feat: ")&&f.f.slice(6).replace(/ \(\+.*\)$/,"")===value))return false;
  if(remove&&!have.some(same))return false;
  c.choices={...(c.choices||{}),[key]:remove?have.filter(x=>!same(x)):[...have,value]};
  if(q.effect==="feat"){const hp=c.hpCur;pcLevelTo(c,c.level);if(hp!==undefined&&hp!=="")c.hpCur=Math.min(+hp,c.hp);}
  return true;
}
function backgroundSelectionEffects(c) {
  const result={language:[],tool:[],detail:[],feat:[]};
  for(const q of backgroundSelectionRules(c))result[q.effect].push(...backgroundSelectionValues(c,q));
  return result;
}
// A newly forged character gets a single source-bound starting-equipment entitlement.
// Never grant retroactively to imported or preexisting characters; never regrant on level changes.
function backgroundKitOrigin(ed,bg){
  if(legacySupplementKit(ed,bg))return JSON.stringify([ed,HB_BG[bg].src,HB_BG[bg].id,"legacy-selected-kit"]);
  const record=backgroundStructuredRecord(ed,bg),B=record&&bgInfo(ed,bg);
  if(!B)return "";
  const patterns=["artisan's tools","musical instrument","gaming set"];
  return (B.gear||[]).some(n=>patterns.includes(featTrainingName(n)))?JSON.stringify([ed,record.source,record.id,"selected-kit"]):"";
}
function backgroundEquipmentPlan(c) {
  const bg=HB_BG[c.bg],ed=edOf(c);
  const selectedOrigin=backgroundKitOrigin(ed,c.bg);
  if(selectedOrigin&&c.backgroundEquipmentOrigin===selectedOrigin&&!c.importedFrom&&!c.backgroundEquipmentClaimed&&!c.bgGold50){
    const legacy=legacySupplementKit(ed,c.bg),rules=backgroundSelectionRules(c);
    if(legacy){
      const gear=legacy.gear.slice();
      for(const id of legacy.linked||[]){
        const q=rules.find(r=>r.id===id&&r.effect==="tool"),v=q&&backgroundSelectionValues(c,q)[0];if(!v)return {ready:false};
        gear.push(v);
      }
      for(const [id,label,type] of legacy.pick||[]){
        const q=rules.find(r=>r.id==="kit-"+id),v=q&&backgroundSelectionValues(c,q)[0];if(!v)return {ready:false};
        gear.push(type==="bottles"?v+" perfume bottles":v);
      }
      return {ready:true,gear,coins:{cp:0,sp:0,ep:0,gp:legacy.gp,pp:0},origin:selectedOrigin};
    }
    const B=bgInfo(ed,c.bg),gear=[];
    for(const n of B.gear||[]){
      const id=({"artisan's tools":"artisan","musical instrument":"instrument","gaming set":"gaming"})[featTrainingName(n)];
      if(!id){gear.push(n);continue;}
      const q=rules.find(r=>r.id===id&&r.effect==="tool")||rules.find(r=>r.id==="kit-"+id);
      const v=q&&backgroundSelectionValues(c,q)[0];if(!v)return {ready:false};
      gear.push(v);
    }
    return {ready:true,gear,coins:{cp:0,sp:0,ep:0,gp:+B.gp||0,pp:0},origin:selectedOrigin};
  }
  if(!bg?.book||bg.pend||bg.ed!==ed||!bg.recoveryId||!bg.deferStartingEquipment)return null;
  const origin=JSON.stringify([ed,bg.src,bg.recoveryId]);
  if(c.backgroundEquipmentOrigin!==origin||c.importedFrom||c.backgroundEquipmentClaimed)return null;
  const gear=bg.gearItems.slice(),coins={cp:0,sp:0,ep:0,gp:0,pp:0};
  const addCoins=b=>{for(const k of Object.keys(coins))coins[k]+=b.startingCoins?.[k]??(k==="gp"?(+b.gp||0):0);};
  addCoins(bg);
  const all=backgroundSelectionRules(c);
  if(bg.coverGuilds){
    const selected=all.find(q=>q.coverChoice),cover=selected&&backgroundCoverGuild(c,bg,backgroundSelectionValues(c,selected)[0]);
    if(!cover)return {ready:false};
    gear.push(...cover.gearItems);addCoins(cover);
  }
  for(const q of all.filter(q=>q.equipment)){const have=backgroundSelectionValues(c,q);if(have.length!==q.count)return {ready:false};for(const v of have)gear.push(q.equipment[v]);}
  return {ready:true,gear,coins,origin};
}
function backgroundEquipmentClaim(c) {
  const plan=backgroundEquipmentPlan(c);
  if(!plan?.ready||!c.kitMoved||!Array.isArray(c.inv))return false;
  const ed=edOf(c), additions=plan.gear.flatMap(line=>eqParseKit(line,ed)).map(({n,qty,g})=>({id:uid("i"),ref:g?g.id:undefined,n,qty,w:g?(g.w||0)/(g.packQty||1):0,...(g?.packQty?{ammunitionUnits:true}:{}),att:false,attuned:false,value:g?g.c+(g.packQty?" per "+g.packQty:""):undefined,note:g?"Background starting equipment":"Background starting equipment; source-specific item, confirm weight and value with the DM",eq:false}));
  // Prepare the complete batch before changing the character. No generic placeholder items.
  c.inv.push(...additions);
  c.coins={...(c.coins||{}),...Object.fromEntries(Object.entries(plan.coins).map(([k,v])=>[k,(+c.coins?.[k]||0)+v]))};
  c.backgroundEquipmentClaimed=plan.origin;
  return true;
}
function backgroundEquipmentHTML(c) {
  const plan=backgroundEquipmentPlan(c);
  if(!plan)return "";
  const note=legacySupplementKit(edOf(c),c.bg)?.manual;
  return (plan.ready?'<button type="button" class="btn sm" data-bgkit>Claim background starting equipment (once)</button>':'<p class="hint">Finish the equipment choices before claiming the background starting kit.</p>')+(note?'<p class="hint">'+esc(note)+'</p>':'');
}

function backgroundSelectionsHTML(c) {
  const rules=backgroundSelectionRules(c),claim=backgroundEquipmentHTML(c),award=canAwardLegacyFate(c)?'<p class="hint">DM award only: Fate-Touched adds Fortune’s Grace to the existing background.</p><button type="button" class="btn sm" data-fate-award="'+(legacyFateTouched(c)?'remove':'add')+'">'+(legacyFateTouched(c)?'Remove Fate-Touched award':'Award Fate-Touched')+'</button>':"";
  if(!rules.length&&!claim&&!award)return "";
  return '<div class="sec"><div class="sec-h"><h3>Background choices</h3></div>'+rules.map(q=>{
    const have=backgroundSelectionValues(c,q), key=esc(q.key),locked=backgroundChoiceLocked(c,q);
    return '<div class="choice"><span class="lbl">'+esc(q.label)+' ('+have.length+'/'+q.count+')</span><p class="hint">'+esc(q.rules)+'</p>'+
      have.map(v=>'<span class="tag gold">'+esc(v)+(locked?'':'<button type="button" class="icon-btn" data-bgchoice-remove="'+key+'" data-bgchoice-value="'+esc(v)+'" aria-label="Remove '+esc(v)+'">✕</button>')+'</span>').join("")+
      (!locked&&have.length<q.count?(q.open?'<input type="text" maxlength="80" data-bgchoice="'+key+'" aria-label="'+esc(q.label)+'" placeholder="Enter a campaign-approved language">':'<select data-bgchoice="'+key+'" aria-label="'+esc(q.label)+'"><option value="">Choose…</option>'+q.options.filter(v=>!have.includes(v)).map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join("")+'</select>'):'')+'</div>';
  }).join("")+claim+award+'</div>';
}

function characterReadiness(c) {
  const checks = [];
  const lineage=tomeRequiredLineage(c);if(lineage&&!lineage.valid)checks.push(["Species · Select a valid "+lineage.label+" (review character creation or import)",""]);
  const addChoice = (feat, key) => {
    const rule = featRepeatChoiceRule(c,key)||CHOICES[key];
    if(!rule){checks.push([feat+" · Missing choice definition: "+key,""]);return;}
    const options=rule.opts(c)||[];
    if (!rule.optional&&options.length && new Set(choiceOf(c, key).filter(id => options.some(([value]) => id === value))).size < rule.n(c)) {
      checks.push([feat + " · " + rule.label, `[data-choice="${CSS.escape(key)}"]`]);
    }
  };
  if(revisedRavenloftSpecies(c,"reborn"))addChoice("Reborn","Strange Endurance");
  if(azerothSpecies(c,"draenei")){if(!eredarLineage(c))addChoice("Draenei","Eredar Lineage");else addChoice("Draenei","Species Spellcasting");}
  if(azerothSpecies(c,"haranir"))addChoice("Haranir","Species Spellcasting");
  if(azerothSpecies(c,"mechagnome"))addChoice("Mechagnome","Mechagnome Specialized Design");
  if(azerothSpecies(c,"tauren")){addChoice("Tauren","Tauren Lineage");addChoice("Tauren","Tauren Lineage Ability");}
  if(azerothSpecies(c,"troll"))addChoice("Troll","Troll Lineage");
  for(const q of backgroundSelectionRules(c)) if(!q.optional&&backgroundSelectionValues(c,q).length<q.count)
    checks.push(["Background · "+q.label,'[data-bgchoice="'+CSS.escape(q.key)+'"]']);
  if(humanSpeciesFeatEligible(edOf(c),c.race,c.sub)&&!humanSpeciesFeat(c))checks.push(["Human · Choose starting feat","[data-human-feat]"]);
  if (needsSubclass(c)) checks.push(["Choose a subclass", "[data-subpick]"]);
  for (let index = 0; index < fightSlots(c); index++) {
    if (!fightStyleOptions(c, index).includes(c.fightStyles?.[index])) checks.push(["Choose fighting style " + (index + 1), `[data-fstyle="${index}"]`]);
  }
  for(const [name,keys] of [["Magic Initiate",[HUMAN_MI_LIST,HUMAN_MI_ABILITY,HUMAN_MI_CAN,HUMAN_MI_ONE]],["Skilled",[HUMAN_SKILLED]]]){
    if(scopedHumanFeat(c,name))for(const key of keys)addChoice("Human · "+name,key);
  }
  for(const g of repeatFeatEntries(c))for(const part of repeatFeatParts(g))addChoice(g.name+" · "+g.label,repeatFeatKey(g,part));
  for (const feat of activeCharacterFeats(c)) {
    if (feat === "Magic Initiate") {
      if(!normalMagicInitiate(c))continue;
      const { list, can, one } = miState(c);
      if (!list) checks.push(["Magic Initiate · Choose a spell list", '[data-mi="list"]']);
      else {
        if (edOf(c) === "2024") addChoice(feat, "Feat casting ability: Magic Initiate");
        if (can.length < 2) checks.push(["Magic Initiate · Choose cantrips", '[data-mi="c"]']);
        if (!one.length) checks.push(["Magic Initiate · Choose a 1st-level spell", '[data-mi="s"]']);
      }
    } else if(feat==="Elemental Adept"||feat==="Weapon Master"||feat==="Boon of Energy Resistance"||feat==="Boon of Skill")addChoice(feat,"Feat: "+feat);
    else if(edOf(c)==="2024"&&["Crafter","Musician","Keen Mind","Observant","Skill Expert"].includes(feat)){
      addChoice(feat,"Feat: "+feat);if(feat==="Skill Expert")addChoice(feat,"Skill Expert expertise");
    }
    else for (const key of featSpellChoiceKeys(c, feat)) addChoice(feat, key);
  }
  /* Wizard picks that otherwise sit unnoticed in Features (QA, Wizard batch 1) */
  if (clsLv(c, "Wizard") >= 2 && edOf(c) === "2024" && CHOICES.Scholar) addChoice("Scholar", "Scholar");
  for (const { choice, feature } of WIZARD_SPELL_CHOICES) if (CHOICES[choice].n(c) > 0) addChoice(feature, choice);
  return checks;
}
function readinessFollowUp(c) {
  const checks = characterReadiness(c);
  return checks.length ? `<details class="readiness-follow-up"><summary>Choices to finish on the character sheet</summary><ul class="plain">${checks.map(([label]) => `<li>${esc(label)}</li>`).join("")}</ul></details>` : "";
}
function readinessHTML(c) {
  const checks = characterReadiness(c);
  const imported = Array.isArray(c.importReview) ? c.importReview.filter(value => typeof value === "string") : [];
  if (!checks.length && !imported.length) return "";
  return `<section class="sec" data-table-readiness><div class="sec-h"><h3>Character readiness</h3></div>
    ${checks.length ? `<ul class="plain">${checks.map(([label, selector]) => `<li><button class="btn sm" type="button" data-readiness="${esc(selector)}">${esc(label)}</button></li>`).join("")}</ul>` : ""}
    ${imported.length ? `<details><summary>Review import differences</summary><ul>${imported.map(value => `<li>${esc(value)}</li>`).join("")}</ul><button class="btn sm" type="button" data-readiness-reviewed>Mark import reviewed</button></details>` : ""}</section>`;
}
function miHTML(c) {
  const M = miState(c), lists = miLists(c);
  const pick = (kind, l, n, have) => `${have.map(x => `<span class="tag gold">${esc(x)}<button type="button" class="icon-btn" data-mirm="${kind}:${esc(x)}" aria-label="Remove ${esc(x)}">✕</button></span>`).join("")}${have.length < n ? `<select data-mi="${kind}" aria-label="${l ? "1st-level spell" : "Cantrip"}"><option value="">${l ? "Choose a 1st-level spell…" : "Choose a cantrip…"}</option>${miSpellOptions(c, M.list, l).map(s => s.n).filter(x => !have.includes(x)).sort().map(x => `<option>${esc(x)}</option>`).join("")}</select>` : ""}`;
  return `<div class="choice"><span class="lbl" style="margin:0">Spell list</span>${lists.length > 1 ? `<select data-mi="list" aria-label="Spell list"><option value="">Choose…</option>${lists.map(l => `<option ${M.list === l ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : `<span class="tag">${esc(M.list)}</span>`}
    ${M.list ? `${edOf(c) === "2024" ? choiceHTML(c, "Feat casting ability: Magic Initiate") : ""}
    <span class="lbl" style="margin:0">Cantrips ${M.can.length}/2</span>${pick("c", 0, 2, M.can)}<span class="lbl" style="margin:0">1st level ${M.one.length}/1</span>${pick("s", 1, 1, M.one)}
    <p class="hint">Cast the 1st-level spell once per long rest without spending a slot.</p>` : ""}</div>`;
}
function actRun(c, name, choice) {
  if(Object.hasOwn(SPECIES_FORMS,name))syncSpeciesForm(c);
  const a = pcAbilities(c).find(x => x.name === name), S = a && actSpec(a); if (!S) return "";
  c.active = c.active || {}; c.used = c.used || {};
  if (S.kind === "toggle" && c.active[name]) { delete c.active[name]; if (name === "Wild Shape") delete c.formHp; if (name === "Aspect of the Wyrm") delete c.dragonFuryPending; if(name==="Symbiotic Entity")endSymbioticEntity(c); if(name==="Starry Form")endStarryForm(c); if(Object.hasOwn(SPECIES_FORMS,name))syncSpeciesForm(c);
    if (name === "Rage") { /* what only works while raging ends with the Rage; a 2014 Frenzy costs a level of exhaustion */
      const ended = Object.keys(c.active).filter(k => actSpec({ name: k })?.needs === "Rage"); ended.forEach(k => delete c.active[k]);
      if (ended.includes("Frenzy") && edOf(c) === "2014" && !speciesConditionProtection(c, "exhaustion", "other")) { c.exh = clamp(exhOf(c) + 1, 0, 6); return "Rage ended. Frenzy: you gain one level of exhaustion (now " + c.exh + ")."; }
    }
    return `${name} ended.`; }
  if (S.kind === "toggle" && S.needs === "Rage" && !c.active["Rage"]) return `${name} only works while you are raging. Start Rage first.`;
  if (S.block) { const blocked = S.block(c); if (blocked) return blocked; }
  if (S.dialog) { S.dialog(c, a); return null; }
  const options=actChoices(c,S);
  if(name==="Wild Shape"&&choice){choice=beastFormRef(choice);if(!choice)return "That beast printing is unavailable.";}
  if(S.choices&&!options.length)return "No eligible options available.";
  if(choice&&!options.some(x=>x[0]===choice))return "That option is unavailable.";
  const ch=options.length?(choice||options[0][0]):null;
  const r = a.res ? pcResources(c).find(x => x.key === a.res) : null;
  let spent = 0;
  if (r && !S.noCost) {
    const cost = typeof S.cost === "function" ? S.cost(c, ch) : S.cost != null ? S.cost : 1;
    if (r.max !== Infinity) { if (resLeft(c, r) < cost) return `Not enough ${r.name.toLowerCase()} left (needs ${cost}).`; c.used[r.key] = (+c.used[r.key] || 0) + cost; }
    spent = cost;
  }
  if(a.res==="wild"&&name!=="Symbiotic Entity")endSymbioticEntity(c);
  if (S.kind === "toggle") { c.active[name] = ch || true; return S.start ? S.start(c, ch) : `${name} active${ch ? `: ${(actChoices(c, S).find(x => x[0] === ch) || [, ""])[1]}` : ""}.`; }
  return S.use ? S.use(c, ch, spent) || "" : `${name} used.`;
}
function rcAbilitiesHTML(c) {
  const R = Object.fromEntries(pcResources(c).map(r => [r.key, r])), OA = orderList(c, "abilities", pcAbilities(c), a => a.name), shown = new Set();
  const rows = OA.map(([a, key], at) => {
    const r = a.res && !shown.has(a.res) ? R[a.res] : null; if (r) shown.add(a.res);
    const ref = a.res && !r && R[a.res] ? ` <span class="muted" style="font-size:13px">uses ${esc(R[a.res].name.toLowerCase())}</span>` : "";
    return `<div class="abl${(c.active || {})[a.name] && actSpec(a) && actSpec(a).kind === "toggle" ? " on" : ""}" data-orow="abilities" data-okey="${esc(key)}"><div class="abl-h">${orderBtns("abilities", key, at, OA.length)}<b>${esc(a.name)}</b><span class="tag">${esc(a.when)}</span>${a.src ? `<span class="muted" style="font-size:13px">${esc(a.src)}</span>` : ""}${ref}<span class="sp"></span>${r ? `<span class="muted" style="font-size:13px">${esc(r.name)}</span>${resCtr(c, r)}` : ""}${actControls(c, a, R)}</div><div class="ft-desc">${esc(a.text)}</div></div>`;
  });
  return (window.Portal?.storedLoanActions?.(c)||"") + rcActiveHTML(c) + rcCompanionsHTML(c) + artilleristCannonSheetHTML(c) + fungalSheetHTML(c) + (rows.length ? rows.join("") : `<p class="muted">No active class abilities at this level yet.</p>`);
}
function rcSlotsHTML(c) {
  const R = pcResources(c).filter(r => r.key === "pact" || r.key.startsWith("slot"));
  if (!R.length) return c.spell && c.spell.note ? `<div>${esc(c.spell.note)}</div>` : `<div class="muted">No spell slots until level 2.</div>`;
  return `<div class="slots">${R.map(r => `<div class="slot"><span>${esc(r.name)}</span>${resCtr(c, r)}</div>`).join("")}</div>${c.spell.note ? `<p class="hint" style="margin:4px 0 0">${esc(c.spell.note)}.</p>` : ""}`;
}
function pcRest(c, kind) {
  c.used = c.used || {};
  delete c.aberrantSurgeReady;delete c.aberrantInspirationReady;
  endSamuraiDeathTurn(c);
  if(c.death?.dead)companionOnOwnerDeath(c);
  delete c.dragonPresencePending; delete c.dragonFuryPending;
  delete c.shamanTotem; // its one-minute duration cannot survive either rest
  if(c.active)delete c.active[ARMORER_GIANT_STATURE];
  delete c.runeKnightEffects;
  if(kind==="long"||c.rthwEerieToken?.viewing)delete c.rthwEerieToken;
  delete c.ravenQueenBlessing;
  if(kind==="long")delete c.runeKnightInscriptions;
  const back = [];
  if (kind === "short" || kind === "long") delete c.relentlessUses;
  delete c.wizardMemorizeReady;
  if(kind==="long")delete c.overchannelUses;
  if(kind==="short"&&wizardMemorizeEligible(c))c.wizardMemorizeReady=true;
  if(kind==="long"&&c.artilleristCannons){delete c.artilleristCannons;back.push("Eldritch Cannons expired");}
  if(kind==="long"&&c.alchemistVials){delete c.alchemistVials;back.push("Experimental Elixirs expired");}
  if(kind==="short"||kind==="long"){
    delete c.inspiringRestReady;
    if(edOf(c)==="2024"&&featTaken(c,"Inspiring Leader")&&!c.death?.dead){c.inspiringRestReady=true;back.push("Bolstering Performance available");}
    delete c.musicianRestReady;
    if(edOf(c)==="2024"&&featTaken(c,"Musician")&&!c.death?.dead){c.musicianRestReady=true;back.push("Encouraging Song available");}
    if(kind==="long"){
      delete c.weaponMasterRestReady;
      if(edOf(c)==="2024"&&featTaken(c,"Weapon Master")&&weaponMasterSelected(c)&&!c.death?.dead)c.weaponMasterRestReady=true;
      delete c.chefTreatRestReady;delete c.chefTreats;
      if(edOf(c)==="2024"&&featTaken(c,"Chef")&&!c.death?.dead){c.chefTreatRestReady=true;back.push("Bolstering Treats available");}
      if(c.crafterCrafted){delete c.crafterCrafted;back.push("Fast Crafting item expired");}
      delete c.crafterRestReady;
      if(edOf(c)==="2024"&&featTaken(c,"Crafter")&&!c.death?.dead){c.crafterRestReady=true;back.push("Fast Crafting available");}
    }
  }
  pcResources(c).forEach(r => {
    if(r.recharge==="never")return; // Stored item uses do not refill automatically.
    const u = Math.min(r.max, +c.used[r.key] || 0); if (!u) return;
    let nu = u;
    if (kind === "long") nu = r.key === "hd" ? (edOf(c) === "2024" ? 0 : Math.max(0, u - Math.max(1, Math.floor(totalLv(c) / 2)))) : 0;
    else if (r.recharge === "short") nu = 0;
    else if (r.recharge === "short1") nu = u - 1;
    if (nu !== u) { c.used[r.key] = nu; back.push(r.name); }
  });
  rechargeInactiveChannelUses(c,kind);
  if (kind === "long") { const z = +c.hpCur === 0; if(!darakhulHungerBlocked(c)){c.hpCur = c.hp; pcHealed(c, z); c.death = { s: 0, f: 0 };} c.hpTemp = ""; delete c.armorerFieldSuit; if (c.conc) { delete c.conc; delete c.concCheck; c.fxEnded = true; } if (exhOf(c)&&!darakhulHungerBlocked(c)) { c.exh = exhOf(c) - 1; back.push("Exhaustion level"); } if (c.fx && Object.values(c.fx).some(Boolean)) { c.fx = {}; c.fxEnded = true; } }
  if(kind==="short"&&exhOf(c)>0&&exhOf(c)<6&&!c.death?.dead&&!darakhulHungerBlocked(c)){
    if(edOf(c)==="2024"&&classFeatureLevel(c,"Ranger")>=10){c.exh=exhOf(c)-1;back.push("one Exhaustion level removed (Ranger)");}
    if(exhOf(c)>0&&tomeSpeciesTrait(c,"darakhul","Undead Resilience")&&c.tomeHunger?.fed){c.exh=exhOf(c)-1;back.push("one Exhaustion level removed (Undead Resilience)");}
  }
  delete c.luckyNext;delete c.alertSwapReady;delete c.savageAttackerUsed;delete c.shieldBashUsed;delete c.poisonerCoated;delete c.boonPeerlessUsed;delete c.boonFortitudeUsed;
  for(const key of ["crusherPushUsed","slasherSlowUsed","piercerUsed","chargerUsed","grapplerUsed"])delete c[key];
  delete c.apotheosisUsedThisTurn;
  if(c.artificerStored)delete c.artificerStored.usedThisTurn;
  delete c.arcaneJoltThisTurn;
  delete c.tomeChargeTurn;
  delete c.rthwPounceTurn;
  delete c.rthwBiteBonus;
  delete c.wowGravePending;
  delete c.wowFuryTurn;
  delete c.wowNoseReady;delete c.wowShiftInitiative;delete c.wowZandalariPending;
  if(c.conc?.spell==="Flame Blade"&&c.conc.coldFireBlade){delete c.conc;delete c.concCheck;}
  delete c.arcaneShotUsedThisTurn;
  delete c.soulCleaveThisTurn;
  delete c.psiPending; // an unresolved check or attack cannot carry across a rest
  delete c.spellBreakerPending;
  if(c.portent)c.portent.turnUsed=false;
  companionRestUpdate(c,kind);
  delete c.fungalZombies;
  if(c.conc?.spell==="Mantle of Majesty"){delete c.conc;delete c.concCheck;}
  if(kind==="long"){
    if(revisedEberronSpecies(c,"kalashtar")){delete c.efotaDreamSkill;c.efotaDreamReady=true;pcRecompute(c);}
    if(revisedEberronSpecies(c,"khoravar")&&+c.efotaLethargyRests>0){c.efotaLethargyRests=Math.max(0,Math.trunc(+c.efotaLethargyRests)-1);if(!c.efotaLethargyRests)back.push("Lethargy Resilience");}
    delete c.tomeDormant;
    delete c.tomeRestfulSporesUsed;
    if(isRevisedHighElf(c))c.highElfCantripSwap=true;
    if(revisedEberronSpecies(c,"khoravar")){c.efotaFeyGiftSwap=true;c.efotaVersatilitySwap=true;}
    if(isTomeElf(c,"Eladrin"))c.eladrinSeasonSwap=true;
    if(edOf(c)==="2024"&&c.race==="Human"&&(c.traits||[]).includes("Resourceful")){if(c.heroicInspiration)back.push("Heroic Inspiration already held; you may give the new one to an eligible ally.");else{c.heroicInspiration=true;back.push("Heroic Inspiration");}}
    delete c.arcaneWard;
    delete c.starsOmen;
    if(portentCount(c)){back.push(rollPortents(c,true));}else delete c.portent;
    if(c.createdSlots){delete c.createdSlots;back.push("Temporary spell slots expired");}
    if(artificerExpire(c))back.push("Tinker's Magic gear expired");
    if(clockworkDevices(c).length)back.push("Rock Gnome clockwork devices expired");
    if(c.wildCompanionActive){delete c.wildCompanionActive;back.push("Wild Companion ended");}
    if((+c.divineInterventionCooldown||0)>0){c.divineInterventionCooldown=Math.max(0,Math.trunc(+c.divineInterventionCooldown)-1);if(c.divineInterventionCooldown>0){c.used.divineIntervention=1;const i=back.indexOf("Divine Intervention");if(i>=0)back.splice(i,1);}else{delete c.divineInterventionCooldown;c.used.divineIntervention=0;}}
  }
  Object.keys(c.active || {}).forEach(n => { if (!ACT[n] || ACT[n].kind !== "persist") { delete c.active[n]; c.fxEnded = true; } });
  syncSpeciesForm(c);
  syncClockworkDevices(c,kind==="long");
  endStarryForm(c);
  delete c.formHp;
  pcACApply(c);
  return back;
}
function rcAttacksHTML(c) { const O = orderList(c, "attacks", c.attacks || [], a => a.name); return O.map(([a, key, i], at) => `<div class="enc atk-row" data-orow="attacks" data-okey="${esc(key)}" style="border-color:var(--gold)"><div>${atkLine(a)}</div><div class="atk-btns">${orderBtns("attacks", key, at, O.length)}${a.save ? "" : `<button type="button" class="btn sm" data-roll="atk:${i}" title="Roll to hit">🎲 ${sgn(a.hit)}${rollMark(c, "attack", a.ab, { tags: a.tags })}</button>`}<button type="button" class="btn sm" data-roll="dmg:${i}" title="Roll damage">🎲 ${esc(a.dmg)}</button>${a.save ? "" : `<button type="button" class="btn sm" data-roll="crit:${i}" title="Confirm this hit was critical; roll doubled critical damage">Crit dmg</button>`}${savageAttackerEligible(c,a)?`<button type="button" class="btn sm" data-roll="savage:${i}" title="Confirm weapon hit; roll weapon dice twice and keep the higher total">Savage</button>`:""}${revisedHeavyMasteryEligible(c,a)?`<button type="button" class="btn sm" data-roll="heavy:${i}" title="Confirm an Attack-action hit on your turn">GWM +${c.prof}</button>`:""}${piercerEligible(c,a)&&!c.piercerUsed?`<button type="button" class="btn sm" data-roll="piercer:${i}" title="Confirm hit; reroll the lowest base piercing die once">Piercer</button>`:""}${chargerDamageEligible(c,a)?`<button type="button" class="btn sm" data-roll="charge:${i}" title="Confirm charge movement and Attack-action hit">Charge +d8</button>`:""}</div></div>`).join(""); }
function rcEquippedHTML(c) {
  const ed = edOf(c), L = (c.inv || []).filter(i => i.eq && (+i.qty || 0) > 0);
  if (!L.length) return `<p class="muted">Nothing equipped. Tick <b>Equip</b> next to an item in the inventory.</p>`;
  return `<ul class="plain">${L.map(i => {
    const ref = inventoryCatalogItem(i, ed), w = eqWeaponOf(i, ed), a = (c.attacks || []).find(x => x.iid === i.id), ar = eqArmorOf(i, ed);
    const combat = customItemCombat(ref), active = inventoryEffectActive(i, ref);
    const bonus = ar ? eqArmorBonus(i, ed) : active && combat.armorBonus;
    const base = active && combat.baseAC ? itemArmorClassText(combat.baseAC) : ar?.st.find(([key]) => key === "Armor Class")?.[1];
    const ac = [base, bonus ? sgn(bonus) : ""].filter(Boolean).join(base ? " " : "");
    const what = a ? `${esc(sgn(a.hit))} to hit, ${esc(a.dmg)} ${esc(a.type)}` : ac ? `AC ${esc(ac)}` : w ? "" : ref && /Weapon/.test(ref.cat + (ref.type || "")) ? `<span class="hint">Choose a base weapon in Item details to get an attack.</span>` : esc(i.note || "");
    return `<li>${inventoryDetailsButton(i, i.n || "Item details")}${+i.qty > 1 ? ` <span class="muted">×${esc(i.qty)}</span>` : ""}${what ? ` <span class="muted">· ${what}</span>` : ""}</li>`;
  }).join("")}</ul>`;
}

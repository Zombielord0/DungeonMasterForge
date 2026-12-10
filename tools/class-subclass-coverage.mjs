/**
 * Snapshot tracked printings (not the live picker, which de-duplicates names).
 * Run: node tools/class-subclass-coverage.mjs [--json]
 */
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {recoverOpenSubclasses} from "./ref-open-subclasses.mjs";

const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const js=read("../src/app/07a-classes.js");
const rules=read("../src/app/07e-class-progression-rules.js");
// These three constants contain only catalog data; do not run the frontend module.
function literal(source,name){
  const marker=`const ${name} = `;
  const start=source.indexOf(marker);
  if(start<0)throw Error(`Missing ${name}`);
  const end=source.indexOf("\n};",start);
  if(end<0)throw Error(`Unterminated ${name}`);
  return runInNewContext(`(${source.slice(start+marker.length,end+2)})`,Object.create(null),{timeout:1000});
}
const subclasses=literal(js,"SUBCLASSES");
const feats=literal(js,"SUB_FEATS");
const coreRules=literal(rules,"CLASS_PROGRESSION_RULES");
const overviews=read("../src/app/07e-class-overviews.js");
const coreOverviews=literal(overviews,"CORE_CLASS_OVERVIEWS");
const bookOverviews=literal(overviews,"BOOK_CLASS_OVERVIEWS");
const srd2014={
  Barbarian:"Path of the Berserker", Bard:"College of Lore", Cleric:"Life Domain", Druid:"Circle of the Land",
  Fighter:"Champion", Monk:"Way of the Open Hand", Paladin:"Oath of Devotion", Ranger:"Hunter",
  Rogue:"Thief", Sorcerer:"Draconic Bloodline", Warlock:"The Fiend", Wizard:"School of Evocation",
};
const srd2024={...srd2014, Monk:"Warrior of the Open Hand", Sorcerer:"Draconic Sorcery", Warlock:"Fiend Patron", Wizard:"Evoker"};
// Update only after checking a printing's textual rules against the identified source.
const phbReviewed={
  "2024|Wizard|Abjurer":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Wizard|Diviner":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Wizard|Illusionist":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Warlock|Archfey Patron":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Warlock|Celestial Patron":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Warlock|Great Old One Patron":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Sorcerer|Aberrant Sorcery":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Sorcerer|Clockwork Sorcery":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Sorcerer|Wild Magic Sorcery":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Fighter|Battle Master":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Rogue|Arcane Trickster":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Rogue|Assassin":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Rogue|Soulknife":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Ranger|Fey Wanderer":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Ranger|Gloom Stalker":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Monk|Warrior of Mercy":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Monk|Warrior of Shadow":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Monk|Warrior of the Elements":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Fighter|Eldritch Knight":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Fighter|Psi Warrior":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Druid|Circle of the Moon":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Druid|Circle of the Sea":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Druid|Circle of the Stars":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Cleric|Light Domain":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Cleric|Trickery Domain":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Cleric|War Domain":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Bard|College of Dance":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Bard|College of Glamour":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Bard|College of Valor":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Barbarian|Path of the Wild Heart":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Barbarian|Path of the World Tree":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Barbarian|Path of the Zealot":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Paladin|Oath of Glory":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Paladin|Oath of the Ancients":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Paladin|Oath of Vengeance":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2024|Ranger|Beast Master":{pages:"2024 PHB, Roll20 licensed digital edition",previewTest:"explicit"},
  "2014|Sorcerer|Wild Magic":{pages:"103–104 + official PHB errata",previewTest:"explicit",externalTable:"Wild Magic Surge (2014 PHB, p. 104)"},
  "2014|Warlock|The Archfey":{pages:"108–109",previewTest:"explicit"},
  "2014|Warlock|The Great Old One":{pages:"109–110 + 2014 Sage Advice",previewTest:"explicit"},
  "2014|Wizard|School of Abjuration":{pages:"115–116 + 2014 Sage Advice",previewTest:"explicit"},
  "2014|Wizard|School of Conjuration":{pages:"116 + official PHB errata and 2014 Sage Advice",previewTest:"explicit"},
  "2014|Wizard|School of Divination":{pages:"116–117 + 2014 Sage Advice",previewTest:"explicit"},
  "2014|Wizard|School of Enchantment":{pages:"117",previewTest:"explicit"},
  "2014|Wizard|School of Illusion":{pages:"118 + 2014 Sage Advice",previewTest:"explicit"},
  "2014|Wizard|School of Necromancy":{pages:"118–119",previewTest:"explicit"},
  "2014|Wizard|School of Transmutation":{pages:"119 + 2014 Sage Advice",previewTest:"explicit"},
  "2014|Paladin|Oath of the Ancients":{pages:"86–87",previewTest:"explicit"},
  "2014|Paladin|Oath of Vengeance":{pages:"87–88",previewTest:"explicit"},
  "2014|Ranger|Beast Master":{pages:"93 + official PHB errata",previewTest:"explicit"},
  "2014|Cleric|Knowledge Domain":{pages:"59–60",previewTest:"explicit"},
  "2014|Cleric|Light Domain":{pages:"60–61 + official PHB errata",previewTest:"explicit"},
  "2014|Cleric|Nature Domain":{pages:"61–62 + official PHB errata",previewTest:"explicit"},
  "2014|Cleric|Tempest Domain":{pages:"62",previewTest:"explicit"},
  "2014|Cleric|Trickery Domain":{pages:"62–63",previewTest:"explicit"},
  "2014|Cleric|War Domain":{pages:"63 + official PHB errata",previewTest:"explicit"},
  "2014|Barbarian|Path of the Totem Warrior":{pages:"50",previewTest:"explicit"},
  "2014|Bard|College of Valor":{pages:"55",previewTest:"explicit"},
  "2014|Druid|Circle of the Moon":{pages:"69",previewTest:"explicit"},
  "2014|Fighter|Battle Master":{pages:"73–74 + official PHB errata",previewTest:"explicit"},
  "2014|Fighter|Eldritch Knight":{pages:"74–75 + official PHB errata",previewTest:"explicit"},
  "2014|Monk|Way of Shadow":{pages:"80",previewTest:"explicit"},
  "2014|Monk|Way of the Four Elements":{pages:"80–81 + official PHB errata",previewTest:"explicit"},
  "2014|Rogue|Assassin":{pages:"97",previewTest:"explicit"},
  "2014|Rogue|Arcane Trickster":{pages:"97–98 + official PHB errata",previewTest:"explicit"},
};
// Use exact printing keys here only while a source is unavailable.
const needsSource=new Set();
const hasText=(v)=>typeof v==="string" && !!v.trim();
const pointer=(v)=>hasText(v) && /^(?:see|refer to|rules (?:are|can be) found)\b.{0,150}(?:\bp\.?\s*\d|page|sourcebook)/i.test(v.trim());
function textState(overview,desc){
  return {
    overview:!hasText(overview)?"missing":pointer(overview)?"pointer":"present",
    featureRows:desc.length,
    featuresWithText:desc.filter(v=>hasText(v)&&!pointer(v)).length,
    pointerRows:desc.filter(pointer).length,
  };
}
const builtin=[];
for(const [ed,groups] of Object.entries(subclasses)){
  const pair=ed==="2014"?srd2014:srd2024;
  for(const [cls,options] of Object.entries(groups)){
    if(!pair[cls] || !options.some(([name])=>name===pair[cls]))throw Error(`Missing paired SRD printing: ${ed} ${cls}`);
    const srd=ed==="2014"?"SRD 5.1":"SRD 5.2.1";
    builtin.push({id:[ed,"class",cls].join("|"),ed,kind:"class",name:cls,source:srd,
      text:textState(coreOverviews[cls],Object.values(coreRules[ed]?.[cls]||{})),
      rulesReview:"first_text_pass",previewTest:"explicit",runtimeVerification:"not_assessed"});
    for(const [name,overview] of options){
      const id=[ed,cls,name].join("|");
      const paired=pair[cls]===name;
      const phb=phbReviewed[id];
      builtin.push({id,ed,kind:"subclass",cls,name,source:paired?srd:`Player's Handbook (${ed})`,
        text:textState(overview,(feats[`${ed}|${name}`]||[]).map(row=>row[2])),
        rulesReview:paired||phb?"first_text_pass":needsSource.has(id)?"needs_exact_source":"not_reviewed_in_this_pass",
        ...(phb?{pages:phb.pages}:{}),
        ...(phb?.externalTable?{externalTable:phb.externalTable}:{}),
        previewTest:paired||phb?"explicit":"not_tracked",
        runtimeVerification:"not_assessed"});
    }
  }
}
for(const id of [...Object.keys(phbReviewed),...needsSource]){
  if(!builtin.some(row=>row.id===id))throw Error(`Stale printing key: ${id}`);
}
const supplementalReviewed={
  "book-tdcs_blood-domain":{source:"tdcs",ed:"both",pages:"2017 Green Ronin original, pp. 101–102",previewTest:"explicit"},
  "book-tdcs_path-of-the-juggernaut":{source:"tdcs",ed:"both",pages:"2017 Green Ronin original, pp. 102–103",previewTest:"explicit"},
  "book-tdcs_runechild":{source:"tdcs",ed:"both",pages:"2017 Green Ronin original, pp. 103–104",previewTest:"explicit"},
  "book-tdcs_way-of-the-cerulean-spirit":{source:"tdcs",ed:"both",pages:"2017 Green Ronin original, p. 104: Way of the Cobalt Soul (existing Forge alias preserved)",previewTest:"explicit"},
  "book-toh_cantrip-adept":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_courser-mage":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_familiar-master":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_gravebinding":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_school-of-liminality":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_spellsmith":{source:"toh",ed:"both",pages:"Tome of Heroes 147–154",previewTest:"explicit"},
  "book-toh_ancient-dragons":{source:"toh",ed:"both",pages:"Tome of Heroes 136–139",previewTest:"explicit"},
  "book-toh_animal-lords":{source:"toh",ed:"both",pages:"Tome of Heroes 139–141 + p. 139 errata",previewTest:"explicit"},
  "book-toh_hunter-in-darkness":{source:"toh",ed:"both",pages:"Tome of Heroes 141–142 + p. 142 errata",previewTest:"explicit"},
  "book-toh_old-wood":{source:"toh",ed:"both",pages:"Tome of Heroes 142–144",previewTest:"explicit"},
  "book-toh_primordial":{source:"toh",ed:"both",pages:"Tome of Heroes 144–146",previewTest:"explicit"},
  "book-toh_wyrdweaver":{source:"toh",ed:"both",pages:"Tome of Heroes 146–147 + p. 146 errata",previewTest:"explicit"},
  "book-toh_spore-sorcery":{source:"toh",ed:"both",pages:"Tome of Heroes 132–133",previewTest:"explicit"},
  "book-toh_wastelander":{source:"toh",ed:"both",pages:"Tome of Heroes 133–134",previewTest:"explicit"},
  "book-toh_cold-blooded":{source:"toh",ed:"both",pages:"Tome of Heroes 128",previewTest:"explicit"},
  "book-toh_hungering":{source:"toh",ed:"both",pages:"Tome of Heroes 128–129",previewTest:"explicit"},
  "book-toh_resonant-body":{source:"toh",ed:"both",pages:"Tome of Heroes 129–130",previewTest:"explicit"},
  "book-toh_rifthopper":{source:"toh",ed:"both",pages:"Tome of Heroes 130–131",previewTest:"explicit"},
  "book-toh_underfoot":{source:"toh",ed:"both",pages:"Tome of Heroes 123–125 + p. 124 errata",previewTest:"explicit"},
  "book-toh_smuggler":{source:"toh",ed:"both",pages:"Tome of Heroes 120–121",previewTest:"explicit"},
  "book-toh_soulspy":{source:"toh",ed:"both",pages:"Tome of Heroes 121–123",previewTest:"explicit"},
  "book-toh_cat-burglar":{source:"toh",ed:"both",pages:"Tome of Heroes 116–117",previewTest:"explicit"},
  "book-toh_dawn-blade":{source:"toh",ed:"both",pages:"Tome of Heroes 117–118",previewTest:"explicit"},
  "book-toh_beast-trainer":{source:"toh",ed:"both",pages:"Tome of Heroes 107–109",previewTest:"explicit"},
  "book-toh_grove-warden":{source:"toh",ed:"both",pages:"Tome of Heroes 109",previewTest:"explicit"},
  "book-toh_haunted-warden":{source:"toh",ed:"both",pages:"Tome of Heroes 111–113",previewTest:"explicit"},
  "book-toh_snake-speaker":{source:"toh",ed:"both",pages:"Tome of Heroes 113–114",previewTest:"explicit"},
  "book-toh_spear-of-the-weald":{source:"toh",ed:"both",pages:"Tome of Heroes 114–115",previewTest:"explicit"},
  "book-toh_wasteland-strider":{source:"toh",ed:"both",pages:"Tome of Heroes 115–116 + p. 116 errata",previewTest:"explicit"},
  "book-toh_oath-of-justice":{source:"toh",ed:"both",pages:"Tome of Heroes 98–99",previewTest:"explicit"},
  "book-toh_oath-of-safeguarding":{source:"toh",ed:"both",pages:"Tome of Heroes 99–101",previewTest:"explicit"},
  "book-toh_oath-of-the-elements":{source:"toh",ed:"both",pages:"Tome of Heroes 101–103",previewTest:"explicit"},
  "book-toh_oath-of-the-guardian":{source:"toh",ed:"both",pages:"Tome of Heroes 103–104",previewTest:"explicit"},
  "book-toh_oath-of-the-plaguetouched":{source:"toh",ed:"both",pages:"Tome of Heroes 106–107",previewTest:"explicit"},
  "book-toh_oath-of-the-hearth":{source:"toh",ed:"both",pages:"Tome of Heroes 104–106 + p. 106 errata",previewTest:"explicit"},
  "book-toh_way-of-concordant-motion":{source:"toh",ed:"both",pages:"Tome of Heroes 91–92",previewTest:"explicit"},
  "book-toh_way-of-the-dragon":{source:"toh",ed:"both",pages:"Tome of Heroes 92–93",previewTest:"explicit"},
  "book-toh_way-of-the-humble-elephant":{source:"toh",ed:"both",pages:"Tome of Heroes 93–94",previewTest:"explicit"},
  "book-toh_way-of-the-still-waters":{source:"toh",ed:"both",pages:"Tome of Heroes 94–95",previewTest:"explicit"},
  "book-toh_way-of-the-tipsy-monkey":{source:"toh",ed:"both",pages:"Tome of Heroes 95",previewTest:"explicit"},
  "book-toh_way-of-the-unerring-arrow":{source:"toh",ed:"both",pages:"Tome of Heroes 95–96",previewTest:"explicit"},
  "book-toh_way-of-the-wildcat":{source:"toh",ed:"both",pages:"Tome of Heroes 97–98",previewTest:"explicit"},
  "book-toh_chaplain":{source:"toh",ed:"both",pages:"Tome of Heroes 85–86",previewTest:"explicit"},
  "book-toh_legionary":{source:"toh",ed:"both",pages:"Tome of Heroes 86–87 + p. 87 errata",previewTest:"explicit"},
  "book-toh_pugilist":{source:"toh",ed:"both",pages:"Tome of Heroes 87–88 + p. 88 errata",previewTest:"explicit"},
  "book-toh_radiant-pikeman":{source:"toh",ed:"both",pages:"Tome of Heroes 89",previewTest:"explicit"},
  "book-toh_timeblade":{source:"toh",ed:"both",pages:"Tome of Heroes 89–90",previewTest:"explicit"},
  "book-toh_tunnel-watcher":{source:"toh",ed:"both",pages:"Tome of Heroes 91",previewTest:"explicit"},
  "book-toh_circle-of-ash":{source:"toh",ed:"both",pages:"Tome of Heroes 73–74",previewTest:"explicit"},
  "book-toh_circle-of-bees":{source:"toh",ed:"both",pages:"Tome of Heroes 74–76",previewTest:"explicit"},
  "book-toh_circle-of-crystals":{source:"toh",ed:"both",pages:"Tome of Heroes 76–77",previewTest:"explicit"},
  "book-toh_circle-of-sand":{source:"toh",ed:"both",pages:"Tome of Heroes 77–79 + p. 78 errata",previewTest:"explicit"},
  "book-toh_circle-of-the-green":{source:"toh",ed:"both",pages:"Tome of Heroes 79–81",previewTest:"explicit"},
  "book-toh_circle-of-the-shapeless":{source:"toh",ed:"both",pages:"Tome of Heroes 81–82",previewTest:"explicit"},
  "book-toh_circle-of-wind":{source:"toh",ed:"both",pages:"Tome of Heroes 82–83",previewTest:"explicit"},
  "book-toh_hunt-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 66–67",externalTables:["Bloodhound casting record remains reference-only"],previewTest:"explicit"},
  "book-toh_mercy-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 67–68",previewTest:"explicit"},
  "book-toh_portal-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 68–70",previewTest:"explicit"},
  "book-toh_serpent-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 70–71",previewTest:"explicit"},
  "book-toh_shadow-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 71",previewTest:"explicit"},
  "book-toh_vermin-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 71–72",previewTest:"explicit"},
  "book-toh_wind-domain":{source:"toh",ed:"both",pages:"Tome of Heroes 72–73 + publisher errata",previewTest:"explicit"},
  "book-toh_college-of-echoes":{source:"toh",ed:"both",pages:"Tome of Heroes 59–60",previewTest:"explicit"},
  "book-toh_college-of-investigation":{source:"toh",ed:"both",pages:"Tome of Heroes 60–61",previewTest:"explicit"},
  "book-toh_college-of-shadows":{source:"toh",ed:"both",pages:"Tome of Heroes 61–62",previewTest:"explicit"},
  "book-toh_college-of-sincerity":{source:"toh",ed:"both",pages:"Tome of Heroes 62–63",previewTest:"explicit"},
  "book-toh_college-of-tactics":{source:"toh",ed:"both",pages:"Tome of Heroes 63–64 + p. 64 errata",previewTest:"explicit"},
  "book-toh_college-of-the-cat":{source:"toh",ed:"both",pages:"Tome of Heroes 64–65",previewTest:"explicit"},
  "book-toh_path-of-booming-magnificence":{source:"toh",ed:"both",pages:"Tome of Heroes 52–53 + p. 53 errata",previewTest:"explicit"},
  "book-toh_path-of-hellfire":{source:"toh",ed:"both",pages:"Tome of Heroes 53–54",previewTest:"explicit"},
  "book-toh_path-of-mistwood":{source:"toh",ed:"both",pages:"Tome of Heroes 54–55",previewTest:"explicit"},
  "book-toh_path-of-the-dragon":{source:"toh",ed:"both",pages:"Tome of Heroes 55–56",previewTest:"explicit"},
  "book-toh_path-of-the-herald":{source:"toh",ed:"both",pages:"Tome of Heroes 56–57",previewTest:"explicit"},
  "book-toh_path-of-the-inner-eye":{source:"toh",ed:"both",pages:"Tome of Heroes 57",previewTest:"explicit"},
  "book-toh_path-of-thorns":{source:"toh",ed:"both",pages:"Tome of Heroes 58",previewTest:"explicit"},
  "reference-hof-college-of-the-moon":{source:"hof",ed:"2024",pages:"Heroes of Faerûn D&D Beyond showcase all-level definition, sheet source p. 17 (book locator p. 16)",previewTest:"explicit"},
  "reference-hof-knowledge-domain":{source:"hof",ed:"2024",pages:"Heroes of Faerûn p. 18, D&D Beyond official showcase all-level definition",previewTest:"explicit"},
  "reference-hof-scion-of-the-three":{source:"hof",ed:"2024",pages:"Heroes of Faerûn p. 23, D&D Beyond official showcase all-level definition",previewTest:"explicit"},
  "reference-hof-winter-walker":{source:"hof",ed:"2024",pages:"D&D Beyond publisher's level 20 Winter Walker and feature guide",previewTest:"explicit"},
  "reference-hof-spellfire-sorcery":{source:"hof",ed:"2024",pages:"D&D Beyond publisher's level 20 Spellfire Sorcerer and feature guide",previewTest:"explicit"},
  "reference-hof-oath-of-the-noble-genies":{source:"hof",ed:"2024",pages:"D&D Beyond publisher's level 20 Noble Genies and feature guide; preserve existing Smite label",previewTest:"explicit"},
  "book-dmg14-death-domain":{source:"dmg-2014",ed:"2014",pages:"2014 Dungeon Master’s Guide, pp. 96–97",previewTest:"explicit"},
  "book-dmg14-oathbreaker":{source:"dmg-2014",ed:"2014",pages:"2014 Dungeon Master’s Guide, pp. 96–97",previewTest:"explicit"},
  "book-wow-subclass-evoker-draconic-sorcery":{source:"wow",ed:"2024",pages:"World of Warcraft, ch. 1: Playing an Evoker and Evoker Spells",previewTest:"explicit"},
  "book-open5e_arcane-warrior":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_circle-of-the-many":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_college-of-skalds":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_demise-domain":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_eldritch-trickster":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_mischief-domain":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_oathless-betrayer":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_school-of-abjuring-and-warding":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_school-of-necrotic-arts":{source:"open5e",ed:"both",pages:"Open5e Originals, published digital source; copying school requires table ruling",previewTest:"explicit"},
  "book-open5e_school-of-divining-and-soothsaying":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_school-of-illusions-and-phantasms":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_storm-domain":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_the-ancient-fey-court":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_the-great-elder-thing":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_way-of-shadowdancing":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_wyrd-magic":{source:"open5e",ed:"both",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "book-open5e_abjurationist":{source:"open5e-2024",ed:"2024",pages:"Open5e Originals, publisher digital edition (pinned export)",previewTest:"explicit"},
  "reference-vrgr-bard-college-of-spirits":{source:"vrgr",ed:"2014",pages:"28–29",previewTest:"explicit"},
  "reference-vrgr-warlock-the-undead":{source:"vrgr",ed:"2014",pages:"30–31",previewTest:"explicit"},
  "reference-ggr-cleric-order-domain":{source:"ggr",ed:"2014",pages:"25–26",previewTest:"explicit"},
  "reference-ggr-druid-circle-of-spores":{source:"ggr",ed:"2014",pages:"26–27",previewTest:"explicit"},
  "reference-bgg-barbarian-path-of-the-giant":{source:"bgg",ed:"2014",pages:"11–12",previewTest:"explicit"},
  "reference-au-arcana-domain":{source:"au",ed:"2024",pages:"8–9",previewTest:"explicit"},
  "reference-au-arcane-archer":{source:"au",ed:"2024",pages:"9–11",previewTest:"explicit"},
  "reference-au-vestige-patron":{source:"au",ed:"2024",pages:"13–15",previewTest:"explicit"},
  "reference-au-conjurer":{source:"au",ed:"2024",pages:"15–16",previewTest:"explicit"},
  "reference-au-enchanter":{source:"au",ed:"2024",pages:"16–17",previewTest:"explicit"},
  "reference-au-necromancer":{source:"au",ed:"2024",pages:"17–19",previewTest:"explicit"},
  "reference-au-transmuter":{source:"au",ed:"2024",pages:"19–21",previewTest:"explicit"},
  "reference-rthw-college-of-spirits":{source:"rthw",ed:"2024",pages:"17–19",previewTest:"explicit"},
  "reference-rthw-grave-domain":{source:"rthw",ed:"2024",pages:"19–20",previewTest:"explicit"},
  "reference-rthw-hollow-warden":{source:"rthw",ed:"2024",pages:"20–21",previewTest:"explicit"},
  "reference-rthw-phantom":{source:"rthw",ed:"2024",pages:"21–23",previewTest:"explicit"},
  "reference-rthw-shadow-sorcery":{source:"rthw",ed:"2024",pages:"23–24",previewTest:"explicit"},
  "reference-rthw-undead-patron":{source:"rthw",ed:"2024",pages:"24–25",previewTest:"explicit"},
  "reference-wow-oath-of-the-ebon-blade":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-deathknight-oath-of-the-ebon-blade":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-demon-hunter":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-demonhunter-demon-hunter":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-oath-of-the-holy":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-discipline-domain":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-priest-discipline-domain":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-shadow-domain":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-priest-shadow-domain":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-path-of-the-elements":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-shaman-path-of-the-elements":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-warrior-of-mystic-brews":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-swashbuckler":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-wow-path-of-the-spiritual-guardian":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "book-wow-subclass-shaman-path-of-the-spiritual-guardian":{source:"wow",ed:"2024",pages:"ch. 1",previewTest:"explicit"},
  "reference-ftd-monk-way-of-the-ascendant-dragon":{source:"ftd",ed:"2014",pages:"13–15",previewTest:"explicit"},
  "reference-ftd-ranger-drakewarden":{source:"ftd",ed:"2014",pages:"15–18",previewTest:"explicit"},
  "reference-scag-rogue-mastermind":{source:"scag",ed:"2014",pages:"135–136",previewTest:"explicit"},
  "reference-scag-rogue-swashbuckler":{source:"scag",ed:"2014",pages:"135–136 + Rakish Audacity erratum",previewTest:"explicit"},
  "reference-scag-sorcerer-storm-sorcery":{source:"scag",ed:"2014",pages:"137",previewTest:"explicit"},
  "reference-scag-warlock-the-undying":{source:"scag",ed:"2014",pages:"139–140",previewTest:"explicit"},
  "reference-scag-wizard-bladesinging":{source:"scag",ed:"2014",pages:"141–142 first printing, verified against publisher's reprint comparison",previewTest:"explicit"},
  "reference-scag-monk-way-of-the-long-death":{source:"scag",ed:"2014",pages:"130–131",previewTest:"explicit"},
  "reference-scag-monk-way-of-the-sun-soul":{source:"scag",ed:"2014",pages:"131",previewTest:"explicit"},
  "reference-scag-paladin-oath-of-the-crown":{source:"scag",ed:"2014",pages:"132–133",previewTest:"explicit"},
  "reference-scag-barbarian-path-of-the-battlerager":{source:"scag",ed:"2014",pages:"121",previewTest:"explicit"},
  "reference-scag-cleric-arcana-domain":{source:"scag",ed:"2014",pages:"125–126",previewTest:"explicit"},
  "reference-scag-fighter-purple-dragon-knight-banneret":{source:"scag",ed:"2014",pages:"128",previewTest:"explicit"},
  "reference-tce-wizard-bladesinging":{source:"tce",ed:"2014",pages:"76–77",previewTest:"explicit"},
  "reference-tce-wizard-order-of-scribes":{source:"tce",ed:"2014",pages:"77–78",previewTest:"explicit"},
  "reference-tce-warlock-the-fathomless":{source:"tce",ed:"2014",pages:"72–73",previewTest:"explicit"},
  "reference-tce-warlock-the-genie":{source:"tce",ed:"2014",pages:"73–75",previewTest:"explicit"},
  "reference-tce-sorcerer-aberrant-mind":{source:"tce",ed:"2014",pages:"66–68",previewTest:"explicit"},
  "reference-tce-sorcerer-clockwork-soul":{source:"tce",ed:"2014",pages:"68–69",previewTest:"explicit"},
  "reference-tce-rogue-phantom":{source:"tce",ed:"2014",pages:"62–63",previewTest:"explicit"},
  "reference-tce-rogue-soulknife":{source:"tce",ed:"2014",pages:"63–65",previewTest:"explicit"},
  "reference-tce-ranger-fey-wanderer":{source:"tce",ed:"2014",pages:"58–59",previewTest:"explicit"},
  "reference-tce-ranger-swarmkeeper":{source:"tce",ed:"2014",pages:"59–60",previewTest:"explicit"},
  "reference-tce-paladin-oath-of-glory":{source:"tce",ed:"2014",pages:"53–54",previewTest:"explicit"},
  "reference-tce-paladin-oath-of-the-watchers":{source:"tce",ed:"2014",pages:"54–55",previewTest:"explicit"},
  "reference-tce-monk-way-of-mercy":{source:"tce",ed:"2014",pages:"49–50",previewTest:"explicit"},
  "reference-tce-monk-way-of-the-astral-self":{source:"tce",ed:"2014",pages:"50–51",previewTest:"explicit"},
  "reference-tce-fighter-psi-warrior":{source:"tce",ed:"2014",pages:"42–44",previewTest:"explicit"},
  "reference-tce-fighter-rune-knight":{source:"tce",ed:"2014",pages:"44–46",previewTest:"explicit"},
  "reference-tce-druid-circle-of-spores":{source:"tce",ed:"2014",pages:"36–38",externalTables:["Zombie stat block"],previewTest:"explicit"},
  "reference-tce-druid-circle-of-stars":{source:"tce",ed:"2014",pages:"38–39",externalTables:["Star Map appearance table"],previewTest:"explicit"},
  "reference-tce-druid-circle-of-wildfire":{source:"tce",ed:"2014",pages:"39–40",externalTables:["Wildfire Spirit stat block"],previewTest:"explicit"},
  "reference-tce-cleric-order-domain":{source:"tce",ed:"2014",pages:"31–32",previewTest:"explicit"},
  "reference-tce-cleric-peace-domain":{source:"tce",ed:"2014",pages:"32–33",previewTest:"explicit"},
  "reference-tce-cleric-twilight-domain":{source:"tce",ed:"2014",pages:"34–35",previewTest:"explicit"},
  "reference-tce-barbarian-path-of-the-beast":{source:"tce",ed:"2014",pages:"24–25",previewTest:"explicit"},
  "reference-tce-barbarian-path-of-wild-magic":{source:"tce",ed:"2014",pages:"25–26",previewTest:"explicit"},
  "reference-tce-bard-college-of-creation":{source:"tce",ed:"2014",pages:"28–29",externalTables:["Dancing Item stat block"],previewTest:"explicit"},
  "reference-tce-bard-college-of-eloquence":{source:"tce",ed:"2014",pages:"29–30",previewTest:"explicit"},
  "reference-xge-sorcerer-divine-soul":{source:"xge",ed:"2014",pages:"50",previewTest:"explicit"},
  "reference-xge-sorcerer-shadow-magic":{source:"xge",ed:"2014",pages:"50–51",previewTest:"explicit"},
  "reference-xge-sorcerer-storm-sorcery":{source:"xge",ed:"2014",pages:"51–52",previewTest:"explicit"},
  "reference-xge-warlock-the-celestial":{source:"xge",ed:"2014",pages:"54–55",previewTest:"explicit"},
  "reference-xge-warlock-the-hexblade":{source:"xge",ed:"2014",pages:"55–56",previewTest:"explicit"},
  "reference-xge-wizard-war-magic":{source:"xge",ed:"2014",pages:"59–60",previewTest:"explicit"},
  "reference-xge-ranger-gloom-stalker":{source:"xge",ed:"2014",pages:"41–42",previewTest:"explicit"},
  "reference-xge-ranger-horizon-walker":{source:"xge",ed:"2014",pages:"42–43",previewTest:"explicit"},
  "reference-xge-ranger-monster-slayer":{source:"xge",ed:"2014",pages:"43",previewTest:"explicit"},
  "reference-xge-rogue-inquisitive":{source:"xge",ed:"2014",pages:"45–46",previewTest:"explicit"},
  "reference-xge-rogue-mastermind":{source:"xge",ed:"2014",pages:"46",previewTest:"explicit"},
  "reference-xge-rogue-scout":{source:"xge",ed:"2014",pages:"47",previewTest:"explicit"},
  "reference-xge-rogue-swashbuckler":{source:"xge",ed:"2014",pages:"47–48",previewTest:"explicit"},
  "reference-xge-monk-way-of-the-drunken-master":{source:"xge",ed:"2014",pages:"33–34",previewTest:"explicit"},
  "reference-xge-monk-way-of-the-kensei":{source:"xge",ed:"2014",pages:"34–35",previewTest:"explicit"},
  "reference-xge-monk-way-of-the-sun-soul":{source:"xge",ed:"2014",pages:"35",previewTest:"explicit"},
  "reference-xge-paladin-oath-of-conquest":{source:"xge",ed:"2014",pages:"37–38",previewTest:"explicit"},
  "reference-xge-paladin-oath-of-redemption":{source:"xge",ed:"2014",pages:"38–39",previewTest:"explicit"},
  "reference-xge-fighter-arcane-archer":{source:"xge",ed:"2014",pages:"28–30 + official errata",previewTest:"explicit"},
  "reference-xge-fighter-cavalier":{source:"xge",ed:"2014",pages:"30–31",previewTest:"explicit"},
  "reference-xge-fighter-samurai":{source:"xge",ed:"2014",pages:"31",previewTest:"explicit"},
  "reference-xge-cleric-forge-domain":{source:"xge",ed:"2014",pages:"18–19",previewTest:"explicit"},
  "reference-xge-cleric-grave-domain":{source:"xge",ed:"2014",pages:"19–20",previewTest:"explicit"},
  "reference-xge-druid-circle-of-dreams":{source:"xge",ed:"2014",pages:"22–23",previewTest:"explicit"},
  "reference-xge-druid-circle-of-the-shepherd":{source:"xge",ed:"2014",pages:"23–24",previewTest:"explicit"},
  "reference-xge-barbarian-path-of-the-ancestral-guardian":{source:"xge",ed:"2014",pages:"9–10 + official errata",previewTest:"explicit"},
  "reference-xge-barbarian-path-of-the-storm-herald":{source:"xge",ed:"2014",pages:"10–11",previewTest:"explicit"},
  "reference-xge-barbarian-path-of-the-zealot":{source:"xge",ed:"2014",pages:"11",previewTest:"explicit"},
  "reference-xge-bard-college-of-glamour":{source:"xge",ed:"2014",pages:"14–15",previewTest:"explicit"},
  "reference-xge-bard-college-of-swords":{source:"xge",ed:"2014",pages:"15–16",previewTest:"explicit"},
  "reference-xge-bard-college-of-whispers":{source:"xge",ed:"2014",pages:"16",previewTest:"explicit"},
  "book-wow-class-deathknight":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Death Knight",previewTest:"explicit"},
  "book-wow-class-demonhunter":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Demon Hunter",previewTest:"explicit"},
  "book-wow-class-hunter":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Hunter",previewTest:"explicit"},
  "book-wow-class-shaman":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Shaman",previewTest:"explicit"},
  "book-wow-class-evoker":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Evoker",previewTest:"explicit"},
  "book-wow-class-mage":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Mage",previewTest:"explicit"},
  "book-wow-class-priest":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Priest",previewTest:"explicit"},
  "book-wow-class-warrior":{source:"wow",ed:"2024",pages:"World of Warcraft, class chapter: Warrior",previewTest:"explicit"},
  "reference-tce-artificer-armorer":{source:"tce",ed:"2014",pages:"15–17 + Tasha’s errata",previewTest:"explicit"},
  "reference-tce-artificer-battle-smith":{source:"tce",ed:"2014",pages:"18–20",previewTest:"explicit"},
  "reference-efota-armorer":{source:"efota",ed:"2024",pages:"supplied source PDF 21–23",previewTest:"explicit"},
  "reference-efota-battle-smith":{source:"efota",ed:"2024",pages:"supplied source PDF 25–26",previewTest:"explicit"},
  "reference-tce-artificer-alchemist":{source:"tce",ed:"2014",pages:"14–15",previewTest:"explicit"},
  "reference-tce-artificer-artillerist":{source:"tce",ed:"2014",pages:"17–18",previewTest:"explicit"},
  "reference-efota-alchemist":{source:"efota",ed:"2024",pages:"supplied source PDF 20–21",previewTest:"explicit"},
  "reference-efota-artillerist":{source:"efota",ed:"2024",pages:"supplied source PDF 23–25",previewTest:"explicit"},
  "reference-tce-artificer":{source:"tce",ed:"2014",pages:"9–14 + Tasha’s errata",externalTables:["Artificer spell list","Infusion options"],previewTest:"explicit"},
  "reference-efota-artificer":{source:"efota",ed:"2024",pages:"supplied source PDF 10–19",externalTables:["Artificer spell list","Magic Item Plans"],previewTest:"explicit"},
  "reference-efota-cartographer":{source:"efota",ed:"2024",pages:"supplied source PDF 26–28",previewTest:"explicit"},
};
const sourceLinkAudit={
  "book-wow-subclass-hunter-beast-master":{status:"setting_overlay",section:"Hunter, Hunter Pets and Pet Specialization"},
  "book-wow-subclass-hunter-hunter":{status:"inherited_printing",section:"Hunter, Marksmanship"},
  "book-wow-subclass-mage-evoker":{status:"inherited_printing",section:"Mage, Fire"},
  "book-wow-subclass-priest-life-domain":{status:"inherited_printing",section:"Priest, Holy"},
  "book-wow-subclass-priest-war-domain":{status:"legacy_placement_mismatch",section:"Paladin, Holy Specialization, War Clerics sidebar"},
  "book-wow-subclass-shaman-path-of-the-berserker":{status:"legacy_placement_mismatch",section:"Warrior, Fury Specialization, Berserker Barbarians sidebar"},
  "book-wow-subclass-shaman-path-of-the-world-tree":{status:"inherited_printing",section:"Shaman, Restoration"},
  "book-wow-subclass-warrior-battle-master":{status:"setting_overlay",section:"Warrior, Arms, Protection and Warrior Maneuvers"},
  "book-wow-subclass-warrior-champion":{status:"inherited_printing",section:"Warrior, Fury"},
};
const rawSupplemental=JSON.parse(read("../data/extra-options.json"));
const reviewedProviderRows=new Map(recoverOpenSubclasses(rawSupplemental)
  .filter(row=>(row.src==="tdcs" || (row.src==="toh"&&row.cls==="Barbarian"))&&row.featureSourceReview?.primaryVerified)
  .map(row=>[row.id,row]));
const supplemental=rawSupplemental
  .map(row=>reviewedProviderRows.get(row.id)||row)
  .filter(x=>x.kind==="class"||x.kind==="subclass")
  .map(({id,ed,kind,src,cls,name,desc,features,featureSourceReview,baseSubclass})=>{
    const reviewed=supplementalReviewed[id];
    const link=sourceLinkAudit[id];
    if(link && (reviewed || kind!=="subclass" || src!=="wow" || ed!=="2024" || !baseSubclass || features?.length))throw Error(`Wrong inherited reference: ${id}`);
    if(reviewed && (reviewed.source!==src || reviewed.ed!==ed))throw Error(`Wrong supplemental printing: ${id}`);
    return {
      id,ed,kind,...(cls?{cls}:{}),name,source:src,
      text:textState(kind==="class"?(bookOverviews[`${ed}|${src}|${id}`]||desc):desc,(features||[]).map(f=>f.d)),
      rulesReview:reviewed?"first_text_pass":"not_reviewed_in_this_pass",
      ...(reviewed?{pages:reviewed.pages}:{}),
      ...(reviewed?.externalTables?{externalTables:reviewed.externalTables}:{}),
      ...(featureSourceReview?{priorSourceReview:featureSourceReview}:{}),
      ...(link?{sourceLinkAudit:{...link,baseSubclass}}:{}),
      previewTest:reviewed?.previewTest??"not_tracked",runtimeVerification:"not_assessed"
    };
  });
for(const id of Object.keys(supplementalReviewed)){
  if(!supplemental.some(row=>row.id===id))throw Error(`Stale supplemental printing key: ${id}`);
}
for(const id of Object.keys(sourceLinkAudit)){
  if(!supplemental.some(row=>row.id===id))throw Error(`Stale inherited reference key: ${id}`);
}
const groupsBy=(rows,key)=>Object.fromEntries(
  [...new Set(rows.map(key))].sort().map(k=>[k,rows.filter(row=>key(row)===k).length])
);
const allSubclassRows=[...builtin,...supplemental].filter(row=>row.kind==="subclass");
const summary={
  // A linked chassis or setting overlay isn't an unreviewed standalone printing.
  subclassResolution:{
    catalogRows:allSubclassRows.length,
    firstTextPass:allSubclassRows.filter(row=>row.rulesReview==="first_text_pass").length,
    auditedSourceLinks:allSubclassRows.filter(row=>row.sourceLinkAudit).length,
    remainingStandaloneReviews:allSubclassRows.filter(row=>row.rulesReview!=="first_text_pass"&&!row.sourceLinkAudit).length,
  },
  builtInByEditionAndKind:groupsBy(builtin,x=>`${x.ed} ${x.kind}`),
  builtInTextReview:groupsBy(builtin,x=>`${x.kind}: ${x.rulesReview}`),
  supplementalTextReview:groupsBy(supplemental,x=>`${x.kind}: ${x.rulesReview}`),
  rawSupplementalByKind:groupsBy(supplemental,x=>x.kind),
  supplementalSourceLinks:groupsBy(supplemental.filter(x=>x.sourceLinkAudit),x=>x.sourceLinkAudit.status),
  rawSupplementalBySource:groupsBy(supplemental,x=>x.source??"unspecified"),
};
console.log(JSON.stringify(process.argv.includes("--json")?{summary,builtin,supplemental}:summary,null,2));

/* Overview tabs for the species, subraces and lineages that had none (owner's book rule, 2026-12-07). An Overview says
   only what the people are like, what the option does for a character, and how they look; every rule, number and limit
   stays on the Rules or Progression tab. Our own words, from the printed entry. Keys are "book code|name as the book
   reference lists it" (data/book-references.json); a Compendium book reference uses its own page, and a playable
   lineage is pointed at its key by SPECIES_LOOK_PLAYABLE. */
const SPECIES_LOOKS = {
  /* Dungeon Master's Guide (2014): monsters a DM can allow as characters, with Monster Manual creatures as models */
  "dmg-2014|Aarakocra": ["The Dungeon Master’s Guide offers the aarakocra as a monster a DM can let a player run. As a character it is a winged hunter that dives on foes from the air.",
    "Birdlike people with feathered bodies, beaked heads and taloned feet; in flight they can be mistaken for large birds."],
  "dmg-2014|Aasimar": ["The guide’s aasimar is an option for a mortal with celestial blood. Their heritage gives them light and resistance to radiant and necrotic harm.",
    "They look human, but their beauty or a faint radiance can hint at a celestial ancestor."],
  "dmg-2014|Bullywug": ["Bullywugs are frog-headed swamp dwellers the guide lets a DM offer as characters. They leap far, hide in marshes and can talk with frogs and toads.",
    "Squat, slick-skinned humanoids with the wide mouths, bulging eyes and mottled green or brown coloring of frogs."],
  "dmg-2014|Elf (Eladrin)": ["This early eladrin subrace, in the guide’s section on new character options, ties an elf to the Feywild and its quick teleporting magic.",
    "Eladrin look like other elves, often with an otherworldly beauty that marks their fey home."],
  "dmg-2014|Gnoll": ["Gnolls are hyena-headed raiders the guide includes among monsters a DM might allow. A gnoll character bites, and a kill can drive it into a further rush.",
    "Tall, lanky humanoids with hyena heads, spotted fur, manes and long jaws."],
  "dmg-2014|Gnome (Deep)": ["The deep gnome, or svirfneblin, appears in the guide’s list of monster options. Its gnome magic hides it among stone and in the dark.",
    "Small, wiry gnomes of the Underdark with gray, stony skin; many are hairless or nearly so."],
  "dmg-2014|Goblin": ["Goblins are small, quick creatures the guide offers as characters. A goblin slips away or out of sight in the middle of a fight.",
    "Small humanoids with flat faces, pointed ears, sharp teeth and skin from yellow to orange or red."],
  "dmg-2014|Grimlock": ["Grimlocks are eyeless cave dwellers from the guide’s monster options. A grimlock character finds its way by hearing and smell rather than sight.",
    "Gray-skinned, eyeless humanoids with stony hides that blend into rock walls."],
  "dmg-2014|Hobgoblin": ["The guide’s hobgoblin is a disciplined soldier that fights best alongside allies.",
    "Goblinoids about human size with dark orange or red-brown skin, flat faces and sharp teeth."],
  "dmg-2014|Kenku": ["Kenku are flightless bird people the guide lets a DM offer. They strike from ambush and speak only by copying sounds they have heard.",
    "Crow- or raven-like humanoids with black feathers, beaks and clawed hands, but no working wings."],
  "dmg-2014|Kobold": ["Kobolds are small reptilian creatures in the guide’s monster options. They fight in packs and shun the sun.",
    "Small, dog-sized reptiles walking on two legs, with scaly hides and draconic snouts, horns and tails."],
  "dmg-2014|Kuo-Toa": ["Kuo-toa are fish people of the Underdark the guide lets a DM allow. They see the hidden or invisible and slip out of grapples and bonds.",
    "Hunched fish-headed humanoids with slimy scales, wide staring eyes and webbed hands and feet."],
  "dmg-2014|Lizardfolk": ["The guide’s lizardfolk are cold, practical swamp hunters. A lizardfolk character can hold its breath for a long time and has tough natural armor.",
    "Scaled reptilian humanoids with lizard heads, tails and crests; scale colors run through greens, browns and grays."],
  "dmg-2014|Merfolk": ["Merfolk are sea people the guide includes among its options. A merfolk character is at home underwater and on land.",
    "Human above the waist and fish below, with scaled tails; their hair and scales often take sea colors."],
  "dmg-2014|Orc": ["The guide’s orc is an option for a fierce raider who closes in on enemies quickly.",
    "Muscular humanoids with gray or greenish skin, heavy brows, pig-like snouts and jutting lower tusks."],
  "dmg-2014|Skeleton": ["The guide lets a DM offer an animated skeleton as a character. It is undead and needs no air, food or sleep, but its bones break easily.",
    "Bare bones held together by necromantic magic, often still in scraps of armor or clothing."],
  "dmg-2014|Troglodyte": ["Troglodytes are reptilian cave dwellers in the guide’s monster options. They blend into rock and give off a stench that sickens creatures nearby.",
    "Squat reptilian humanoids with crested heads and skin that can shift color to match the stone around them."],
  "dmg-2014|Zombie": ["The guide includes the zombie as an option for an undead character that keeps going after blows that should finish it.",
    "A rotting body animated by necromancy, with slack features and the wounds of its death."],

  /* Elemental Evil Player's Companion (free PDF from Wizards of the Coast) */
  "eepc|Aarakocra": ["Aarakocra are bird people from the Elemental Plane of Air and from high mountain peaks. A player character can fly from 1st level and fights with its talons.",
    "From below they look like large birds. Standing, they reach about 5 feet tall, with feathered bodies, beaked heads and long legs ending in sharp talons."],
  "eepc|Genasi": ["Genasi carry the power of the Elemental Planes, usually through a genie somewhere in their family. Each of the four kinds draws on one element.",
    "They look human, but their skin, hair and eyes show elemental colors and marks."],
  "eepc|Genasi (Air)": ["Air genasi carry the wind with them. They can hold their breath for as long as they like and can lift themselves into the air with magic.",
    "Light blue skin or hair is common, and a faint breeze often stirs around them, even indoors."],
  "eepc|Genasi (Earth)": ["Earth genasi are as steady as stone. Rough ground of earth or stone doesn’t slow them, and they can cast pass without trace to move unseen.",
    "Their skin can look like polished stone or cracked earth, and their hair can look like fine strands of crystal or a dusting of soil."],
  "eepc|Genasi (Fire)": ["Fire genasi burn with the energy of their element. They resist fire, see well in the dark and can produce flame.",
    "Their skin runs from coal black to flame red, their hair can flicker like fire, and their eyes flare when they are angry."],
  "eepc|Genasi (Water)": ["Water genasi are at home in the sea. They breathe water, swim well and can call up a shape of water.",
    "Blue or green skin is common, and their skin is often damp. Their hair can float as if under water."],

  /* Eberron: Rising from the Last War */
  "erlw|Bugbear": ["Eberron’s bugbears descend from the elite soldiers of the old goblin empire of Dhakaan. Long arms and a talent for surprise make them dangerous scouts and ambushers.",
    "Large, hairy goblinoids with long arms and bearlike noses and ears; they move far more quietly than their size suggests."],
  "erlw|Changeling": ["Changelings can change their face, voice and body at will. In Eberron some build several separate identities and live as different people.",
    "In their own true form changelings are pale, with colorless eyes and silver-white hair. In any other form they can look like almost anyone."],
  "erlw|Goblin": ["In Eberron, goblins remember the empire of Dhakaan. Many live in the cities of Khorvaire and are underestimated by everyone else.",
    "Small goblinoids with flat faces, broad noses, pointed ears and sharp teeth; skin from yellow through orange to red."],
  "erlw|Hobgoblin": ["Eberron’s hobgoblins keep the martial traditions of Dhakaan and the nation of Darguun. A hobgoblin character relies on teamwork and discipline.",
    "Goblinoids of human size with orange to red-brown skin, and sometimes blue or red noses."],
  "erlw|Kalashtar": ["Kalashtar are people bound to spirits from the plane of dreams. They speak mind to mind, resist psychic harm, and can’t be reached by magic that works through dreams.",
    "They look human, with symmetrical, slightly angular features. Their eyes often glow when they focus or feel something strongly."],
  "erlw|Orc": ["Eberron’s orcs include the Gatekeeper druids, who guard against the alien powers beyond the world, and survivors of the old conflicts in the Shadow Marches.",
    "Powerfully built people with gray or greenish skin, prominent brows and jutting lower tusks."],
  "erlw|Shifter": ["Shifters descend from people touched by lycanthropy. For a short time a shifter can let the beast inside them come forward and grow stronger, faster or tougher.",
    "Shifters have bestial faces, often with large eyes, flat noses, pointed ears and long canine teeth. When they shift, those features become even more like an animal’s."],
  "erlw|Shifter (Beasthide)": ["The beasthide shifter is linked to tough animals like the bear and the boar. Shifting makes it hardy and harder to hurt.",
    "Heavyset and stubborn-looking; when they shift their skin thickens and their hair turns coarse."],
  "erlw|Shifter (Longtooth)": ["The longtooth shifter is linked to wolves and other fierce predators. Shifting gives it a biting attack.",
    "Their canine teeth grow into fangs when they shift, and their faces become more wolfish."],
  "erlw|Shifter (Swiftstride)": ["The swiftstride shifter is linked to fast, graceful animals like cats. Shifting lets it dart away from danger.",
    "Lean and graceful, with feline features that sharpen when they shift."],
  "erlw|Shifter (Wildhunt)": ["The wildhunt shifter is linked to animals with keen senses. Shifting sharpens its awareness so that it is hard to catch off guard.",
    "They tend to have watchful, intense eyes, and their faces grow more beastlike when they shift."],
  "erlw|Half-Elf (Variant; Mark of Detection)": ["The Mark of Detection belongs to House Medani, Eberron’s house of investigators and bodyguards. Its magic finds poisons, lies and hidden magic.",
    "A dragonmark is an intricate pattern on the skin, like a birthmark or tattoo. A half-elf keeps their own looks; the mark is the only sign."],
  "erlw|Half-Orc (Variant; Mark of Finding)": ["The Mark of Finding belongs to House Tharashk, whose members track people and creatures and find lost things. Its magic guides a hunter to its quarry.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A half-orc keeps their own looks."],
  "erlw|Human (Variant; Mark of Finding)": ["The Mark of Finding belongs to House Tharashk, whose members track people and creatures and find lost things. Its magic guides a hunter to its quarry.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A human keeps their own looks."],
  "erlw|Human (Mark of Handling)": ["The Mark of Handling belongs to House Vadalis, which breeds and trains animals and magical beasts. Its magic calms and commands animals.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A human keeps their own looks."],
  "erlw|Halfling (Mark of Healing)": ["The Mark of Healing belongs to House Jorasco, Eberron’s house of healers. Its magic closes wounds and cures illness.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A halfling keeps their own looks."],
  "erlw|Halfling (Mark of Hospitality)": ["The Mark of Hospitality belongs to House Ghallanda, which runs inns and food halls across Khorvaire. Its magic cleans, cooks and makes guests welcome.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A halfling keeps their own looks."],
  "erlw|Human (Mark of Making)": ["The Mark of Making belongs to House Cannith, the house of artificers that made the warforged. Its magic repairs and strengthens objects.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A human keeps their own looks."],
  "erlw|Human (Mark of Passage)": ["The Mark of Passage belongs to House Orien, which runs Eberron’s lightning rail and couriers. Its magic speeds travel and moves its bearer through space.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A human keeps their own looks."],
  "erlw|Gnome (Mark of Scribing)": ["The Mark of Scribing belongs to House Sivis, whose members translate, keep records and send messages across great distances. Its magic carries words and reveals their meaning.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A gnome keeps their own looks."],
  "erlw|Human (Mark of Sentinel)": ["The Mark of Sentinel belongs to House Deneith, which hires out bodyguards and soldiers. Its magic protects someone in the bearer’s care.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A human keeps their own looks."],
  "erlw|Half-Elf (Variant; Mark of Storm)": ["The Mark of Storm belongs to House Lyrandar, whose airships and sailing ships rule Eberron’s skies and seas. Its magic commands wind and weather.",
    "The mark is a pattern on the skin like a birthmark or tattoo. A half-elf keeps their own looks."],

  /* Mythic Odysseys of Theros */
  "mot|Centaur": ["Theros’s centaurs belong to the far-traveling Lagonna band or the raiding Pheres band. A centaur charges into battle and kicks with its hooves.",
    "A humanoid upper body on a horse’s body, usually with a single-colored coat that can shine like metal in bright light."],
  "mot|Leonin": ["Leonin are lion-like people from the golden plains of Oreskos. They are fierce hunters whose roar can frighten their enemies.",
    "Tall, tawny-furred people with lion faces; many grow thick manes from gold to black."],
  "mot|Minotaur": ["Theros’s minotaurs are caught between a god of slaughter and their own choices. A minotaur charges and gores with its horns.",
    "Barrel-chested humanoids with bull heads, horns from about a foot to three times that long, cloven hooves and tufted tails."],
  "mot|Satyr": ["Satyrs are fey revelers who love music, celebration and freedom. They resist magic and leap farther than most people.",
    "Human-like above the waist, with goat horns, pointed ears, furred legs and hooves."],
  "mot|Triton": ["Tritons guard the depths of Theros’s Siren Sea. They breathe air and water and can speak with sea creatures.",
    "Their bodies are covered in fine scales from yellowish green through blues to deep purple."],

  /* Van Richten's Guide to Ravenloft (2014 rules) */
  "vrgr|Dhampir": ["Dhampirs stand between the living and the dead. They climb walls like spiders, and their bite drains life to heal or empower them, but each one also has a hunger.",
    "They look like the people they were or were born among, though many seem unnaturally pale or still, with eyes that catch the light."],
  "vrgr|Hexblood": ["Hexbloods are people changed by a hag’s magic or by other fey witchcraft. They can magically disguise themselves and make a hex token that lets them watch a creature from afar.",
    "Signs of a hag’s influence mark them: forked ears, unusually colored skin, hair that grows back when it is cut, and a living crown that can’t be removed."],
  "vrgr|Reborn": ["The reborn have died and somehow still live, rebuilt or brought back by magic. They resist disease and poison, need no sleep, and remember scraps of knowledge from lives they can’t fully recall.",
    "Some show the scars of their deaths, ashen skin or bloodless veins; others look like who they once were."],

  /* Fizban's Treasury of Dragons */
  "ftd|Dragonborn (Chromatic)": ["Chromatic dragonborn draw on black, blue, green, red or white dragons. Their breath weapons use the matching destructive energy, and from 5th level they can make themselves immune to it for a minute.",
    "Their scales gleam in the colors of their dragon ancestor."],
  "ftd|Dragonborn (Gem)": ["Gem dragonborn descend from the psionic gem dragons. They speak mind to mind and can briefly fly on spectral wings.",
    "Their scales take the colors of amethyst, crystal, emerald, sapphire or topaz."],
  "ftd|Dragonborn (Metallic)": ["Metallic dragonborn draw on brass, bronze, copper, gold or silver dragons. Besides their breath weapon, they can breathe a second blast that weakens or repels foes.",
    "Their scales glint with the metal hue of their dragon ancestor."],

  /* Tasha's Cauldron of Everything */
  "tce|Custom Lineage": ["The custom lineage lets you build a people the rules don’t describe. You choose its size and a feat, and either darkvision or a skill.",
    "It looks however you decide; the book leaves its appearance entirely to the player and the DM."],

  /* Strixhaven: A Curriculum of Chaos */
  "scc|Owlin": ["Owlin are distant cousins of the Feywild’s giant owls. They fly on silent wings and are hard to hear coming.",
    "Owl-like people, from small and fluffy to broad-winged and majestic, with arms and legs and wings that grow from the back and shoulders."],

  /* Mordenkainen's Tome of Foes */
  "mtf|Dwarf (Duergar)": ["Duergar are gray dwarves of the Underdark, freed from mind flayer slavery long ago. They can make themselves larger or invisible for a short time but are weakened by sunlight.",
    "Gray-skinned dwarves with stern faces; many are bald, and the men often have gray or white beards."],
  "mtf|Gnome (Deep)": ["Deep gnomes, or svirfneblin, survive in the Underdark through caution and stealth. They see far in the dark and hide easily among rocks.",
    "Small, wiry gnomes with gray skin that blends into rock; most men are bald and most women keep their hair."],
  "mtf|Elf (Eladrin)": ["Eladrin are elves of the Feywild whose moods follow the seasons. They teleport a short distance, and their current season adds an extra effect to the jump.",
    "Their looks often shift with their season: warm and bright in summer, cold and pale in winter, with matching hair and eyes."],
  "mtf|Elf (Sea)": ["Sea elves left the land for the oceans long ago. They breathe water, swim fast and can talk with sea creatures.",
    "Their skin runs from silver to blue and green, sometimes with patterns like a fish’s, and their hair from deep blue to green or silver."],
  "mtf|Elf (Shadar-kai)": ["Shadar-kai are elves bound to the Raven Queen in the Shadowfell. They resist death’s energy and can teleport, briefly resisting all damage when they do.",
    "Their skin is pale and sometimes looks drained of color. In the Shadowfell they can look ghastly; elsewhere, more like other elves."],
  "mtf|Gith": ["The gith rose against the mind flayers that enslaved them, then split into two peoples: the warlike githyanki and the disciplined githzerai.",
    "Gith are taller and leaner than humans, about 6 feet, with sharp features, sunken eyes and yellowish to greenish skin."],
  "mtf|Gith (Githyanki)": ["Githyanki are raiders from the Astral Plane who train for war from childhood. Their psionic gifts carry them across distances and let them reach things with their minds.",
    "Lean, yellow-skinned gith with deep-set eyes, often in ornate armor; many wear their hair in topknots or braids."],
  "mtf|Gith (Githzerai)": ["Githzerai live in Limbo and train their minds to master chaos. Their psionics shield them from harm and from attacks on the mind.",
    "Lean gith with sallow skin who usually dress simply; many shave their heads or wear a single braid."],
  "mtf|Tiefling (Asmodeus)": ["These tieflings carry the bloodline of Asmodeus, ruler of the Nine Hells, which gives them the standard tiefling’s fire spells.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Baalzebul)": ["Tieflings of Baalzebul’s line carry the corruption of the Lord of Lies. Their magic rots and confuses: thaumaturgy, ray of sickness and crown of madness.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Dispater)": ["Tieflings of Dispater’s line are suited to secrets and spying. Their magic disguises them and reads thoughts.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Fierna)": ["Tieflings of Fierna’s line have a gift for persuasion and charm, and their magic bends others to their wishes.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Glasya)": ["Tieflings of Glasya’s line are tricksters and thieves. Their magic helps them steal and escape.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Levistus)": ["Levistus is imprisoned in ice, and his tieflings carry his cold. Their magic freezes and shields.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Mammon)": ["Tieflings of Mammon’s line share the archdevil’s greed. Their magic carries and locks away treasure.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Mephistopheles)": ["Tieflings of Mephistopheles’s line are drawn to arcane study. Their magic is that of a budding wizard: mage hand, burning hands and flame blade.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],
  "mtf|Tiefling (Zariel)": ["Zariel was an angel who fell to become a warlord of Avernus, and tieflings of her line are born fighters. Their magic adds fire and might to their weapons.",
    "Like other tieflings they have horns, a tail, unusual skin colors and solid-colored eyes; the book doesn’t give this bloodline a separate look."],

  /* Sword Coast Adventurer's Guide */
  "scag|Dwarf (Duergar)": ["The duergar, or gray dwarves, live in the Underdark and are hardened by long enslavement to mind flayers. They can grow larger or turn invisible, but sunlight weakens them.",
    "Gray-skinned dwarves; many are bald, and the men often have gray or white beards."],
  "scag|Gnome (Deep/Svirfneblin)": ["Svirfneblin are deep gnomes of the Underdark who survive by staying unseen. Their skin and stillness hide them among rocks.",
    "Small, wiry gnomes with gray skin that matches stone; most men are bald and most women keep their hair."],
  "scag|Halfling (Ghostwise)": ["Ghostwise halflings are a reclusive people of the Forgotten Realms who speak mind to mind with those nearby.",
    "Small like other halflings; the book doesn’t give them a separate look."],
  "scag|Half-Elf (Variant; Aquatic Elf Descent)": ["A half-elf with sea elf ancestry can give up skill versatility for a swimming speed.",
    "They may show traits of their elf parent; the book doesn’t give this variant a separate look."],
  "scag|Half-Elf (Variant; Drow Descent)": ["A half-elf with drow ancestry can give up skill versatility for a touch of the drow’s innate magic.",
    "They may show traits of their elf parent; the book doesn’t give this variant a separate look."],
  "scag|Half-Elf (Variant; Moon Elf or Sun Elf Descent)": ["A half-elf with moon elf or sun elf ancestry can give up skill versatility for elf weapon training or a wizard cantrip.",
    "They may show traits of their elf parent; the book doesn’t give this variant a separate look."],
  "scag|Half-Elf (Variant; Wood Elf Descent)": ["A half-elf with wood elf ancestry can give up skill versatility for elf weapon training, a wood elf’s speed or the ability to hide in nature.",
    "They may show traits of their elf parent; the book doesn’t give this variant a separate look."],
  "scag|Tiefling (Variant; Devil's Tongue)": ["This tiefling variant swaps the usual infernal magic for words: vicious mockery, charm person and enthrall.",
    "Horns, a tail, unusual skin colors and solid-colored eyes still mark them as tieflings."],
  "scag|Tiefling (Variant; Hellfire)": ["This tiefling variant swaps hellish rebuke for burning hands, so its infernal fire spreads in a cone.",
    "Horns, a tail, unusual skin colors and solid-colored eyes still mark them as tieflings."],
  "scag|Tiefling (Variant; Infernal Legacy)": ["This entry restates the tiefling’s standard spells, the base the other variants can replace.",
    "Horns, a tail, unusual skin colors and solid-colored eyes still mark them as tieflings."],
  "scag|Tiefling (Variant; Winged)": ["This tiefling variant swaps infernal magic for bat-like wings and a flying speed.",
    "Leathery bat-like wings grow from their shoulders, along with the usual tiefling horns and tail."],
};

/* Playable lineages ("edition|species key|lineage key") that share a book reference's Overview. */
const SPECIES_LOOK_PLAYABLE = {
  "2014|Dwarf|Duergar": "scag|Dwarf (Duergar)",
  "2014|Elf|Eladrin": "mtf|Elf (Eladrin)", "2014|Elf|Sea Elf": "mtf|Elf (Sea)", "2014|Elf|Shadar-kai": "mtf|Elf (Shadar-kai)",
  "2014|Halfling|Ghostwise Halfling": "scag|Halfling (Ghostwise)",
  "2014|Halfling|Mark of Healing": "erlw|Halfling (Mark of Healing)", "2014|Halfling|Mark of Hospitality": "erlw|Halfling (Mark of Hospitality)",
  "2014|Human|Mark of Finding": "erlw|Human (Variant; Mark of Finding)", "2014|Human|Mark of Handling": "erlw|Human (Mark of Handling)",
  "2014|Human|Mark of Making": "erlw|Human (Mark of Making)", "2014|Human|Mark of Passage": "erlw|Human (Mark of Passage)",
  "2014|Human|Mark of Sentinel": "erlw|Human (Mark of Sentinel)",
  "2014|Gnome|Deep Gnome": "scag|Gnome (Deep/Svirfneblin)", "2014|Gnome|Mark of Scribing": "erlw|Gnome (Mark of Scribing)",
  "2014|Half-Elf|Mark of Detection": "erlw|Half-Elf (Variant; Mark of Detection)", "2014|Half-Elf|Mark of Storm": "erlw|Half-Elf (Variant; Mark of Storm)",
  "2014|Half-Orc|Mark of Finding": "erlw|Half-Orc (Variant; Mark of Finding)",
  "2014|Gith|": "mtf|Gith", "2014|Gith|Githyanki": "mtf|Gith (Githyanki)", "2014|Gith|Githzerai": "mtf|Gith (Githzerai)",
  "2014|species-print:book-eepc-genasi|": "eepc|Genasi", "2014|species-print:book-eepc-genasi|Air Genasi": "eepc|Genasi (Air)",
  "2014|species-print:book-eepc-genasi|Earth Genasi": "eepc|Genasi (Earth)", "2014|species-print:book-eepc-genasi|Fire Genasi": "eepc|Genasi (Fire)",
  "2014|species-print:book-eepc-genasi|Water Genasi": "eepc|Genasi (Water)",
  "2014|Shifter|": "erlw|Shifter", "2014|Shifter|Beasthide Shifter": "erlw|Shifter (Beasthide)", "2014|Shifter|Longtooth Shifter": "erlw|Shifter (Longtooth)",
  "2014|Shifter|Swiftstride Shifter": "erlw|Shifter (Swiftstride)", "2014|Shifter|Wildhunt Shifter": "erlw|Shifter (Wildhunt)",
};

/* Where to read each book (the Overview's "Summary of …" link). */
const SPECIES_LOOK_LINKS = {
  "dmg-2014": "https://www.dndbeyond.com/sources/dnd/dmg-2014", "phb-2014": "https://www.dndbeyond.com/sources/dnd/phb-2014",
  eepc: "https://media.wizards.com/2016/downloads/DND/EE-Players-Companion.pdf", erlw: "https://www.dndbeyond.com/sources/dnd/erftlw",
  mot: "https://www.dndbeyond.com/sources/dnd/moot", vrgr: "https://www.dndbeyond.com/sources/dnd/vrgtr", ftd: "https://www.dndbeyond.com/sources/dnd/ftod",
  tce: "https://www.dndbeyond.com/sources/dnd/tcoe", scc: "https://www.dndbeyond.com/sources/dnd/sacoc", mtf: "https://www.dndbeyond.com/sources/dnd/mtof",
  scag: "https://www.dndbeyond.com/sources/dnd/scag"
};

/* The Overview record (as bookOverviewBody shows it) for "book|name", on the given page, or null. */
function speciesLookOverview(key, page) {
  const look = Object.hasOwn(SPECIES_LOOKS, key) && SPECIES_LOOKS[key];
  if (!look) return null;
  const sep = key.indexOf("|"), src = key.slice(0, sep), name = key.slice(sep + 1);
  const book = dmBook(src)?.name || src;
  return { intro: look[0], detailTitle: "Appearance", detail: look[1], source: SPECIES_LOOK_LINKS[src] || "/credits.html",
    sourceLabel: book + (page ? ", p. " + page : "") + ": " + name };
}

/* A Compendium book reference: its own looks entry, or a Player's Handbook (2014) species or subrace sharing the
   legacy core Overview (the 2014 Basic Rules reprint that chapter), or an Eberron mark the playable rows already cover. */
const PHB_REFERENCE_LINEAGES = {
  "Dwarf (Hill)": ["Dwarf", "Hill Dwarf"], "Dwarf (Mountain)": ["Dwarf", "Mountain Dwarf"], "Elf (Drow)": ["Elf", "Drow"],
  "Elf (High)": ["Elf", "High Elf"], "Elf (Wood)": ["Elf", "Wood Elf"], "Gnome (Forest)": ["Gnome", "Forest Gnome"],
  "Gnome (Rock)": ["Gnome", "Rock Gnome"], "Halfling (Lightfoot)": ["Halfling", "Lightfoot Halfling"],
  "Halfling (Stout)": ["Halfling", "Stout Halfling"], "Human (Variant)": ["Human", "Variant Human"]
};
function speciesReferenceLook(ed, entry) {
  if ((entry.ed || "2014") !== ed || entry.kind !== "Species") return null;
  const own = speciesLookOverview(entry.src + "|" + entry.name, entry.page);
  if (own) return own;
  if (ed !== "2014") return null;
  let key = null, lineage = "";
  if (entry.src === "phb-2014") [key, lineage] = PHB_REFERENCE_LINEAGES[entry.name] || [entry.name, ""];
  else if (entry.src === "erlw" && entry.name === "Elf (Mark of Shadow)") [key, lineage] = ["Elf", "Mark of Shadow"];
  else if (entry.src === "erlw" && entry.name === "Dwarf (Mark of Warding)") [key, lineage] = ["Dwarf", "Mark of Warding"];
  const species = key && PC_RACES["2014"][key];
  if (!species) return null;
  const core = coreSpeciesBookOverview("2014", key, lineage, species);
  if (!core) return null;
  const book = dmBook(entry.src)?.name || entry.src;
  return { ...core, source: SPECIES_LOOK_LINKS[entry.src] || core.source,
    sourceLabel: book + (entry.page ? ", p. " + entry.page : "") + ": " + entry.name };
}

/* A playable species or lineage that only has an Overview through a book reference's entry. */
function playableSpeciesLook(ed, key, lineage) {
  const ref = SPECIES_LOOK_PLAYABLE[`${ed}|${key}|${lineage || ""}`];
  if (!ref) return null;
  const at = SPECIES_SOURCE_PAGES[`${ed}|${key}|${lineage || ""}`];
  return speciesLookOverview(ref, at?.[1]);
}

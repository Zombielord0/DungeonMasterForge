/* C5 (issue #34, 2026-12-07): Overviews for spell printings that gained full rules in the Forge's own words.
   Keyed by edition, book and name, so a same-named spell from another book or edition never borrows one.
   The Overview says what the spell does or looks like, in plain words; the Rules tab keeps every number and limit. */
const C5_SPELL_SOURCE_2014 = "https://www.dndbeyond.com/sources/dnd/phb-2014";
const C5_SPELL_OVERVIEWS = {
  "2014|phb-2014|Arcane Gate": {
    intro: "Arcane Gate opens two linked doorways, one near the caster and one far away, so the party can step through one and come out of the other.",
    detailTitle: "Appearance",
    detail: "Each doorway is an upright ring of light filled with mist, hovering just above the ground. Only one face of each ring works, and the caster can turn the rings to face a new way.",
    context: "The doorways stay open as long as the caster keeps concentrating.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 214"
  },
  "2014|phb-2014|Beast Sense": {
    intro: "Beast Sense lets the caster borrow the eyes and ears of a willing animal they touch.",
    detailTitle: "In play",
    detail: "While looking through the animal, the caster gains any special senses it has, but is blind and deaf to their own surroundings.",
    context: "It can be cast as a ritual, so it costs no spell slot when there is time to spare.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 217"
  },
  "2014|phb-2014|Blade Ward": {
    intro: "Blade Ward is a protective cantrip: the caster traces a warding sign and shrugs off part of the harm from swords, arrows and clubs for a moment.",
    detailTitle: "In play",
    detail: "It helps a caster who expects to be hit by weapons before their next turn, at the cost of their action.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 218"
  },
  "2014|phb-2014|Circle of Power": {
    intro: "Circle of Power surrounds a paladin with holy energy that blunts hostile magic for everyone nearby on their side.",
    detailTitle: "In play",
    detail: "Allies who stay close to the paladin are better protected against spells and magical effects, and take no damage when they succeed on a save against one that would otherwise deal half damage.",
    context: "The circle moves with the paladin and lasts as long as they keep concentrating.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 221"
  },
  "2014|phb-2014|Cloud of Daggers": {
    intro: "Cloud of Daggers fills a small space with whirling, conjured blades that cut anyone who stays in it or walks into it.",
    detailTitle: "Appearance",
    detail: "A tight swarm of spinning daggers hangs in the air at a point the caster picks.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 222"
  },
  "2014|phb-2014|Elemental Weapon": {
    intro: "Elemental Weapon turns an ordinary weapon into a magic one charged with acid, cold, fire, lightning or thunder.",
    detailTitle: "In play",
    detail: "The weapon hits more often and deals extra damage of the chosen element. Higher spell slots make it stronger.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 237"
  },
  "2014|phb-2014|Feign Death": {
    intro: "Feign Death puts a willing creature into a trance so deep that it looks dead, even to magic that checks.",
    detailTitle: "In play",
    detail: "The creature can't see, act or move while entranced, but it shrugs off most kinds of harm, and any poison or disease is held off until the trance ends.",
    context: "It can be cast as a ritual.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 240"
  },
  "2014|phb-2014|Phantasmal Force": {
    intro: "Phantasmal Force plants an illusion inside one creature's mind: a wall, a monster, a fire, or anything else no bigger than a small room, that only that creature can see, hear and feel.",
    detailTitle: "In play",
    detail: "The victim believes the illusion and explains away anything odd about it. An illusion of something dangerous can even hurt it, until it works out the trick.",
    context: "Undead and constructs are not fooled.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 264"
  },
  "2014|phb-2014|Power Word Heal": {
    intro: "Power Word Heal is the most powerful healing a bard can give: one touch and a creature is restored to full health.",
    detailTitle: "In play",
    detail: "It also frees the creature from being charmed, frightened, paralyzed or stunned, and lets it get back up. It does nothing for undead or constructs.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 266"
  },
  "2014|phb-2014|Telepathy": {
    intro: "Telepathy links the caster's mind to a willing creature they know, wherever it is on the same plane, for a whole day.",
    detailTitle: "In play",
    detail: "The two can share words, pictures, sounds and feelings at once, without needing a shared language.",
    context: "Its material component is a pair of linked silver rings.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 281"
  },
  "2014|phb-2014|Thorn Whip": {
    intro: "Thorn Whip grows a long, thorny vine from the caster's hand that lashes at a creature and can drag it closer.",
    detailTitle: "In play",
    detail: "If the creature is no larger than Large, the vine can drag it toward the caster. Its damage grows as the caster gains levels.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 282"
  },
  "2014|phb-2014|Tsunami": {
    intro: "Tsunami raises an enormous wave that crashes down and rolls away from the caster, sweeping up everything in its path.",
    detailTitle: "Appearance",
    detail: "The wave can be hundreds of feet long and tall. It shrinks each round as it travels, and creatures caught inside struggle to swim free.",
    context: "It takes a full minute to cast.",
    source: C5_SPELL_SOURCE_2014, sourceLabel: "Player's Handbook (2014), p. 284"
  },
  "2014|xge|Abi-Dalzim's Horrid Wilting": {
    intro: "Abi-Dalzim's Horrid Wilting sucks the water out of everything living in a large area, leaving creatures parched and plants dead.",
    detailTitle: "Appearance",
    detail: "Creatures in the area shrivel as their moisture is drawn out, and ordinary trees and shrubs wither on the spot.",
    context: "Constructs and undead are untouched; plants and water elementals suffer most.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 150"
  },
  "2014|xge|Aganazzar's Scorcher": {
    intro: "Aganazzar's Scorcher sends a straight line of roaring flame out from the caster, burning everyone in its path.",
    detailTitle: "Appearance",
    detail: "A narrow jet of fire streaks away from the caster in one direction.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 150"
  },
  "2014|xge|Beast Bond": {
    intro: "Beast Bond links the caster's mind to a friendly animal, so the two can share simple thoughts and fight better side by side.",
    detailTitle: "In play",
    detail: "The animal understands what the caster tells it, sends back simple feelings, and attacks more accurately when enemies come close to the caster.",
    context: "It only works on animals of low intelligence, and only while the two can see each other.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 150"
  },
  "2014|xge|Bones of the Earth": {
    intro: "Bones of the Earth makes stone pillars burst out of the ground, lifting creatures up or crushing them against a ceiling.",
    detailTitle: "Appearance",
    detail: "Thick columns of rock shoot upward from the ground where the caster chooses.",
    context: "The pillars can be broken down into rubble that is hard to walk through.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 150"
  },
  "2014|xge|Catapult": {
    intro: "Catapult flings a small loose object through the air at great speed, so it smashes into whatever it hits.",
    detailTitle: "In play",
    detail: "A small object the caster can see launches itself in a straight line, and both it and its target are damaged on impact.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 150"
  },
  "2014|xge|Catnap": {
    intro: "Catnap lets up to three willing companions drop into a short, deep sleep that refreshes them like a short rest.",
    detailTitle: "In play",
    detail: "It turns ten minutes into the benefit of a short rest, but each sleeper can only gain that once between long rests, and damage or a shake wakes them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 151"
  },
  "2014|xge|Cause Fear": {
    intro: "Cause Fear fills a creature with dread of its own death, so it becomes frightened of the caster.",
    detailTitle: "In play",
    detail: "A frightened creature struggles to attack or approach the caster until it shakes off the fear.",
    context: "Constructs and undead can't be scared this way.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 151"
  },
  "2014|xge|Ceremony": {
    intro: "Ceremony is a set of religious rites: atonement, blessing water, coming of age, dedication to a god, funeral rites and weddings.",
    detailTitle: "In play",
    detail: "Each rite takes an hour and some powdered silver, and grants a small blessing or service, such as making holy water or keeping a body from rising as undead.",
    context: "It can be cast as a ritual.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 151"
  },
  "2014|xge|Chaos Bolt": {
    intro: "Chaos Bolt hurls a warbling ball of unpredictable magic whose kind of damage is decided by the dice, and which can leap from one target to another.",
    detailTitle: "Appearance",
    detail: "The bolt shifts and wobbles in flight, and its energy changes from cast to cast: acid, cold, fire, force, lightning, poison, psychic or thunder.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 151"
  },
  "2014|xge|Charm Monster": {
    intro: "Charm Monster makes any kind of creature, not only people, treat the caster as a friend for an hour.",
    detailTitle: "In play",
    detail: "Harming the creature breaks the charm, and afterward it knows it was charmed.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 151"
  },
  "2014|xge|Control Flames": {
    intro: "Control Flames lets the caster shape an ordinary small fire: spread it, put it out, brighten or dim it, recolor it, or make pictures dance in it.",
    detailTitle: "In play",
    detail: "It can grow, shrink, put out or reshape ordinary flames, but it can't create fire or affect magical flames.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 152"
  },
  "2014|xge|Control Winds": {
    intro: "Control Winds lets the caster steer the air in a huge area, as sideways gusts, a crushing downdraft or a rising updraft.",
    detailTitle: "In play",
    detail: "The winds can spoil archery, knock flyers out of the sky, or soften falls and boost jumps, and the caster can switch between them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 152"
  },
  "2014|xge|Create Bonfire": {
    intro: "Create Bonfire conjures a crackling fire on the ground that burns anyone standing in it or walking through it.",
    detailTitle: "In play",
    detail: "Creatures that enter the fire or end their turn in it are burned, loose flammable things in it catch fire, and its damage grows as the caster gains levels.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 152"
  },
  "2014|xge|Create Homunculus": {
    intro: "Create Homunculus turns clay, ash, mandrake root and the caster's own blood into a tiny loyal construct companion.",
    detailTitle: "In play",
    detail: "The homunculus serves its creator and dies if they die. After a long rest the creator can share some of their own vitality with it, lowering their hit point maximum to strengthen it.",
    context: "It needs an expensive jeweled dagger and a cut from it, and only one homunculus can exist at a time.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 152"
  },
  "2014|xge|Crown of Stars": {
    intro: "Crown of Stars sets a ring of glowing star-motes circling the caster's head, which they can hurl one at a time as radiant bolts.",
    detailTitle: "Appearance",
    detail: "The motes circle the caster's head and light the area around the caster, growing dimmer as they are spent.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 152"
  },
  "2014|xge|Danse Macabre": {
    intro: "Danse Macabre raises up to five corpses as zombies or skeletons that fight for the caster for as long as they concentrate.",
    detailTitle: "Appearance",
    detail: "Threads of dark energy reach from the caster's fingers into the bodies, which lurch to their feet.",
    context: "The dead fall lifeless again when the spell ends.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 153"
  },
  "2014|xge|Dawn": {
    intro: "Dawn calls down a column of real sunlight that burns creatures caught in it and can be moved across the battlefield.",
    detailTitle: "Appearance",
    detail: "A broad pillar of morning light glows in the chosen spot.",
    context: "The light counts as sunlight.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 153"
  },
  "2014|xge|Dragon's Breath": {
    intro: "Dragon's Breath lets a willing creature breathe out a cone of acid, cold, fire, lightning or poison.",
    detailTitle: "In play",
    detail: "The caster can give the power to an ally or a familiar, who can breathe again on each of their turns while it lasts.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 154"
  },
  "2014|xge|Druid Grove": {
    intro: "Druid Grove turns a stretch of wilderness or cavern into a guarded refuge of fog, grasping vines, walking guardian trees and magical winds or thorns.",
    detailTitle: "Appearance",
    detail: "Strangers meet thick fog, clutching undergrowth and trees carved with druidic symbols that uproot themselves to fight; welcome guests see soft mist with green motes, comfortable vines and a gentle breeze.",
    context: "Cast in the same place every day for a year, the protection becomes permanent.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 154"
  },
  "2014|xge|Dust Devil": {
    intro: "Dust Devil conjures a small spinning funnel of wind that batters and shoves anyone who stays close to it.",
    detailTitle: "Appearance",
    detail: "A swirling column of wind moves where the caster directs it, and over loose dirt or sand it throws up a blinding cloud.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 154"
  },
  "2014|xge|Earth Tremor": {
    intro: "Earth Tremor shakes the ground around the caster, knocking nearby creatures off their feet.",
    detailTitle: "In play",
    detail: "It shakes the ground right around the caster, and loose earth or stone it shakes stays rough underfoot.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Earthbind": {
    intro: "Earthbind wraps a flying creature in glowing bands that drag it down out of the sky.",
    detailTitle: "Appearance",
    detail: "Strips of yellow magical energy loop around the target.",
    context: "It has a very long range, so it can catch flyers before they close in.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 154"
  },
  "2014|xge|Elemental Bane": {
    intro: "Elemental Bane weakens one creature against a chosen element, overcoming any protection it has against it and making that element hurt it more.",
    detailTitle: "In play",
    detail: "The creature also takes extra damage the first time each turn that element hurts it.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Enemies Abound": {
    intro: "Enemies Abound confuses a creature's mind so that it sees everyone as a foe and lashes out at random.",
    detailTitle: "In play",
    detail: "The affected creature may strike its own allies, but being hurt gives it a chance to snap out of it.",
    context: "Creatures that can't be frightened are unaffected.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Enervation": {
    intro: "Enervation sends a tendril of black energy to drain a creature's life turn after turn, feeding part of it back to the caster.",
    detailTitle: "Appearance",
    detail: "An inky black tendril stretches from the caster to the victim.",
    context: "Keeping the drain going takes the caster's action every turn.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Erupting Earth": {
    intro: "Erupting Earth makes the ground explode upward in a fountain of rock and soil, battering creatures and leaving rough terrain behind.",
    detailTitle: "Appearance",
    detail: "A geyser of dirt and stone bursts from the chosen spot.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Far Step": {
    intro: "Far Step lets the caster vanish and reappear a long way off, again and again, for as long as they keep concentrating.",
    detailTitle: "In play",
    detail: "Each hop only takes a bonus action, so the caster can keep moving and still cast or attack.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 155"
  },
  "2014|xge|Find Greater Steed": {
    intro: "Find Greater Steed calls a loyal spirit mount for a paladin in the shape of a griffon, pegasus, peryton, dire wolf, rhinoceros or saber-toothed tiger.",
    detailTitle: "In play",
    detail: "The mount is smarter than an ordinary animal, talks with its rider mind to mind, can share spells the rider casts on themselves, and returns whole each time the spell is cast again.",
    context: "Some of its forms can fly.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 156"
  },
  "2014|xge|Flame Arrows": {
    intro: "Flame Arrows sets the arrows or bolts in a quiver alight with magic, so each shot burns whatever it hits.",
    detailTitle: "In play",
    detail: "It lasts for up to twelve shots or an hour of concentration, whichever runs out first.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 156"
  },
  "2014|xge|Frostbite": {
    intro: "Frostbite coats a creature in numbing frost that hurts it and throws off its next weapon attack.",
    detailTitle: "In play",
    detail: "It is a cantrip, so it can be cast any time, and its damage grows as the caster gains levels.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 156"
  },
  "2014|xge|Guardian of Nature": {
    intro: "Guardian of Nature transforms the caster into either a ferocious primal beast or a sturdy living tree.",
    detailTitle: "Appearance",
    detail: "As a beast the caster grows fur and a feral face; as a tree their skin becomes bark and leaves sprout from their hair.",
    context: "The beast form favors strong melee attacks; the tree form favors toughness, ranged and spell attacks, and slowing nearby enemies.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Gust": {
    intro: "Gust conjures a quick puff of wind that can nudge a creature, push a small object or make harmless breezy effects.",
    detailTitle: "In play",
    detail: "It is a small, flexible trick for shoving an enemy back or for dramatic flair.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Healing Spirit": {
    intro: "Healing Spirit summons a gentle, see-through nature spirit that mends the wounds of creatures who step into it.",
    detailTitle: "Appearance",
    detail: "The spirit looks like a ghostly beast or fey creature, as the caster chooses.",
    context: "It can heal only a limited number of times, and never constructs or undead.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Holy Weapon": {
    intro: "Holy Weapon makes a weapon blaze with holy light, adding radiant damage to its blows until the caster unleashes it in a blinding burst.",
    detailTitle: "Appearance",
    detail: "The weapon glows brightly, lighting the area around its wielder.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Ice Knife": {
    intro: "Ice Knife throws a shard of ice that stabs its target and then shatters in a spray of freezing fragments.",
    detailTitle: "In play",
    detail: "Even if the shard misses, the burst can chill everyone standing close to the target.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Illusory Dragon": {
    intro: "Illusory Dragon shapes shadow-stuff into a huge, terrifying dragon that frightens enemies and breathes a cone of energy where the caster directs it.",
    detailTitle: "Appearance",
    detail: "A massive dragon made of shadow, solid to the touch but impossible to harm.",
    context: "Creatures that see through the illusion have an easier time resisting its breath.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 157"
  },
  "2014|xge|Immolation": {
    intro: "Immolation wraps a creature in magical flames that keep burning it until it shakes them off.",
    detailTitle: "Appearance",
    detail: "The burning victim sheds light, and anyone killed by the fire is left as ash.",
    context: "Water and other ordinary means can't put the flames out.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 158"
  },
  "2014|xge|Infernal Calling": {
    intro: "Infernal Calling summons a devil from the Nine Hells that the caster must bargain with, bully or trick into serving.",
    detailTitle: "In play",
    detail: "The devil is unfriendly and follows its own nature: it might attack the caster or tempt them into evil. It obeys commands that suit it; otherwise the caster has to talk it into them.",
    context: "The spell needs a costly ruby, and the DM runs the devil.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 158"
  },
  "2014|xge|Infestation": {
    intro: "Infestation swarms a creature with biting parasites that sting it and make it stumble a step in a random direction.",
    detailTitle: "In play",
    detail: "It is a cantrip whose damage grows as the caster gains levels.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 158"
  },
  "2014|xge|Investiture of Flame": {
    intro: "Investiture of Flame wreathes the caster in fire that protects them, scorches anyone close, and can be thrown as a line of flame.",
    detailTitle: "Appearance",
    detail: "The caster's whole body is covered in dancing flames that light the area but don't hurt them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 159"
  },
  "2014|xge|Investiture of Ice": {
    intro: "Investiture of Ice covers the caster in frost, protecting them from cold, icing the ground around them, and letting them blast freezing wind.",
    detailTitle: "Appearance",
    detail: "A rime of ice spreads over the caster's body, and the ground near them turns slick with ice.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 159"
  },
  "2014|xge|Investiture of Stone": {
    intro: "Investiture of Stone gives the caster a skin of rock that turns weapons, lets them shake the ground, and lets them pass through earth and stone.",
    detailTitle: "Appearance",
    detail: "Patches of stone spread across the caster's body.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 159"
  },
  "2014|xge|Investiture of Wind": {
    intro: "Investiture of Wind wraps the caster in swirling winds that let them fly, turns aside arrows, and can hurl blasts of wind at enemies.",
    detailTitle: "Appearance",
    detail: "Swirling air surrounds the caster as they rise into the sky.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Invulnerability": {
    intro: "Invulnerability makes the caster impossible to damage for as long as they keep concentrating.",
    detailTitle: "In play",
    detail: "Nothing can hurt the caster while it lasts.",
    context: "It uses up a costly piece of adamantine.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Life Transference": {
    intro: "Life Transference lets the caster hurt themselves to heal someone else for twice as much.",
    detailTitle: "In play",
    detail: "It is a powerful emergency heal, paid for with the caster's own hit points.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Maddening Darkness": {
    intro: "Maddening Darkness fills a huge area with magical blackness full of shrieks and mad laughter that tear at the minds of those inside.",
    detailTitle: "Appearance",
    detail: "A vast sphere of total blackness that no eyes can see through, echoing with gibbering voices.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Maelstrom": {
    intro: "Maelstrom creates a churning vortex of water that batters creatures caught in it and drags them toward its center.",
    detailTitle: "Appearance",
    detail: "A wide pool of spinning water appears on the ground or in open water.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Magic Stone": {
    intro: "Magic Stone charges up to three pebbles so that they hit like sling stones driven by magic, and anyone can throw them.",
    detailTitle: "In play",
    detail: "The caster can hand the stones to allies, who use the caster's own spellcasting skill to aim them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Mass Polymorph": {
    intro: "Mass Polymorph turns up to ten creatures into beasts at once, allies into fierce animals or foes into harmless ones.",
    detailTitle: "In play",
    detail: "Each transformed creature keeps its own mind behind the beast's body, and changes back once its beast form is beaten down.",
    context: "Unwilling targets get a chance to resist; shapechangers always do.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 160"
  },
  "2014|xge|Maximilian's Earthen Grasp": {
    intro: "Maximilian's Earthen Grasp raises a hand of packed earth from the ground that grabs a creature, holds it fast and squeezes.",
    detailTitle: "Appearance",
    detail: "A human-sized hand made of soil pushes up out of the ground.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 161"
  },
  "2014|xge|Melf's Minute Meteors": {
    intro: "Melf's Minute Meteors sets a handful of tiny meteors circling the caster, ready to be flung one or two at a time as small fiery explosions.",
    detailTitle: "Appearance",
    detail: "Little glowing rocks orbit the caster until they are thrown.",
    context: "Throwing them takes only a bonus action, so the caster can keep doing other things.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 161"
  },
  "2014|xge|Mental Prison": {
    intro: "Mental Prison traps a creature inside a terrifying illusion that holds it in place, and punishes it badly if it tries to break out.",
    detailTitle: "Appearance",
    detail: "Only the victim sees the cell: walls of fire, floating blades, snapping jaws or whatever the caster imagines.",
    context: "Creatures that can't be charmed see through it.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 161"
  },
  "2014|xge|Mighty Fortress": {
    intro: "Mighty Fortress raises a walled stone castle with corner towers and a furnished keep out of open ground, complete with a hundred invisible servants and daily feasts.",
    detailTitle: "Appearance",
    detail: "Four towers joined by stone walls surround a three-story keep that the caster can lay out and decorate as they like.",
    context: "It lasts a week, or forever if renewed on the same spot every week for a year.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 161"
  },
  "2014|xge|Mind Spike": {
    intro: "Mind Spike stabs a creature's mind with psychic pain and, if it fails to resist, lets the caster track it wherever it goes.",
    detailTitle: "In play",
    detail: "A creature marked this way can't hide from the caster, even when invisible.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 162"
  },
  "2014|xge|Mold Earth": {
    intro: "Mold Earth lets the caster dig, shift and shape small patches of earth, or make words and pictures appear on dirt or stone.",
    detailTitle: "In play",
    detail: "It can dig out loose earth, turn ground rough or smooth, or make shapes and colors appear in the dirt.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 162"
  },
  "2014|xge|Negative Energy Flood": {
    intro: "Negative Energy Flood blasts a creature with death energy that can raise it as a mindless zombie, or strengthens an undead target instead.",
    detailTitle: "In play",
    detail: "A zombie raised this way isn't under the caster's control; it attacks whoever is nearest.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Power Word Pain": {
    intro: "Power Word Pain speaks a single word that leaves a weakened creature crippled by agony, slow, clumsy and struggling to cast spells.",
    detailTitle: "In play",
    detail: "It only works on creatures already worn down to 100 hit points or fewer, and not on those that can't be charmed.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Primal Savagery": {
    intro: "Primal Savagery turns the caster's teeth or nails into acid-dripping weapons for a single savage strike.",
    detailTitle: "Appearance",
    detail: "The caster's teeth or fingernails lengthen and sharpen for a moment, then go back to normal.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Primordial Ward": {
    intro: "Primordial Ward shields the caster against the elements, and can be turned into total protection from one element at a key moment.",
    detailTitle: "In play",
    detail: "Switching to full immunity ends the broader protection soon after.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Psychic Scream": {
    intro: "Psychic Scream is a mental blast that strikes many minds at once, stunning them, and can make a slain creature's head burst.",
    detailTitle: "In play",
    detail: "It ignores creatures too simple-minded to be affected.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Pyrotechnics": {
    intro: "Pyrotechnics turns an existing fire into either a dazzling burst of fireworks or a thick cloud of black smoke.",
    detailTitle: "Appearance",
    detail: "The chosen flames either explode in bright colors that leave onlookers seeing spots, or billow into heavy black smoke.",
    context: "It needs a fire to work with; it doesn't make one.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 163"
  },
  "2014|xge|Scatter": {
    intro: "Scatter instantly moves up to five creatures at once, allies or foes, to new spots the caster can see.",
    detailTitle: "In play",
    detail: "It can pull allies out of danger, break up a group of enemies, or move foes away from where they want to be.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 164"
  },
  "2014|xge|Shadow Blade": {
    intro: "Shadow Blade conjures a sword made of solid shadow that strikes the mind instead of the body.",
    detailTitle: "Appearance",
    detail: "A blade of gloom forms in the caster's hand; it can be thrown and returns when called.",
    context: "It is most dangerous in dim light and shadow.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 164"
  },
  "2014|xge|Shadow of Moil": {
    intro: "Shadow of Moil wraps the caster in flickering black shadows that hide them, dim the light around them, and lash anyone who hits them up close.",
    detailTitle: "Appearance",
    detail: "Shadows that move like flames cover the caster's body and swallow the nearby light.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 164"
  },
  "2014|xge|Shape Water": {
    intro: "Shape Water lets the caster push, sculpt, color or freeze a small amount of water.",
    detailTitle: "In play",
    detail: "The water can be pushed, shaped into moving forms, recolored or frozen for a while.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 164"
  },
  "2014|xge|Sickening Radiance": {
    intro: "Sickening Radiance floods an area with a poisonous green glow that burns and weakens anyone caught in it.",
    detailTitle: "Appearance",
    detail: "A sickly green light spreads through the area, and creatures it harms start to glow the same color, so they can't hide while it lasts.",
    context: "The weariness it causes fades when the spell ends.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 164"
  },
  "2014|xge|Skill Empowerment": {
    intro: "Skill Empowerment makes a willing creature exceptionally good at one skill it already knows.",
    detailTitle: "In play",
    detail: "It turns a trained skill into true mastery for about an hour.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 165"
  },
  "2014|xge|Skywrite": {
    intro: "Skywrite spells out a few words in the sky with clouds.",
    detailTitle: "Appearance",
    detail: "A few words of white cloud hang in the sky where anyone below can read them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 165"
  },
  "2014|xge|Snare": {
    intro: "Snare turns a loop of rope into a hidden magical trap that hoists an unwary creature upside down.",
    detailTitle: "Appearance",
    detail: "The rope vanishes once the trap is laid; whoever steps in is jerked into the air and left dangling by an unseen loop.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 165"
  },
  "2014|xge|Snilloc's Snowball Swarm": {
    intro: "Snilloc's Snowball Swarm pelts a small area with a flurry of magical snowballs.",
    detailTitle: "Appearance",
    detail: "A burst of hard, icy snowballs bursts out of thin air at a chosen spot.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 165"
  },
  "2014|xge|Soul Cage": {
    intro: "Soul Cage traps the soul of a humanoid at the moment of its death so the caster can question it and feed on it.",
    detailTitle: "Appearance",
    detail: "The dying creature's soul is pulled into a tiny silver cage.",
    context: "While caged, the soul can be asked questions, drained for healing, or used to spy on places it once saw. The dead can't be raised until it goes free.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 165"
  },
  "2014|xge|Steel Wind Strike": {
    intro: "Steel Wind Strike sends the caster flashing between up to five enemies, cutting each one before reappearing beside one of them.",
    detailTitle: "Appearance",
    detail: "The caster flourishes a weapon and vanishes, and a blur of steel strikes several foes in a single moment.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 166"
  },
  "2014|xge|Storm Sphere": {
    intro: "Storm Sphere creates a roaring ball of wind that batters those inside and can throw lightning at nearby targets.",
    detailTitle: "Appearance",
    detail: "A huge sphere of howling, whirling air hangs in place, crackling with lightning and drowning out nearby sounds.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 166"
  },
  "2014|xge|Summon Greater Demon": {
    intro: "Summon Greater Demon calls up a powerful demon that obeys the caster only for as long as it fails to break free.",
    detailTitle: "In play",
    detail: "A demon that slips its leash turns on whoever is nearest, so careful casters draw a protective circle of blood around themselves.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 166"
  },
  "2014|xge|Summon Lesser Demons": {
    intro: "Summon Lesser Demons unleashes a pack of small demons that attack anyone nearby, the caster included.",
    detailTitle: "In play",
    detail: "The demons can't be controlled; a circle of blood is the caster's only protection from them.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 167"
  },
  "2014|xge|Synaptic Static": {
    intro: "Synaptic Static sets off a burst of psychic force that hurts minds and leaves them muddled and clumsy.",
    detailTitle: "In play",
    detail: "Those who fail struggle to hit, act or keep their focus until they shake it off.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 167"
  },
  "2014|xge|Temple of the Gods": {
    intro: "Temple of the Gods raises a temple of magical force, dedicated to the caster's faith, that shelters allies and keeps chosen kinds of creatures out.",
    detailTitle: "Appearance",
    detail: "The caster decides how it looks: a building with one door and any number of windows, an altar or idol inside, and the smell of incense in the air.",
    context: "Kept up daily for a year, it becomes permanent.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 167"
  },
  "2014|xge|Tenser's Transformation": {
    intro: "Tenser's Transformation turns a spellcaster into a mighty warrior for a short time, at the cost of their spellcasting.",
    detailTitle: "In play",
    detail: "While it lasts the caster fights like a trained soldier, tougher and far deadlier with weapons, but can't cast spells.",
    context: "It can leave the caster exhausted when it ends.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 168"
  },
  "2014|xge|Thunder Step": {
    intro: "Thunder Step whisks the caster away to a nearby spot, leaving a deafening boom of thunder behind that hurts those nearby.",
    detailTitle: "In play",
    detail: "The caster can bring one companion along.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 168"
  },
  "2014|xge|Thunderclap": {
    intro: "Thunderclap lets out a booming burst of sound that hurts everyone standing right next to the caster.",
    detailTitle: "Appearance",
    detail: "A loud crack of thunder bursts from the caster, heard well beyond the fight.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 168"
  },
  "2014|xge|Tidal Wave": {
    intro: "Tidal Wave drops a crashing wave on a line of creatures, knocking them off their feet.",
    detailTitle: "Appearance",
    detail: "A wave rises from nowhere, slams down, and floods outward across the ground, dousing fires.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 168"
  },
  "2014|xge|Tiny Servant": {
    intro: "Tiny Servant brings a small object to life as a little helper that follows the caster's orders for hours.",
    detailTitle: "Appearance",
    detail: "The object grows small arms and legs and scurries about on errands, climbing as easily as it walks.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 168"
  },
  "2014|xge|Toll the Dead": {
    intro: "Toll the Dead rings a ghostly death knell around one creature, and it hits harder if the target is already hurt.",
    detailTitle: "Appearance",
    detail: "The slow toll of an unseen funeral bell sounds around the target.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 169"
  },
  "2014|xge|Transmute Rock": {
    intro: "Transmute Rock turns stone into deep mud, or mud into solid rock, across a large area.",
    detailTitle: "In play",
    detail: "It can bog down a whole group, bring a stone ceiling raining down as mud, or lock creatures inside hardened ground.",
    context: "The change lasts until it is magically undone.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 169"
  },
  "2014|xge|Vitriolic Sphere": {
    intro: "Vitriolic Sphere hurls a glowing green ball of acid that bursts over a wide area and keeps burning those it splashes.",
    detailTitle: "Appearance",
    detail: "A bright emerald orb streaks to its target and splashes acid in every direction.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Wall of Light": {
    intro: "Wall of Light raises a blazing barrier of light that blinds and burns, and can be spent as beams fired at enemies.",
    detailTitle: "Appearance",
    detail: "A shimmering sheet of brilliant light lights up the area for hundreds of feet and shrinks each time a beam leaps from it.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Wall of Sand": {
    intro: "Wall of Sand raises a swirling barrier of sand that blocks sight and slows and blinds anyone who pushes through it.",
    detailTitle: "Appearance",
    detail: "A thick curtain of whirling sand rises from the ground.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Wall of Water": {
    intro: "Wall of Water raises a standing barrier of water that hampers arrows and fire and can be frozen into ice.",
    detailTitle: "Appearance",
    detail: "A sheet or ring of water stands upright on the ground, holding its shape until the magic ends.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Warding Wind": {
    intro: "Warding Wind surrounds the caster with a roaring gale that knocks aside arrows, blows out torches and keeps clouds of gas away.",
    detailTitle: "Appearance",
    detail: "A loud, steady wind circles the caster, so strong that no one inside it can hear.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Watery Sphere": {
    intro: "Watery Sphere conjures a floating ball of water that swallows and holds creatures, and the caster can roll it around the battlefield.",
    detailTitle: "Appearance",
    detail: "A large globe of water hovers above the ground with creatures trapped inside, then splashes down when the magic ends.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 170"
  },
  "2014|xge|Whirlwind": {
    intro: "Whirlwind sends down a towering funnel of wind that the caster steers across the ground, battering and lifting everything in its path.",
    detailTitle: "Appearance",
    detail: "A howling column of spinning air sweeps over the ground, pulling up loose objects and creatures and carrying them higher.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 171"
  },
  "2014|xge|Word of Radiance": {
    intro: "Word of Radiance lets the caster speak a holy word that sears chosen enemies standing close by.",
    detailTitle: "Appearance",
    detail: "A flash of burning holy light bursts from the caster as they speak.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 171"
  },
  "2014|xge|Wrath of Nature": {
    intro: "Wrath of Nature wakes the trees, grass and stones of an area to fight the caster's enemies.",
    detailTitle: "Appearance",
    detail: "Branches whip, roots and vines grab at feet, undergrowth tangles, and loose stones fly through the air.",
    source: "https://www.dndbeyond.com/sources/dnd/xgte", sourceLabel: "Xanathar's Guide to Everything, p. 171"
  },
  "2014|tce|Blade of Disaster": {
    intro: "Blade of Disaster tears a floating, sword-shaped rift in reality that the caster sends slicing through enemies.",
    detailTitle: "Appearance",
    detail: "A blade-shaped tear between planes, about 3 feet long, hangs in the air and moves where the caster sends it, passing through any barrier.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 106"
  },
  "2014|tce|Booming Blade": {
    intro: "Booming Blade charges a weapon strike with thunder that bursts if the struck creature moves away.",
    detailTitle: "Appearance",
    detail: "The target is wrapped in crackling, rumbling energy after the hit, which booms if it walks off.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 106"
  },
  "2014|tce|Dream of the Blue Veil": {
    intro: "Dream of the Blue Veil carries the caster and their companions to another world of the Material Plane through a shared dream.",
    detailTitle: "Appearance",
    detail: "The travellers sleep for hours, dreaming of the other world, until each of them pulls aside a mysterious blue curtain and wakes up there.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 106"
  },
  "2014|tce|Green-Flame Blade": {
    intro: "Green-Flame Blade wreathes a weapon strike in green fire that leaps on to a second, nearby foe.",
    detailTitle: "Appearance",
    detail: "Emerald flames burst from the struck creature and jump to someone standing next to it.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 107"
  },
  "2014|tce|Intellect Fortress": {
    intro: "Intellect Fortress shields a mind, making it harder to hurt with psychic attacks or to sway with magic.",
    detailTitle: "In play",
    detail: "The protected creature shrugs off mental assaults much more easily for up to an hour.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 107"
  },
  "2014|tce|Lightning Lure": {
    intro: "Lightning Lure snaps a whip of lightning around a creature and yanks it close, shocking it if it ends up next to the caster.",
    detailTitle: "Appearance",
    detail: "A crackling lash of lightning leaps from the caster and drags the target in.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 107"
  },
  "2014|tce|Spirit Shroud": {
    intro: "Spirit Shroud surrounds the caster with spirits of the dead that add their chill, decay or holy light to the caster's attacks and slow nearby foes.",
    detailTitle: "Appearance",
    detail: "Ghostly spirits flit around the caster for as long as it lasts.",
    context: "Creatures hurt by the spirits can't be healed for a short time.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 108"
  },
  "2014|tce|Sword Burst": {
    intro: "Sword Burst spins a ring of ghostly blades around the caster, cutting everyone standing close.",
    detailTitle: "Appearance",
    detail: "Spectral swords flash into being, whirl once around the caster, and vanish.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 115"
  },
  "2014|tce|Tasha's Caustic Brew": {
    intro: "Tasha's Caustic Brew sprays a line of clinging acid that keeps burning those it coats until it is washed or scraped off.",
    detailTitle: "Appearance",
    detail: "A stream of acid gushes from the caster across everyone in its path.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 115"
  },
  "2014|tce|Tasha's Mind Whip": {
    intro: "Tasha's Mind Whip lashes a creature's mind, hurting it and leaving it able to do only one thing on its next turn.",
    detailTitle: "In play",
    detail: "A struck creature can't react and has to pick between moving and acting.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 115"
  },
  "2014|tce|Tasha's Otherworldly Guise": {
    intro: "Tasha's Otherworldly Guise reshapes the caster with the power of the heavens or the lower planes, giving them wings and making them a formidable fighter.",
    detailTitle: "Appearance",
    detail: "Spectral wings unfurl from the caster's back as they take on an otherworldly look.",
    context: "The caster chooses the Upper or Lower Planes, which decides what harm they become immune to.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 116"
  },
  "2014|tce|Summon Aberration": {
    intro: "Summon Aberration calls up an alien spirit, in the shape of a beholder-like creature, a slaad or a star spawn, to fight for the caster.",
    detailTitle: "Appearance",
    detail: "The spirit looks like the kind of aberration the caster chose: a beholder-like creature, a slaad, or a star spawn whose whispers harm the minds of those close by.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 109"
  },
  "2014|tce|Summon Beast": {
    intro: "Summon Beast calls up a nature spirit in the shape of an animal of the air, land or water to fight beside the caster.",
    detailTitle: "Appearance",
    detail: "The spirit looks like an animal of the caster's choice from the chosen environment.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 109"
  },
  "2014|tce|Summon Celestial": {
    intro: "Summon Celestial calls down an angelic spirit that fights for the caster with a radiant bow or mace and can heal with a touch.",
    detailTitle: "Appearance",
    detail: "A large angelic figure appears, armed either with a radiant bow or with a radiant mace.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 110"
  },
  "2014|tce|Summon Construct": {
    intro: "Summon Construct calls up a sturdy construct of clay, metal or stone to fight for the caster.",
    detailTitle: "Appearance",
    detail: "The spirit looks like a golem or a modron made of the chosen material; a metal one is hot to the touch.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 111"
  },
  "2014|tce|Summon Elemental": {
    intro: "Summon Elemental calls up a spirit of air, earth, fire or water to fight for the caster.",
    detailTitle: "Appearance",
    detail: "A two-legged figure made of, or wrapped in, the chosen element appears.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 111"
  },
  "2014|tce|Summon Fey": {
    intro: "Summon Fey calls up a small, quick fey spirit that darts about the battle, blinking from place to place to strike.",
    detailTitle: "Appearance",
    detail: "A fey creature of the caster's choice appears, marked by the mood the caster chose: fuming, mirthful or tricksy.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 112"
  },
  "2014|tce|Summon Fiend": {
    intro: "Summon Fiend calls up a demon, devil or yugoloth spirit from the Lower Planes to fight for the caster.",
    detailTitle: "Appearance",
    detail: "A large fiend of the chosen kind appears; a demon explodes in fire when it is destroyed or the spell ends.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 112"
  },
  "2014|tce|Summon Shadowspawn": {
    intro: "Summon Shadowspawn calls up a twisted shadow creature born of fury, despair or fear to fight for the caster.",
    detailTitle: "Appearance",
    detail: "A misshapen, two-legged shadow appears, its look shaped by the emotion the caster chose.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 113"
  },
  "2014|tce|Summon Undead": {
    intro: "Summon Undead raises a ghost, a decaying body or a skeleton spirit to fight for the caster.",
    detailTitle: "Appearance",
    detail: "The spirit takes the form the caster chose: a drifting ghost, a putrid body that sickens those nearby, or a skeleton that hurls bolts of grave energy.",
    source: "https://www.dndbeyond.com/sources/dnd/tcoe", sourceLabel: "Tasha's Cauldron of Everything, p. 114"
  },
  "2014|ftd|Ashardalon's Stride": {
    intro: "Ashardalon's Stride sends the caster racing across the battlefield on jets of dragon fire, scorching whatever they pass.",
    detailTitle: "Appearance",
    detail: "Billowing flames burst from the caster's feet and leave a trail of heat behind them.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 19"
  },
  "2014|ftd|Draconic Transformation": {
    intro: "Draconic Transformation gives the caster a dragon's senses, wings and breath for a short time.",
    detailTitle: "Appearance",
    detail: "The caster roars and takes on draconic features, with insubstantial wings and a cone of shimmering energy for breath.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 19"
  },
  "2014|ftd|Fizban's Platinum Shield": {
    intro: "Fizban's Platinum Shield wraps one creature in a glowing silver field that protects it from dragon-like breath and blasts.",
    detailTitle: "Appearance",
    detail: "A soft silvery light surrounds the protected creature and can be passed from one ally to another.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 20"
  },
  "2014|ftd|Nathair's Mischief": {
    intro: "Nathair's Mischief fills an area with playful fey and dragon magic that changes every round, from charming smells to fits of giggles.",
    detailTitle: "Appearance",
    detail: "Depending on the round, the area smells of apple pie, sprouts water-spraying flowers, sets creatures giggling, or fills with floating drops of molasses.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 20"
  },
  "2014|ftd|Raulothim's Psychic Lance": {
    intro: "Raulothim's Psychic Lance stabs a creature's mind with a beam of psychic force, and can find a target by name even if it is out of sight.",
    detailTitle: "Appearance",
    detail: "A gleaming lance of mental energy flashes out from the caster's forehead.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 21"
  },
  "2014|ftd|Rime's Binding Ice": {
    intro: "Rime's Binding Ice blasts a cone of freezing cold that can lock creatures in place with ice.",
    detailTitle: "Appearance",
    detail: "A burst of cold rushes out from the caster, and ice forms on the creatures it catches, slowing them down.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 21"
  },
  "2014|ftd|Summon Draconic Spirit": {
    intro: "Summon Draconic Spirit calls up a dragon-shaped spirit that fights for the caster and shares one of its protections with them.",
    detailTitle: "Appearance",
    detail: "A large dragon of the chromatic, gem or metallic family appears, able to fly, swim and breathe destructive energy.",
    source: "https://www.dndbeyond.com/sources/dnd/ftod", sourceLabel: "Fizban’s Treasury of Dragons, p. 21"
  },
  "2014|scc|Borrowed Knowledge": {
    intro: "Borrowed Knowledge lets the caster draw on the spirits of the past to gain a skill they lack for an hour.",
    detailTitle: "In play",
    detail: "The caster becomes trained in one skill they didn't know before, until the spell ends.",
    source: "https://www.dndbeyond.com/sources/dnd/sacoc", sourceLabel: "Strixhaven: A Curriculum of Chaos, p. 37"
  },
  "2014|scc|Kinetic Jaunt": {
    intro: "Kinetic Jaunt lets the caster dance through a fight, slipping past and between enemies without being caught.",
    detailTitle: "Appearance",
    detail: "The caster moves with quick, dancing steps, weaving straight through the spaces of other creatures.",
    source: "https://www.dndbeyond.com/sources/dnd/sacoc", sourceLabel: "Strixhaven: A Curriculum of Chaos, p. 37"
  },
  "2014|scc|Silvery Barbs": {
    intro: "Silvery Barbs turns another creature's success into a stumble and hands the momentum to someone else.",
    detailTitle: "In play",
    detail: "It forces a foe to redo a roll it just made, and gives an ally or the caster an edge on their next one.",
    source: "https://www.dndbeyond.com/sources/dnd/sacoc", sourceLabel: "Strixhaven: A Curriculum of Chaos, p. 38"
  },
  "2014|scc|Vortex Warp": {
    intro: "Vortex Warp twists space to fling a creature, friend or foe, to another spot the caster can see.",
    detailTitle: "Appearance",
    detail: "Space warps around the target, and it vanishes and reappears somewhere else nearby.",
    source: "https://www.dndbeyond.com/sources/dnd/sacoc", sourceLabel: "Strixhaven: A Curriculum of Chaos, p. 38"
  },
  "2014|scc|Wither and Bloom": {
    intro: "Wither and Bloom drains life from enemies in an area while letting one creature there recover.",
    detailTitle: "Appearance",
    detail: "Plants in the area shrivel and die as the magic passes through.",
    source: "https://www.dndbeyond.com/sources/dnd/sacoc", sourceLabel: "Strixhaven: A Curriculum of Chaos, p. 38"
  },
  "2014|scag|Booming Blade": {
    intro: "Booming Blade charges a weapon strike with thunder that bursts if the struck creature moves away.",
    detailTitle: "Appearance",
    detail: "The target is wrapped in rumbling energy after the hit, which booms if it walks off.",
    source: "https://www.dndbeyond.com/sources/dnd/scag", sourceLabel: "Sword Coast Adventurer’s Guide, p. 142"
  },
  "2014|scag|Green-Flame Blade": {
    intro: "Green-Flame Blade wreathes a weapon strike in green fire that leaps on to a second, nearby foe.",
    detailTitle: "Appearance",
    detail: "Emerald flames burst from the struck creature and jump to someone standing next to it.",
    source: "https://www.dndbeyond.com/sources/dnd/scag", sourceLabel: "Sword Coast Adventurer’s Guide, p. 143"
  },
  "2014|scag|Lightning Lure": {
    intro: "Lightning Lure snaps a whip of lightning around a creature and yanks it close, shocking it if it ends up next to the caster.",
    detailTitle: "Appearance",
    detail: "A crackling lash of lightning leaps from the caster and drags the target in.",
    source: "https://www.dndbeyond.com/sources/dnd/scag", sourceLabel: "Sword Coast Adventurer’s Guide, p. 143"
  },
  "2014|scag|Sword Burst": {
    intro: "Sword Burst spins a ring of ghostly blades around the caster, cutting everyone standing close.",
    detailTitle: "Appearance",
    detail: "Spectral swords flash into being, whirl once around the caster, and vanish.",
    source: "https://www.dndbeyond.com/sources/dnd/scag", sourceLabel: "Sword Coast Adventurer’s Guide, p. 143"
  },
  "2024|phb-2024|Arcane Gate": {
    intro: "Arcane Gate opens two linked rings, one beside the caster and one far away, so anyone can step through one and out the other.",
    detailTitle: "Appearance",
    detail: "Each portal is an upright ring of light, hovering just above the ground and filled with a mist that hides what lies beyond.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 242"
  },
  "2024|phb-2024|Armor of Agathys": {
    intro: "Armor of Agathys wraps the caster in a coat of magical frost that soaks up harm and bites back at anyone who strikes them up close.",
    detailTitle: "Appearance",
    detail: "A layer of frost covers the caster, chilling any creature that hits them.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 243"
  },
  "2024|phb-2024|Aura of Purity": {
    intro: "Aura of Purity surrounds the caster with a cleansing aura that shields nearby allies from poison and from many disabling conditions.",
    detailTitle: "Appearance",
    detail: "A pure, protective aura spreads out around the caster and moves with them.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 244"
  },
  "2024|phb-2024|Aura of Vitality": {
    intro: "Aura of Vitality surrounds the caster with healing energy that can mend one creature in the aura again and again.",
    detailTitle: "Appearance",
    detail: "A life-giving aura spreads out around the caster and moves with them.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 244"
  },
  "2024|phb-2024|Banishing Smite": {
    intro: "Banishing Smite charges a melee blow with force that can hurl a badly hurt foe out of the world for a while.",
    detailTitle: "Appearance",
    detail: "The struck creature can vanish into a harmless pocket plane, then reappear where it stood when the magic ends.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 245"
  },
  "2024|phb-2024|Beast Sense": {
    intro: "Beast Sense lets the caster share a willing animal's senses, seeing and hearing what it does.",
    detailTitle: "Appearance",
    detail: "The caster touches the animal, and from then on can perceive the world through its eyes, ears and nose.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 245"
  },
  "2024|phb-2024|Blade Ward": {
    intro: "Blade Ward wraps the caster in a protective ward that makes attacks against them less likely to land.",
    detailTitle: "Appearance",
    detail: "A protective ward surrounds the caster, making blows harder to land.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 247"
  },
  "2024|phb-2024|Blinding Smite": {
    intro: "Blinding Smite fills a melee blow with radiant light that can leave the target unable to see.",
    detailTitle: "Appearance",
    detail: "The weapon strikes with a burst of radiance that dazzles the creature it hits.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 247"
  },
  "2024|phb-2024|Circle of Power": {
    intro: "Circle of Power surrounds the caster with an aura that helps nearby allies resist spells and magic.",
    detailTitle: "Appearance",
    detail: "A divine aura spreads out around the caster and moves with them.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 250"
  },
  "2024|phb-2024|Cloud of Daggers": {
    intro: "Cloud of Daggers fills a small space with spinning knives that cut anyone inside, and the caster can shift it around.",
    detailTitle: "Appearance",
    detail: "A cluster of daggers spins in the air, slicing whatever comes into it.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 251"
  },
  "2024|phb-2024|Compelled Duel": {
    intro: "Compelled Duel challenges one creature, which is then drawn to fight the caster and stay near them.",
    detailTitle: "Appearance",
    detail: "The target finds it hard to turn on anyone but the caster, or to walk away from them.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 252"
  },
  "2024|phb-2024|Cordon of Arrows": {
    intro: "Cordon of Arrows sets arrows or bolts in the ground as a magical guard that shoots at intruders who come near.",
    detailTitle: "Appearance",
    detail: "A few arrows stand planted in the earth, and one leaps up to strike any creature that comes close.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 258"
  },
  "2024|phb-2024|Crown of Madness": {
    intro: "Crown of Madness twists a person's mind so they lash out at whoever the caster picks.",
    detailTitle: "Appearance",
    detail: "A spectral crown appears on the charmed creature's head.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 259"
  },
  "2024|phb-2024|Crusader's Mantle": {
    intro: "Crusader's Mantle surrounds the caster with holy power that makes their allies' blows burn with radiance.",
    detailTitle: "Appearance",
    detail: "A radiant aura spreads out around the caster, and nearby allies' strikes shine with it.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 259"
  },
  "2024|phb-2024|Destructive Wave": {
    intro: "Destructive Wave sends a shock of holy or unholy energy rolling out from the caster, battering chosen foes and knocking them down.",
    detailTitle: "Appearance",
    detail: "A ripple of thunder and divine energy rolls outward from the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 261"
  },
  "2024|phb-2024|Elemental Weapon": {
    intro: "Elemental Weapon fills an ordinary weapon with the power of an element, making it strike truer and harder.",
    detailTitle: "Appearance",
    detail: "The touched weapon becomes charged with acid, frost, flame, lightning or thunder.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 267"
  },
  "2024|phb-2024|Feign Death": {
    intro: "Feign Death puts a willing creature into a trance so deep it seems truly dead.",
    detailTitle: "Appearance",
    detail: "The creature lies still and lifeless to every eye, unable to see or move until the trance ends.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 271"
  },
  "2024|phb-2024|Friends": {
    intro: "Friends makes one person feel friendly toward the caster for a short time, though they realise it afterward.",
    detailTitle: "Appearance",
    detail: "The caster's manner turns warm and winning, and the target finds them easy to like.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 277"
  },
  "2024|phb-2024|Grasping Vine": {
    intro: "Grasping Vine grows a vine out of the ground that lashes at creatures, drags them close and holds them.",
    detailTitle: "Appearance",
    detail: "A thick vine bursts from a surface and whips out to seize those nearby.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 280"
  },
  "2024|phb-2024|Hail of Thorns": {
    intro: "Hail of Thorns makes a ranged shot burst into a spray of thorns that strikes the target and those around it.",
    detailTitle: "Appearance",
    detail: "As the shot lands, a rain of thorns sprouts from the weapon or ammunition and scatters around the target.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 283"
  },
  "2024|phb-2024|Hunger of Hadar": {
    intro: "Hunger of Hadar opens a sphere of lightless black onto a realm of horrors, chilling and burning whoever is caught inside.",
    detailTitle: "Appearance",
    detail: "A globe of lightless black fills the area, echoing with whispers and wet slurping sounds, while unseen tentacles grope at those within.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 286"
  },
  "2024|phb-2024|Lightning Arrow": {
    intro: "Lightning Arrow turns a ranged shot into a bolt of lightning that strikes the target and crackles out at those around it.",
    detailTitle: "Appearance",
    detail: "The arrow, bolt or thrown weapon becomes a streak of lightning in flight, then returns to its normal form.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 292"
  },
  "2024|phb-2024|Staggering Smite": {
    intro: "Staggering Smite drives a melee blow into the target's mind as well as its body, which can leave it reeling.",
    detailTitle: "Appearance",
    detail: "The weapon strikes with a jolt of mental force that can leave the target dazed.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 320"
  },
  "2024|phb-2024|Swift Quiver": {
    intro: "Swift Quiver fills the caster's quiver with endless magical ammunition so they can shoot much faster.",
    detailTitle: "Appearance",
    detail: "Fresh arrows or bolts keep appearing in the quiver, and each one crumbles away after it is shot.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 329"
  },
  "2024|phb-2024|Telepathy": {
    intro: "Telepathy links the caster's mind with a friend's anywhere on the same plane, so they can share words and images for a whole day.",
    detailTitle: "Appearance",
    detail: "There is nothing to see: the two minds simply hear and sense each other's messages.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 331"
  },
  "2024|phb-2024|Thunderous Smite": {
    intro: "Thunderous Smite makes a melee blow boom like thunder, which can knock the target back and off its feet.",
    detailTitle: "Appearance",
    detail: "The strike lands with a boom of thunder that can be heard far away.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 334"
  },
  "2024|phb-2024|Wrathful Smite": {
    intro: "Wrathful Smite fills a melee blow with dread that can leave the target terrified of the caster.",
    detailTitle: "Appearance",
    detail: "The strike carries a wave of fear that grips the creature it hits.",
    source: "https://www.dndbeyond.com/sources/dnd/phb-2024", sourceLabel: "Player's Handbook (2024), p. 343"
  },
  "2014|ggr|Encode Thoughts": {
    intro: "Encode Thoughts pulls a memory, an idea or a few words out of the caster's mind and spins it into a glowing thread that someone else can carry and read.",
    detailTitle: "Appearance",
    detail: "A weightless ribbon of glowing energy forms beside the caster and can be carried around like a strip of cloth.",
    source: "https://www.dndbeyond.com/sources/dnd/ggr", sourceLabel: "Guildmasters’ Guide to Ravnica, p. 47"
  },
  "2024|hof|Alustriel's Mooncloak": {
    intro: "Alustriel's Mooncloak bathes the caster and nearby allies in protective moonlight, which can be spent at the end to free someone or heal them.",
    detailTitle: "Appearance",
    detail: "Soft moonlight spreads out around the caster and moves with them.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 142"
  },
  "2024|hof|Backlash": {
    intro: "Backlash lets the caster blunt a hit they have just taken and lash the attacker with force in return.",
    detailTitle: "Appearance",
    detail: "A flash of warding energy meets the blow, and a burst of force can strike back at whoever dealt it.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 142"
  },
  "2024|hof|Blade of Disaster": {
    intro: "Blade of Disaster opens a blade-shaped tear between worlds that the caster sends slicing through foes and through any barrier.",
    detailTitle: "Appearance",
    detail: "A 3-foot rift shaped like a blade hangs in the air, cutting a path of raw force wherever it is sent.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 143"
  },
  "2024|hof|Cacophonic Shield": {
    intro: "Cacophonic Shield surrounds the caster with a roar of sound that batters and deafens anyone who comes close, and throws off ranged attacks.",
    detailTitle: "Appearance",
    detail: "Booming echoes ring out all around the caster and move with them.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 143"
  },
  "2024|hof|Conjure Constructs": {
    intro: "Conjure Constructs summons a cluster of clockwork spirits that can strike foes with force or shield allies.",
    detailTitle: "Appearance",
    detail: "A neat group of ghostly mechanical figures, like modrons, marches where the caster directs.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 143"
  },
  "2024|hof|Death Armor": {
    intro: "Death Armor wraps a creature in a dark aura that helps it cling to life and harms those who strike it up close.",
    detailTitle: "Appearance",
    detail: "An inky shadow clings around the protected creature.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 143"
  },
  "2024|hof|Deryan's Helpful Homunculi": {
    intro: "Deryan's Helpful Homunculi calls up little ghostly helpers that work beside the caster at a craft, finishing the job in half the time.",
    detailTitle: "Appearance",
    detail: "Small, intangible constructs, such as homunculi, bustle around the caster's workbench.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 143"
  },
  "2024|hof|Dirge": {
    intro: "Dirge spreads a mournful, deathly power around the caster that stops healing and drains the strength of those caught in it.",
    detailTitle: "Appearance",
    detail: "A dark aura of death spreads out from the caster, dragging creatures to the ground.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 144"
  },
  "2024|hof|Doomtide": {
    intro: "Doomtide releases a rolling cloud of black fog that fills minds with dread as it drifts away from the caster.",
    detailTitle: "Appearance",
    detail: "A sphere of inky, lightless fog creeps across the ground, away from the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 144"
  },
  "2024|hof|Elminster's Effulgent Spheres": {
    intro: "Elminster's Effulgent Spheres sets glowing orbs circling the caster, each one ready to soak up elemental harm or be thrown as a blast.",
    detailTitle: "Appearance",
    detail: "Six spheres of shifting colours orbit the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 144"
  },
  "2024|hof|Elminster's Elusion": {
    intro: "Elminster's Elusion surrounds the caster with wards that help them shrug off spells and magic.",
    detailTitle: "Appearance",
    detail: "Faint arcane wards shimmer around the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 144"
  },
  "2024|hof|Holy Star of Mystra": {
    intro: "Holy Star of Mystra sets a shining star above the caster that shields them, fires bolts of light and can turn spells back on those who cast them.",
    detailTitle: "Appearance",
    detail: "A bright mote of light hovers over the caster's head.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 145"
  },
  "2024|hof|Laeral's Silver Lance": {
    intro: "Laeral's Silver Lance fires a long beam of silver energy that strikes chosen foes in its path and knocks them down.",
    detailTitle: "Appearance",
    detail: "A straight lance of silver light bursts out from the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 145"
  },
  "2024|hof|Simbul's Synostodweomer": {
    intro: "Simbul's Synostodweomer lets a creature turn its own spellcasting into healing for itself.",
    detailTitle: "Appearance",
    detail: "Each time the creature casts a spell, healing energy flows through it.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 145"
  },
  "2024|hof|Songal's Elemental Suffusion": {
    intro: "Songal's Elemental Suffusion fills the caster with a genie's elemental might, letting them fly and send out bursts of energy.",
    detailTitle: "Appearance",
    detail: "The caster rises into the air, pulsing with elemental power that knocks nearby foes off their feet.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 145"
  },
  "2024|hof|Spellfire Flare": {
    intro: "Spellfire Flare hurls a blast of brilliant spellfire that ignores most cover.",
    detailTitle: "Appearance",
    detail: "A bolt of dazzling fire streaks from the caster's hand.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 146"
  },
  "2024|hof|Spellfire Storm": {
    intro: "Spellfire Storm raises a column of spellfire that burns those inside and can snuff out spells cast inside it.",
    detailTitle: "Appearance",
    detail: "A towering pillar of brilliant fire stands over the area, bright as day.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 146"
  },
  "2024|hof|Syluné's Viper": {
    intro: "Syluné's Viper coils a ghostly snake around the caster that shields them, helps them climb and can lash out with a venomous bite.",
    detailTitle: "Appearance",
    detail: "A shimmering spectral serpent wraps around the caster's body.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 147"
  },
  "2024|hof|Wardaway": {
    intro: "Wardaway knocks a creature off balance with a burst of force, slowing it and limiting what it can do on its next turn.",
    detailTitle: "Appearance",
    detail: "A wave of disorienting force strikes the target and leaves it reeling.",
    source: "https://www.dndbeyond.com/sources/dnd/frhof", sourceLabel: "Forgotten Realms: Heroes of Faerûn, p. 147"
  },
  "2024|efota|Homunculus Servant": {
    intro: "Homunculus Servant builds a small loyal construct that helps in a fight, speaks to the caster mind to mind and can carry the caster's touch spells to others.",
    detailTitle: "Appearance",
    detail: "A tiny construct of the caster's design, such as a mechanical bird, a winged vial or a walking cauldron.",
    source: "https://www.dndbeyond.com/sources/dnd/efota", sourceLabel: "Eberron: Forge of the Artificer, p. 21"
  },
  "2024|au|Aura of Evasion": {
    intro: "Aura of Evasion surrounds the caster with an aura of quickness that helps nearby allies dodge blasts and explosions.",
    detailTitle: "Appearance",
    detail: "A quickening aura spreads out around the caster and moves with them.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 35"
  },
  "2024|au|Battle Familiar": {
    intro: "Battle Familiar conjures a fighting companion in animal shape, or turns the caster's existing familiar into one for an hour.",
    detailTitle: "Appearance",
    detail: "An animal of the caster's choice appears, though it is really a celestial, fey or fiendish spirit, built as a brute, a flyer or a stalker.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 35"
  },
  "2024|au|Catnap": {
    intro: "Catnap puts willing companions into a short, deep sleep that leaves them as refreshed as a proper rest.",
    detailTitle: "Appearance",
    detail: "With a calming wave of the caster's hand, the chosen creatures drift off to sleep.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 37"
  },
  "2024|au|Detonate": {
    intro: "Detonate turns one creature into the heart of a huge fiery blast that sweeps over everything around it.",
    detailTitle: "Appearance",
    detail: "The target bursts with flame from within, and a wave of fire rolls out in every direction.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 38"
  },
  "2024|au|Disruptive Tune": {
    intro: "Disruptive Tune fills an area with a nagging melody that breaks spellcasters' focus and makes it hard for them to hold on to their magic.",
    detailTitle: "Appearance",
    detail: "A jarring tune rings out over the area for a moment.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 38"
  },
  "2024|au|Distorted Distance": {
    intro: "Distorted Distance makes the space in a wide area seem to stretch or shrink, slowing foes and hurrying allies.",
    detailTitle: "Appearance",
    detail: "Distances inside the area bend and warp before the eyes.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 38"
  },
  "2024|au|Dueling Ground": {
    intro: "Dueling Ground marks out a magic ring where willing duelists can fight safely, with the loser carried out alive.",
    detailTitle: "Appearance",
    detail: "A glowing circle of runes rings the ground, and a crown of matching runes flashes over the last one standing.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 38"
  },
  "2024|au|Enervation": {
    intro: "Enervation links the caster to a foe with a tendril of inky shadow that drains its life to heal the caster.",
    detailTitle: "Appearance",
    detail: "An inky black tendril stretches from the caster to the target.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 38"
  },
  "2024|au|Entrancing Mirrors": {
    intro: "Entrancing Mirrors surrounds a few creatures with illusory mirrors that leave them dazed and bewildered.",
    detailTitle: "Appearance",
    detail: "Dozens of shimmering mirrors spring up around the targets, reflecting them endlessly.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 39"
  },
  "2024|au|Festering Blast": {
    intro: "Festering Blast sprays a long stream of sickening miasma that poisons those it touches and keeps eating at them.",
    detailTitle: "Appearance",
    detail: "A wide line of foul, festering vapour blasts out from the caster.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 39"
  },
  "2024|au|Fractured Awareness": {
    intro: "Fractured Awareness floods a creature's mind with visions of countless futures, hurting it and leaving it unable to act with confidence.",
    detailTitle: "Appearance",
    detail: "There is little to see; the target reels as conflicting glimpses of the future crowd its mind.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 40"
  },
  "2024|au|Grave Ground": {
    intro: "Grave Ground raises a field of grasping skeletal hands that hinder and weaken the caster's enemies.",
    detailTitle: "Appearance",
    detail: "Bony hands claw up out of the earth across the chosen squares.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 40"
  },
  "2024|au|Hindsight": {
    intro: "Hindsight lets the caster watch the last ten years of a place's history unfold before their eyes.",
    detailTitle: "Appearance",
    detail: "Visions of the past race across the caster's sight, which they can slow, stop or rewind at will.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 40"
  },
  "2024|au|Illusory Dragon": {
    intro: "Illusory Dragon conjures a huge dragon out of shadow that terrifies the caster's foes and breathes real harm on them.",
    detailTitle: "Appearance",
    detail: "A towering dragon made of shadow looms over the battlefield, solid enough to touch.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 40"
  },
  "2024|au|Inflict Doubt": {
    intro: "Inflict Doubt fills a creature with self-doubt, so everything it tries becomes harder.",
    detailTitle: "Appearance",
    detail: "There is nothing to see; the target simply hesitates and second-guesses itself.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 40"
  },
  "2024|au|Invulnerability": {
    intro: "Invulnerability makes the caster completely immune to harm for a short time.",
    detailTitle: "Appearance",
    detail: "The caster becomes untouchable, with every blow and blast failing to hurt them.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 41"
  },
  "2024|au|Iron Body": {
    intro: "Iron Body turns a willing creature into living metal, making it far harder to hurt or hinder.",
    detailTitle: "Appearance",
    detail: "The creature's body takes on the sheen and weight of iron.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 41"
  },
  "2024|au|Lightning Ring": {
    intro: "Lightning Ring surrounds the caster with a ring of crackling lightning that shocks anyone nearby, and can fire bolts outward.",
    detailTitle: "Appearance",
    detail: "A ring of electricity circles the caster, booming and crackling, and spits out straight bolts of lightning.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 41"
  },
  "2024|au|Moment of Prescience": {
    intro: "Moment of Prescience gives the caster a perfect flash of insight, turning a failure into a success or a hit against them into a miss.",
    detailTitle: "Appearance",
    detail: "There is nothing to see; the caster simply knows what is coming a heartbeat before it happens.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 42"
  },
  "2024|au|Mordenkainen's Lucubration": {
    intro: "Mordenkainen's Lucubration lets a wizard recover some of the lower-level magic they have already used.",
    detailTitle: "Appearance",
    detail: "There is nothing to see; some of the caster's spent magic simply returns to them.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 42"
  },
  "2024|au|Negative Energy Flood": {
    intro: "Negative Energy Flood blasts a creature with deathly energy that can raise it as a zombie, or strengthens it if it is already undead.",
    detailTitle: "Appearance",
    detail: "Ribbons of dark energy lash out from the caster and wrap around the target.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 42"
  },
  "2024|au|Power Word Pain": {
    intro: "Power Word Pain racks a creature with agony that slows it and makes everything it tries harder.",
    detailTitle: "Appearance",
    detail: "The caster speaks one terrible word, and the target is gripped by waves of pain.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 42"
  },
  "2024|au|Reweave Fate": {
    intro: "Reweave Fate lets the caster tug on fate to give a failing creature a second, better chance, and strengthen it if the new try succeeds.",
    detailTitle: "Appearance",
    detail: "With a small gesture, the caster pulls a hidden thread and the moment plays out again.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 42"
  },
  "2024|au|Spirit Lantern": {
    intro: "Spirit Lantern hangs a ghostly lantern over the caster that gathers the souls of fallen foes and spends them to harm, mend or protect.",
    detailTitle: "Appearance",
    detail: "A black lantern floats above the caster, glowing dimly, and the spirits of fallen enemies stream into it.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 43"
  },
  "2024|au|Summon Dinosaur": {
    intro: "Summon Dinosaur calls up the spirit of a giant prehistoric beast to fight alongside the caster.",
    detailTitle: "Appearance",
    detail: "A huge armoured, horned or great-jawed dinosaur appears, depending on the caster's choice.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 43"
  },
  "2024|au|Summon Plant": {
    intro: "Summon Plant calls up a living plant spirit to fight for the caster: a fungus, a tree or a vine.",
    detailTitle: "Appearance",
    detail: "A large walking fungus, tree or tangle of vines appears, depending on the caster's choice.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 44"
  },
  "2024|au|Transfix": {
    intro: "Transfix gives the caster an unearthly allure that draws a creature helplessly toward them and torments it when it arrives.",
    detailTitle: "Appearance",
    detail: "The caster's appearance becomes strange and captivating, and the charmed creature walks toward them as if in a trance.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 44"
  },
  "2024|au|Uncertain Footing": {
    intro: "Uncertain Footing fills the ground around a few creatures with false hazards that slow them down.",
    detailTitle: "Appearance",
    detail: "Illusory rocks and spikes appear around the targets' feet.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 44"
  },
  "2024|au|Vision of Elapsing Eons": {
    intro: "Vision of Elapsing Eons traps a creature in an illusion of ages passing in moments, freezing it in place as it watches the world crumble.",
    detailTitle: "Appearance",
    detail: "To the target, everything around it decays and falls to dust while it stands frozen.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 45"
  },
  "2024|au|Wail of the Banshee": {
    intro: "Wail of the Banshee unleashes a deathly scream that can kill weaker creatures outright and deafen stronger ones.",
    detailTitle: "Appearance",
    detail: "The caster lets out a ghastly, piercing shriek.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 45"
  },
  "2024|au|Waves of Exhaustion": {
    intro: "Waves of Exhaustion surrounds the caster with a grey glow they can send out in waves that drain the strength from those caught in it.",
    detailTitle: "Appearance",
    detail: "A flickering grey nimbus clings to the caster, and waves of grey light wash out from it.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 45"
  },
  "2024|au|Wither and Bloom": {
    intro: "Wither and Bloom spreads death through an area, harming foes and withering plants, while giving one creature in it a burst of healing.",
    detailTitle: "Appearance",
    detail: "Plants in the area shrivel and die as necrotic energy washes over it, and one creature glows with renewed life.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 45"
  },
  "2024|au|Zone of Amicability": {
    intro: "Zone of Amicability surrounds the caster with a friendly mood that makes it easier to win people over.",
    detailTitle: "Appearance",
    detail: "There is nothing to see; people near the caster simply feel more at ease.",
    source: "https://www.dndbeyond.com/sources/dnd/au", sourceLabel: "Arcana Unleashed, p. 45"
  },
};
function c5SpellBookOverview(ed, s) {
  return s && s.recoveryId && /^c5:spell:/.test(s.recoveryId) ? C5_SPELL_OVERVIEWS[ed + "|" + s.src + "|" + s.n] || null : null;
}
